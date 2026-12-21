require('dotenv').config({
  path: require('node:path').resolve(__dirname, '../.env'),
});

const express = require('express');

const routes = require('./routes');
const errorHandler = require('./middlewares/error');
const { success } = require('./utils/response');

const app = express();

app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

app.get('/', (req, res) =>
  success(
    res,
    { name: 'OpenJob RESTful API V1' },
    200,
    'OpenJob RESTful API V1 berjalan'
  )
);

app.use(routes);

app.use((req, res) =>
  res.status(404).json({
    status: 'failed',
    message: 'Resource tidak ditemukan',
  })
);

// Global error handler harus berada paling akhir.
app.use(errorHandler);

// Konfigurasi server diambil dari .env (tanpa nilai hardcoded).
const PORT = Number(process.env.PORT);
const HOST = process.env.HOST;

if (require.main === module) {
  if (!HOST || !Number.isInteger(PORT)) {
    throw new Error(
      'HOST dan PORT wajib didefinisikan pada file .env (lihat .env.example)'
    );
  }

  app.listen(PORT, HOST, () => {
    console.log(`OpenJob API berjalan di http://${HOST}:${PORT}`);
  });
}

module.exports = app;
