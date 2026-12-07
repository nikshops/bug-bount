const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '4000', 10),
  host: process.env.HOST || '0.0.0.0',
  databaseUrl: process.env.DATABASE_URL || 'file:./novacart.db',
  jwtSecret: process.env.JWT_SECRET || 'novacart-training-jwt-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',
  rememberMeExpiresIn: process.env.REMEMBER_ME_EXPIRES_IN || '14d',
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  redis: {
    enabled: process.env.REDIS_ENABLED !== 'false',
    host: process.env.REDIS_HOST || '127.0.0.1',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
    db: parseInt(process.env.REDIS_DB || '0', 10),
  },
  cacheTtl: {
    products: parseInt(process.env.CACHE_TTL_PRODUCTS || '300', 10),
    productDetail: parseInt(process.env.CACHE_TTL_PRODUCT_DETAIL || '300', 10),
    categories: parseInt(process.env.CACHE_TTL_CATEGORIES || '3600', 10),
    featured: parseInt(process.env.CACHE_TTL_FEATURED || '300', 10),
    inventory: parseInt(process.env.CACHE_TTL_INVENTORY || '180', 10),
    stats: parseInt(process.env.CACHE_TTL_STATS || '120', 10),
  },
  logLevel: process.env.LOG_LEVEL || 'info',
  logDir: process.env.LOG_DIR || './logs',
};

module.exports = env;
