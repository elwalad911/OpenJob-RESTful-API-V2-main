const { randomUUID } = require('node:crypto');
const jwt = require('jsonwebtoken');

const ACCESS_TOKEN_EXPIRES_IN = '3h';
const REFRESH_TOKEN_EXPIRES_IN = '7d';

const signAccessToken = (payload) =>
  jwt.sign(payload, process.env.ACCESS_TOKEN_KEY, {
    expiresIn: ACCESS_TOKEN_EXPIRES_IN,
    jwtid: randomUUID(),
  });

const signRefreshToken = (payload) =>
  jwt.sign(payload, process.env.REFRESH_TOKEN_KEY, {
    expiresIn: REFRESH_TOKEN_EXPIRES_IN,
    jwtid: randomUUID(),
  });

const verifyRefreshToken = (token) =>
  jwt.verify(token, process.env.REFRESH_TOKEN_KEY);

module.exports = {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
};
