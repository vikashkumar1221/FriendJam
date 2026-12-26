const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const UPLOADS_DIR = path.join(__dirname, '../../uploads/audio');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, UPLOADS_DIR);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + crypto.randomBytes(6).toString('hex');
    const ext = path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '');
    const cleanBase = path.basename(file.originalname, path.extname(file.originalname)).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 60) || 'audio';
    cb(null, `${cleanBase}-${uniqueSuffix}${ext || '.wav'}`);
  }
});

const fileFilter = (req, file, cb) => {
  const allowedMimes = [
    'audio/wav',
    'audio/x-wav',
    'audio/wave',
    'audio/mpeg',
    'audio/mp3',
    'audio/ogg',
    'audio/flac',
    'audio/x-flac',
    'audio/aac',
    'audio/mp4',
    'audio/m4a',
    'audio/x-m4a',
    'audio/webm',
    'audio/aiff',
    'audio/x-aiff'
  ];

  const allowedExts = ['.wav', '.mp3', '.ogg', '.flac', '.m4a', '.aac', '.webm', '.aiff', '.aif'];
  const ext = path.extname(file.originalname).toLowerCase();

  if (allowedMimes.includes(file.mimetype) || (file.mimetype === 'application/octet-stream' && allowedExts.includes(ext))) {
    cb(null, true);
  } else {
    cb(new Error(`Unsupported audio format (${file.mimetype || ext}). Please upload WAV, MP3, FLAC, OGG, M4A, AAC, AIFF, or WebM.`));
  }
};

const MAX_AUDIO_SIZE_BYTES = Number(process.env.MAX_AUDIO_UPLOAD_MB || 150) * 1024 * 1024;

const audioUpload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: MAX_AUDIO_SIZE_BYTES
  }
});

module.exports = {
  audioUpload,
  UPLOADS_DIR,
  MAX_AUDIO_SIZE_BYTES
};
