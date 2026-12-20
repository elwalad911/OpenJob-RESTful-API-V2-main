const { createClient } = require('redis');

const DEFAULT_TTL_SECONDS = 3600;

/**
 * Cache service berbasis Redis (redis v6).
 *
 * Semua operasi dibungkus try/catch agar kegagalan Redis tidak mematikan API:
 * - set() mengembalikan false bila gagal.
 * - get() mengembalikan null (dianggap cache miss) bila gagal.
 * - del() mengembalikan 0 bila gagal.
 */
class CacheService {
  constructor() {
    const socketOptions = {
      host: process.env.REDIS_HOST || 'localhost',
      port: Number(process.env.REDIS_PORT) || 6379,
      // Batasi percobaan reconnect agar connect() tidak menggantung tanpa akhir.
      reconnectStrategy: (retries) => {
        if (retries > 1) {
          return new Error('Redis reconnect attempts exhausted');
        }
        return 200;
      },
    };

    const clientOptions = { socket: socketOptions };

    if (process.env.REDIS_PASSWORD) {
      clientOptions.password = process.env.REDIS_PASSWORD;
    }

    this.client = createClient(clientOptions);

    // Wajib: tanpa listener ini error koneksi akan menjadi unhandled error.
    this.client.on('error', (err) => {
      console.error('Redis Client Error:', err.message);
    });

    this.connecting = null;
    // Jeda singkat setelah kegagalan koneksi agar request tidak menumpuk
    // menunggu Redis yang sedang mati (API tetap dilayani dari database).
    this.reconnectBlockedUntil = 0;
  }

  /**
   * Membuka koneksi Redis sekali saja (singleton) dan aman dari race condition:
   * pemanggilan connect() bersamaan akan menunggu promise yang sama.
   */
  async connect() {
    if (this.client.isReady) {
      return this.client;
    }

    if (this.connecting) {
      await this.connecting;
      return this.client;
    }

    if (Date.now() < this.reconnectBlockedUntil) {
      return this.client;
    }

    if (this.client.isOpen) {
      return this.client;
    }

    this.connecting = this.client
      .connect()
      .catch((error) => {
        this.reconnectBlockedUntil = Date.now() + 3000;
        console.error('Redis connection failed:', error.message);
      })
      .finally(() => {
        this.connecting = null;
      });

    await this.connecting;

    return this.client;
  }

  /**
   * Menyimpan value sebagai string JSON dengan TTL (detik).
   * Opsi TTL mengikuti redis v6: { expiration: { type: 'EX', value } }.
   */
  async set(key, value, expirationInSeconds = DEFAULT_TTL_SECONDS) {
    try {
      await this.connect();

      if (!this.client.isReady) {
        return false;
      }

      const ttl = Number(expirationInSeconds) > 0
        ? Number(expirationInSeconds)
        : DEFAULT_TTL_SECONDS;

      await this.client.set(key, JSON.stringify(value), {
        expiration: { type: 'EX', value: ttl },
      });

      return true;
    } catch (error) {
      console.error('Redis SET error:', error.message);
      return false;
    }
  }

  /**
   * Mengambil string mentah dari Redis. Mengembalikan null bila cache miss
   * atau Redis sedang bermasalah.
   */
  async get(key) {
    try {
      await this.connect();

      if (!this.client.isReady) {
        return null;
      }

      const value = await this.client.get(key);

      return value ?? null;
    } catch (error) {
      console.error('Redis GET error:', error.message);
      return null;
    }
  }

  /**
   * Menghapus satu atau beberapa key sekaligus.
   */
  async del(...keys) {
    try {
      const flattened = keys.flat(Infinity).filter(Boolean);

      if (flattened.length === 0) {
        return 0;
      }

      await this.connect();

      if (!this.client.isReady) {
        return 0;
      }

      return await this.client.del(flattened);
    } catch (error) {
      console.error('Redis DEL error:', error.message);
      return 0;
    }
  }

  /**
   * Menutup koneksi Redis dengan rapi (untuk graceful shutdown).
   */
  async close() {
    try {
      if (this.client.isOpen) {
        await this.client.quit();
      }
    } catch (error) {
      console.error('Redis close error:', error.message);
      try {
        this.client.destroy();
      } catch (destroyError) {
        // Abaikan kegagalan saat pembersihan.
      }
    }
  }
}

const cacheService = new CacheService();

module.exports = {
  cacheService,
  close: () => cacheService.close(),
};
