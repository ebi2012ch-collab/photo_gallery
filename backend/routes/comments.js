const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { Comment, Photo, User } = require('../models');
const auth = require('../middleware/auth');

const USER_ATTRIBUTES = ['id', 'username', 'fullName'];

async function findAccessiblePhoto(photoId, userId) {
  const photo = await Photo.findByPk(photoId);
  if (!photo) {
    return { error: { status: 404, message: 'Photo not found' } };
  }
  if (!photo.isPublic && photo.userId !== userId) {
    return { error: { status: 403, message: 'Access denied' } };
  }
  return { photo };
}

// Get comments for a photo
router.get('/photo/:photoId', auth, async (req, res) => {
  try {
    const { error } = await findAccessiblePhoto(req.params.photoId, req.user.id);
    if (error) {
      return res.status(error.status).json({ error: error.message });
    }

    const comments = await Comment.findAll({
      where: { photoId: req.params.photoId },
      include: [{
        model: User,
        as: 'user',
        attributes: USER_ATTRIBUTES
      }],
      order: [['createdAt', 'DESC']]
    });

    res.json({ comments });
  } catch (err) {
    console.error('Get comments error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create comment on a photo
router.post('/photo/:photoId', auth, [
  body('content').trim().notEmpty().withMessage('Comment cannot be empty')
    .isLength({ max: 1000 }).withMessage('Comment must be at most 1000 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { error, photo } = await findAccessiblePhoto(req.params.photoId, req.user.id);
    if (error) {
      return res.status(error.status).json({ error: error.message });
    }

    const comment = await Comment.create({
      content: req.body.content,
      photoId: photo.id,
      userId: req.user.id
    });

    const created = await Comment.findByPk(comment.id, {
      include: [{
        model: User,
        as: 'user',
        attributes: USER_ATTRIBUTES
      }]
    });

    res.status(201).json({
      message: 'Comment added successfully',
      comment: created
    });
  } catch (err) {
    console.error('Create comment error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update comment
router.put('/:id', auth, [
  body('content').trim().notEmpty().withMessage('Comment cannot be empty')
    .isLength({ max: 1000 }).withMessage('Comment must be at most 1000 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const comment = await Comment.findByPk(req.params.id);
    if (!comment) {
      return res.status(404).json({ error: 'Comment not found' });
    }

    if (comment.userId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    await comment.update({ content: req.body.content });

    const updated = await Comment.findByPk(comment.id, {
      include: [{
        model: User,
        as: 'user',
        attributes: USER_ATTRIBUTES
      }]
    });

    res.json({
      message: 'Comment updated successfully',
      comment: updated
    });
  } catch (err) {
    console.error('Update comment error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete comment (author or photo owner)
router.delete('/:id', auth, async (req, res) => {
  try {
    const comment = await Comment.findByPk(req.params.id, {
      include: [{ model: Photo, as: 'photo', attributes: ['id', 'userId'] }]
    });
    if (!comment) {
      return res.status(404).json({ error: 'Comment not found' });
    }

    const isCommentOwner = comment.userId === req.user.id;
    const isPhotoOwner = comment.photo?.userId === req.user.id;
    if (!isCommentOwner && !isPhotoOwner) {
      return res.status(403).json({ error: 'Access denied' });
    }

    await comment.destroy();
    res.json({ message: 'Comment deleted successfully' });
  } catch (err) {
    console.error('Delete comment error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
