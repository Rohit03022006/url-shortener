const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const database = require("../config/database");
const crypto = require("crypto");

const secret = process.env.JWT_SECRET || "fallback-secret-key";

class AuthMiddleware {
  async register(req, res) {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({ error: "Email and password required" });
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return res.status(400).json({ error: "Invalid email format" });
      }

      if (password.length < 8) {
        return res
          .status(400)
          .json({ error: "Password must be at least 8 characters" });
      }

      const existingUser = await database.query(
        "SELECT id FROM users WHERE email = $1",
        [email]
      );

      if (existingUser.rows.length > 0) {
        return res.status(409).json({ error: "Email already registered" });
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const apiKey = `sk_${crypto.randomBytes(24).toString("hex")}`;

      const result = await database.query(
        `INSERT INTO users (email, password_hash, api_key)
         VALUES ($1, $2, $3)
         RETURNING id, email, api_key, created_at`,
        [email, passwordHash, apiKey]
      );

      const user = result.rows[0];

      const token = jwt.sign(
        { userId: user.id, email: user.email },
        secret,
        { expiresIn: "7d" }
      );

      res.status(201).json({
        success: true,
        message: "Registration successful",
        user: {
          id: user.id,
          email: user.email,
        },
        apiKey: user.api_key,
        token,
        createdAt: user.created_at,
      });
    } catch (error) {
      res.status(500).json({
        error: "Internal server error",
        details:
          process.env.NODE_ENV === "development" ? error.message : undefined,
      });
    }
  }

  async login(req, res) {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({ error: "Email and password required" });
      }

      const result = await database.query(
        "SELECT id, email, password_hash FROM users WHERE email = $1",
        [email]
      );

      if (result.rows.length === 0) {
        return res.status(401).json({
          success: false,
          error: "Invalid credentials",
        });
      }

      const user = result.rows[0];

      const isValidPassword = await bcrypt.compare(
        password,
        user.password_hash
      );

      if (!isValidPassword) {
        return res.status(401).json({
          success: false,
          error: "Invalid credentials",
        });
      }

      const token = jwt.sign(
        { userId: user.id, email: user.email },
        secret,
        { expiresIn: "7d" }
      );

      res.json({
        success: true,
        message: "Login successful",
        token,
        user: {
          id: user.id,
          email: user.email,
        },
      });
    } catch {
      res.status(500).json({
        success: false,
        error: "Internal server error",
      });
    }
  }

  async generateApiKey(req, res) {
    try {
      const { name } = req.body;
      const userId = req.user.id;

      if (!name) {
        return res.status(400).json({ error: "API key name is required" });
      }

      const apiKey = `sk_${crypto.randomBytes(24).toString("hex")}`;

      await database.query(
        "UPDATE users SET api_key = $1 WHERE id = $2",
        [apiKey, userId]
      );

      res.status(201).json({
        success: true,
        message: "API key generated",
        apiKey,
        name,
        createdAt: new Date().toISOString(),
      });
    } catch {
      res.status(500).json({
        success: false,
        error: "Internal server error",
      });
    }
  }

  async authenticate(req, res, next) {
    try {
      const authHeader = req.headers.authorization;

      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        req.user = null;
        return next();
      }

      const token = authHeader.replace("Bearer ", "");

      try {
        const decoded = jwt.verify(token, secret);

        const result = await database.query(
          "SELECT id, email FROM users WHERE id = $1",
          [decoded.userId]
        );

        req.user = result.rows[0] || null;
      } catch {
        req.user = null;
      }

      next();
    } catch {
      req.user = null;
      next();
    }
  }

  async requireAuth(req, res, next) {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: "Authentication required. Please login or provide a valid token.",
      });
    }
    next();
  }

  async apiKeyAuth(req, res, next) {
    const apiKey = req.headers["x-api-key"] || req.query.api_key;

    if (!apiKey) {
      return res.status(401).json({
        success: false,
        error: "API key required",
      });
    }

    try {
      const result = await database.query(
        "SELECT id, email FROM users WHERE api_key = $1",
        [apiKey]
      );

      if (result.rows.length === 0) {
        return res.status(401).json({
          success: false,
          error: "Invalid API key",
        });
      }

      req.user = result.rows[0];
      next();
    } catch {
      res.status(500).json({
        success: false,
        error: "Internal server error",
      });
    }
  }
}

module.exports = new AuthMiddleware();
