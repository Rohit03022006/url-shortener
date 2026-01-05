const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const compression = require("compression");
const rateLimit = require("express-rate-limit");
const urlRoutes = require("./routes/urlRoutes");
require("dotenv").config();

const app = express();

app.use(
  helmet({
    contentSecurityPolicy: false,
  })
);

app.use(
  cors({
    origin: process.env.CORS_ORIGIN || "*",
    methods: ["GET", "POST", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization", "X-API-Key"],
  })
);

app.use(compression());
app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: true, limit: "10kb" }));

app.set("trust proxy", 1);

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  message: { error: "Too many requests from this IP" },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(limiter);

app.get("/health", (req, res) => {
  const healthStatus = {
    status: "healthy",
    timestamp: new Date().toISOString(),
    service: "URL Shortener",
    version: "1.0.0",
    environment: process.env.NODE_ENV || "development",
    uptime: process.uptime(),
  };

  res.status(200).json(healthStatus);
});

app.get("/", (req, res) => {
  res.json({
    service: "URL Shortener API",
    version: "1.0.0",
    endpoints: {
      health: "GET /health",
      shorten: "POST /shorten",
      redirect: "GET /:code",
      stats: "GET /:code/stats",
      auth: {
        register: "POST /api/auth/register",
        login: "POST /api/auth/login",
      },
      authenticated: {
        list: "GET /api/urls",
        bulk: "POST /api/urls/bulk",
        delete: "DELETE /api/urls/:code",
      },
      apiKey: {
        shorten: "POST /api/v1/shorten",
      },
    },
  });
});

app.use("/", urlRoutes);

app.use("*", (req, res) => {
   console.log(`Route not found: ${req.method} ${req.originalUrl}`);
  res.status(404).json({
    error: "Route not found",
    path: req.originalUrl,
    method: req.method,
  });
});

app.use((err, req, res, next) => {
  console.error("Unhandled error:", err.message);
  res.status(err.status || 500).json({
    error:
      process.env.NODE_ENV === "production"
        ? "Internal server error"
        : err.message,
    path: req.path,
    method: req.method,
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`URL Shortener running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || "development"}`);
  console.log(
    `Base URL: ${process.env.BASE_URL || `http://localhost:${PORT}`}`
  );
});

module.exports = app;
