# 婚礼电子相册 · 毛路明 & 扶莹莹

前台祝福相册（React + Vite + Tailwind）+ 后台管理端（`/admin.html`）+ Python FastAPI + MySQL 数据服务。

## 功能概览

- **前台 `/`**：婚礼相册轮播、点赞祝福、背景音乐、倒计时、微信分享海报，数据全部来自 MySQL 接口。
- **分享到微信**：页面底部「分享给亲友」可预览并发送带缩略图的链接卡片，点击卡片直达相册；配置公众号 `WECHAT_APP_ID` / `WECHAT_APP_SECRET` 后可自定义卡片标题、描述与缩略图（详见 `backend/README.md`）。
- **后台 `/admin.html`**：管理员登录后可上传/排序/编辑/删除照片、上传与切换背景音乐、修改新人资料、修改登录密码。
- 前台页面不再包含任何隐藏管理入口（原三连击/长按 "&"、红点入口已删除），所有写操作均需管理员 Bearer Token。

## 快速启动

### 1. 启动后端（MySQL + FastAPI）

```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\python -m pip install -r requirements.txt
# 按 backend/.env.example 创建 backend/.env 并填写 MySQL 连接信息
.venv\Scripts\python -m uvicorn app:app --host 0.0.0.0 --port 8000
```

后端首次启动会自动建库建表、写入默认相册数据，并创建管理员账号（默认 `admin / admin123`，可通过 `ADMIN_USERNAME` / `ADMIN_INITIAL_PASSWORD` 修改初始值）。

- 健康检查：`http://localhost:8000/api/health`
- 接口文档：`http://localhost:8000/docs`

### 2. 启动前端开发服务器

```bash
npm install
npm run dev
```

- 前台：`http://localhost:3000/`
- 后台：`http://localhost:3000/admin.html`
- `/api` 请求由 Vite 代理到 `http://127.0.0.1:8000`（可用 `VITE_API_BASE_URL` 覆盖）。

### 3. 生产部署（单服务）

```bash
npm run build
```

构建产物 `dist/` 会被 FastAPI 自动托管，只需运行后端即可同时访问前台、后台与 API：

- 前台：`http://<服务器IP>:8000/`
- 后台：`http://<服务器IP>:8000/admin.html`

也可以使用 `npm run preview`（预览构建产物，并同样代理 `/api` 到后端）。

## 管理员账号

| 项目 | 默认值 |
|---|---|
| 后台地址 | `/admin.html` |
| 用户名 | `admin` |
| 初始密码 | `admin123` |

> 登录后请在后台「安全设置」中立即修改密码。密码使用 PBKDF2-SHA256 加盐哈希存储，会话 Token 仅以哈希形式存入数据库，默认 7 天有效。

## 目录结构

```
backend/        FastAPI + SQLAlchemy + MySQL 后端（认证、照片、音乐、资料、上传）
src/            前台页面与组件
src/admin/      后台管理端页面 (登录 / 仪表盘 / 照片 / 音乐 / 资料 / 安全)
admin.html      后台入口 HTML
public/assets/  静态图片资源（前后台共用）
```