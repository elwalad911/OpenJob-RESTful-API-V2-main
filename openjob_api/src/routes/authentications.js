const express = require('express');
const bcrypt = require('bcrypt');

const db = require('../db');
const asyncHandler = require('../middlewares/async-handler');
const auth = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const {
  loginSchema,
  refreshTokenSchema,
} = require('../schemas/authentication-schema');
const {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} = require('../utils/token');
const { success } = require('../utils/response');
const HttpError = require('../utils/http-error');
const newId = require('../utils/id');

const router = express.Router();

const verifyRefreshOrThrow = (refreshToken) => {
  try {
    return verifyRefreshToken(refreshToken);
  } catch (error) {
    throw new HttpError(400, 'Refresh token tidak valid');
  }
};

router.post(
  '/',
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const email = req.body.email.toLowerCase();
    const { password } = req.body;

    const { rows } = await db.query(
      `SELECT id, name, email, password, role
       FROM users
       WHERE lower(email) = $1`,
      [email]
    );

    const user = rows[0];

    if (!user || !(await bcrypt.compare(password, user.password))) {
      throw new HttpError(401, 'Email atau password salah');
    }

    const payload = {
      id: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);

    await db.query(
      `INSERT INTO authentications (id, token, user_id)
       VALUES ($1, $2, $3)`,
      [newId(), refreshToken, user.id]
    );

    return success(
      res,
      { accessToken, refreshToken },
      200,
      'Autentikasi berhasil'
    );
  })
);

router.put(
  '/',
  validate(refreshTokenSchema),
  asyncHandler(async (req, res) => {
    const { refreshToken } = req.body;
    const payload = verifyRefreshOrThrow(refreshToken);

    const { rowCount } = await db.query(
      `SELECT id
       FROM authentications
       WHERE token = $1 AND user_id::text = $2`,
      [refreshToken, payload.id]
    );

    if (rowCount === 0) {
      throw new HttpError(400, 'Refresh token tidak terdaftar');
    }

    const accessToken = signAccessToken({
      id: payload.id,
      email: payload.email,
      role: payload.role,
    });

    return success(
      res,
      { accessToken },
      200,
      'Access token berhasil diperbarui'
    );
  })
);

router.delete(
  '/',
  auth,
  validate(refreshTokenSchema),
  asyncHandler(async (req, res) => {
    const { refreshToken } = req.body;
    verifyRefreshOrThrow(refreshToken);

    const { rowCount } = await db.query(
      'DELETE FROM authentications WHERE token = $1',
      [refreshToken]
    );

    if (rowCount === 0) {
      throw new HttpError(400, 'Refresh token tidak terdaftar');
    }

    return success(res, {}, 200, 'Refresh token berhasil dihapus');
  })
);

module.exports = router;
