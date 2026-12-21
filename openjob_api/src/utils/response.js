/**
 * Mengirim response sukses dengan format:
 * { status: 'success', message: '...', data: { ... } }
 */
const success = (res, data = {}, statusCode = 200, message = 'Operasi berhasil') =>
  res.status(statusCode).json({
    status: 'success',
    message,
    data,
  });

module.exports = { success };
