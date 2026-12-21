/**
 * Global error handler.
 * Semua error dikembalikan dengan format:
 * { status: 'failed', message: '...' }
 */
module.exports = (error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  let statusCode = error.statusCode || 500;
  let message = error.message || 'Terjadi kesalahan pada server';

  // Body JSON tidak valid
  if (error.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Body JSON tidak valid';
  } else if (error.type === 'entity.too.large') {
    statusCode = 413;
    message = 'Body request terlalu besar';
  } else if (error.code === '23505') {
    // unique_violation
    statusCode = 400;
    message = 'Data sudah terdaftar';
  } else if (['23503', '23001'].includes(error.code)) {
    // foreign_key_violation / restrict_violation
    statusCode = 400;
    message = 'Referensi tidak valid atau data masih digunakan';
  } else if (['23514', '23502', '22003', '22001', '22P02'].includes(error.code)) {
    // check_violation / not_null_violation / value too large / string too long / invalid text representation
    statusCode = 400;
    message = 'Data tidak valid';
  }

  if (statusCode >= 500) {
    console.error('Unexpected server error:', error);
    message = 'Terjadi kesalahan pada server';
  }

  return res.status(statusCode).json({
    status: 'failed',
    message,
  });
};
