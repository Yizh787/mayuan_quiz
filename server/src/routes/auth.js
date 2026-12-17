'use strict';
const express = require('express');
const config = require('../config');
const { db, now } = require('../db');
const {
  hashPassword, verifyPassword, signToken, setAuthCookie, clearAuthCookie,
  publicUser, requireAuth, optionalAuth, rateLimit,
} = require('../auth');

const router = express.Router();
const authLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 40 });

const USERNAME_RE = /^[a-zA-Z0-9_]{3,20}$/;

router.post('/register', authLimiter, (req, res) => {
  const username = String(req.body.username || '').trim();
  const password = String(req.body.password || '');
  const nickname = String(req.body.nickname || '').trim().slice(0, 20);
  const inviteCode = String(req.body.inviteCode || '').trim();

  if (config.INVITE_CODE && inviteCode.toLowerCase() !== String(config.INVITE_CODE).toLowerCase()) {
    return res.status(400).json({ error: '邀请码不正确' });
  }
  if (!USERNAME_RE.test(username)) {
    return res.status(400).json({ error: '用户名需为 3-20 位字母、数字或下划线' });
  }
  if (password.length < 6 || password.length > 64) {
    return res.status(400).json({ error: '密码长度需为 6-64 位' });
  }
  const exists = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (exists) return res.status(409).json({ error: '该用户名已被注册' });

  const created = db.transaction(() => {
    const isFirst = db.prepare('SELECT COUNT(*) AS c FROM users').get().c === 0;
    const info = db.prepare(
      'INSERT INTO users (username, password_hash, nickname, role, created_at, last_login_at) VALUES (?,?,?,?,?,?)'
    ).run(username, hashPassword(password), nickname || username, isFirst ? 'admin' : 'user', now(), now());
    return db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
  })();

  setAuthCookie(res, signToken(created));
  res.status(201).json({ user: publicUser(created) });
});

router.post('/login', authLimiter, (req, res) => {
  const username = String(req.body.username || '').trim();
  const password = String(req.body.password || '');
  if (!username || !password) return res.status(400).json({ error: '请输入用户名和密码' });

  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: '用户名或密码错误' });
  }
  db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(now(), user.id);
  setAuthCookie(res, signToken(user));
  res.json({ user: publicUser(user) });
});

router.post('/logout', (req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

router.get('/me', optionalAuth, (req, res) => {
  res.json({ user: req.user ? publicUser(req.user) : null });
});

// 修改昵称 / 密码
router.patch('/me', requireAuth, (req, res) => {
  const user = req.user;
  const sets = [];
  const args = [];
  if (req.body.nickname !== undefined) {
    sets.push('nickname = ?');
    args.push(String(req.body.nickname || '').trim().slice(0, 20) || user.username);
  }
  if (req.body.newPassword !== undefined) {
    const oldPw = String(req.body.oldPassword || '');
    const newPw = String(req.body.newPassword || '');
    if (!verifyPassword(oldPw, user.password_hash)) return res.status(400).json({ error: '原密码不正确' });
    if (newPw.length < 6 || newPw.length > 64) return res.status(400).json({ error: '新密码长度需为 6-64 位' });
    sets.push('password_hash = ?');
    args.push(hashPassword(newPw));
  }
  if (!sets.length) return res.status(400).json({ error: '没有要修改的内容' });
  args.push(user.id);
  db.prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`).run(...args);
  res.json({ user: publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(user.id)) });
});

module.exports = router;
