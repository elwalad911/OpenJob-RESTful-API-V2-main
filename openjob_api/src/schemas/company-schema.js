const Joi = require('joi');

const companySchema = Joi.object({
  name: Joi.string().trim().min(1).max(255).required(),
  location: Joi.string().trim().min(1).required(),
  description: Joi.string().trim().allow('', null).optional(),
});

module.exports = { companySchema };
