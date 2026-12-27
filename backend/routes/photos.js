const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const { body, validationResult } = require('express-validator');
const { Photo, User, Album } = require('../models');
const auth = require('../middleware/auth');
const upload = require('../middleware/upload');
const fs = require('fs');
const path = require('path');
const s3 = require('../config/s3');
const { getUserStorageStats, resolveDefaultFolderId } = require('../utils/storage');

async function addDownloadUrl(photo) {
  const data = photo.toJSON ? photo.toJSON() : { ...photo };
  if (process.env.USE_S3 === 'true' && data.filepath) {
    const urls = await s3.resolvePhotoUrls(data.filepath);
    data.filepath = urls.filepath;
    data.thumbnailUrl = urls.thumbnailUrl;
  }
  return data;
}

// Get all photos (public or user's own)
router.get('/', auth, async (req, res) => {
  try {
    const { page = 1, limit = 20, search, userId } = req.query;
    const offset = (page - 1) * limit;

    const conditions = [{ deletedAt: null }];

    // If userId is specified, get that user's photos, otherwise get all public photos
    if (userId) {
      conditions.push({ userId });
      // Only show private photos if it's the current user is logined
      if (parseInt(userId) !== req.user.id) {
        conditions.push({ isPublic: true });
      }
    } else {
      // Show all public photos plus current user's private photos 
      conditions.push({
        [Op.or]: [
          { isPublic: true },
          { userId: req.user.id }
        ]
      });
    }

    if (search) {
      conditions.push({
        [Op.or]: [
          { title: { [Op.like]: `%${search}%` } },
          { description: { [Op.like]: `%${search}%` } },
          { tags: { [Op.like]: `%${search}%` } }
        ]
      });
    }

    const where = { [Op.and]: conditions };

    const { count, rows: photos } = await Photo.findAndCountAll({
      where,
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'username', 'fullName']
        },
        {
          model: Album,
          as: 'album',
          attributes: ['id', 'name']
        }
      ],
      order: [['createdAt', 'DESC']],
      limit: parseInt(limit),
      offset: parseInt(offset)
    });

    const photosWithUrls = await Promise.all(photos.map(addDownloadUrl));

    res.json({
      photos: photosWithUrls,
      pagination: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    console.error('Get photos error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get single photo
router.get('/:id', auth, async (req, res) => {
  try {
    const photo = await Photo.findByPk(req.params.id, {
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'username', 'fullName']
        },
        {
          model: Album,
          as: 'album',
          attributes: ['id', 'name']
        }
      ]
    });

    if (!photo || photo.deletedAt) {
      return res.status(404).json({ error: 'Photo not found' });
    }

    // Check if user has access to this photo
    if (!photo.isPublic && photo.userId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    res.json({ photo: await addDownloadUrl(photo) });
  } catch (error) {
    console.error('Get photo error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Upload photo
router.post('/', auth, upload.single('photo'), [
  body('title').trim().notEmpty().isLength({ max: 100 }),
  body('description').optional().trim(),
  body('tags').optional().trim(),
  body('isPublic').optional().isBoolean()
], async (req, res) => {
  let storedFilepath;
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      // Delete uploaded file if validation fails
      if (req.file) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(400).json({ errors: errors.array() });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'Photo file is required' });
    }

    if (!upload.validateFileSignature(req.file.path, req.file.originalname)) {
      fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'Invalid file signature' });
    }

    const stats = await getUserStorageStats(req.user.id, req.user.storageQuotaBytes);
    if (stats.usedBytes + (req.file.size || 0) > stats.quotaBytes) {
      fs.unlinkSync(req.file.path);
      return res.status(413).json({ error: 'Storage quota exceeded' });
    }

    const { title, description, tags, isPublic, albumId } = req.body;
    const category = upload.detectCategory(req.file.mimetype, req.file.originalname);
    const folderId = await resolveDefaultFolderId(req.user.id, category);
    storedFilepath = req.file.path;

    if (process.env.USE_S3 === 'true') {
      const key = `uploads/${req.file.filename}`;
      storedFilepath = await s3.uploadObject(
        key,
        fs.readFileSync(req.file.path),
        req.file.mimetype
      );
      fs.unlinkSync(req.file.path);
    }

    const photo = await Photo.create({
      title,
      originalName: req.file.originalname,
      description,
      filename: req.file.filename,
      filepath: storedFilepath,
      filesize: req.file.size,
      mimetype: req.file.mimetype,
      category,
      folderId,
      userId: req.user.id,
      tags,
      isPublic: isPublic !== undefined ? isPublic : true,
      albumId: albumId || null
    });

    const photoWithUser = await Photo.findByPk(photo.id, {
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'username', 'fullName']
        },
        {
          model: Album,
          as: 'album',
          attributes: ['id', 'name']
        }
      ]
    });

    res.status(201).json({
      message: 'Photo uploaded successfully',
      photo: await addDownloadUrl(photoWithUser)
    });
  } catch (error) {
    if (req.file) {
      if (storedFilepath && storedFilepath.startsWith('s3://')) {
        try {
          await s3.deleteObject(storedFilepath);
        } catch (cleanupError) {
          console.error('Failed to remove uploaded S3 object:', cleanupError);
        }
      }
      if (fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
    }
    console.error('Upload photo error:', error);
    res.status(500).json({ error: 'Server error during upload' });
  }
});

// Update photo
router.put('/:id', auth, [
  body('title').optional().trim().notEmpty().isLength({ max: 100 }),
  body('description').optional().trim(),
  body('tags').optional().trim(),
  body('isPublic').optional().isBoolean()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const photo = await Photo.findByPk(req.params.id);

    if (!photo || photo.deletedAt) {
      return res.status(404).json({ error: 'Photo not found' });
    }

    // Check ownership
    if (photo.userId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const { title, description, tags, isPublic } = req.body;
    const updates = {};

    if (title !== undefined) updates.title = title;
    if (description !== undefined) updates.description = description;
    if (tags !== undefined) updates.tags = tags;
    if (isPublic !== undefined) updates.isPublic = isPublic;

    await photo.update(updates);

    const updatedPhoto = await Photo.findByPk(photo.id, {
      include: [{
        model: User,
        as: 'user',
        attributes: ['id', 'username', 'fullName']
      }]
    });

    res.json({
      message: 'Photo updated successfully',
      photo: await addDownloadUrl(updatedPhoto)
    });
  } catch (error) {
    console.error('Update photo error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete photo
router.delete('/:id', auth, async (req, res) => {
  try {
    const photo = await Photo.findByPk(req.params.id);

    if (!photo || photo.deletedAt) {
      return res.status(404).json({ error: 'Photo not found' });
    }

    // Check ownership
    if (photo.userId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    if (process.env.USE_S3 === 'true') {
      await s3.deleteObject(photo.filepath);
      const thumbnailFilepath = s3.getThumbnailFilepath(photo.filepath);
      if (thumbnailFilepath) {
        try {
          await s3.deleteObject(thumbnailFilepath);
        } catch (thumbErr) {
          console.error('Failed to delete thumbnail from S3:', thumbErr);
        }
      }
    } else if (fs.existsSync(photo.filepath)) {
      fs.unlinkSync(photo.filepath);
    }

    await photo.destroy();

    res.json({ message: 'Photo deleted successfully' });
  } catch (error) {
    console.error('Delete photo error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
