const amqp = require('amqplib');

const APPLICATION_QUEUE = 'application:notifications';

const CONNECT_TIMEOUT_MS = 2000;
const FAILURE_COOLDOWN_MS = 3000;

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

const withTimeout = (promise, ms, message) => {
  let timer;
  const timeout = new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
    if (typeof timer.unref === 'function') {
      timer.unref();
    }
  });

  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
};

// State koneksi singleton yang bisa dipakai ulang (reusable).
let connection = null;
let channel = null;
let connecting = null;
let blockedUntil = 0;

const resetState = () => {
  connection = null;
  channel = null;
};

const attachConnectionHandlers = (conn) => {
  conn.on('error', (error) => {
    console.error('RabbitMQ connection error:', error.message);
  });

  conn.on('close', () => {
    console.error('RabbitMQ connection closed');
    if (connection === conn) {
      resetState();
    }
  });
};

const attachChannelHandlers = (ch) => {
  ch.on('error', (error) => {
    console.error('RabbitMQ channel error:', error.message);
  });

  ch.on('close', () => {
    console.error('RabbitMQ channel closed');
    if (channel === ch) {
      channel = null;
    }
  });
};

const openChannel = async () => {
  let conn = null;

  try {
    conn = await withTimeout(
      amqp.connect(buildAmqpUrl(), { timeout: CONNECT_TIMEOUT_MS }),
      CONNECT_TIMEOUT_MS + 500,
      'RabbitMQ connection timeout'
    );

    attachConnectionHandlers(conn);

    const ch = await withTimeout(
      conn.createChannel(),
      CONNECT_TIMEOUT_MS,
      'RabbitMQ channel timeout'
    );

    attachChannelHandlers(ch);

    await withTimeout(
      ch.assertQueue(APPLICATION_QUEUE, { durable: true }),
      CONNECT_TIMEOUT_MS,
      'RabbitMQ assertQueue timeout'
    );

    connection = conn;
    channel = ch;

    return ch;
  } catch (error) {
    if (conn && typeof conn.close === 'function') {
      Promise.resolve()
        .then(() => conn.close())
        .catch(() => {});
    }
    throw error;
  }
};

const getChannel = async () => {
  if (channel) {
    return channel;
  }

  if (connecting) {
    return connecting;
  }

  if (Date.now() < blockedUntil) {
    return null;
  }

  connecting = openChannel()
    .catch((error) => {
      blockedUntil = Date.now() + FAILURE_COOLDOWN_MS;
      resetState();
      console.error('RabbitMQ connection failed:', error.message);
      return null;
    })
    .finally(() => {
      connecting = null;
    });

  return connecting;
};

/**
 * Mengirim event "application created" ke RabbitMQ.
 * Payload WAJIB hanya berisi application_id.
 * Tidak pernah melempar error agar alur HTTP tidak terganggu.
 */
const publishApplicationCreated = async (applicationId) => {
  try {
    const ch = await getChannel();

    if (!ch) {
      console.error('RabbitMQ publish skipped: channel tidak tersedia');
      return false;
    }

    const payload = JSON.stringify({ application_id: applicationId });

    const sent = ch.sendToQueue(APPLICATION_QUEUE, Buffer.from(payload), {
      persistent: true,
    });

    if (!sent) {
      console.error(
        'RabbitMQ publish buffered (backpressure) untuk application_id:',
        applicationId
      );
    }

    return true;
  } catch (error) {
    console.error('RabbitMQ publish error:', error.message);
    return false;
  }
};

/**
 * Menutup channel & connection dengan bersih (graceful shutdown).
 */
const close = async () => {
  const currentChannel = channel;
  const currentConnection = connection;

  channel = null;
  connection = null;

  if (currentChannel) {
    try {
      await currentChannel.close();
    } catch (error) {
      console.error('RabbitMQ channel close error:', error.message);
    }
  }

  if (currentConnection) {
    try {
      await currentConnection.close();
    } catch (error) {
      console.error('RabbitMQ connection close error:', error.message);
    }
  }
};

module.exports = {
  APPLICATION_QUEUE,
  buildAmqpUrl,
  publishApplicationCreated,
  close,
};
