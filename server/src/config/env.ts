import dotenv from 'dotenv';
import path from 'node:path';

// Load server/.env reliably regardless of current working directory; runtime env vars keep priority
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

const sessionDays = parseInt(process.env.SESSION_DURATION_DAYS || '90', 10);

export const ENV = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: parseInt(process.env.PORT || '5000', 10),
  PUBLIC_DOMAIN: process.env.CLIENT_URL || process.env.PUBLIC_DOMAIN || 'http://localhost:4200',
  ADMIN_DOMAIN: process.env.ADMIN_URL || process.env.ADMIN_DOMAIN || 'http://localhost:4201',
  API_DOMAIN: process.env.API_URL || process.env.API_DOMAIN || 'http://localhost:5000',
  COOKIE_DOMAIN: process.env.COOKIE_DOMAIN || '',
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/wellnex_medical_center',
  JWT_ACCESS_SECRET:
    process.env.JWT_ACCESS_SECRET ||
    process.env.JWT_SECRET ||
    'dev_access_secret_wellnex_healthcare_2026',
  JWT_REFRESH_SECRET:
    process.env.JWT_REFRESH_SECRET ||
    process.env.JWT_SECRET ||
    'dev_refresh_secret_wellnex_healthcare_2026',
  ACCESS_TOKEN_EXPIRES_IN: process.env.ACCESS_TOKEN_EXPIRES_IN || '15m',
  SESSION_DURATION_DAYS: Number.isFinite(sessionDays) && sessionDays > 0 ? sessionDays : 90,
  ADMIN_NAME: process.env.ADMIN_NAME || process.env.INITIAL_ADMIN_NAME || 'Wellnex Administrator',
  ADMIN_EMAIL: process.env.ADMIN_EMAIL || process.env.INITIAL_ADMIN_EMAIL || '',
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || process.env.INITIAL_ADMIN_PASSWORD || '',
  CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME || '',
  CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY || '',
  CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET || '',
  TIMEZONE: process.env.BUSINESS_TIMEZONE || process.env.TZ || 'Asia/Kolkata'
};
