const express = require('express');

const db = require('../db');
const asyncHandler = require('../middlewares/async-handler');
const auth = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const { categorySchema } = require('../schemas/category-schema');
const { success } = require('../utils/response');
const HttpError = require('../utils/http-error');
const newId = require('../utils/id');

const router = express.Router();

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { rows } = await db.query(
      'SELECT * FROM categories ORDER BY created_at ASC, id ASC'
    );

    return success(res, { categories: rows }, 200, 'Daftar category');
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const { rows } = await db.query(
      'SELECT * FROM categories WHERE id::text = $1',
      [req.params.id]
    );

    if (rows.length === 0) {
      throw new HttpError(404, 'Category tidak ditemukan');
    }

    return success(res, rows[0], 200, 'Category ditemukan');
  })
);

router.post(
  '/',
  auth,
  validate(categorySchema),
  asyncHandler(async (req, res) => {
    const { name } = req.body;
    const id = newId();

    await db.query(
      'INSERT INTO categories (id, name) VALUES ($1, $2)',
      [id, name]
    );

    return success(res, { id }, 201, 'Category berhasil ditambahkan');
  })
);

router.put(
  '/:id',
  auth,
  validate(categorySchema),
  asyncHandler(async (req, res) => {
    const { name } = req.body;

    const { rows } = await db.query(
      `UPDATE categories
       SET name = $2, updated_at = now()
       WHERE id::text = $1
       RETURNING id`,
      [req.params.id, name]
    );

    if (rows.length === 0) {
      throw new HttpError(404, 'Category tidak ditemukan');
    }

    return success(
      res,
      { id: rows[0].id },
      200,
      'Category berhasil diperbarui'
    );
  })
);

router.delete(
  '/:id',
  auth,
  asyncHandler(async (req, res) => {
    const { rowCount } = await db.query(
      'DELETE FROM categories WHERE id::text = $1',
      [req.params.id]
    );

    if (rowCount === 0) {
      throw new HttpError(404, 'Category tidak ditemukan');
    }

    return success(res, {}, 200, 'Category berhasil dihapus');
  })
);

module.exports = router;
