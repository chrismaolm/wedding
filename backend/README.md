# 婚礼相册 Python + MySQL 后端服务

本目录是前后端分离架构中的 **Python 后端** 部分，用于实现婚礼相册的数据持久化存储（MySQL）、照片与 MP3 上传管理、点赞祝福等功能。

---

## 🛠 技术选型
- **Web 框架**：FastAPI (异步高性能、自动生成 Swagger API 文档)
- **数据库**：MySQL (本地部署持久化存储，字符集 utf8mb4)
- **ORM**：SQLAlchemy 2.0 + PyMySQL
- **API 规范**：RESTful + CORS 跨域支持

---

## 🚀 本地部署运行步骤

### 第一步：准备 MySQL 数据库并导入 SQL 语句

你可以选择以下 **任意一种方式** 部署本地 MySQL：

#### 方式 1：使用 Docker 一键启动 (最推荐，免安装 MySQL)
如果你的电脑安装了 Docker，只需在 `backend` 目录下执行：
```bash
docker compose up -d
```
> 这会自动启动一个 MySQL 8.0 容器，并自动导入 `schema.sql` 完成数据库和表结构的全部初始化！
> 默认 root 密码为 `root`，端口 `3306`。

#### 方式 2：使用电脑已安装的 MySQL 导入
1. 打开本地终端（Terminal 或 CMD / PowerShell），导入初始化脚本：
   ```bash
   # 在终端直接导入 (推荐)
   mysql -u root -p < schema.sql
   ```
   或者登录 MySQL 后执行：
   ```sql
   source /你的项目路径/backend/schema.sql;
   ```
> 该脚本会自动创建 `wedding_db` 数据库、三张核心业务数据表（新人资料表、照片表、音乐表）并初始化“毛路明 & 扶莹莹”的婚礼相册数据。

---

### 第二步：安装 Python 依赖环境

推荐在 `backend` 目录下创建独立的虚拟环境：

```bash
# 1. 进入 backend 目录
cd backend

# 2. 创建 Python 虚拟环境 (以 Python 3.9+ 为例)
python -m venv venv

# 3. 激活虚拟环境
# Windows (PowerShell):
.\venv\Scripts\Activate.ps1
# Windows (CMD):
.\venv\Scripts\activate.bat
# macOS / Linux:
source venv/bin/activate

# 4. 安装依赖包
pip install -r requirements.txt
```

---

### 第三步：配置数据库连接 (`.env`)

复制环境配置文件模板：
```bash
cp .env.example .env
```

打开 `.env` 文件，修改其中的数据库密码：
```env
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=你的本地MySQL真实密码
MYSQL_DATABASE=wedding_db

BACKEND_HOST=0.0.0.0
BACKEND_PORT=8000
```

---

### 第四步：测试数据库连接并启动服务

在启动服务前，可先运行快速诊断脚本测试数据库连通性：
```bash
python test_connection.py
```
> 如果连接正常，它会输出 `[OK] 成功连接至 MySQL 服务器！` 并显示已初始化的照片和新人信息。

然后执行以下命令启动后端服务：
```bash
python app.py
```
或者使用 `uvicorn` 命令启动：
```bash
uvicorn app:app --reload --host 0.0.0.0 --port 8000
```

当看到控制台输出：
```text
[OK] MySQL 数据库连接成功，服务运行于: http://0.0.0.0:8000
INFO: Uvicorn running on http://0.0.0.0:8000 (Press CTRL+C to quit)
```
即代表后端已成功启动！

- **在线交互式 API 调试文档（Swagger UI）**：访问 [http://localhost:8000/docs](http://localhost:8000/docs) 即可查看并在线测试所有接口。

---

### 第五步：前端连接配置

前端（项目根目录）通过 Vite 代理与本地 Python 后端建立连接（默认 `/api` → `http://127.0.0.1:8000`，可用 `VITE_API_BASE_URL` 覆盖）：

1. 在项目根目录安装依赖并启动前端：
   ```bash
   npm install
   npm run dev
   ```
2. 访问地址：
   - 前台相册：[http://localhost:3000](http://localhost:3000)
   - 后台管理：[http://localhost:3000/admin.html](http://localhost:3000/admin.html)
3. 执行 `npm run build` 后，`dist/` 会被 FastAPI 自动托管，生产环境只需运行后端一个进程：
   - 前台：`http://<服务器IP>:8000/`
   - 后台：`http://<服务器IP>:8000/admin.html`

---

## 🔐 后台管理入口与管理员认证

- **后台入口**：`/admin.html`（前台页面不含任何隐藏管理入口）
- **默认管理员**：`admin / admin123`（首次启动自动创建，可在 `.env` 中通过 `ADMIN_USERNAME`、`ADMIN_INITIAL_PASSWORD` 配置）
- **安全机制**：
  - 密码使用 PBKDF2-SHA256 (26 万次迭代) 加盐哈希存储；
  - 登录成功后发放随机 Bearer Token，数据库中仅保存其 SHA-256 哈希，默认 7 天有效（`ADMIN_SESSION_DAYS`）；
  - 所有写接口（照片、资料、音乐、上传）均需 `Authorization: Bearer <token>`，访客仅可读取数据与点赞；
  - 连续登录失败触发限流锁定；修改密码后自动吊销全部旧会话。

---

## 💬 微信分享卡片（可选配置）

分享到微信时展示「缩略图 + 标题 + 描述」的链接卡片，点击卡片跳转相册：

1. **兜底方案（无需配置）**：后端在返回前台首页时会自动把新人资料与相册首图注入为 `og:title / og:description / og:image`，微信及多数社交平台抓取链接时即可显示带缩略图的卡片。
2. **自定义卡片（推荐）**：在 `backend/.env` 中配置微信公众号的 `WECHAT_APP_ID` 与 `WECHAT_APP_SECRET`，并在公众号后台「设置与开发 → 公众号设置 → 功能设置」中把部署域名加入 **JS接口安全域名**；页面需通过 HTTPS 访问。配置后前端会自动调用 `/api/wechat/jsapi-signature` 完成 `wx.config`，使用 `updateAppMessageShareData` / `updateTimelineShareData` 指定卡片标题、描述、缩略图与跳转链接。

> 未配置或公众号无分享权限时，功能会自动降级为普通链接卡片，不影响页面使用。

## 📋 API 接口列表

| 请求方式 | 接口路由 | 功能描述 | 需登录 |
|---|---|---|---|
| `GET` | `/api/health` | 后端与 MySQL 数据库活性健康检查 | 否 |
| `GET` | `/api/wedding-data` | 获取婚礼全量数据（新人资料 + 相册列表 + 背景音乐） | 否 |
| `POST` | `/api/admin/login` | 管理员登录，返回 Bearer Token | 否 |
| `POST` | `/api/admin/logout` | 退出登录并吊销当前 Token | 是 |
| `GET` | `/api/admin/me` | 校验登录状态并获取当前管理员用户名 | 是 |
| `POST` | `/api/admin/change-password` | 修改管理员密码（返回新 Token，吊销旧会话） | 是 |
| `POST` | `/api/photos` | 保存并更新相册照片列表与排序 | 是 |
| `POST` | `/api/photos/upload` | 上传婚礼照片（支持 Base64 / Multipart 表单） | 是 |
| `POST` | `/api/photos/{photo_id}/like` | 照片祝福点赞 (+1) | 否 |
| `POST` | `/api/couple` | 更新新人姓名、结婚日期、场地与誓言 | 是 |
| `POST` | `/api/music` | 保存背景音乐配置（切换内置浪漫钢琴曲或自定义乐曲） | 是 |
| `POST` | `/api/music/upload` | 上传自选婚礼背景音乐 MP3 文件 | 是 |
| `GET` | `/api/music/audio` | 流式播放背景音乐 MP3（支持断点续传） | 否 |
| `GET` | `/api/wechat/jsapi-signature` | 获取微信 JS-SDK 分享签名（未配置公众号时返回 enabled=false） | 否 |
| `GET` | `/api/uploads/{filename}` | 访问已上传的婚纱照静态资源 | 否 |
