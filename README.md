# 马原刷题系统 v2

《马克思主义基本原理》客观题刷题系统。Vue 3 前端 + Node.js（Express）后端 + SQLite，账号多端同步，可部署到自己的服务器。

## 功能

- **账号体系**：用户名 + 密码注册登录（bcrypt 哈希，JWT 存 httpOnly Cookie）；**注册需要邀请码**（默认 `sciau`，可用 `INVITE_CODE` 修改）；按环境变量自动保证管理员账号存在（`ADMIN_USERNAME` / `ADMIN_PASSWORD`，请在 `.env` 中自行设置）
- **题库**：614 题（单选 226 / 多选 218 / 判断 170），覆盖导论 + 第一至七章
- **答题**：即时判定、正确答案高亮、多选题全对才算对、A–E / 1–5 快捷键、Enter 确认/下一题、答题卡跳题
- **练习方式**：顺序 / 随机乱序 / 只做未做 / 只做错题 / 只做收藏，可叠加章节、题型筛选
- **错题本**：答错自动收录，**连续答对 2 次自动移出**，支持单题重做与手动移除
- **收藏 / 标记**：答题时一键收藏不确定的题，单独列表重做
- **断点续做**：当前题组队列、进度、已答状态保存在服务端，换设备/刷新都能接着做
- **统计**：按章节、题型统计已做/答对/正确率
- **管理后台**（管理员）：题目搜索、筛选、分页、新增、编辑、删除、JSON 批量导入（追加 / 替换）；用户管理（查看每位用户的已做 / 答对 / 正确率 / 错题 / 收藏 / 注册与最近登录时间，可设管理员、删除用户）
- **弱网兜底**：提交失败时本地判分并进入待同步队列，联网后自动补传

## 技术栈

| 层 | 技术 |
|---|---|
| 前端 | Vue 3（Composition API）+ Vite + Vue Router + Pinia，手写 CSS（无 UI 库） |
| 后端 | Node.js ≥ 22 + Express + better-sqlite3 + jsonwebtoken + bcryptjs + cookie-parser |
| 数据库 | SQLite（单文件，WAL 模式），首次启动自动从 `server/seed/questions.json` 导入题库 |
| 部署 | 单容器：Node 同时托管 Vue 静态资源和 `/api`，只暴露一个端口 |

## 目录结构

```
quiz-app/
├─ client/                 Vue 3 前端
│  ├─ src/
│  │  ├─ views/            Login / Home / Quiz / Wrong / Bookmarks / Stats / Admin
│  │  ├─ components/       AppHeader
│  │  ├─ stores/           auth / data / quiz（Pinia）
│  │  ├─ api.js  router.js  toast.js  styles.css
│  │  └─ main.js  App.vue
│  └─ vite.config.js       开发代理 /api → 127.0.0.1:3100
├─ server/                 Node.js 后端
│  ├─ src/
│  │  ├─ index.js          入口：中间件、路由挂载、静态托管
│  │  ├─ db.js             建表 + 题库种子导入
│  │  ├─ auth.js           JWT / Cookie / 权限中间件 / 限流
│  │  ├─ routes/           auth · questions · progress · admin
│  │  ├─ seed.js           题库导入脚本
│  │  └─ config.js         环境变量
│  ├─ scripts/make-admin.js
│  └─ seed/questions.json  题库种子（614 题）
├─ data/                   SQLite 数据库文件（运行时生成，挂载卷）
├─ Dockerfile  docker-compose.yml  .env.example  .dockerignore  .gitignore
└─ README.md
```

## 一、本地开发

需要 Node.js ≥ 22。

### 一键启动（Windows）

双击 `quiz-app\start-local.bat`，或在命令行执行：

```bat
start-local.bat         :: 自动安装依赖、构建前端、启动服务并打开 http://localhost:3000
start-local.bat dev     :: 开发模式：后端 3100 + Vite 5173（改代码热更新）
```

- 首次运行自动导入 614 题并创建本地管理员：`admin` / `admin123`（仅本地脚本默认值，可用环境变量 `ADMIN_USERNAME` / `ADMIN_PASSWORD` 覆盖）
- 注册邀请码默认 `sciau`（`INVITE_CODE` 覆盖），端口 `PORT` 覆盖
- 服务已在运行时再次双击，会直接打开浏览器
- 本地数据在 `data/mayuan.db`，删掉该文件即可重置；按 `Ctrl+C` 或关闭窗口停止服务

```bash
# 后端（端口 3100，首次启动自动建库并导入 614 题）
cd server
npm install
PORT=3100 npm run dev        # Windows PowerShell: $env:PORT=3100; npm run dev

# 前端（另开一个终端，端口 5173，/api 代理到 3100）
cd client
npm install
npm run dev
```

浏览器打开 http://localhost:5173 ，注册的第一个账号即管理员。

## 二、服务器部署（Docker Compose，推荐）

服务器装好 Docker 与 Docker Compose 后：

```bash
# 1. 把整个 quiz-app 目录传到服务器（scp / rsync / git 均可）
scp -r quiz-app root@你的服务器IP:/opt/

# 2. 配置环境变量
cd /opt/quiz-app
cp .env.example .env
#    编辑 .env：把 JWT_SECRET 改成随机串（openssl rand -hex 32）
#    如果用 HTTPS 访问，把 COOKIE_SECURE 设为 true

# 3. 构建并启动
docker compose up -d --build

# 4. 查看日志
docker compose logs -f
```

启动后访问 `http://服务器IP:3000`，注册的第一个账号自动成为管理员。

- 数据持久化在 `./data/mayuan.db`（挂载到容器 `/app/data`），重建容器不丢数据
- 升级：替换代码后 `docker compose up -d --build` 即可，数据库保留
- 改端口：改 `.env` 的 `APP_PORT`

> 如果服务器在国内、构建时 `npm ci` 很慢或卡在 better-sqlite3，可以在 `Dockerfile` 的两处 `npm ci` 前加一行
> `RUN npm config set registry https://registry.npmmirror.com`，镜像里已装好 python3/make/g++，预编译包拉不到时会自动源码编译。

## 三、服务器部署（不用 Docker）

```bash
# 后端
cd server && npm ci --omit=dev
JWT_SECRET=你的随机串 NODE_ENV=production PORT=3000 node src/index.js
# 推荐用 pm2 守护：
# pm2 start src/index.js --name mayuan-quiz --env production

# 前端构建（可本机构建后只上传 client/dist）
cd client && npm ci && npm run build
```

Node 会自动托管 `client/dist`。用 Nginx 反代示例：

```nginx
server {
    listen 80;
    server_name mayuan.你的域名.xyz;
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

## 四、域名与 HTTPS

项目本身不关心域名，三种接法任选：

1. **Cloudflare 代理**（推荐，配合已有 1216787.xyz）：DNS 加一条 A 记录指向服务器 IP，开启小云朵（橙色云），SSL/TLS 选 Flexible 或 Full；此时 `.env` 里 `COOKIE_SECURE=true`
2. **Nginx + 证书**：用 certbot 签 Let's Encrypt 证书，反代到 3000，`COOKIE_SECURE=true`
3. **cloudflared 隧道**：服务器上 `cloudflared tunnel run` 指到 `http://localhost:3000`，无需开放端口

> 注意：`COOKIE_SECURE=true` 时只能通过 HTTPS 登录；用 http 调试请设回 false。

## 五、环境变量

| 变量 | 默认值 | 说明 |
|---|---|---|
| `PORT` | `3000` | 监听端口 |
| `HOST` | `0.0.0.0` | 监听地址 |
| `NODE_ENV` | `development` | 生产环境设 `production` |
| `JWT_SECRET` | 开发默认值 | **生产必须设置**为随机串 |
| `JWT_EXPIRES` | `7d` | 登录有效期 |
| `COOKIE_SECURE` | `false` | HTTPS 下设为 `true` |
| `INVITE_CODE` | `sciau` | 注册邀请码（不区分大小写）；设为空字符串可关闭校验 |
| `ADMIN_USERNAME` | （空） | 自动创建的管理员用户名（该账号不存在时创建，已存在则不覆盖密码） |
| `ADMIN_PASSWORD` | （空） | 上述管理员密码 |
| `DATA_DIR` | `../data` | SQLite 所在目录 |
| `DB_FILE` | `$DATA_DIR/mayuan.db` | 数据库文件路径 |
| `CLIENT_DIST` | `../client/dist` | Vue 构建产物目录 |

## 六、管理员与题库维护

- 启动时若配置了 `ADMIN_USERNAME` / `ADMIN_PASSWORD` 且该账号不存在，会自动创建管理员（已存在则不改密码，忘记密码可删掉该用户后重启容器重建）；若未配置且库中无用户，则第一个注册的用户自动成为管理员
- 之后可在后台「用户管理」把其他用户设为管理员、或删除用户（同时清除其答题记录与收藏）
- 命令行提升管理员：`cd server && node scripts/make-admin.js <用户名>`
- 后台「题库管理」支持搜索题干 / ID、按章节题型筛选、分页、新增、编辑（点选项字母标记正确答案，多选可多选）、删除
- **导入 JSON**：粘贴题目数组，字段为 `chapter`、`type`（single/multi/judge）、`no`、`stem`、`options`、`answer`（判断题 `A`=正确、`B`=错误）；支持追加或替换全部
- 命令行重新导入题库：`cd server && npm run seed -- --force`（会清空答题记录）
- 修改或删除题目会同时清掉这道题的相关答题记录与收藏，避免脏数据

## 七、数据备份

整个数据库就是一个文件：

```bash
# 备份（WAL 模式下建议用 sqlite3 的在线备份，或先停容器再拷）
docker compose exec app sh -c 'ls -la /app/data'
cp data/mayuan.db data/mayuan.db.bak-$(date +%F)
```

恢复：停掉容器 → 用备份文件覆盖 `data/mayuan.db`（同时删掉同目录的 `-wal` / `-shm` 文件）→ 重新启动。

## 八、常见问题

- **登录成功但刷新又变回登录页**：多半是 HTTPS 下 `COOKIE_SECURE=false` 或 http 下设成了 `true`，改成与访问协议一致
- **首页显示 0 题**：首次启动时 `server/seed/questions.json` 没被拷进镜像，确认 Dockerfile 里 `COPY server/ ./server/` 成功
- **`/api` 返回 401**：登录已过期（默认 7 天），重新登录即可
- **想修改 / 关闭邀请码**：改 `.env` 里的 `INVITE_CODE` 后重启容器；设为空字符串即关闭邀请码校验
