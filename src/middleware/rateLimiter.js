const cacheService = require("../services/cacheService");

class RateLimiter {
  constructor(windowMs, maxRequests) {
    this.windowMs = windowMs;
    this.maxRequests = maxRequests;
  }

  async limitByIP(req, res, next) {
    const ip = req.ip || req.connection.remoteAddress;
    const key = `rate_limit:ip:${ip}:${req.path}`;

    try {
      const current = await cacheService.incr(key);

      if (current === 1) {
        await cacheService.setex(key, this.windowMs / 1000, "1");
      }

      if (current > this.maxRequests) {
        res.setHeader("Retry-After", Math.ceil(this.windowMs / 1000));
        return res.status(429).json({
          error: "Too many requests",
          retryAfter: Math.ceil(this.windowMs / 1000),
        });
      }

      next();
    } catch (error) {
      console.error("Rate limiting error:", error);
      next();
    }
  }

  async limitByAPIKey(req, res, next) {
    const apiKey = req.headers["x-api-key"] || req.query.api_key;

    if (!apiKey) {
      return next();
    }

    const key = `rate_limit:apikey:${apiKey}`;

    try {
      const current = await cacheService.incr(key);

      if (current === 1) {
        await cacheService.setex(key, this.windowMs / 1000, "1");
      }

      if (current > this.maxRequests * 10) {
        res.setHeader("Retry-After", Math.ceil(this.windowMs / 1000));
        return res.status(429).json({
          error: "API rate limit exceeded",
          retryAfter: Math.ceil(this.windowMs / 1000),
        });
      }

      next();
    } catch (error) {
      console.error("API rate limiting error:", error);
      next();
    }
  }
}

const createLimiter = new RateLimiter(
  parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 60000,
  parseInt(process.env.RATE_LIMIT_CREATE_MAX) || 10
);

const globalLimiter = new RateLimiter(
  parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 60000,
  parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100
);

module.exports = {
  createLimiter,
  globalLimiter,
};
