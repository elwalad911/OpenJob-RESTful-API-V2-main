const Joi = require('joi');

const userSchema = Joi.object({
  name: Joi.string().trim().min(1).max(255).required(),
  email: Joi.string().trim().email().max(320).required(),
  password: Joi.string().min(8).max(72).required(),
  role: Joi.string().trim().min(1).max(50).default('user'),
});

module.exports = { userSchema };
