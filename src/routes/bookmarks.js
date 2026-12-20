const express = require('express');

const db = require('../db');
const asyncHandler = require('../middlewares/async-handler');
const auth = require('../middlewares/auth');
const { cacheService } = require('../services/cache-service');
const { success } = require('../utils/response');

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
  auth,
  asyncHandler(async (req, res) => {
    const cacheKey = `bookmarks:user:${req.userId}`;
    const cached = await readCache(cacheKey);

    if (cached !== null) {
      res.set('X-Data-Source', 'cache');
      return success(res, cached, 200, 'Daftar bookmark');
    }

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

    await cacheService.set(cacheKey, { bookmarks: rows }, CACHE_TTL);
    res.set('X-Data-Source', 'database');
    return success(res, { bookmarks: rows }, 200, 'Daftar bookmark');
  })
);

module.exports = router;
