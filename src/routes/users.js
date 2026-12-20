const express = require('express');
const bcrypt = require('bcrypt');

const db = require('../db');
const asyncHandler = require('../middlewares/async-handler');
const auth = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const { cacheService } = require('../services/cache-service');
const { userSchema, updateUserSchema } = require('../schemas/user-schema');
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

router.post(
  '/',
  validate(userSchema),
  asyncHandler(async (req, res) => {
    const { name, password } = req.body;
    const email = req.body.email.toLowerCase();
    const role = req.body.role || 'user';

    const existingUser = await db.query(
      'SELECT id FROM users WHERE lower(email) = $1',
      [email]
    );

    if (existingUser.rowCount > 0) {
      throw new HttpError(400, 'Email sudah digunakan');
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const id = newId();

    await db.query(
      `INSERT INTO users (id, name, email, password, role)
       VALUES ($1, $2, $3, $4, $5)`,
      [id, name, email, hashedPassword, role]
    );

    return success(res, { id }, 201, 'User berhasil ditambahkan');
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const cacheKey = `user:${req.params.id}`;
    const cached = await readCache(cacheKey);

    if (cached !== null) {
      res.set('X-Data-Source', 'cache');
      return success(res, cached, 200, 'User ditemukan');
    }

    const { rows } = await db.query(
      `SELECT id, name, email, role, created_at, updated_at
       FROM users
       WHERE id::text = $1`,
      [req.params.id]
    );

    if (rows.length === 0) {
      throw new HttpError(404, 'User tidak ditemukan');
    }

    await cacheService.set(cacheKey, rows[0], CACHE_TTL);
    res.set('X-Data-Source', 'database');
    return success(res, rows[0], 200, 'User ditemukan');
  })
);

router.put(
  '/:id',
  auth,
  validate(updateUserSchema),
  asyncHandler(async (req, res) => {
    const { rows: existing } = await db.query(
      'SELECT id FROM users WHERE id::text = $1',
      [req.params.id]
    );

    if (existing.length === 0) {
      throw new HttpError(404, 'User tidak ditemukan');
    }

    if (existing[0].id !== req.userId) {
      throw new HttpError(403, 'Tidak berhak memperbarui user lain');
    }

    const fields = [];
    const values = [];

    if (req.body.name !== undefined) {
      values.push(req.body.name);
      fields.push(`name = $${values.length}`);
    }

    if (req.body.email !== undefined) {
      const email = req.body.email.toLowerCase();

      const emailOwner = await db.query(
        'SELECT id FROM users WHERE lower(email) = $1 AND id::text <> $2',
        [email, req.params.id]
      );

      if (emailOwner.rowCount > 0) {
        throw new HttpError(400, 'Email sudah digunakan');
      }

      values.push(email);
      fields.push(`email = $${values.length}`);
    }

    fields.push('updated_at = NOW()');
    values.push(req.params.id);

    const { rows } = await db.query(
      `UPDATE users
       SET ${fields.join(', ')}
       WHERE id::text = $${values.length}
       RETURNING id, name, email, role, created_at, updated_at`,
      values
    );

    await cacheService.del(`user:${req.params.id}`);

    return success(res, rows[0], 200, 'User berhasil diperbarui');
  })
);

module.exports = router;
