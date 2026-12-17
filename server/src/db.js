'use strict';
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const config = require('./config');

if (!fs.existsSync(config.DATA_DIR)) fs.mkdirSync(config.DATA_DIR, { recursive: true });

const db = new Database(config.DB_FILE);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  nickname TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'user',
  pref_chapter TEXT NOT NULL DEFAULT 'all',
  pref_type TEXT NOT NULL DEFAULT 'all',
  pref_mode TEXT NOT NULL DEFAULT 'seq',
  created_at TEXT NOT NULL,
  last_login_at TEXT
);

CREATE TABLE IF NOT EXISTS questions (
  id INTEGER PRIMARY KEY,
  chapter TEXT NOT NULL,
  type TEXT NOT NULL,
  num INTEGER NOT NULL DEFAULT 0,
  stem TEXT NOT NULL,
  options TEXT NOT NULL,
  answer TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS records (
  user_id INTEGER NOT NULL,
  question_id INTEGER NOT NULL,
  ok INTEGER NOT NULL DEFAULT 0,
  wrong_count INTEGER NOT NULL DEFAULT 0,
  streak INTEGER NOT NULL DEFAULT 0,
  last_answer TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, question_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS sessions (
  user_id INTEGER PRIMARY KEY,
  chapter TEXT NOT NULL DEFAULT 'all',
  type TEXT NOT NULL DEFAULT 'all',
  mode TEXT NOT NULL DEFAULT 'seq',
  queue TEXT NOT NULL DEFAULT '[]',
  pos INTEGER NOT NULL DEFAULT 0,
  answered TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS bookmarks (
  user_id INTEGER NOT NULL,
  question_id INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, question_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
`);

function now() {
  return new Date().toISOString();
}

/** 题库导入：仅在 questions 表为空时执行；返回导入条数 */
function seedIfEmpty(force = false) {
  const count = db.prepare('SELECT COUNT(*) AS c FROM questions').get().c;
  if (count > 0 && !force) return 0;
  if (!fs.existsSync(config.SEED_FILE)) return 0;
  const list = JSON.parse(fs.readFileSync(config.SEED_FILE, 'utf8'));
  const insert = db.prepare(
    'INSERT INTO questions (id, chapter, type, num, stem, options, answer, sort, updated_at) VALUES (?,?,?,?,?,?,?,?,?)'
  );
  const tx = db.transaction((rows) => {
    if (force) db.prepare('DELETE FROM questions').run();
    rows.forEach((q, i) => {
      const ans = q.type === 'judge' ? (q.answer === 'T' ? 'A' : 'B') : String(q.answer || '').toUpperCase();
      insert.run(i + 1, q.chapter, q.type, q.no || i + 1, q.stem, JSON.stringify(q.options), ans, i + 1, now());
    });
  });
  tx(list);
  return list.length;
}

/** 按环境变量保证管理员账号存在：配置了 ADMIN_USERNAME / ADMIN_PASSWORD 且该账号不存在时自动创建 */
function ensureAdmin() {
  const username = (config.ADMIN_USERNAME || '').trim();
  const password = config.ADMIN_PASSWORD || '';
  if (!username || !password) return 0;
  const exists = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (exists) return 0;
  const bcrypt = require('bcryptjs');
  db.prepare(
    'INSERT INTO users (username, password_hash, nickname, role, created_at) VALUES (?,?,?,?,?)'
  ).run(username, bcrypt.hashSync(password, 10), '管理员', 'admin', now());
  return 1;
}

module.exports = { db, now, seedIfEmpty, ensureAdmin };
