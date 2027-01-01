const multer = require('multer');
const path = require('node:path');

const uploadAvatar = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter(req, file, callback) {
    if (typeof file.mimetype !== 'string' || !file.mimetype.startsWith('image/')) {
      const error = new Error('Upload an image file.');
      error.status = 400;
      return callback(error);
    }
    return callback(null, true);
  },
});

const spreadsheetMimeTypes = {
  '.csv': new Set([
    'text/csv',
    'application/csv',
    'application/vnd.ms-excel',
    'text/plain',
    'application/octet-stream',
  ]),
  '.xlsx': new Set([
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/octet-stream',
  ]),
};

const uploadSpreadsheet = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter(req, file, callback) {
    const extension = path.extname(file.originalname || '').toLowerCase();
    const allowedMimeTypes = spreadsheetMimeTypes[extension];
    if (!allowedMimeTypes || !allowedMimeTypes.has(file.mimetype)) {
      const error = new Error('Upload a .csv or .xlsx spreadsheet with a supported file type.');
      error.status = 400;
      return callback(error);
    }
    return callback(null, true);
  },
});

function handleAvatarUpload(req, res, next) {
  uploadAvatar.single('avatar')(req, res, (error) => {
    if (!error) return next();
    return res.status(error.status || 400).json({
      success: false,
      message: error.code === 'LIMIT_FILE_SIZE'
        ? 'Avatar must be 4 MB or smaller.'
        : error.message || 'Unable to process avatar upload.',
    });
  });
}

function handleSpreadsheetUpload(req, res, next) {
  uploadSpreadsheet.single('file')(req, res, (error) => {
    if (!error) return next();
    const message = error.code === 'LIMIT_FILE_SIZE'
      ? 'Spreadsheet must be 5 MB or smaller.'
      : error.message || 'Unable to process spreadsheet upload.';
    return res.status(error.status || 400).json({ success: false, message });
  });
}

module.exports = { handleAvatarUpload, handleSpreadsheetUpload };
