const { Folder, Photo } = require('../models');
const upload = require('../middleware/upload');

const DEFAULT_FOLDERS = [
  { name: 'Media', isHighlighted: true, isDefault: true, capacityBytes: 209715200 },
  { name: 'Audio', isHighlighted: false, isDefault: true, capacityBytes: 209715200 },
  { name: 'Document', isHighlighted: false, isDefault: true, capacityBytes: 209715200 },
  { name: 'Video', isHighlighted: false, isDefault: true, capacityBytes: 209715200 },
  { name: 'Pictures', isHighlighted: false, isDefault: true, capacityBytes: 209715200 }
];

async function ensureDefaultFolders(userId) {
  const existingCount = await Folder.count({ where: { userId } });
  if (existingCount > 0) {
    return;
  }

  await Folder.bulkCreate(
    DEFAULT_FOLDERS.map(folder => ({ ...folder, userId }))
  );
}

async function resolveDefaultFolderId(userId, category) {
  await ensureDefaultFolders(userId);
  const folderNameByCategory = {
    audio: 'Audio',
    document: 'Document',
    video: 'Video',
    image: 'Pictures',
    other: 'Media'
  };
  const targetName = folderNameByCategory[category] || 'Media';
  const folder = await Folder.findOne({ where: { userId, name: targetName } });
  if (folder) return folder.id;
  const fallback = await Folder.findOne({ where: { userId }, order: [['id', 'ASC']] });
  return fallback ? fallback.id : null;
}

async function getUserStorageStats(userId, quotaBytes = 1073741824) {
  const files = await Photo.findAll({
    where: { userId, deletedAt: null },
    attributes: ['filesize', 'category', 'mimetype', 'originalName', 'filename']
  });

  const categories = {
    image: { count: 0, bytes: 0 },
    document: { count: 0, bytes: 0 },
    audio: { count: 0, bytes: 0 },
    video: { count: 0, bytes: 0 },
    other: { count: 0, bytes: 0 }
  };

  let usedBytes = 0;
  for (const file of files) {
    const size = Number(file.filesize) || 0;
    usedBytes += size;
    const cat = file.category || upload.detectCategory(file.mimetype, file.originalName || file.filename);
    const bucket = categories[cat] ? cat : 'other';
    categories[bucket].count += 1;
    categories[bucket].bytes += size;
  }

  const totalQuota = Number(quotaBytes) || 1073741824;
  return {
    usedBytes,
    quotaBytes: totalQuota,
    remainingBytes: Math.max(0, totalQuota - usedBytes),
    categories
  };
}

module.exports = {
  ensureDefaultFolders,
  resolveDefaultFolderId,
  getUserStorageStats
};
