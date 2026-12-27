const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { Folder, Photo } = require('../models');
const auth = require('../middleware/auth');
const { ensureDefaultFolders } = require('../utils/storage');

// Get all folders for authenticated user with real storage usage
router.get('/', auth, async (req, res) => {
  try {
    await ensureDefaultFolders(req.user.id);

    const folders = await Folder.findAll({
      where: { userId: req.user.id },
      order: [['isDefault', 'DESC'], ['id', 'ASC']]
    });

    const files = await Photo.findAll({
      where: { userId: req.user.id, deletedAt: null },
      attributes: ['folderId', 'filesize']
    });

    const usageMap = new Map();
    for (const file of files) {
      if (!file.folderId) continue;
      const current = usageMap.get(file.folderId) || { usedBytes: 0, fileCount: 0 };
      current.usedBytes += Number(file.filesize) || 0;
      current.fileCount += 1;
      usageMap.set(file.folderId, current);
    }

    const enriched = folders.map(folder => {
      const data = folder.toJSON();
      const usage = usageMap.get(folder.id) || { usedBytes: 0, fileCount: 0 };
      return {
        ...data,
        capacityBytes: Number(data.capacityBytes),
        usedBytes: usage.usedBytes,
        fileCount: usage.fileCount
      };
    });

    res.json({ folders: enriched });
  } catch (err) {
    console.error('Get folders error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create folder
router.post('/', auth, [
  body('name').trim().notEmpty().withMessage('Folder name is required').isLength({ max: 100 }),
  body('capacityBytes').optional().isInt({ min: 1048576 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, capacityBytes } = req.body;
    const existing = await Folder.findOne({ where: { userId: req.user.id, name } });
    if (existing) {
      return res.status(400).json({ error: 'A folder with this name already exists' });
    }

    const folder = await Folder.create({
      name,
      userId: req.user.id,
      capacityBytes: capacityBytes || 209715200,
      isHighlighted: false,
      isDefault: false
    });

    res.status(201).json({
      message: 'Folder created successfully',
      folder: { ...folder.toJSON(), capacityBytes: Number(folder.capacityBytes), usedBytes: 0, fileCount: 0 }
    });
  } catch (err) {
    console.error('Create folder error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Rename / update folder
router.put('/:id', auth, [
  body('name').optional().trim().notEmpty().isLength({ max: 100 }),
  body('capacityBytes').optional().isInt({ min: 1048576 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const folder = await Folder.findByPk(req.params.id);
    if (!folder) {
      return res.status(404).json({ error: 'Folder not found' });
    }
    if (folder.userId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const updates = {};
    if (req.body.name !== undefined) updates.name = req.body.name;
    if (req.body.capacityBytes !== undefined) updates.capacityBytes = req.body.capacityBytes;

    await folder.update(updates);
    res.json({
      message: 'Folder updated successfully',
      folder: { ...folder.toJSON(), capacityBytes: Number(folder.capacityBytes) }
    });
  } catch (err) {
    console.error('Update folder error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete folder (unassigns files without deleting them)
router.delete('/:id', auth, async (req, res) => {
  try {
    const folder = await Folder.findByPk(req.params.id);
    if (!folder) {
      return res.status(404).json({ error: 'Folder not found' });
    }
    if (folder.userId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    await Photo.update({ folderId: null }, { where: { folderId: folder.id } });
    await folder.destroy();

    res.json({ message: 'Folder deleted successfully' });
  } catch (err) {
    console.error('Delete folder error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
