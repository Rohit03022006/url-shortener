const { Redis } = require("@upstash/redis");

class CacheService {
  constructor() {
    try {
      this.redis = new Redis({
        url: process.env.REDIS_URL,
        token: process.env.REDIS_TOKEN,
      });
      console.log("Cache service initialized (Upstash Redis)");
    } catch (error) {
      console.warn(
        "Redis not available, running without cache:",
        error.message
      );
      this.redis = null;
    }
  }

  async get(key) {
    if (!this.redis) return null;
    try {
      return await this.redis.get(key);
    } catch (error) {
      console.error("Cache get error:", error.message);
      return null;
    }
  }

  async setex(key, ttl, value) {
    if (!this.redis) return null;
    try {
      return await this.redis.set(key, value, { ex: ttl });
    } catch (error) {
      console.error("Cache setex error:", error.message);
      return null;
    }
  }

  async del(key) {
    if (!this.redis) return null;
    try {
      return await this.redis.del(key);
    } catch (error) {
      console.error("Cache del error:", error.message);
      return null;
    }
  }

  async incr(key) {
    if (!this.redis) return null;
    try {
      return await this.redis.incr(key);
    } catch (error) {
      console.error("Cache incr error:", error.message);
      return null;
    }
  }

  async exists(key) {
    if (!this.redis) return 0;
    try {
      return await this.redis.exists(key);
    } catch (error) {
      console.error("Cache exists error:", error.message);
      return 0;
    }
  }

  async setShortUrlMapping(shortCode, longUrl, ttl = 86400) {
    const key = `short:${shortCode}`;
    return await this.setex(key, ttl, longUrl);
  }

  async getShortUrlMapping(shortCode) {
    const key = `short:${shortCode}`;
    return await this.get(key);
  }

  async incrementClick(shortCode) {
    const key = `clicks:${shortCode}`;
    return await this.incr(key);
  }

  async getClickCount(shortCode) {
    const key = `clicks:${shortCode}`;
    return await this.get(key);
  }
}

module.exports = new CacheService();
