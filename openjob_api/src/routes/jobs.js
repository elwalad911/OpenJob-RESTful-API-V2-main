const express = require('express');

const db = require('../db');
const asyncHandler = require('../middlewares/async-handler');
const auth = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const { cacheService } = require('../services/cache-service');
const { jobSchema } = require('../schemas/job-schema');
const { success } = require('../utils/response');
const HttpError = require('../utils/http-error');
const newId = require('../utils/id');

const router = express.Router();

const firstValue = (value) => (Array.isArray(value) ? value[0] : value);

const ensureRelationsExist = async (companyId, categoryId) => {
  const company = await db.query(
    'SELECT id FROM companies WHERE id::text = $1',
    [companyId]
  );

  if (company.rowCount === 0) {
    throw new HttpError(400, 'Company tidak ditemukan');
  }

  const category = await db.query(
    'SELECT id FROM categories WHERE id::text = $1',
    [categoryId]
  );

  if (category.rowCount === 0) {
    throw new HttpError(400, 'Category tidak ditemukan');
  }
};

const jobSelect = `
  SELECT j.id,
         j.company_id,
         j.category_id,
         j.title,
         j.description,
         j.job_type,
         j.experience_level,
         j.location_type,
         j.location_city,
         j.salary_min,
         j.salary_max,
         j.status,
         c.name AS company_name
  FROM jobs j
  JOIN companies c ON c.id = j.company_id
  JOIN categories cat ON cat.id = j.category_id
`;

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const title = firstValue(req.query.title);
    const companyName = firstValue(
      req.query['company-name'] ?? req.query.companyName
    );

    const conditions = [];
    const values = [];

    if (title) {
      values.push(`%${title}%`);
      conditions.push(`j.title ILIKE $${values.length}`);
    }

    if (companyName) {
      values.push(`%${companyName}%`);
      conditions.push(`c.name ILIKE $${values.length}`);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const { rows } = await db.query(
      `${jobSelect}
       ${whereClause}
       ORDER BY j.created_at ASC, j.id ASC`,
      values
    );

    return success(res, { jobs: rows }, 200, 'Daftar job');
  })
);

// Route statis wajib didaftarkan sebelum '/:id'. Cast ::text membuat ID
// tidak valid menghasilkan array kosong, bukan error 500.
router.get(
  '/company/:companyId',
  asyncHandler(async (req, res) => {
    const { rows } = await db.query(
      `${jobSelect}
       WHERE j.company_id::text = $1
       ORDER BY j.created_at ASC, j.id ASC`,
      [req.params.companyId]
    );

    return success(res, { jobs: rows }, 200, 'Daftar job perusahaan');
  })
);

router.get(
  '/category/:categoryId',
  asyncHandler(async (req, res) => {
    const { rows } = await db.query(
      `${jobSelect}
       WHERE j.category_id::text = $1
       ORDER BY j.created_at ASC, j.id ASC`,
      [req.params.categoryId]
    );

    return success(res, { jobs: rows }, 200, 'Daftar job kategori');
  })
);

router.post(
  '/:jobId/bookmark',
  auth,
  asyncHandler(async (req, res) => {
    const job = await db.query(
      'SELECT id FROM jobs WHERE id::text = $1',
      [req.params.jobId]
    );

    if (job.rowCount === 0) {
      throw new HttpError(404, 'Job tidak ditemukan');
    }

    const id = newId();

    await db.query(
      `INSERT INTO bookmarks (id, user_id, job_id)
       VALUES ($1, $2, $3)`,
      [id, req.userId, req.params.jobId]
    );

    await cacheService.del(`bookmarks:user:${req.userId}`);

    return success(res, { id }, 201, 'Bookmark berhasil ditambahkan');
  })
);

router.get(
  '/:jobId/bookmark/:id',
  auth,
  asyncHandler(async (req, res) => {
    const { rows } = await db.query(
      `SELECT b.*,
              j.title,
              j.company_id,
              j.category_id,
              c.name AS company_name
       FROM bookmarks b
       JOIN jobs j ON j.id = b.job_id
       JOIN companies c ON c.id = j.company_id
       WHERE b.id::text = $1
         AND b.user_id::text = $2
         AND b.job_id::text = $3`,
      [req.params.id, req.userId, req.params.jobId]
    );

    if (rows.length === 0) {
      throw new HttpError(404, 'Bookmark tidak ditemukan');
    }

    return success(res, rows[0], 200, 'Bookmark ditemukan');
  })
);

router.delete(
  '/:jobId/bookmark',
  auth,
  asyncHandler(async (req, res) => {
    const { rowCount } = await db.query(
      `DELETE FROM bookmarks
       WHERE user_id::text = $1 AND job_id::text = $2`,
      [req.userId, req.params.jobId]
    );

    if (rowCount === 0) {
      throw new HttpError(404, 'Bookmark tidak ditemukan');
    }

    await cacheService.del(`bookmarks:user:${req.userId}`);

    return success(res, {}, 200, 'Bookmark berhasil dihapus');
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const { rows } = await db.query(
      `${jobSelect}
       WHERE j.id::text = $1`,
      [req.params.id]
    );

    if (rows.length === 0) {
      throw new HttpError(404, 'Job tidak ditemukan');
    }

    return success(res, rows[0], 200, 'Job ditemukan');
  })
);

router.post(
  '/',
  auth,
  validate(jobSchema),
  asyncHandler(async (req, res) => {
    const {
      company_id,
      category_id,
      title,
      description,
      job_type,
      experience_level,
      location_type,
      location_city,
      salary_min,
      salary_max,
      status,
    } = req.body;

    const is_salary_visible = req.body.is_salary_visible ?? false;

    await ensureRelationsExist(company_id, category_id);

    const id = newId();

    await db.query(
      `INSERT INTO jobs (
         id, company_id, category_id, title, description,
         job_type, experience_level, location_type, location_city,
         salary_min, salary_max, is_salary_visible, status, owner_id
       )
       VALUES (
         $1, $2, $3, $4, $5,
         $6, $7, $8, $9,
         $10, $11, $12, $13, $14
       )`,
      [
        id,
        company_id,
        category_id,
        title,
        description,
        job_type,
        experience_level,
        location_type,
        location_city ?? null,
        salary_min ?? null,
        salary_max ?? null,
        is_salary_visible,
        status,
        req.userId,
      ]
    );

    return success(res, { id }, 201, 'Job berhasil ditambahkan');
  })
);

router.put(
  '/:id',
  auth,
  validate(jobSchema),
  asyncHandler(async (req, res) => {
    const {
      company_id,
      category_id,
      title,
      description,
      job_type,
      experience_level,
      location_type,
      location_city,
      salary_min,
      salary_max,
      status,
    } = req.body;

    const is_salary_visible = req.body.is_salary_visible ?? false;

    await ensureRelationsExist(company_id, category_id);

    const { rows } = await db.query(
      `UPDATE jobs
       SET company_id = $2,
           category_id = $3,
           title = $4,
           description = $5,
           job_type = $6,
           experience_level = $7,
           location_type = $8,
           location_city = $9,
           salary_min = $10,
           salary_max = $11,
           is_salary_visible = $12,
           status = $13,
           updated_at = now()
       WHERE id::text = $1
       RETURNING id`,
      [
        req.params.id,
        company_id,
        category_id,
        title,
        description,
        job_type,
        experience_level,
        location_type,
        location_city ?? null,
        salary_min ?? null,
        salary_max ?? null,
        is_salary_visible,
        status,
      ]
    );

    if (rows.length === 0) {
      throw new HttpError(404, 'Job tidak ditemukan');
    }

    return success(res, { id: rows[0].id }, 200, 'Job berhasil diperbarui');
  })
);

router.delete(
  '/:id',
  auth,
  asyncHandler(async (req, res) => {
    const { rowCount } = await db.query(
      'DELETE FROM jobs WHERE id::text = $1',
      [req.params.id]
    );

    if (rowCount === 0) {
      throw new HttpError(404, 'Job tidak ditemukan');
    }

    return success(res, {}, 200, 'Job berhasil dihapus');
  })
);

module.exports = router;
