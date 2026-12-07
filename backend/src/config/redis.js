const Redis = require('ioredis');
const env = require('./env');
const logger = require('./logger');

/**
 * In-memory TTL fallback store used automatically when Redis is disabled
 * or unreachable in local development environments.
 */
class MemoryCacheFallback {
  constructor() {
    this.store = new Map();
    this.cleanupTimer = setInterval(() => this.pruneExpired(), 30000);
    if (this.cleanupTimer.unref) {
      this.cleanupTimer.unref();
    }
  }

  pruneExpired() {
    const now = Date.now();
    for (const [key, entry] of this.store.entries()) {
      if (entry.expiresAt && entry.expiresAt <= now) {
        this.store.delete(key);
      }
    }
  }

  async get(key) {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (entry.expiresAt && entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return null;
    }
    return entry.value;
  }

  async set(key, value, ttlSeconds) {
    const expiresAt = ttlSeconds > 0 ? Date.now() + ttlSeconds * 1000 : null;
    this.store.set(key, { value, expiresAt });
    return 'OK';
  }

  async ttl(key) {
    const entry = this.store.get(key);
    if (!entry) return -2;
    if (!entry.expiresAt) return -1;
    const remaining = Math.ceil((entry.expiresAt - Date.now()) / 1000);
    if (remaining <= 0) {
      this.store.delete(key);
      return -2;
    }
    return remaining;
  }

  async del(...keys) {
    let removed = 0;
    for (const key of keys) {
      if (this.store.delete(key)) removed += 1;
    }
    return removed;
  }

  async keys(pattern) {
    this.pruneExpired();
    const regexStr = '^' + pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$';
    const regex = new RegExp(regexStr);
    return Array.from(this.store.keys()).filter((k) => regex.test(k));
  }

  async flushdb() {
    this.store.clear();
    return 'OK';
  }
}

class CacheManager {
  constructor() {
    this.fallback = new MemoryCacheFallback();
    this.redisClient = null;
    this.usingRedis = false;
    this.initialized = false;
  }

  async init() {
    if (this.initialized) return;
    this.initialized = true;

    if (!env.redis.enabled) {
      logger.info('Redis disabled via REDIS_ENABLED=false; using local in-memory TTL cache fallback');
      return;
    }

    const client = new Redis({
      host: env.redis.host,
      port: env.redis.port,
      password: env.redis.password || undefined,
      db: env.redis.db,
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      connectTimeout: 2000,
      retryStrategy: () => null,
    });

    client.on('error', () => {
      if (this.usingRedis) {
        logger.warn('Redis connection interrupted; falling back to in-memory TTL cache');
        this.usingRedis = false;
      }
    });

    try {
      await client.connect();
      await client.ping();
      this.redisClient = client;
      this.usingRedis = true;
      logger.info(`Redis cache connected at ${env.redis.host}:${env.redis.port}`);
    } catch (err) {
      logger.warn(
        `Redis unavailable at ${env.redis.host}:${env.redis.port} (${err.message}); using in-memory TTL cache fallback`
      );
      try {
        client.disconnect();
      } catch (_) {
        // ignore disconnect errors
      }
      this.usingRedis = false;
    }
  }

  getMode() {
    return this.usingRedis ? 'redis' : 'memory-fallback';
  }

  async getWithTtl(key) {
    try {
      if (this.usingRedis && this.redisClient) {
        const [raw, ttl] = await Promise.all([this.redisClient.get(key), this.redisClient.ttl(key)]);
        if (raw === null) return { hit: false, value: null, ttl: 0 };
        return { hit: true, value: JSON.parse(raw), ttl: Math.max(0, ttl) };
      }
    } catch (err) {
      logger.warn('Redis get failed; falling back to memory store', { error: err.message });
      this.usingRedis = false;
    }

    const raw = await this.fallback.get(key);
    if (raw === null) return { hit: false, value: null, ttl: 0 };
    const ttl = await this.fallback.ttl(key);
    return { hit: true, value: JSON.parse(raw), ttl: Math.max(0, ttl) };
  }

  async set(key, value, ttlSeconds = 300) {
    const serialized = JSON.stringify(value);
    try {
      if (this.usingRedis && this.redisClient) {
        await this.redisClient.set(key, serialized, 'EX', ttlSeconds);
        return;
      }
    } catch (err) {
      logger.warn('Redis set failed; falling back to memory store', { error: err.message });
      this.usingRedis = false;
    }
    await this.fallback.set(key, serialized, ttlSeconds);
  }

  async del(key) {
    try {
      if (this.usingRedis && this.redisClient) {
        await this.redisClient.del(key);
      }
    } catch (err) {
      logger.warn('Redis del failed', { error: err.message });
    }
    await this.fallback.del(key);
  }

  async delByPattern(pattern) {
    try {
      if (this.usingRedis && this.redisClient) {
        const matched = await this.redisClient.keys(pattern);
        if (matched.length > 0) {
          await this.redisClient.del(...matched);
        }
      }
    } catch (err) {
      logger.warn('Redis pattern invalidation failed', { error: err.message });
    }
    const localMatched = await this.fallback.keys(pattern);
    if (localMatched.length > 0) {
      await this.fallback.del(...localMatched);
    }
  }

  async flushAll() {
    try {
      if (this.usingRedis && this.redisClient) {
        await this.redisClient.flushdb();
      }
    } catch (err) {
      logger.warn('Redis flush failed', { error: err.message });
    }
    await this.fallback.flushdb();
  }

  async shutdown() {
    if (this.redisClient) {
      try {
        await this.redisClient.quit();
      } catch (_) {
        this.redisClient.disconnect();
      }
    }
  }
}

const cacheManager = new CacheManager();

module.exports = cacheManager;
