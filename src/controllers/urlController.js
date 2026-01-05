const urlService = require("../services/urlService");

class URLController {
  async shorten(req, res) {
    try {
      const { url, customAlias, expiresInDays } = req.body;
      const userId = req.user?.id || null;

      if (!url) {
        return res.status(400).json({ error: "URL is required" });
      }

      const result = await urlService.createShortURL(
        url,
        userId,
        customAlias,
        expiresInDays
      );

      const baseUrl =
        process.env.BASE_URL || `${req.protocol}://${req.get("host")}`;
      const shortUrl = `${baseUrl}/${result.shortCode}`;

      res.status(result.isNew ? 201 : 200).json({
        originalUrl: result.originalUrl,
        shortUrl,
        shortCode: result.shortCode,
        expiresAt: result.expiresAt,
        isNew: result.isNew,
        success: true,
      });
    } catch (error) {
      console.error("Shorten error:", error.message);

      if (
        error.message.includes("URL validation failed") ||
        error.message.includes("Alias") ||
        error.message.includes("Short code must be") ||
        error.message.includes("Failed to generate")
      ) {
        return res.status(400).json({
          error: error.message,
          success: false,
        });
      }

      if (error.code === "23505") {
        return res.status(409).json({
          error: "Short code already exists",
          success: false,
        });
      }

      res.status(500).json({
        error: "Internal server error",
        success: false,
      });
    }
  }
  async redirect(req, res) {
    try {
      const { code } = req.params;
      const originalUrl = await urlService.redirect(
        code,
        req.ip,
        req.get("user-agent"),
        req.get("referrer")
      );

      res.redirect(302, originalUrl);
    } catch (error) {
      if (error.message === "URL not found") {
        return res.status(404).json({ error: "Short URL not found" });
      }
      if (error.message === "URL has expired") {
        return res.status(410).json({ error: "This URL has expired" });
      }
      if (error.message === "URL is inactive") {
        return res.status(410).json({ error: "This URL is no longer active" });
      }
      console.error("Redirect error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }

  async stats(req, res) {
    try {
      const { code } = req.params;
      const { range = "7d" } = req.query;

      const stats = await urlService.getStats(code, range);

      if (req.user) {
        const result = await require("../config/database").query(
          "SELECT 1 FROM urls WHERE short_code = $1 AND user_id = $2",
          [code, req.user.id]
        );

        if (result.rows.length === 0) {
          return res.json({
            shortCode: stats.short_code,
            clickCount: stats.click_count,
            isExpired:
              stats.expires_at && new Date(stats.expires_at) < new Date(),
          });
        }
      }

      res.json({
        originalUrl: stats.original_url,
        shortCode: stats.short_code,
        totalClicks: stats.click_count,
        recentClicks: stats.clicks_in_range,
        realtimeClicks: stats.realtime_clicks,
        createdAt: stats.created_at,
        expiresAt: stats.expires_at,
        isExpired: stats.expires_at && new Date(stats.expires_at) < new Date(),
        dailyClicks: stats.daily_clicks || [],
      });
    } catch (error) {
      if (error.message === "URL not found") {
        return res.status(404).json({ error: "URL not found" });
      }
      console.error("Stats error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }

  async delete(req, res) {
    try {
      const { code } = req.params;
      const userId = req.user?.id || null;

      const deleted = await urlService.deactivateURL(code, userId);

      if (!deleted) {
        return res.status(404).json({ error: "URL not found or unauthorized" });
      }

      res.json({ success: true, message: "URL deactivated" });
    } catch (error) {
      console.error("Delete error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }

  async list(req, res) {
    try {
      const { page = 1, limit = 20 } = req.query;
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const result = await urlService.getUserURLs(
        userId,
        parseInt(page),
        parseInt(limit)
      );

      res.json(result);
    } catch (error) {
      console.error("List error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }

  async bulkShorten(req, res) {
    try {
      const { urls } = req.body;
      const userId = req.user?.id || null;

      if (!Array.isArray(urls) || urls.length > 100) {
        return res.status(400).json({
          error: "Please provide an array of URLs (max 100)",
        });
      }

      const results = [];
      const errors = [];

      for (const item of urls) {
        try {
          const result = await urlService.createShortURL(
            item.url,
            userId,
            item.customAlias,
            item.expiresInDays
          );

          const shortUrl = `${
            process.env.BASE_URL || req.protocol + "://" + req.get("host")
          }/${result.shortCode}`;

          results.push({
            originalUrl: item.url,
            shortUrl,
            shortCode: result.shortCode,
            success: true,
          });
        } catch (error) {
          errors.push({
            url: item.url,
            error: error.message,
            success: false,
          });
        }
      }

      res.json({
        success: results.length,
        failed: errors.length,
        results,
        errors,
      });
    } catch (error) {
      console.error("Bulk shorten error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }
}

module.exports = new URLController();
