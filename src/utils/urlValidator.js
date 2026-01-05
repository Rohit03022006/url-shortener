const { URL } = require("url");

class URLValidator {
  static normalizeURL(url) {
    try {
      const parsed = new URL(url);
      if (!parsed.protocol) {
        parsed.protocol = "https:";
      }

      parsed.pathname = parsed.pathname.replace(/\/$/, "");

      if (
        (parsed.protocol === "http:" && parsed.port === "80") ||
        (parsed.protocol === "https:" && parsed.port === "443")
      ) {
        parsed.port = "";
      }

      if (parsed.hostname.startsWith("www.")) {
        parsed.hostname = parsed.hostname.substring(4);
      }

      parsed.hostname = parsed.hostname.toLowerCase();

      return parsed.toString();
    } catch (error) {
      throw new Error("Invalid URL format");
    }
  }

  static validateURL(url) {
    try {
      const parsed = new URL(url);

      if (!["http:", "https:"].includes(parsed.protocol)) {
        throw new Error("Only HTTP and HTTPS protocols are allowed");
      }

      if (
        parsed.protocol === "javascript:" ||
        parsed.protocol === "data:" ||
        parsed.protocol === "file:"
      ) {
        throw new Error("Dangerous protocol detected");
      }
      
      if (process.env.NODE_ENV === "production") {
        const hostname = parsed.hostname;
        if (
          hostname === "localhost" ||
          hostname === "127.0.0.1" ||
          hostname === "::1" ||
          hostname.startsWith("192.168.") ||
          hostname.startsWith("10.") ||
          hostname.startsWith("172.16.") ||
          hostname.startsWith("172.31.")
        ) {
          throw new Error("Internal URLs are not allowed");
        }
      }

      if (url.length > 2048) {
        throw new Error("URL too long (max 2048 characters)");
      }

      return this.normalizeURL(url);
    } catch (error) {
      throw new Error(`URL validation failed: ${error.message}`);
    }
  }

  static generateURLHash(url) {
    const crypto = require("crypto");
    return crypto.createHash("sha256").update(url).digest("hex");
  }
}

module.exports = URLValidator;
