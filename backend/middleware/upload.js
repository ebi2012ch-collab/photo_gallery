const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

const uploadDir = process.env.UPLOAD_DIR || 'uploads';
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueName = `${uuidv4()}${path.extname(file.originalname).toLowerCase()}`;
    cb(null, uniqueName);
  }
});

const ALLOWED_EXTENSIONS = new Set([
  '.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg',
  '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.txt', '.csv', '.ppt', '.pptx',
  '.mp3', '.wav', '.ogg', '.m4a', '.flac',
  '.mp4', '.webm', '.mov', '.avi', '.mkv'
]);

const ALLOWED_MIME_PREFIXES = ['image/', 'audio/', 'video/', 'text/'];
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/octet-stream'
]);

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();
  const mimeAllowed =
    ALLOWED_MIME_PREFIXES.some(prefix => mime.startsWith(prefix)) ||
    ALLOWED_MIME_TYPES.has(mime);

  if (ALLOWED_EXTENSIONS.has(ext) && mimeAllowed) {
    return cb(null, true);
  }
  cb(new Error(`Unsupported file type (${ext || mime}). Allowed: images, documents (PDF, DOCX, XLSX, TXT, CSV, PPTX), audio (MP3, WAV, OGG, M4A), and video (MP4, WEBM, MOV).`));
};

function detectCategory(mimetype = '', filename = '') {
  const mime = mimetype.toLowerCase();
  const ext = path.extname(filename).toLowerCase();

  if (mime.startsWith('image/') || ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg'].includes(ext)) {
    return 'image';
  }
  if (mime.startsWith('audio/') || ['.mp3', '.wav', '.ogg', '.m4a', '.flac'].includes(ext)) {
    return 'audio';
  }
  if (mime.startsWith('video/') || ['.mp4', '.webm', '.mov', '.avi', '.mkv'].includes(ext)) {
    return 'video';
  }
  if (
    mime === 'application/pdf' ||
    mime.startsWith('text/') ||
    mime.includes('word') ||
    mime.includes('excel') ||
    mime.includes('spreadsheet') ||
    mime.includes('presentation') ||
    mime.includes('powerpoint') ||
    ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.txt', '.csv', '.ppt', '.pptx'].includes(ext)
  ) {
    return 'document';
  }
  return 'other';
}

function validateFileSignature(filePath, originalName) {
  const ext = path.extname(originalName || filePath).toLowerCase();
  const fd = fs.openSync(filePath, 'r');
  try {
    const buf = Buffer.alloc(16);
    const bytesRead = fs.readSync(fd, buf, 0, 16, 0);
    if (bytesRead === 0) return false;

    const hex = buf.subarray(0, bytesRead).toString('hex');

    if (ext === '.png') return hex.startsWith('89504e470d0a1a0a');
    if (ext === '.jpg' || ext === '.jpeg') return hex.startsWith('ffd8ff');
    if (ext === '.gif') return hex.startsWith('47494638');
    if (ext === '.webp') return buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
    if (ext === '.pdf') return buf.subarray(0, 4).toString('ascii') === '%PDF';
    if (['.docx', '.xlsx', '.pptx'].includes(ext)) return hex.startsWith('504b0304') || hex.startsWith('504b0506');
    if (['.doc', '.xls', '.ppt'].includes(ext)) return hex.startsWith('d0cf11e0');
    if (ext === '.wav') return buf.subarray(0, 4).toString('ascii') === 'RIFF';
    if (ext === '.ogg') return buf.subarray(0, 4).toString('ascii') === 'OggS';
    if (ext === '.mp3') {
      return buf.subarray(0, 3).toString('ascii') === 'ID3' ||
        (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0);
    }
    if (['.mp4', '.m4a', '.mov'].includes(ext)) {
      return buf.subarray(4, 8).toString('ascii') === 'ftyp' || hex.startsWith('000000');
    }
    if (['.webm', '.mkv'].includes(ext)) return hex.startsWith('1a45dfa3');
    if (['.txt', '.csv', '.svg'].includes(ext)) {
      return !hex.startsWith('4d5a') && !hex.startsWith('7f454c46'); // block PE/ELF executables
    }
    return true;
  } finally {
    fs.closeSync(fd);
  }
}

const upload = multer({
  storage,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE, 10) || 50 * 1024 * 1024 // 50MB default
  },
  fileFilter
});

upload.detectCategory = detectCategory;
upload.validateFileSignature = validateFileSignature;

module.exports = upload;
