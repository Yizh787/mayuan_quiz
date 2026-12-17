'use strict';
/** 题库导入：node src/seed.js [--force] */
const { db, seedIfEmpty } = require('./db');

const force = process.argv.includes('--force');
if (force) {
  db.prepare('DELETE FROM records').run();
  db.prepare('DELETE FROM bookmarks').run();
  db.prepare('DELETE FROM sessions').run();
}
const n = seedIfEmpty(force);
if (n) {
  console.log(`已导入题库 ${n} 题`);
} else {
  console.log('题库已存在，未重复导入（需要重置请加 --force，注意会清空所有答题记录）');
}
