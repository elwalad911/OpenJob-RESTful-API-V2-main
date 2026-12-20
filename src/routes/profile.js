const express = require('express');

const db = require('../db');
const asyncHandler = require('../middlewares/async-handler');
const auth = require('../middlewares/auth');
const { success } = require('../utils/response');
const HttpError = require('../utils/http-error');

const router = express.Router();

router.use(auth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { rows } = await db.query(
      `SELECT id, name, email, role, created_at, updated_at
       FROM users
       WHERE id::text = $1`,
      [req.userId]
    );

    if (rows.length === 0) {
      throw new HttpError(404, 'User tidak ditemukan');
    }

    return success(res, rows[0], 200, 'Profil user');
  })
);

router.get(
  '/applications',
  asyncHandler(async (req, res) => {
    const { rows } = await db.query(
      `SELECT a.id,
              a.user_id,
              a.job_id,
              a.status,
              a.created_at,
              a.updated_at,
              u.name AS user_name,
              u.email AS user_email,
              j.title AS job_title,
              j.job_type,
              j.location_type,
              j.company_id,
              j.category_id,
              c.name AS company_name,
              c.location AS company_location
       FROM applications a
       JOIN users u ON u.id = a.user_id
       JOIN jobs j ON j.id = a.job_id
       LEFT JOIN companies c ON c.id = j.company_id
       WHERE a.user_id::text = $1
       ORDER BY a.created_at ASC, a.id ASC`,
      [req.userId]
    );

    return success(res, { applications: rows }, 200, 'Daftar lamaran user');
  })
);

router.get(
  '/bookmarks',
  asyncHandler(async (req, res) => {
    const { rows } = await db.query(
      `SELECT b.*,
              j.title,
              j.description,
              j.job_type,
              j.experience_level,
              j.location_type,
              j.location_city,
              j.salary_min,
              j.salary_max,
              j.is_salary_visible,
              j.status,
              j.company_id,
              j.category_id,
              c.name AS company_name,
              cat.name AS category_name
       FROM bookmarks b
       JOIN jobs j ON j.id = b.job_id
       JOIN companies c ON c.id = j.company_id
       JOIN categories cat ON cat.id = j.category_id
       WHERE b.user_id::text = $1
       ORDER BY b.created_at ASC, b.id ASC`,
      [req.userId]
    );

    return success(res, { bookmarks: rows }, 200, 'Daftar bookmark user');
  })
);

module.exports = router;
