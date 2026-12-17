'use strict';
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('./config');
const { db } = require('./db');

function hashPassword(pw) {
  return bcrypt.hashSync(pw, 10);
}
function verifyPassword(pw, hash) {
  return bcrypt.compareSync(pw, hash);
}
function signToken(user) {
  return jwt.sign({ uid: user.id, role: user.role }, config.JWT_SECRET, { expiresIn: config.JWT_EXPIRES });
}

function setAuthCookie(res, token) {
  res.cookie(config.COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.COOKIE_SECURE,
    maxAge: config.COOKIE_MAX_AGE,
    path: '/',
  });
}
function clearAuthCookie(res) {
  res.clearCookie(config.COOKIE_NAME, { path: '/' });
}

function publicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    nickname: row.nickname || '',
    role: row.role,
    pref: { chapter: row.pref_chapter, type: row.pref_type, mode: row.pref_mode },
    createdAt: row.created_at,
  };
}

function getUserById(id) {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
}

function readToken(req) {
  if (req.cookies && req.cookies[config.COOKIE_NAME]) return req.cookies[config.COOKIE_NAME];
  const h = req.headers.authorization || '';
  if (h.startsWith('Bearer ')) return h.slice(7);
  return null;
}

/** 可选登录：有合法 token 就挂上 req.user，否则为 null，不拦截 */
function optionalAuth(req, res, next) {
  const token = readToken(req);
  if (token) {
    try {
      const payload = jwt.verify(token, config.JWT_SECRET);
      req.user = getUserById(payload.uid) || null;
    } catch (e) {
      req.user = null;
    }
  }
  next();
}

/** 必须登录 */
function requireAuth(req, res, next) {
  const token = readToken(req);
  if (!token) return res.status(401).json({ error: '未登录' });
  try {
    const payload = jwt.verify(token, config.JWT_SECRET);
    const user = getUserById(payload.uid);
    if (!user) return res.status(401).json({ error: '账号不存在' });
    req.user = user;
    next();
  } catch (e) {
    return res.status(401).json({ error: '登录已过期，请重新登录' });
  }
}

/** 必须管理员 */
function requireAdmin(req, res, next) {
  requireAuth(req, res, () => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: '需要管理员权限' });
    next();
  });
}

/** 简单的内存限流：窗口内最多 limit 次 */
function rateLimit({ windowMs = 10 * 60 * 1000, limit = 30, message = '操作过于频繁，请稍后再试' } = {}) {
  const hits = new Map();
  return function (req, res, next) {
    const key = req.ip || 'unknown';
    const t = Date.now();
    const arr = (hits.get(key) || []).filter((x) => t - x < windowMs);
    arr.push(t);
    hits.set(key, arr);
    if (hits.size > 5000) hits.clear();
    if (arr.length > limit) return res.status(429).json({ error: message });
    next();
  };
}

module.exports = {
  hashPassword, verifyPassword, signToken, setAuthCookie, clearAuthCookie,
  publicUser, requireAuth, requireAdmin, optionalAuth, rateLimit,
};
