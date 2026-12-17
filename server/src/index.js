'use strict';
const fs = require('fs');
const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const config = require('./config');
const { seedIfEmpty, ensureAdmin } = require('./db');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(express.json({ limit: '3mb' }));
app.use(cookieParser());

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
});

/* ---------- API ---------- */
app.get('/api/health', (req, res) => res.json({ ok: true, time: new Date().toISOString() }));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/questions', require('./routes/questions'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api', require('./routes/progress'));

app.use('/api', (req, res) => res.status(404).json({ error: '接口不存在' }));

/* ---------- 前端静态资源（Vue 构建产物） ---------- */
const dist = config.CLIENT_DIST;
const indexHtml = path.join(dist, 'index.html');
if (fs.existsSync(indexHtml)) {
  app.use(express.static(dist, { index: false, maxAge: '7d', setHeaders: (res, filePath) => {
    if (filePath.endsWith('index.html')) res.setHeader('Cache-Control', 'no-cache');
  } }));
  app.get('*', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(indexHtml);
  });
} else {
  app.get('/', (req, res) => {
    res.type('text/plain; charset=utf-8').send('前端尚未构建：请先在 client 目录执行 npm run build，或使用 vite 开发服务器（5173 端口）。');
  });
}

/* ---------- 错误处理 ---------- */
app.use((err, req, res, next) => {
  if (err && err.type === 'entity.parse.failed') return res.status(400).json({ error: '请求体不是合法 JSON' });
  if (err && err.type === 'entity.too.large') return res.status(413).json({ error: '请求体过大' });
  console.error('[error]', err);
  res.status(500).json({ error: '服务器内部错误' });
});

/* ---------- 启动 ---------- */
const seeded = seedIfEmpty();
if (seeded) console.log(`[seed] 已导入题库 ${seeded} 题`);
if (ensureAdmin()) console.log(`[admin] 已创建默认管理员账号 ${config.ADMIN_USERNAME}`);

if (config.NODE_ENV === 'production' && config.JWT_SECRET === 'dev-secret-please-change-in-production') {
  console.warn('[warn] 生产环境请通过环境变量 JWT_SECRET 设置随机密钥！');
}

const server = app.listen(config.PORT, config.HOST, () => {
  console.log(`[server] http://${config.HOST}:${config.PORT}  (env=${config.NODE_ENV})`);
  console.log(`[db] ${config.DB_FILE}`);
});
server.on('error', (e) => {
  console.error('[server] 启动失败:', e.message);
  process.exit(1);
});
