const express = require('express');

const db = require('../db');
const asyncHandler = require('../middlewares/async-handler');
const auth = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const { cacheService } = require('../services/cache-service');
const { companySchema } = require('../schemas/company-schema');
const { success } = require('../utils/response');
const HttpError = require('../utils/http-error');
const newId = require('../utils/id');

const router = express.Router();

const CACHE_TTL = 3600;

const readCache = async (key) => {
  const raw = await cacheService.get(key);
  if (raw === null) {
    return null;
  }
  try {
    return JSON.parse(raw);
  } catch (error) {
    return null;
  }
};

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { rows } = await db.query(
      `SELECT id, name, location, description, created_at, updated_at
       FROM companies
       ORDER BY created_at ASC, id ASC`
    );

    return success(res, { companies: rows }, 200, 'Daftar company');
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const cacheKey = `company:${req.params.id}`;
    const cached = await readCache(cacheKey);

    if (cached !== null) {
      res.set('X-Data-Source', 'cache');
      return success(res, cached, 200, 'Company ditemukan');
    }

    const { rows } = await db.query(
      `SELECT id, name, location, description, created_at, updated_at
       FROM companies
       WHERE id::text = $1`,
      [req.params.id]
    );

    if (rows.length === 0) {
      throw new HttpError(404, 'Company tidak ditemukan');
    }

    await cacheService.set(cacheKey, rows[0], CACHE_TTL);
    res.set('X-Data-Source', 'database');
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

    await cacheService.del(`company:${id}`);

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

    await cacheService.del(`company:${req.params.id}`);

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

    await cacheService.del(`company:${req.params.id}`);

    return success(res, {}, 200, 'Company berhasil dihapus');
  })
);

module.exports = router;
