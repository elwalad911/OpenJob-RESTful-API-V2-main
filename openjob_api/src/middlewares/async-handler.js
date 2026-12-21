/**
 * Membungkus async route handler agar error otomatis diteruskan
 * ke global error handler Express.
 */
module.exports = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);
