const Base62Encoder = require("../utils/base62");
const URLValidator = require("../utils/urlValidator");
const database = require("../config/database");
const cacheService = require("./cacheService");
const crypto = require("crypto");

class URLService {
  constructor() {
    this.urlCacheTTL = parseInt(process.env.URL_CACHE_TTL) || 86400;
    this.defaultExpiryDays = parseInt(process.env.DEFAULT_EXPIRY_DAYS) || 30;
    this.maxShortCodeLength = 32;
    this.defaultShortCodeLength = 8;
  }

  async createShortURL(
    originalUrl,
    userId = null,
    customAlias = null,
    expiresInDays = null
  ) {
    return await database.transaction(async (client) => {
      const normalizedUrl = await URLValidator.validateURL(originalUrl);
      const urlHash = crypto
        .createHash("sha256")
        .update(normalizedUrl)
        .digest("hex");

      if (userId) {
        const existing = await client.query(
          `SELECT short_code FROM urls 
                     WHERE user_id = $1 AND url_hash = $2 
                     AND (expires_at IS NULL OR expires_at > NOW()) 
                     AND is_active = true
                     LIMIT 1`,
          [userId, urlHash]
        );

        if (existing.rows.length > 0) {
          return {
            shortCode: existing.rows[0].short_code,
            originalUrl: normalizedUrl,
            isNew: false,
          };
        }
      }

      let shortCode;
      if (customAlias) {
        await this.validateCustomAlias(customAlias, client);
        shortCode = customAlias;
      } else {
        const result = await client.query("SELECT nextval('urls_id_seq')");
        const nextId = parseInt(result.rows[0].nextval);
        shortCode = Base62Encoder.encode(nextId, this.defaultShortCodeLength);

        let attempts = 0;
        while (await this.shortCodeExists(shortCode, client)) {
          shortCode = Base62Encoder.generateFriendlyId(
            this.defaultShortCodeLength
          );
          attempts++;
          if (attempts > 5) {
            throw new Error("Failed to generate unique short code");
          }
        }
      }

      if (shortCode.length > this.maxShortCodeLength) {
        throw new Error(
          `Short code must be ${this.maxShortCodeLength} characters or less`
        );
      }

      let expiresAt = null;
      if (expiresInDays) {
        expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000);
      }

      const insertResult = await client.query(
        `INSERT INTO urls 
                 (user_id, original_url, short_code, custom_alias, url_hash, expires_at) 
                 VALUES ($1, $2, $3, $4, $5, $6) 
                 RETURNING id, short_code, original_url, expires_at, created_at`,
        [userId, normalizedUrl, shortCode, customAlias, urlHash, expiresAt]
      );

      const urlRecord = insertResult.rows[0];

      const cacheTTL = expiresAt
        ? Math.floor((expiresAt - Date.now()) / 1000)
        : this.urlCacheTTL;

      if (cacheTTL > 0) {
        await cacheService.setShortUrlMapping(
          shortCode,
          normalizedUrl,
          cacheTTL
        );
      }

      return {
        id: urlRecord.id,
        shortCode: urlRecord.short_code,
        originalUrl: urlRecord.original_url,
        expiresAt: urlRecord.expires_at,
        createdAt: urlRecord.created_at,
        isNew: true,
      };
    });
  }

  async shortCodeExists(shortCode, client) {
    const result = await client.query(
      "SELECT 1 FROM urls WHERE short_code = $1 LIMIT 1",
      [shortCode]
    );
    return result.rows.length > 0;
  }

  async validateCustomAlias(alias, client) {
    if (alias.length < 3) {
      throw new Error("Alias must be at least 3 characters");
    }

    if (alias.length > 32) {
      throw new Error("Alias must be 32 characters or less");
    }
    if (!/^[a-zA-Z0-9_-]+$/.test(alias)) {
      throw new Error(
        "Alias can only contain letters, numbers, hyphens, and underscores"
      );
    }

    const reserved = [
      "api",
      "admin",
      "dashboard",
      "stats",
      "analytics",
      "urls",
      "shorten",
      "health",
    ];
    if (reserved.includes(alias.toLowerCase())) {
      throw new Error("This alias is reserved");
    }

    const exists = await this.shortCodeExists(alias, client);
    if (exists) {
      throw new Error("Alias already taken");
    }
  }

  async validateCustomAlias(alias, client) {
    if (alias.length < 3 || alias.length > 64) {
      throw new Error("Alias must be 3-64 characters");
    }

    if (!/^[a-zA-Z0-9_-]+$/.test(alias)) {
      throw new Error(
        "Alias can only contain letters, numbers, hyphens, and underscores"
      );
    }

    const reserved = [
      "api",
      "admin",
      "dashboard",
      "stats",
      "analytics",
      "urls",
      "shorten",
    ];
    if (reserved.includes(alias.toLowerCase())) {
      throw new Error("This alias is reserved");
    }

    const exists = await this.shortCodeExists(alias, client);
    if (exists) {
      throw new Error("Alias already taken");
    }
  }

  async redirect(shortCode, ip, userAgent, referrer) {
    let originalUrl = await cacheService.getShortUrlMapping(shortCode);
    let urlId = null;
    let urlFromDB = null;

    if (!originalUrl) {
      const result = await database.query(
        `SELECT id, original_url, expires_at, is_active 
                 FROM urls 
                 WHERE short_code = $1`,
        [shortCode]
      );

      if (result.rows.length === 0) {
        throw new Error("URL not found");
      }

      urlFromDB = result.rows[0];

      if (urlFromDB.expires_at && new Date(urlFromDB.expires_at) < new Date()) {
        throw new Error("URL has expired");
      }

      if (!urlFromDB.is_active) {
        throw new Error("URL is inactive");
      }

      originalUrl = urlFromDB.original_url;
      urlId = urlFromDB.id;

      const ttl = urlFromDB.expires_at
        ? Math.floor((new Date(urlFromDB.expires_at) - Date.now()) / 1000)
        : this.urlCacheTTL;

      if (ttl > 0) {
        await cacheService.setShortUrlMapping(shortCode, originalUrl, ttl);
      }
    } else {
      const result = await database.query(
        "SELECT id FROM urls WHERE short_code = $1",
        [shortCode]
      );
      if (result.rows.length > 0) {
        urlId = result.rows[0].id;
        urlFromDB = result.rows[0];
      }
    }

    await database.query(
      "UPDATE urls SET click_count = click_count + 1 WHERE short_code = $1",
      [shortCode]
    );

    await cacheService.incrementClick(shortCode);

    if (urlId) {
      this.logAnalytics(urlId, ip, userAgent, referrer).catch(console.error);
    }

    return originalUrl;
  }

  async logAnalytics(urlId, ip, userAgent, referrer) {
    try {
      let countryCode = null;
      let deviceType = "desktop";

      if (userAgent) {
        const ua = userAgent.toLowerCase();
        if (/mobile|android|iphone/.test(ua)) {
          deviceType = "mobile";
        } else if (/tablet|ipad/.test(ua)) {
          deviceType = "tablet";
        }
      }

      await database.query(
        `INSERT INTO url_analytics 
                 (url_id, ip_address, user_agent, referrer, device_type) 
                 VALUES ($1, $2, $3, $4, $5)`,
        [
          urlId,
          ip,
          userAgent?.substring(0, 500),
          referrer?.substring(0, 500),
          deviceType,
        ]
      );
    } catch (error) {
      console.error("Analytics logging failed:", error.message);
    }
  }

  async getStats(shortCode, timeRange = "7 days") {
    const result = await database.query(
      `SELECT 
                u.original_url,
                u.short_code,
                u.click_count,
                u.expires_at,
                u.created_at,
                (
                    SELECT COUNT(*) 
                    FROM url_analytics a 
                    WHERE a.url_id = u.id
                    AND a.created_at > NOW() - INTERVAL '${timeRange}'
                ) as recent_clicks,
                (
                    SELECT json_agg(daily_stats)
                    FROM (
                        SELECT 
                            DATE(a.created_at) as date,
                            COUNT(*) as clicks
                        FROM url_analytics a
                        WHERE a.url_id = u.id
                        AND a.created_at > NOW() - INTERVAL '${timeRange}'
                        GROUP BY DATE(a.created_at)
                        ORDER BY date DESC
                        LIMIT 30
                    ) daily_stats
                ) as daily_stats
             FROM urls u
             WHERE u.short_code = $1`,
      [shortCode]
    );

    if (result.rows.length === 0) {
      throw new Error("URL not found");
    }

    const url = result.rows[0];
    const cacheClicks = (await cacheService.getClickCount(shortCode)) || 0;

    return {
      originalUrl: url.original_url,
      shortCode: url.short_code,
      totalClicks: url.click_count + parseInt(cacheClicks),
      recentClicks: url.recent_clicks,
      createdAt: url.created_at,
      expiresAt: url.expires_at,
      isExpired: url.expires_at && new Date(url.expires_at) < new Date(),
      dailyStats: url.daily_stats || [],
    };
  }

  async deactivateURL(shortCode, userId = null) {
    const whereClause = userId
      ? "short_code = $1 AND (user_id = $2 OR user_id IS NULL)"
      : "short_code = $1";
    const params = userId ? [shortCode, userId] : [shortCode];

    const result = await database.query(
      `UPDATE urls 
             SET is_active = false 
             WHERE ${whereClause} 
             RETURNING short_code`,
      params
    );

    if (result.rows.length > 0) {
      await cacheService.del(`short:${shortCode}`);
      return true;
    }

    return false;
  }
}

module.exports = new URLService();
