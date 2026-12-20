const express = require('express');
const bcrypt = require('bcrypt');

const db = require('../db');
const asyncHandler = require('../middlewares/async-handler');
const validate = require('../middlewares/validate');
const { userSchema } = require('../schemas/user-schema');
const { success } = require('../utils/response');
const HttpError = require('../utils/http-error');
const newId = require('../utils/id');

const router = express.Router();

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
    const { rows } = await db.query(
      `SELECT id, name, email, role, created_at, updated_at
       FROM users
       WHERE id::text = $1`,
      [req.params.id]
    );

    if (rows.length === 0) {
      throw new HttpError(404, 'User tidak ditemukan');
    }

    return success(res, rows[0], 200, 'User ditemukan');
  })
);

module.exports = router;
