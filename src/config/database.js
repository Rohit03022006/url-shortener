const { Pool } = require("pg");
require("dotenv").config();

class Database {
  constructor() {
    this.pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl:
        process.env.NODE_ENV === "production"
          ? { rejectUnauthorized: false }
          : false,
      max: 5,
      idleTimeoutMillis: 30000,
    });

    this.init().catch(console.error);
  }

  async init() {
    try {
      await this.createTables();
      console.log("Database initialized successfully");
    } catch (error) {
      console.error("Database initialization failed:", error.message);
    }
  }
  async createTables() {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");

      await client.query(`
            CREATE TABLE IF NOT EXISTS users (
                id SERIAL PRIMARY KEY,
                email VARCHAR(255) UNIQUE NOT NULL,
                password_hash VARCHAR(255) NOT NULL,
                api_key VARCHAR(64) UNIQUE,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);

      await client.query(`
            CREATE TABLE IF NOT EXISTS urls (
                id BIGSERIAL PRIMARY KEY,
                user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
                original_url TEXT NOT NULL,
                short_code VARCHAR(32) UNIQUE NOT NULL,  -- Changed from 16 to 32
                custom_alias VARCHAR(64),
                url_hash VARCHAR(64),
                click_count BIGINT DEFAULT 0,
                expires_at TIMESTAMP,
                is_active BOOLEAN DEFAULT true,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);

      await client.query(`
            CREATE INDEX IF NOT EXISTS urls_short_code_idx ON urls(short_code);
            CREATE INDEX IF NOT EXISTS urls_user_id_idx ON urls(user_id);
            CREATE INDEX IF NOT EXISTS urls_url_hash_idx ON urls(url_hash);
            CREATE INDEX IF NOT EXISTS urls_expires_at_idx ON urls(expires_at);
            CREATE UNIQUE INDEX IF NOT EXISTS urls_custom_alias_idx ON urls(custom_alias) WHERE custom_alias IS NOT NULL;
        `);

      await client.query(`
            CREATE TABLE IF NOT EXISTS url_analytics (
                id BIGSERIAL PRIMARY KEY,
                url_id BIGINT NOT NULL REFERENCES urls(id) ON DELETE CASCADE,
                ip_address VARCHAR(45),
                user_agent TEXT,
                referrer TEXT,
                country_code CHAR(2),
                device_type VARCHAR(20),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);

      await client.query(`
            CREATE INDEX IF NOT EXISTS analytics_url_id_idx ON url_analytics(url_id, created_at);
        `);

      await client.query("COMMIT");
      console.log("Tables and indexes created successfully");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async query(text, params) {
    const start = Date.now();
    try {
      const result = await this.pool.query(text, params);
      const duration = Date.now() - start;
      if (process.env.NODE_ENV === "development") {
        console.log(`Executed query in ${duration}ms:`, {
          text: text.substring(0, 100),
        });
      }
      return result;
    } catch (error) {
      console.error("Database query error:", error.message);
      throw error;
    }
  }

  async transaction(callback) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await callback(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async healthCheck() {
    try {
      await this.pool.query("SELECT 1");
      return true;
    } catch (error) {
      return false;
    }
  }
}

const database = new Database();
module.exports = database;
