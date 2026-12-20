/**
 * Middleware validasi Joi.
 *
 * Contoh:
 *   router.post('/', validate(userSchema), handler)
 *
 * Jika validasi gagal, response:
 *   { status: 'failed', message: '...' } dengan status 400.
 */
module.exports = (schema, source = 'body') => (req, res, next) => {
  const { error, value } = schema.validate(req[source] ?? {}, {
    abortEarly: false,
    convert: false,
    stripUnknown: true,
  });

  if (error) {
    return res.status(400).json({
      status: 'failed',
      message: error.details.map((detail) => detail.message).join('; '),
    });
  }

  req[source] = value;
  return next();
};
