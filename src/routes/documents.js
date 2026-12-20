const express = require('express');
const fs = require('node:fs');
const path = require('node:path');

const db = require('../db');
const asyncHandler = require('../middlewares/async-handler');
const auth = require('../middlewares/auth');
const { uploadDocument, uploadDir } = require('../middlewares/upload');
const { success } = require('../utils/response');
const HttpError = require('../utils/http-error');
const generateId = require('../utils/id');

const router = express.Router();

router.post(
  '/',
  auth,
  uploadDocument,
  asyncHandler(async (req, res) => {
    if (req.fileValidationError) {
      throw new HttpError(400, 'File is required. Only PDF files are allowed.');
    }

    if (!req.file) {
      throw new HttpError(400, 'File is required');
    }

    const id = generateId();

    try {
      const { rows } = await db.query(
        `INSERT INTO documents (id, user_id, filename, original_name, mime_type, size)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, filename, original_name, size`,
        [
          id,
          req.userId,
          req.file.filename,
          req.file.originalname,
          req.file.mimetype,
          Number(req.file.size),
        ]
      );

      return success(
        res,
        {
          documentId: rows[0].id,
          filename: rows[0].filename,
          originalName: rows[0].original_name,
          size: Number(rows[0].size),
        },
        201,
        'Document uploaded successfully'
      );
    } catch (error) {
      // Jangan tinggalkan file yatim di disk bila penyimpanan metadata gagal.
      await fs.promises.unlink(req.file.path).catch(() => {});
      throw error;
    }
  })
);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { rows } = await db.query(
      'SELECT * FROM documents ORDER BY created_at DESC'
    );

    return success(res, { documents: rows }, 200, 'Daftar document');
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const { rows } = await db.query(
      'SELECT * FROM documents WHERE id::text = $1',
      [req.params.id]
    );

    if (rows.length === 0) {
      throw new HttpError(404, 'Document not found');
    }

    const doc = rows[0];
    const filePath = path.resolve(uploadDir, path.basename(doc.filename));

    try {
      await fs.promises.access(filePath, fs.constants.F_OK);
    } catch (error) {
      throw new HttpError(404, 'Document file not found');
    }

    const safeName = String(doc.original_name).replace(/["\r\n]/g, '');

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${safeName}"`);

    return res.sendFile(filePath);
  })
);

router.delete(
  '/:id',
  auth,
  asyncHandler(async (req, res) => {
    const { rows } = await db.query(
      'SELECT * FROM documents WHERE id::text = $1',
      [req.params.id]
    );

    if (rows.length === 0) {
      throw new HttpError(404, 'Document not found');
    }

    const doc = rows[0];

    if (doc.user_id !== req.userId) {
      throw new HttpError(403, 'Dokumen bukan milik Anda');
    }

    await db.query('DELETE FROM documents WHERE id::text = $1', [req.params.id]);

    const filePath = path.resolve(uploadDir, path.basename(doc.filename));

    try {
      await fs.promises.unlink(filePath);
    } catch (error) {
      if (error.code !== 'ENOENT') {
        throw error;
      }
    }

    return success(res, {}, 200, 'Document deleted successfully');
  })
);

module.exports = router;
