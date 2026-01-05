const crypto = require("crypto");

class IdempotencyService {
  constructor(cache) {
    this.cache = cache;
  }

  generateKey(userId, originalUrl, customAlias = "") {
    const data = `${userId}:${originalUrl}:${customAlias}`;
    return `idempotent:${crypto.createHash("md5").update(data).digest("hex")}`;
  }

  async checkAndStore(key, ttl = 3600) {
    const existing = await this.cache.get(key);
    if (existing) {
      return JSON.parse(existing);
    }
    return null;
  }

  async storeResult(key, result, ttl = 3600) {
    await this.cache.setex(key, ttl, JSON.stringify(result));
    return result;
  }
}

module.exports = IdempotencyService;
