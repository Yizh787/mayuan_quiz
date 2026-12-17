'use strict';
const express = require('express');
const { db } = require('../db');
const { requireAdmin } = require('../auth');

const router = express.Router();
router.use(requireAdmin);

/* 用户列表（带做题统计） */
router.get('/users', (req, res) => {
  const rows = db.prepare(`
    SELECT u.id, u.username, u.nickname, u.role, u.created_at, u.last_login_at,
      (SELECT COUNT(*) FROM records r WHERE r.user_id = u.id) AS done,
      (SELECT COUNT(*) FROM records r WHERE r.user_id = u.id AND r.ok = 1) AS correct,
      (SELECT COUNT(*) FROM records r WHERE r.user_id = u.id AND r.wrong_count > 0) AS wrong,
      (SELECT COUNT(*) FROM bookmarks b WHERE b.user_id = u.id) AS bookmarks
    FROM users u ORDER BY u.id ASC
  `).all();
  res.json({
    users: rows.map((r) => ({
      id: r.id, username: r.username, nickname: r.nickname, role: r.role,
      createdAt: r.created_at, lastLoginAt: r.last_login_at,
      done: r.done, correct: r.correct, wrong: r.wrong, bookmarks: r.bookmarks,
    })),
  });
});

/* 设置角色（不能改自己） */
router.patch('/users/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (id === req.user.id) return res.status(400).json({ error: '不能修改自己的角色' });
  const target = db.prepare('SELECT id FROM users WHERE id = ?').get(id);
  if (!target) return res.status(404).json({ error: '用户不存在' });
  const role = req.body.role === 'admin' ? 'admin' : 'user';
  db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, id);
  res.json({ ok: true, role });
});

/* 删除用户（不能删自己） */
router.delete('/users/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (id === req.user.id) return res.status(400).json({ error: '不能删除自己' });
  const target = db.prepare('SELECT id FROM users WHERE id = ?').get(id);
  if (!target) return res.status(404).json({ error: '用户不存在' });
  db.prepare('DELETE FROM users WHERE id = ?').run(id);
  res.json({ ok: true });
});

module.exports = router;
