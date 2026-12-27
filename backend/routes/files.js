const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const { body, validationResult } = require('express-validator');
const fs = require('fs');
const path = require('path');
const { Photo, User, Folder, Album } = require('../models');
const auth = require('../middleware/auth');
const upload = require('../middleware/upload');
const s3 = require('../config/s3');
const { getUserStorageStats, resolveDefaultFolderId } = require('../utils/storage');

async function formatFileRecord(file) {
  const data = file.toJSON ? file.toJSON() : { ...file };
  data.displayName = data.originalName || data.title || data.filename;
  if (process.env.USE_S3 === 'true' && data.filepath) {
    const urls = await s3.resolvePhotoUrls(data.filepath);
    data.filepath = urls.filepath;
    data.thumbnailUrl = urls.thumbnailUrl;
  } else {
    data.thumbnailUrl = data.filepath;
  }
  return data;
}

async function deleteStoredFile(file) {
  if (process.env.USE_S3 === 'true') {
    await s3.deleteObject(file.filepath);
    const thumbPath = s3.getThumbnailFilepath(file.filepath);
    if (thumbPath) {
      try {
        await s3.deleteObject(thumbPath);
      } catch (err) {
        console.error('Failed to delete thumbnail from S3:', err);
      }
    }
  } else if (file.filepath && fs.existsSync(file.filepath)) {
    fs.unlinkSync(file.filepath);
  }
}

// List files (supports dashboard, favorites, shared, bin, folder, category, search, sorting)
router.get('/', auth, async (req, res) => {
  try {
    const {
      search = '',
      folderId,
      category,
      favorite,
      shared,
      bin,
      sortBy = 'createdAt',
      sortOrder = 'DESC',
      page = 1,
      limit = 20
    } = req.query;

    const parsedLimit = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);
    const parsedPage = Math.max(parseInt(page, 10) || 1, 1);
    const offset = (parsedPage - 1) * parsedLimit;

    const conditions = [];

    if (bin === 'true') {
      conditions.push({ userId: req.user.id });
      conditions.push({ deletedAt: { [Op.ne]: null } });
    } else {
      conditions.push({ deletedAt: null });

      if (shared === 'true') {
        conditions.push({ isPublic: true });
      } else {
        conditions.push({ userId: req.user.id });
      }

      if (favorite === 'true') {
        conditions.push({ isFavorite: true });
      }
      if (folderId) {
        conditions.push({ folderId: parseInt(folderId, 10) });
      }
      if (category) {
        conditions.push({ category });
      }
    }

    if (search && search.trim()) {
      const q = `%${search.trim()}%`;
      conditions.push({
        [Op.or]: [
          { originalName: { [Op.like]: q } },
          { title: { [Op.like]: q } },
          { description: { [Op.like]: q } },
          { tags: { [Op.like]: q } }
        ]
      });
    }

    const allowedSortFields = ['createdAt', 'originalName', 'title', 'filesize'];
    const safeSortBy = allowedSortFields.includes(sortBy) ? sortBy : 'createdAt';
    const safeSortOrder = String(sortOrder).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    const { count, rows } = await Photo.findAndCountAll({
      where: { [Op.and]: conditions },
      include: [
        { model: User, as: 'user', attributes: ['id', 'username', 'fullName'] },
        { model: Folder, as: 'folder', attributes: ['id', 'name'] },
        { model: Album, as: 'album', attributes: ['id', 'name'] }
      ],
      order: [[safeSortBy, safeSortOrder]],
      limit: parsedLimit,
      offset
    });

    const files = await Promise.all(rows.map(formatFileRecord));
    res.json({
      files,
      pagination: {
        total: count,
        page: parsedPage,
        limit: parsedLimit,
        pages: Math.ceil(count / parsedLimit)
      }
    });
  } catch (err) {
    console.error('Get files error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Upload multiple files with signature validation and quota enforcement
router.post('/upload', auth, upload.array('files', 10), async (req, res) => {
  const uploadedFiles = req.files || [];
  const createdS3Paths = [];

  try {
    if (uploadedFiles.length === 0) {
      return res.status(400).json({ error: 'At least one file is required' });
    }

    // Validate file signatures
    for (const file of uploadedFiles) {
      if (!upload.validateFileSignature(file.path, file.originalname)) {
        for (const f of uploadedFiles) {
          if (fs.existsSync(f.path)) fs.unlinkSync(f.path);
        }
        return res.status(400).json({
          error: `File signature validation failed for "${file.originalname}"`
        });
      }
    }

    // Enforce backend storage quota
    const stats = await getUserStorageStats(req.user.id, req.user.storageQuotaBytes);
    const incomingBytes = uploadedFiles.reduce((sum, f) => sum + (f.size || 0), 0);
    if (stats.usedBytes + incomingBytes > stats.quotaBytes) {
      for (const f of uploadedFiles) {
        if (fs.existsSync(f.path)) fs.unlinkSync(f.path);
      }
      return res.status(413).json({
        error: 'Storage quota exceeded. Upgrade your plan or delete unused files.'
      });
    }

    const explicitFolderId = req.body.folderId ? parseInt(req.body.folderId, 10) : null;
    if (explicitFolderId) {
      const targetFolder = await Folder.findByPk(explicitFolderId);
      if (!targetFolder || targetFolder.userId !== req.user.id) {
        for (const f of uploadedFiles) {
          if (fs.existsSync(f.path)) fs.unlinkSync(f.path);
        }
        return res.status(403).json({ error: 'Invalid target folder' });
      }
    }

    const isPublic = req.body.isPublic === 'true' || req.body.isPublic === true;
    const createdRecords = [];

    for (const file of uploadedFiles) {
      const category = upload.detectCategory(file.mimetype, file.originalname);
      const folderId = explicitFolderId || await resolveDefaultFolderId(req.user.id, category);

      let storedFilepath = file.path;
      if (process.env.USE_S3 === 'true') {
        const key = `uploads/${file.filename}`;
        storedFilepath = await s3.uploadObject(
          key,
          fs.readFileSync(file.path),
          file.mimetype
        );
        createdS3Paths.push(storedFilepath);
        fs.unlinkSync(file.path);
      }

      const record = await Photo.create({
        title: path.parse(file.originalname).name.slice(0, 100) || file.filename,
        originalName: file.originalname,
        description: req.body.description || null,
        filename: file.filename,
        filepath: storedFilepath,
        filesize: file.size,
        mimetype: file.mimetype,
        category,
        userId: req.user.id,
        folderId,
        isPublic,
        isFavorite: false
      });

      const full = await Photo.findByPk(record.id, {
        include: [
          { model: User, as: 'user', attributes: ['id', 'username', 'fullName'] },
          { model: Folder, as: 'folder', attributes: ['id', 'name'] }
        ]
      });
      createdRecords.push(await formatFileRecord(full));
    }

    res.status(201).json({
      message: `${createdRecords.length} file(s) uploaded successfully`,
      files: createdRecords
    });
  } catch (err) {
    for (const s3Path of createdS3Paths) {
      try {
        await s3.deleteObject(s3Path);
      } catch (cleanupErr) {
        console.error('S3 cleanup error:', cleanupErr);
      }
    }
    for (const f of uploadedFiles) {
      if (fs.existsSync(f.path)) fs.unlinkSync(f.path);
    }
    console.error('Upload files error:', err);
    res.status(500).json({ error: 'Server error during upload' });
  }
});

// Secure download (presigned attachment URL for S3 or stream for local)
router.get('/:id/download', auth, async (req, res) => {
  try {
    const file = await Photo.findByPk(req.params.id);
    if (!file) {
      return res.status(404).json({ error: 'File not found' });
    }
    if (file.userId !== req.user.id && (!file.isPublic || file.deletedAt)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const downloadName = file.originalName || file.filename;
    if (process.env.USE_S3 === 'true' && file.filepath.startsWith('s3://')) {
      const url = await s3.createDownloadUrl(file.filepath, 300, downloadName);
      return res.json({ url, filename: downloadName });
    }

    if (!fs.existsSync(file.filepath)) {
      return res.status(404).json({ error: 'File missing on disk' });
    }
    return res.download(file.filepath, downloadName);
  } catch (err) {
    console.error('Download file error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Rename, move folder, favorite, or share a file
router.patch('/:id', auth, [
  body('originalName').optional().trim().notEmpty().isLength({ max: 255 }),
  body('title').optional().trim().notEmpty().isLength({ max: 100 }),
  body('folderId').optional({ nullable: true }).isInt(),
  body('isFavorite').optional().isBoolean(),
  body('isPublic').optional().isBoolean()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const file = await Photo.findByPk(req.params.id);
    if (!file) {
      return res.status(404).json({ error: 'File not found' });
    }
    if (file.userId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const updates = {};
    if (req.body.originalName !== undefined) {
      updates.originalName = req.body.originalName;
      updates.title = path.parse(req.body.originalName).name.slice(0, 100) || req.body.originalName.slice(0, 100);
    }
    if (req.body.title !== undefined) updates.title = req.body.title;
    if (req.body.isFavorite !== undefined) updates.isFavorite = req.body.isFavorite;
    if (req.body.isPublic !== undefined) updates.isPublic = req.body.isPublic;
    if (req.body.folderId !== undefined) {
      if (req.body.folderId === null) {
        updates.folderId = null;
      } else {
        const folder = await Folder.findByPk(req.body.folderId);
        if (!folder || folder.userId !== req.user.id) {
          return res.status(403).json({ error: 'Invalid target folder' });
        }
        updates.folderId = folder.id;
      }
    }

    await file.update(updates);
    const updated = await Photo.findByPk(file.id, {
      include: [
        { model: User, as: 'user', attributes: ['id', 'username', 'fullName'] },
        { model: Folder, as: 'folder', attributes: ['id', 'name'] }
      ]
    });

    res.json({
      message: 'File updated successfully',
      file: await formatFileRecord(updated)
    });
  } catch (err) {
    console.error('Patch file error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Restore file from Bin
router.post('/:id/restore', auth, async (req, res) => {
  try {
    const file = await Photo.findByPk(req.params.id);
    if (!file) {
      return res.status(404).json({ error: 'File not found' });
    }
    if (file.userId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    await file.update({ deletedAt: null });
    res.json({ message: 'File restored successfully' });
  } catch (err) {
    console.error('Restore file error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Empty Recycle Bin
router.delete('/bin/empty', auth, async (req, res) => {
  try {
    const binnedFiles = await Photo.findAll({
      where: { userId: req.user.id, deletedAt: { [Op.ne]: null } }
    });

    for (const file of binnedFiles) {
      await deleteStoredFile(file);
      await file.destroy();
    }

    res.json({ message: `Deleted ${binnedFiles.length} file(s) permanently` });
  } catch (err) {
    console.error('Empty bin error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Soft delete (move to Bin) or permanent delete
router.delete('/:id', auth, async (req, res) => {
  try {
    const file = await Photo.findByPk(req.params.id);
    if (!file) {
      return res.status(404).json({ error: 'File not found' });
    }
    if (file.userId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    if (req.query.permanent === 'true' || file.deletedAt !== null) {
      await deleteStoredFile(file);
      await file.destroy();
      return res.json({ message: 'File permanently deleted' });
    }

    await file.update({ deletedAt: new Date() });
    res.json({ message: 'File moved to Bin' });
  } catch (err) {
    console.error('Delete file error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
