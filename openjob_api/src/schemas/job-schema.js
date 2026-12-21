const Joi = require('joi');

/**
 * Payload job mengikuti kontrak OpenJob V1 (snake_case).
 * Alias camelCase juga diterima agar lebih ramah digunakan dari Postman.
 */
const jobSchema = Joi.object({
  company_id: Joi.string().uuid().required(),
  category_id: Joi.string().uuid().required(),
  title: Joi.string().trim().min(1).max(255).required(),
  description: Joi.string().trim().min(1).required(),
  job_type: Joi.string().trim().min(1).max(100).required(),
  experience_level: Joi.string().trim().min(1).max(100).required(),
  location_type: Joi.string().trim().min(1).max(100).required(),
  location_city: Joi.string().trim().min(1).max(255).allow('', null).optional(),
  salary_min: Joi.number().min(0).max(100000000000000).allow(null).optional(),
  salary_max: Joi.number().min(0).max(100000000000000).allow(null).optional(),
  is_salary_visible: Joi.boolean().default(false),
  status: Joi.string().valid('open', 'close').required(),
})
  .rename('companyId', 'company_id')
  .rename('categoryId', 'category_id')
  .rename('jobType', 'job_type')
  .rename('experienceLevel', 'experience_level')
  .rename('locationType', 'location_type')
  .rename('locationCity', 'location_city')
  .rename('salaryMin', 'salary_min')
  .rename('salaryMax', 'salary_max')
  .rename('isSalaryVisible', 'is_salary_visible');

module.exports = { jobSchema };
