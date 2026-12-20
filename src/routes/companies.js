const express = require('express');

const db = require('../db');
const asyncHandler = require('../middlewares/async-handler');
const auth = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const { companySchema } = require('../schemas/company-schema');
const { success } = require('../utils/response');
const HttpError = require('../utils/http-error');
const newId = require('../utils/id');

const router = express.Router();

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { rows } = await db.query(
      'SELECT * FROM companies ORDER BY created_at ASC, id ASC'
    );

    return success(res, { companies: rows }, 200, 'Daftar company');
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const { rows } = await db.query(
      'SELECT * FROM companies WHERE id::text = $1',
      [req.params.id]
    );

    if (rows.length === 0) {
      throw new HttpError(404, 'Company tidak ditemukan');
    }

    return success(res, rows[0], 200, 'Company ditemukan');
  })
);

router.post(
  '/',
  auth,
  validate(companySchema),
  asyncHandler(async (req, res) => {
    const { name, location } = req.body;
    const description = req.body.description ?? null;
    const id = newId();

    await db.query(
      `INSERT INTO companies (id, name, location, description)
       VALUES ($1, $2, $3, $4)`,
      [id, name, location, description]
    );

    return success(res, { id }, 201, 'Company berhasil ditambahkan');
  })
);

router.put(
  '/:id',
  auth,
  validate(companySchema),
  asyncHandler(async (req, res) => {
    const { name, location } = req.body;
    const description = req.body.description ?? null;

    const { rows } = await db.query(
      `UPDATE companies
       SET name = $2,
           location = $3,
           description = $4,
           updated_at = now()
       WHERE id::text = $1
       RETURNING id`,
      [req.params.id, name, location, description]
    );

    if (rows.length === 0) {
      throw new HttpError(404, 'Company tidak ditemukan');
    }

    return success(
      res,
      { id: rows[0].id },
      200,
      'Company berhasil diperbarui'
    );
  })
);

router.delete(
  '/:id',
  auth,
  asyncHandler(async (req, res) => {
    const { rowCount } = await db.query(
      'DELETE FROM companies WHERE id::text = $1',
      [req.params.id]
    );

    if (rowCount === 0) {
      throw new HttpError(404, 'Company tidak ditemukan');
    }

    return success(res, {}, 200, 'Company berhasil dihapus');
  })
);

module.exports = router;
