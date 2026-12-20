const Joi = require('joi');

const applicationSchema = Joi.object({
  user_id: Joi.string().uuid().required(),
  job_id: Joi.string().uuid().required(),
  status: Joi.string().valid('pending', 'accepted', 'rejected').default('pending'),
})
  .rename('userId', 'user_id')
  .rename('jobId', 'job_id');

const applicationUpdateSchema = Joi.object({
  status: Joi.string().valid('pending', 'accepted', 'rejected').required(),
});

module.exports = { applicationSchema, applicationUpdateSchema };
