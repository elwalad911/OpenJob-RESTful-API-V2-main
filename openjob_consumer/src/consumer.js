require('dotenv').config();

const amqp = require('amqplib');

const db = require('./db');
const { sendApplicationNotification } = require('./services/mail-service');

const APPLICATION_QUEUE = 'application:notifications';

/**
 * Membangun URL AMQP dari environment variables.
 * Prioritas: RABBITMQ_HOST (disusun dari HOST/PORT/USER/PASSWORD),
 * fallback ke AMQP_URL atau amqp://localhost:5672.
 */
const buildAmqpUrl = () => {
  if (process.env.RABBITMQ_HOST) {
    const host = process.env.RABBITMQ_HOST;
    const port = process.env.RABBITMQ_PORT || '5672';
    const user = encodeURIComponent(process.env.RABBITMQ_USER || 'guest');
    const password = encodeURIComponent(process.env.RABBITMQ_PASSWORD || 'guest');
    return `amqp://${user}:${password}@${host}:${port}`;
  }

  return process.env.AMQP_URL || 'amqp://localhost:5672';
};

const APPLICATION_QUERY = `
  SELECT
    a.id AS application_id,
    a.created_at AS applied_at,
    j.title AS job_title,
    applicant.name AS applicant_name,
    applicant.email AS applicant_email,
    owner.name AS owner_name,
    owner.email AS owner_email
  FROM applications a
  JOIN users applicant ON applicant.id = a.user_id
  JOIN jobs j ON j.id = a.job_id
  JOIN users owner ON owner.id = j.owner_id
  WHERE a.id::text = $1
`;

let activeConnection = null;
let activeChannel = null;

/**
 * Memproses satu pesan dari queue APPLICATION_QUEUE.
 * Pesan selalu di-ack/nack agar tidak terjadi infinite requeue.
 */
const handleMessage = async (channel, msg) => {
  if (!msg) {
    return;
  }

  let payload;

  try {
    payload = JSON.parse(msg.content.toString());
  } catch (error) {
    console.error('Consumer: payload bukan JSON yang valid:', error.message);
    channel.ack(msg);
    return;
  }

  const applicationId = payload && payload.application_id;

  if (!applicationId || typeof applicationId !== 'string') {
    console.error('Consumer: payload tidak memiliki application_id');
    channel.ack(msg);
    return;
  }

  try {
    const { rows } = await db.query(APPLICATION_QUERY, [applicationId]);
    const row = rows[0];

    if (!row || !row.owner_email) {
      console.warn(
        `Consumer: data lamaran atau pemilik tidak ditemukan untuk application_id=${applicationId}`
      );
      channel.ack(msg);
      return;
    }

    await sendApplicationNotification({
      to: row.owner_email,
      ownerName: row.owner_name,
      jobTitle: row.job_title,
      applicantName: row.applicant_name,
      applicantEmail: row.applicant_email,
      appliedAt: row.applied_at,
    });

    console.log(
      `Consumer: email notifikasi terkirim ke ${row.owner_email} untuk application_id=${applicationId}`
    );
    channel.ack(msg);
  } catch (error) {
    console.error(
      `Consumer: gagal memproses application_id=${applicationId}:`,
      error.message
    );
    channel.nack(msg, false, false);
  }
};

const start = async () => {
  const connection = await amqp.connect(buildAmqpUrl(), { timeout: 5000 });

  connection.on('error', (error) => {
    console.error('Consumer RabbitMQ connection error:', error.message);
  });
  connection.on('close', () => {
    console.error('Consumer RabbitMQ connection closed');
  });

  const channel = await connection.createChannel();

  channel.on('error', (error) => {
    console.error('Consumer RabbitMQ channel error:', error.message);
  });
  channel.on('close', () => {
    console.error('Consumer RabbitMQ channel closed');
  });

  await channel.assertQueue(APPLICATION_QUEUE, { durable: true });
  await channel.prefetch(1);

  await channel.consume(
    APPLICATION_QUEUE,
    (msg) => {
      if (msg === null) {
        return;
      }

      handleMessage(channel, msg).catch((error) => {
        console.error('Consumer: error tak terduga:', error.message);
        try {
          channel.nack(msg, false, false);
        } catch (nackError) {
          console.error('Consumer: gagal nack pesan:', nackError.message);
        }
      });
    },
    { noAck: false }
  );

  activeConnection = connection;
  activeChannel = channel;

  console.log(`Consumer menunggu pesan pada queue ${APPLICATION_QUEUE}`);
};

const shutdown = async (signal) => {
  console.log(`Menerima ${signal}, menutup consumer...`);

  try {
    if (activeChannel) {
      await activeChannel.close();
    }
  } catch (error) {
    console.error('Consumer: gagal menutup channel:', error.message);
  }

  try {
    if (activeConnection) {
      await activeConnection.close();
    }
  } catch (error) {
    console.error('Consumer: gagal menutup connection:', error.message);
  }

  try {
    await db.pool.end();
  } catch (error) {
    console.error('Consumer: gagal menutup DB pool:', error.message);
  }

  process.exit(0);
};

if (require.main === module) {
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  start().catch((error) => {
    console.error('Consumer gagal berjalan:', error.message);
    process.exit(1);
  });
}

module.exports = {
  handleMessage,
  start,
  shutdown,
  APPLICATION_QUERY,
  APPLICATION_QUEUE,
  buildAmqpUrl,
};
