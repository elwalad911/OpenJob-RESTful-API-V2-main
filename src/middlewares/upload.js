const fs = require('node:fs');
const path = require('node:path');
const multer = require('multer');

const generateId = require('../utils/id');

const uploadDir = path.resolve(__dirname, '../../uploads/documents');

// Pastikan direktori tujuan upload tersedia saat modul dimuat.
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => cb(null, `${Date.now()}-${generateId()}.pdf`),
});

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    const isPdfMime = file.mimetype === 'application/pdf';
    const isPdfExtension =
      path.extname(file.originalname || '').toLowerCase() === '.pdf';

    if (!isPdfMime || !isPdfExtension) {
      // Jangan lempar error di sini: tandai request dan lanjut ke handler
      // agar route dapat mengembalikan 400 dengan pesan yang konsisten.
      req.fileValidationError = true;
      return cb(null, false);
    }

    return cb(null, true);
  },
});

/**
 * Middleware upload satu berkas pada field `document`.
 * Error Multer (mis. LIMIT_FILE_SIZE) dipetakan menjadi HTTP 400.
 */
const uploadDocument = (req, res, next) => {
  upload.single('document')(req, res, (error) => {
    if (!error) {
      return next();
    }

    if (error instanceof multer.MulterError) {
      const message =
        error.code === 'LIMIT_FILE_SIZE'
          ? 'File too large. Maximum size is 5 MB.'
          : error.message;

      return res.status(400).json({
        status: 'failed',
        message,
      });
    }

    return next(error);
  });
};

module.exports = {
  upload,
  uploadDocument,
  uploadDir,
};
