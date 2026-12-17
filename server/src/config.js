'use strict';
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..'); // quiz-app/
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, 'data');

module.exports = {
  ROOT,
  DATA_DIR,
  DB_FILE: process.env.DB_FILE || path.join(DATA_DIR, 'mayuan.db'),
  SEED_FILE: process.env.SEED_FILE || path.join(__dirname, '..', 'seed', 'questions.json'),
  CLIENT_DIST: process.env.CLIENT_DIST || path.join(ROOT, 'client', 'dist'),
  PORT: parseInt(process.env.PORT || '3000', 10),
  HOST: process.env.HOST || '0.0.0.0',
  NODE_ENV: process.env.NODE_ENV || 'development',
  JWT_SECRET: process.env.JWT_SECRET || 'dev-secret-please-change-in-production',
  JWT_EXPIRES: process.env.JWT_EXPIRES || '7d',
  COOKIE_NAME: 'my_token',
  COOKIE_SECURE: process.env.COOKIE_SECURE === 'true',
  COOKIE_MAX_AGE: 7 * 24 * 3600 * 1000,
  // 注册邀请码：设为空字符串可关闭校验
  INVITE_CODE: process.env.INVITE_CODE !== undefined ? process.env.INVITE_CODE : 'sciau',
  // 首次启动（users 表为空）时自动创建的管理员账号
  ADMIN_USERNAME: process.env.ADMIN_USERNAME || '',
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || '',
};
