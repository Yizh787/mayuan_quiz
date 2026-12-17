'use strict';
const express = require('express');
const { db, now } = require('../db');
const { requireAuth, requireAdmin } = require('../auth');

const router = express.Router();
const LETTERS = ['A', 'B', 'C', 'D', 'E'];
const TYPES = ['single', 'multi', 'judge'];

function normAnswer(s) {
  return String(s || '').toUpperCase().replace(/[^A-E]/g, '').split('').filter((v, i, a) => a.indexOf(v) === i).sort().join('');
}

/** 校验并规整一道题；返回 { error } 或 { value } */
function validateQuestion(body) {
  const chapter = String((body && body.chapter) || '').trim();
  const type = String((body && body.type) || '').trim();
  const stem = String((body && body.stem) || '').trim();
  const num = Number.isFinite(Number(body && body.no)) ? parseInt(body.no, 10) : 0;

  if (!chapter) return { error: '章节不能为空' };
  if (chapter.length > 20) return { error: '章节名称过长' };
  if (!TYPES.includes(type)) return { error: '题型必须是 single / multi / judge' };
  if (!stem) return { error: '题干不能为空' };
  if (stem.length > 2000) return { error: '题干过长' };

  let options = {};
  if (type === 'judge') {
    options = { A: '正确', B: '错误' };
  } else {
    const raw = body.options;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { error: '选项格式不正确' };
    const keys = Object.keys(raw).map((k) => k.toUpperCase()).sort();
    if (keys.length < 2 || keys.length > 5) return { error: '选项数量需为 2-5 个' };
    for (const k of keys) {
      if (!LETTERS.includes(k)) return { error: '选项字母只能是 A-E' };
      const v = String(raw[k] !== undefined ? raw[k] : raw[k.toLowerCase()] || '').trim();
      if (!v) return { error: `选项 ${k} 内容不能为空` };
      if (v.length > 500) return { error: `选项 ${k} 过长` };
      options[k] = v;
    }
    // 必须从 A 开始连续
    for (let i = 0; i < keys.length; i++) {
      if (keys[i] !== LETTERS[i]) return { error: '选项字母需从 A 开始连续排列' };
    }
  }

  const answer = normAnswer(body.answer);
  if (!answer) return { error: '答案不能为空' };
  if (type === 'multi' && answer.length < 2) return { error: '多选题至少需要 2 个正确选项' };
  if (type !== 'multi' && answer.length !== 1) return { error: '单选题 / 判断题只能有 1 个正确答案' };
  for (const ch of answer) {
    if (!options[ch]) return { error: `答案 ${ch} 不在选项中` };
  }

  return { value: { chapter, type, num, stem, options, answer } };
}

function rowToQuestion(row) {
  return {
    id: row.id, chapter: row.chapter, type: row.type, no: row.num,
    stem: row.stem, options: JSON.parse(row.options), answer: row.answer,
  };
}

/* ---------- 登录用户：获取题库 ---------- */
router.get('/', requireAuth, (req, res) => {
  const rows = db.prepare('SELECT * FROM questions ORDER BY sort ASC, id ASC').all();
  res.set('Cache-Control', 'no-cache');
  res.json({ questions: rows.map(rowToQuestion) });
});

/* ---------- 管理员：新增 ---------- */
router.post('/', requireAdmin, (req, res) => {
  const { error, value } = validateQuestion(req.body);
  if (error) return res.status(400).json({ error });
  const maxSort = db.prepare('SELECT COALESCE(MAX(sort), 0) AS m FROM questions').get().m;
  const info = db.prepare(
    'INSERT INTO questions (chapter, type, num, stem, options, answer, sort, updated_at) VALUES (?,?,?,?,?,?,?,?)'
  ).run(value.chapter, value.type, value.num, value.stem, JSON.stringify(value.options), value.answer, maxSort + 1, now());
  const row = db.prepare('SELECT * FROM questions WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ question: rowToQuestion(row) });
});

/* ---------- 管理员：修改 ---------- */
router.put('/:id', requireAdmin, (req, res) => {
  const id = parseInt(req.params.id, 10);
  const old = db.prepare('SELECT * FROM questions WHERE id = ?').get(id);
  if (!old) return res.status(404).json({ error: '题目不存在' });
  const { error, value } = validateQuestion(req.body);
  if (error) return res.status(400).json({ error });
  db.prepare(
    'UPDATE questions SET chapter=?, type=?, num=?, stem=?, options=?, answer=?, updated_at=? WHERE id=?'
  ).run(value.chapter, value.type, value.num, value.stem, JSON.stringify(value.options), value.answer, now(), id);
  // 题型或答案变化后，旧的答题记录不再可信：清掉这道题的记录与收藏
  db.prepare('DELETE FROM records WHERE question_id = ?').run(id);
  db.prepare('DELETE FROM bookmarks WHERE question_id = ?').run(id);
  const row = db.prepare('SELECT * FROM questions WHERE id = ?').get(id);
  res.json({ question: rowToQuestion(row) });
});

/* ---------- 管理员：删除 ---------- */
router.delete('/:id', requireAdmin, (req, res) => {
  const id = parseInt(req.params.id, 10);
  const old = db.prepare('SELECT id FROM questions WHERE id = ?').get(id);
  if (!old) return res.status(404).json({ error: '题目不存在' });
  db.transaction(() => {
    db.prepare('DELETE FROM records WHERE question_id = ?').run(id);
    db.prepare('DELETE FROM bookmarks WHERE question_id = ?').run(id);
    db.prepare('DELETE FROM questions WHERE id = ?').run(id);
  })();
  res.json({ ok: true });
});

/* ---------- 管理员：批量导入 ---------- */
router.post('/import', requireAdmin, (req, res) => {
  const list = req.body && req.body.questions;
  const mode = (req.body && req.body.mode) === 'replace' ? 'replace' : 'append';
  if (!Array.isArray(list) || !list.length) return res.status(400).json({ error: '导入数据需为非空数组' });
  if (list.length > 5000) return res.status(400).json({ error: '单次最多导入 5000 题' });

  const values = [];
  for (let i = 0; i < list.length; i++) {
    const { error, value } = validateQuestion(list[i]);
    if (error) return res.status(400).json({ error: `第 ${i + 1} 题有误：${error}` });
    values.push(value);
  }

  const result = db.transaction(() => {
    if (mode === 'replace') {
      db.prepare('DELETE FROM records').run();
      db.prepare('DELETE FROM bookmarks').run();
      db.prepare('DELETE FROM sessions').run();
      db.prepare('DELETE FROM questions').run();
      db.prepare("DELETE FROM sqlite_sequence WHERE name = 'questions'").run();
    }
    const maxSort = mode === 'replace' ? 0 : db.prepare('SELECT COALESCE(MAX(sort), 0) AS m FROM questions').get().m;
    const ins = db.prepare(
      'INSERT INTO questions (chapter, type, num, stem, options, answer, sort, updated_at) VALUES (?,?,?,?,?,?,?,?)'
    );
    values.forEach((v, i) => {
      ins.run(v.chapter, v.type, v.num || i + 1, v.stem, JSON.stringify(v.options), v.answer, maxSort + i + 1, now());
    });
    return db.prepare('SELECT COUNT(*) AS c FROM questions').get().c;
  })();

  res.json({ ok: true, imported: values.length, total: result, mode });
});

module.exports = router;
