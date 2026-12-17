'use strict';
/** 把某个已注册用户设为管理员：node scripts/make-admin.js <username> */
const { db } = require('../src/db');

const username = process.argv[2];
if (!username) {
  console.error('用法: node scripts/make-admin.js <username>');
  process.exit(1);
}
const user = db.prepare('SELECT id, username, role FROM users WHERE username = ?').get(username);
if (!user) {
  console.error('用户不存在:', username);
  process.exit(1);
}
db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(user.id);
console.log(`已将 ${user.username} 设为管理员`);
