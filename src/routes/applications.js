const express = require('express');

const db = require('../db');
const asyncHandler = require('../middlewares/async-handler');
const auth = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const { cacheService } = require('../services/cache-service');
const { publishApplicationCreated } = require('../services/rabbitmq-service');
const {
  applicationSchema,
  applicationUpdateSchema,
} = require('../schemas/application-schema');
const { success } = require('../utils/response');
const HttpError = require('../utils/http-error');
const newId = require('../utils/id');

const router = express.Router();

router.use(auth);

const CACHE_TTL = 3600;

const firstValue = (value) => (Array.isArray(value) ? value[0] : value);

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

const applicationSelect = `
  SELECT a.id,
         a.user_id,
         a.job_id,
         a.status,
         a.created_at,
         a.updated_at,
         u.name AS user_name,
         u.email AS user_email,
         j.title AS job_title,
         j.job_type,
         j.company_id,
         j.category_id,
         c.name AS company_name
  FROM applications a
  JOIN users u ON u.id = a.user_id
  JOIN jobs j ON j.id = a.job_id
  LEFT JOIN companies c ON c.id = j.company_id
`;

router.post(
  '/',
  validate(applicationSchema),
  asyncHandler(async (req, res) => {
    const { user_id, job_id } = req.body;
    const status = req.body.status || 'pending';

    if (user_id !== req.userId) {
      throw new HttpError(403, 'Tidak berhak membuat lamaran untuk user lain');
    }

    const job = await db.query(
      'SELECT id FROM jobs WHERE id::text = $1',
      [job_id]
    );

    if (job.rowCount === 0) {
      throw new HttpError(400, 'Job tidak ditemukan');
    }

    const id = newId();

    const { rows } = await db.query(
      `INSERT INTO applications (id, user_id, job_id, status)
       VALUES ($1, $2, $3, $4)
       RETURNING id, user_id, job_id, status, created_at, updated_at`,
      [id, user_id, job_id, status]
    );

    await cacheService.del(
      `applications:user:${user_id}`,
      `applications:job:${job_id}`
    );

    // Kirim event ke RabbitMQ hanya setelah INSERT & invalidasi cache sukses.
    // Kegagalan RabbitMQ tidak mengubah response 201 (graceful di service).
    await publishApplicationCreated(rows[0].id);

    return success(res, rows[0], 201, 'Lamaran berhasil dikirim');
  })
);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    // Cast ::text agar ID tidak valid menghasilkan array kosong, bukan error 500.
    const userId = firstValue(req.query.userId ?? req.query.user_id);
    const jobId = firstValue(req.query.jobId ?? req.query.job_id);

    const conditions = [];
    const values = [];

    if (userId) {
      values.push(userId);
      conditions.push(`a.user_id::text = $${values.length}`);
    }

    if (jobId) {
      values.push(jobId);
      conditions.push(`a.job_id::text = $${values.length}`);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const { rows } = await db.query(
      `${applicationSelect}
       ${whereClause}
       ORDER BY a.created_at ASC, a.id ASC`,
      values
    );

    return success(res, { applications: rows }, 200, 'Daftar lamaran');
  })
);

router.get(
  '/user/:userId',
  asyncHandler(async (req, res) => {
    const cacheKey = `applications:user:${req.params.userId}`;
    const cached = await readCache(cacheKey);

    if (cached !== null) {
      res.set('X-Data-Source', 'cache');
      return success(res, cached, 200, 'Daftar lamaran user');
    }

    const { rows } = await db.query(
      `${applicationSelect}
       WHERE a.user_id::text = $1
       ORDER BY a.created_at ASC, a.id ASC`,
      [req.params.userId]
    );

    await cacheService.set(cacheKey, { applications: rows }, CACHE_TTL);
    res.set('X-Data-Source', 'database');
    return success(res, { applications: rows }, 200, 'Daftar lamaran user');
  })
);

router.get(
  '/job/:jobId',
  asyncHandler(async (req, res) => {
    const cacheKey = `applications:job:${req.params.jobId}`;
    const cached = await readCache(cacheKey);

    if (cached !== null) {
      res.set('X-Data-Source', 'cache');
      return success(res, cached, 200, 'Daftar lamaran job');
    }

    const { rows } = await db.query(
      `${applicationSelect}
       WHERE a.job_id::text = $1
       ORDER BY a.created_at ASC, a.id ASC`,
      [req.params.jobId]
    );

    await cacheService.set(cacheKey, { applications: rows }, CACHE_TTL);
    res.set('X-Data-Source', 'database');
    return success(res, { applications: rows }, 200, 'Daftar lamaran job');
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const cacheKey = `application:${req.params.id}`;
    const cached = await readCache(cacheKey);

    if (cached !== null) {
      res.set('X-Data-Source', 'cache');
      return success(res, cached, 200, 'Lamaran ditemukan');
    }

    const { rows } = await db.query(
      `${applicationSelect}
       WHERE a.id::text = $1`,
      [req.params.id]
    );

    if (rows.length === 0) {
      throw new HttpError(404, 'Lamaran tidak ditemukan');
    }

    await cacheService.set(cacheKey, rows[0], CACHE_TTL);
    res.set('X-Data-Source', 'database');
    return success(res, rows[0], 200, 'Lamaran ditemukan');
  })
);

router.put(
  '/:id',
  validate(applicationUpdateSchema),
  asyncHandler(async (req, res) => {
    const application = await db.query(
      'SELECT id, user_id, job_id FROM applications WHERE id::text = $1',
      [req.params.id]
    );

    if (application.rowCount === 0) {
      throw new HttpError(404, 'Lamaran tidak ditemukan');
    }

    const existing = application.rows[0];

    if (existing.user_id !== req.userId) {
      throw new HttpError(403, 'Lamaran bukan milik Anda');
    }

    await db.query(
      `UPDATE applications
       SET status = $2, updated_at = now()
       WHERE id::text = $1 AND user_id::text = $3`,
      [req.params.id, req.body.status, req.userId]
    );

    await cacheService.del(
      `application:${req.params.id}`,
      `applications:user:${existing.user_id}`,
      `applications:job:${existing.job_id}`
    );

    return success(res, {}, 200, 'Status lamaran berhasil diperbarui');
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const application = await db.query(
      'SELECT id, user_id, job_id FROM applications WHERE id::text = $1',
      [req.params.id]
    );

    if (application.rowCount === 0) {
      throw new HttpError(404, 'Lamaran tidak ditemukan');
    }

    const existing = application.rows[0];

    if (existing.user_id !== req.userId) {
      throw new HttpError(403, 'Lamaran bukan milik Anda');
    }

    await db.query(
      'DELETE FROM applications WHERE id::text = $1 AND user_id::text = $2',
      [req.params.id, req.userId]
    );

    await cacheService.del(
      `application:${req.params.id}`,
      `applications:user:${existing.user_id}`,
      `applications:job:${existing.job_id}`
    );

    return success(res, {}, 200, 'Lamaran berhasil dihapus');
  })
);

module.exports = router;
