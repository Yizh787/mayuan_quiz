'use strict';
const express = require('express');
const { db, now } = require('../db');
const { requireAuth } = require('../auth');

const router = express.Router();
router.use(requireAuth);

function norm(s) {
  return String(s || '').toUpperCase().replace(/[^A-E]/g, '').split('').filter((v, i, a) => a.indexOf(v) === i).sort().join('');
}

function getPref(user) {
  return { chapter: user.pref_chapter, type: user.pref_type, mode: user.pref_mode };
}

function getSession(userId) {
  const row = db.prepare('SELECT * FROM sessions WHERE user_id = ?').get(userId);
  if (!row) return null;
  return {
    chapter: row.chapter, type: row.type, mode: row.mode,
    queue: JSON.parse(row.queue), pos: row.pos, answered: JSON.parse(row.answered),
  };
}

function getRecords(userId) {
  const rows = db.prepare('SELECT * FROM records WHERE user_id = ?').all(userId);
  const map = {};
  for (const r of rows) {
    map[r.question_id] = { ok: r.ok, wrong: r.wrong_count, streak: r.streak, sel: r.last_answer };
  }
  return map;
}

function getBookmarks(userId) {
  return db.prepare('SELECT question_id FROM bookmarks WHERE user_id = ? ORDER BY created_at ASC').all(userId)
    .map((r) => r.question_id);
}

/* 打开应用时一次性拉取：记录 + 偏好 + 断点 + 收藏 */
router.get('/progress', (req, res) => {
  res.json({
    records: getRecords(req.user.id),
    pref: getPref(req.user),
    session: getSession(req.user.id),
    bookmarks: getBookmarks(req.user.id),
  });
});

/* 提交一道题的作答；服务端判定对错并维护错题本状态 */
router.post('/records', (req, res) => {
  const qid = parseInt(req.body.questionId, 10);
  const answer = norm(req.body.answer);
  const q = db.prepare('SELECT id, answer FROM questions WHERE id = ?').get(qid);
  if (!q) return res.status(404).json({ error: '题目不存在' });
  if (!answer) return res.status(400).json({ error: '答案不能为空' });

  const ok = answer === norm(q.answer);
  const uid = req.user.id;
  const result = db.transaction(() => {
    const old = db.prepare('SELECT * FROM records WHERE user_id = ? AND question_id = ?').get(uid, qid);
    let wrong = old ? old.wrong_count : 0;
    let streak = old ? old.streak : 0;
    let movedOut = false;
    if (ok) {
      streak += 1;
      if (wrong > 0 && streak >= 2) { wrong = 0; streak = 0; movedOut = true; }
    } else {
      wrong += 1;
      streak = 0;
    }
    db.prepare(
      `INSERT INTO records (user_id, question_id, ok, wrong_count, streak, last_answer, updated_at)
       VALUES (?,?,?,?,?,?,?)
       ON CONFLICT(user_id, question_id) DO UPDATE SET
         ok=excluded.ok, wrong_count=excluded.wrong_count, streak=excluded.streak,
         last_answer=excluded.last_answer, updated_at=excluded.updated_at`
    ).run(uid, qid, ok ? 1 : 0, wrong, streak, answer, now());
    return { wrong, streak, movedOut };
  })();

  res.json({
    ok, correct: norm(q.answer), answer, wrong: result.wrong, streak: result.streak, movedOut: result.movedOut,
  });
});

/* 删除单题记录（错题本「移除」） */
router.delete('/records/:qid', (req, res) => {
  const qid = parseInt(req.params.qid, 10);
  db.prepare('DELETE FROM records WHERE user_id = ? AND question_id = ?').run(req.user.id, qid);
  res.json({ ok: true });
});

/* 清空全部答题记录 */
router.delete('/records', (req, res) => {
  db.prepare('DELETE FROM records WHERE user_id = ?').run(req.user.id);
  res.json({ ok: true });
});

/* 保存 / 清除「继续上次」断点 */
router.put('/session', (req, res) => {
  const b = req.body || {};
  const chapter = String(b.chapter || 'all').slice(0, 20);
  const type = ['all', 'single', 'multi', 'judge'].includes(b.type) ? b.type : 'all';
  const mode = ['seq', 'rand', 'undone', 'wrong', 'bookmark'].includes(b.mode) ? b.mode : 'seq';
  const queue = Array.isArray(b.queue) ? b.queue.map((n) => parseInt(n, 10)).filter(Number.isFinite).slice(0, 2000) : [];
  const pos = Math.max(0, Math.min(parseInt(b.pos, 10) || 0, Math.max(queue.length - 1, 0)));
  const answered = b.answered && typeof b.answered === 'object' ? b.answered : {};

  db.prepare(
    `INSERT INTO sessions (user_id, chapter, type, mode, queue, pos, answered, updated_at)
     VALUES (?,?,?,?,?,?,?,?)
     ON CONFLICT(user_id) DO UPDATE SET
       chapter=excluded.chapter, type=excluded.type, mode=excluded.mode, queue=excluded.queue,
       pos=excluded.pos, answered=excluded.answered, updated_at=excluded.updated_at`
  ).run(req.user.id, chapter, type, mode, JSON.stringify(queue), pos, JSON.stringify(answered), now());
  res.json({ ok: true });
});

router.delete('/session', (req, res) => {
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(req.user.id);
  res.json({ ok: true });
});

/* 保存首页筛选偏好 */
router.put('/pref', (req, res) => {
  const b = req.body || {};
  const chapter = String(b.chapter || 'all').slice(0, 20);
  const type = ['all', 'single', 'multi', 'judge'].includes(b.type) ? b.type : 'all';
  const mode = ['seq', 'rand', 'undone', 'wrong', 'bookmark'].includes(b.mode) ? b.mode : 'seq';
  db.prepare('UPDATE users SET pref_chapter=?, pref_type=?, pref_mode=? WHERE id=?').run(chapter, type, mode, req.user.id);
  res.json({ pref: { chapter, type, mode } });
});

/* 统计：按章节 / 题型汇总 */
router.get('/stats', (req, res) => {
  const uid = req.user.id;
  const questions = db.prepare('SELECT id, chapter, type FROM questions ORDER BY sort ASC, id ASC').all();
  const recs = db.prepare('SELECT question_id, ok, wrong_count FROM records WHERE user_id = ?').all(uid);
  const recMap = new Map(recs.map((r) => [r.question_id, r]));

  const chapters = [];
  const chapMap = new Map();
  const types = [
    { type: 'single', total: 0, done: 0, correct: 0 },
    { type: 'multi', total: 0, done: 0, correct: 0 },
    { type: 'judge', total: 0, done: 0, correct: 0 },
  ];
  const typeMap = new Map(types.map((t) => [t.type, t]));
  let done = 0, correct = 0, wrong = 0;

  for (const q of questions) {
    let c = chapMap.get(q.chapter);
    if (!c) { c = { name: q.chapter, total: 0, done: 0, correct: 0 }; chapMap.set(q.chapter, c); chapters.push(c); }
    c.total += 1;
    typeMap.get(q.type).total += 1;
    const r = recMap.get(q.id);
    if (r) {
      c.done += 1; typeMap.get(q.type).done += 1; done += 1;
      if (r.ok) { c.correct += 1; typeMap.get(q.type).correct += 1; correct += 1; }
      if (r.wrong_count > 0) wrong += 1;
    }
  }
  const bookmarks = db.prepare('SELECT COUNT(*) AS c FROM bookmarks WHERE user_id = ?').get(uid).c;
  res.json({
    overall: { total: questions.length, done, correct, wrong, bookmarks },
    chapters, types,
  });
});

/* 收藏 / 标记 */
router.get('/bookmarks', (req, res) => {
  res.json({ bookmarks: getBookmarks(req.user.id) });
});

router.post('/bookmarks', (req, res) => {
  const qid = parseInt(req.body.questionId, 10);
  const q = db.prepare('SELECT id FROM questions WHERE id = ?').get(qid);
  if (!q) return res.status(404).json({ error: '题目不存在' });
  db.prepare('INSERT OR IGNORE INTO bookmarks (user_id, question_id, created_at) VALUES (?,?,?)').run(req.user.id, qid, now());
  res.json({ ok: true, bookmarks: getBookmarks(req.user.id) });
});

router.delete('/bookmarks/:qid', (req, res) => {
  const qid = parseInt(req.params.qid, 10);
  db.prepare('DELETE FROM bookmarks WHERE user_id = ? AND question_id = ?').run(req.user.id, qid);
  res.json({ ok: true, bookmarks: getBookmarks(req.user.id) });
});

module.exports = router;
