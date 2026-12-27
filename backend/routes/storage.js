const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const auth = require('../middleware/auth');
const { getUserStorageStats } = require('../utils/storage');

// Get real storage summary for authenticated user
router.get('/summary', auth, async (req, res) => {
  try {
    const summary = await getUserStorageStats(req.user.id, req.user.storageQuotaBytes);
    res.json(summary);
  } catch (err) {
    console.error('Get storage summary error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Upgrade/update storage quota plan
router.put('/quota', auth, [
  body('quotaBytes').isInt({ min: 104857600, max: 1099511627776 }) // 100MB to 1TB
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    await req.user.update({ storageQuotaBytes: req.body.quotaBytes });
    const summary = await getUserStorageStats(req.user.id, req.user.storageQuotaBytes);
    res.json({
      message: 'Storage plan updated successfully',
      ...summary
    });
  } catch (err) {
    console.error('Update quota error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
