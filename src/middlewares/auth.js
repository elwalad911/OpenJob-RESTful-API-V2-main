const jwt = require('jsonwebtoken');

/**
 * Middleware autentikasi Bearer Token.
 * Payload hasil decode disimpan pada req.user (dan req.userId).
 */
module.exports = (req, res, next) => {
  const authorization = req.headers.authorization;

  if (!authorization) {
    return res.status(401).json({
      status: 'failed',
      message: 'Authorization header tidak ditemukan',
    });
  }

  const match = authorization.match(/^Bearer\s+(.+)$/i);

  if (!match) {
    return res.status(401).json({
      status: 'failed',
      message: 'Format Authorization header tidak valid',
    });
  }

  try {
    const payload = jwt.verify(match[1], process.env.ACCESS_TOKEN_KEY);
    req.user = payload;
    req.userId = payload.id;
    return next();
  } catch (error) {
    return res.status(401).json({
      status: 'failed',
      message: 'Access token tidak valid',
    });
  }
};
