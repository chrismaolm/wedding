import os
import re
import html
import json
import time
import uuid
import base64
import hashlib
import secrets
import urllib.parse
import urllib.request
from typing import List, Optional
from pathlib import Path

from fastapi import FastAPI, Depends, HTTPException, UploadFile, File, Form, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse, FileResponse, StreamingResponse, HTMLResponse
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.orm import Session

from config import Config
from database import (
    engine, get_db, init_db,
    WeddingCouple, WeddingPhoto, WeddingMusic, AdminUser, AdminSession,
)
from auth import (
    get_current_admin,
    verify_password,
    create_admin_session,
    revoke_session,
    change_admin_password,
    check_login_allowed,
    record_login_failure,
    clear_login_failures,
)

# 初始化 FastAPI 应用
app = FastAPI(
    title="Wedding Album API Server",
    description="婚礼电子相册前后端分离 Python+MySQL 服务端",
    version="1.0.0"
)

# 允许跨域资源共享 (CORS)
app.add_middleware(
    CORSMiddleware,
    allow_origins=Config.CORS_ORIGINS if "*" not in Config.CORS_ORIGINS else ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 挂载静态上传目录 (允许前端直接通过 /api/uploads/xxx.jpg 加载图片)
app.mount("/api/uploads", StaticFiles(directory=str(Config.UPLOAD_DIR)), name="uploads")

# 应用启动时自动检测连接并初始化表结构
@app.on_event("startup")
def on_startup():
    try:
        init_db()
        print(f"[OK] MySQL 数据库连接成功，服务运行于: http://{Config.SERVER_HOST}:{Config.SERVER_PORT}")
    except Exception as e:
        print(f"[ERROR] 数据库初始化失败: {e}")
        print("请检查 backend/.env 中的 MYSQL_HOST, MYSQL_USER, MYSQL_PASSWORD 是否正确，并确认 MySQL 服务已启动！")

# ==========================================================
# Pydantic 请求数据模型
# ==========================================================
class PhotoItemSchema(BaseModel):
    id: str
    url: str
    title: Optional[str] = ""
    quote: Optional[str] = ""
    caption: Optional[str] = ""
    likes: Optional[int] = 0
    date: Optional[str] = "2026.10.18"
    location: Optional[str] = ""
    isCustomUpload: Optional[bool] = False

class PhotosListRequest(BaseModel):
    photos: List[PhotoItemSchema]

class CoupleInfoSchema(BaseModel):
    partner1: Optional[str] = None
    partner2: Optional[str] = None
    date: Optional[str] = None
    venue: Optional[str] = None
    quote: Optional[str] = None
    vowSnippet: Optional[str] = None

class CoupleRequest(BaseModel):
    couple: Optional[CoupleInfoSchema] = None
    partner1: Optional[str] = None
    partner2: Optional[str] = None
    date: Optional[str] = None
    venue: Optional[str] = None
    quote: Optional[str] = None
    vowSnippet: Optional[str] = None

class MusicConfigSchema(BaseModel):
    source: str = "builtin"
    title: Optional[str] = "Serenade of Love (浪漫钢琴曲)"
    artist: Optional[str] = "Wedding Acoustic Melody"
    volume: Optional[float] = 0.70
    fileName: Optional[str] = None

class MusicRequest(BaseModel):
    music: Optional[MusicConfigSchema] = None
    customAudioDataUrl: Optional[str] = None
    fileName: Optional[str] = None

class PhotoUploadBase64Request(BaseModel):
    dataUrl: str
    filename: Optional[str] = "photo.jpg"

class AdminLoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=50)
    password: str = Field(min_length=1, max_length=128)

class AdminChangePasswordRequest(BaseModel):
    currentPassword: str
    newPassword: str

# ==========================================================
# 管理员认证接口
# ==========================================================
@app.post("/api/admin/login", summary="管理员登录")
def admin_login(payload: AdminLoginRequest, request: Request, db: Session = Depends(get_db)):
    check_login_allowed(request)

    username = payload.username.strip()
    user = db.query(AdminUser).filter(AdminUser.username == username).first()
    if user is None or not verify_password(payload.password, user.password_hash):
        record_login_failure(request)
        raise HTTPException(status_code=401, detail="用户名或密码错误")

    clear_login_failures(request)
    token, expires_at = create_admin_session(db, user)
    return {
        "success": True,
        "token": token,
        "username": user.username,
        "expiresAt": expires_at.strftime("%Y-%m-%dT%H:%M:%SZ"),
    }

@app.post("/api/admin/logout", summary="管理员退出登录")
def admin_logout(
    request: Request,
    db: Session = Depends(get_db),
    _admin: AdminUser = Depends(get_current_admin),
):
    header = request.headers.get("authorization", "")
    token = header[7:].strip() if header.lower().startswith("bearer ") else ""
    if token:
        revoke_session(db, token)
    return {"success": True}

@app.get("/api/admin/me", summary="校验登录状态并获取当前管理员信息")
def admin_me(admin: AdminUser = Depends(get_current_admin)):
    return {"success": True, "username": admin.username}

@app.post("/api/admin/change-password", summary="修改管理员密码")
def admin_change_password(
    payload: AdminChangePasswordRequest,
    db: Session = Depends(get_db),
    admin: AdminUser = Depends(get_current_admin),
):
    new_token = change_admin_password(
        db, admin, payload.currentPassword, payload.newPassword
    )
    return {"success": True, "token": new_token, "message": "密码修改成功"}

# ==========================================================
# 辅助函数: 保存 Base64 图片为本地磁盘文件
# ==========================================================
def save_base64_image(data_url: str, prefix: str = "photo") -> str:
    """提取 Base64 图片数据并存储为磁盘物理文件，返回可访问的 URL"""
    if not data_url or not isinstance(data_url, str):
        return data_url
    if not data_url.startswith("data:image/"):
        return data_url

    match = re.match(r"^data:image/([a-zA-Z0-9+]+);base64,(.+)$", data_url)
    if not match:
        return data_url

    ext = match.group(1).lower()
    if ext == "jpeg":
        ext = "jpg"
    if ext not in ["jpg", "jpeg", "png", "webp", "gif"]:
        ext = "jpg"

    file_name = f"{prefix}_{int(time.time())}_{uuid.uuid4().hex[:6]}.{ext}"
    file_path = Config.UPLOAD_DIR / file_name

    try:
        image_bytes = base64.b64decode(match.group(2))
        with open(file_path, "wb") as f:
            f.write(image_bytes)
        return f"/api/uploads/{file_name}"
    except Exception as e:
        print(f"[Error] 保存 Base64 图片失败: {e}")
        return data_url

# ==========================================================
# API 路由接口定义
# ==========================================================

@app.get("/api/health", summary="健康检查接口")
def health_check(db: Session = Depends(get_db)):
    try:
        # 执行简单的 SQL 查询检测数据库活性
        db.execute(text("SELECT 1"))
        return {"status": "ok", "database": "connected", "time": time.strftime("%Y-%m-%d %H:%M:%S")}
    except Exception as e:
        return {"status": "degraded", "database_error": str(e)}

@app.get("/api/wedding-data", summary="获取婚礼相册完整数据 (全量数据同步)")
def get_wedding_data(db: Session = Depends(get_db)):
    """返回新人资料、相册列表以及背景音乐配置"""
    # 1. 查询新人资料
    couple = db.query(WeddingCouple).filter(WeddingCouple.id == 1).first()
    if not couple:
        couple = WeddingCouple(
            id=1,
            partner1="毛路明",
            partner2="扶莹莹",
            wedding_date="2026.11.13 农历十月初五",
            venue="安阳市汤阴县中翊酒店水晶厅",
            quote="执子之手，与子偕老",
            vow_snippet="愿以柴米油盐之温情，共度往后每一个日出日落。"
        )
        db.add(couple)
        db.commit()
        db.refresh(couple)

    # 2. 查询相册照片 (按照 sort_order 升序排序)
    photos = db.query(WeddingPhoto).order_by(WeddingPhoto.sort_order.asc(), WeddingPhoto.created_at.asc()).all()

    # 3. 查询背景音乐设置
    music = db.query(WeddingMusic).filter(WeddingMusic.id == 1).first()
    if not music:
        music = WeddingMusic(
            id=1,
            source="builtin",
            title="Serenade of Love (浪漫钢琴曲)",
            artist="Wedding Acoustic Melody",
            volume=0.70
        )
        db.add(music)
        db.commit()
        db.refresh(music)

    # 检查是否有自定义音频文件
    custom_audio_file = Config.UPLOAD_DIR / "custom_music.mp3"
    has_custom_audio = custom_audio_file.exists() or (music.source == "uploaded")

    return {
        "couple": couple.to_dict(),
        "photos": [p.to_dict() for p in photos],
        "music": music.to_dict(),
        "hasCustomAudio": has_custom_audio,
        "customAudioUrl": "/api/music/audio" if has_custom_audio else None
    }

@app.post("/api/photos", summary="全量保存/更新照片列表 (需管理员登录)")
def save_photos(
    request: PhotosListRequest,
    db: Session = Depends(get_db),
    _admin: AdminUser = Depends(get_current_admin),
):
    """保存或更新相册列表并持久化至 MySQL"""
    incoming_photos = request.photos

    # 开启数据库事务更新
    try:
        # 清空旧相册记录并替换为最新顺序的记录
        db.query(WeddingPhoto).delete()

        sanitized_photos = []
        for idx, item in enumerate(incoming_photos):
            photo_url = item.url
            # 如果是 base64 数据，自动转存为静态图片
            if photo_url and photo_url.startswith("data:image/"):
                photo_url = save_base64_image(photo_url, prefix=f"photo_{idx}")

            db_photo = WeddingPhoto(
                id=item.id,
                url=photo_url,
                title=item.title or "",
                quote=item.quote or "",
                caption=item.caption or "",
                likes=item.likes or 0,
                date_str=item.date or "2026.10.18",
                location=item.location or "",
                sort_order=idx,
                is_custom_upload=bool(item.isCustomUpload)
            )
            db.add(db_photo)
            sanitized_photos.append(db_photo.to_dict())

        db.commit()
        return {"success": True, "count": len(sanitized_photos), "photos": sanitized_photos}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"保存照片失败: {e}")

@app.post("/api/photos/upload", summary="上传单张照片 (需管理员登录)")
async def upload_photo(
    request: Request,
    file: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db),
    _admin: AdminUser = Depends(get_current_admin),
):
    """保存上传的照片文件至服务端磁盘并返回轻量静态访问 URL"""
    try:
        # 情况 A: Multipart 表单文件上传
        if file and file.filename:
            ext = Path(file.filename).suffix.lower() or ".jpg"
            file_name = f"user_photo_{int(time.time())}_{uuid.uuid4().hex[:6]}{ext}"
            file_path = Config.UPLOAD_DIR / file_name

            contents = await file.read()
            with open(file_path, "wb") as f:
                f.write(contents)

            return {
                "success": True,
                "url": f"/api/uploads/{file_name}",
                "originalName": file.filename
            }

        # 情况 B: JSON 格式包含 Base64 dataUrl
        body = await request.json()
        data_url = body.get("dataUrl")
        filename = body.get("filename", "uploaded_photo.jpg")
        if not data_url:
            raise HTTPException(status_code=400, detail="缺少 dataUrl 参数")

        saved_url = save_base64_image(data_url, prefix="user_photo")
        return {
            "success": True,
            "url": saved_url,
            "originalName": filename
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"照片上传处理失败: {e}")

@app.post("/api/photos/{photo_id}/like", summary="为某张照片点赞祝福")
def like_photo(photo_id: str, db: Session = Depends(get_db)):
    """对特定照片增加一次祝福点赞"""
    photo = db.query(WeddingPhoto).filter(WeddingPhoto.id == photo_id).first()
    if not photo:
        return JSONResponse(status_code=404, content={"error": "照片未找到"})

    photo.likes = (photo.likes or 0) + 1
    db.commit()
    db.refresh(photo)
    return {"success": True, "photo": photo.to_dict()}

@app.post("/api/couple", summary="修改并保存新人与婚礼资料 (需管理员登录)")
def update_couple_info(
    request: CoupleRequest,
    db: Session = Depends(get_db),
    _admin: AdminUser = Depends(get_current_admin),
):
    """更新新人姓名、婚礼日期、场地与誓言并持久化至 MySQL"""
    couple = db.query(WeddingCouple).filter(WeddingCouple.id == 1).first()
    if not couple:
        couple = WeddingCouple(id=1)
        db.add(couple)

    # 提取嵌套或平铺字段
    c = request.couple
    p1 = (c.partner1 if c and c.partner1 else None) or request.partner1
    p2 = (c.partner2 if c and c.partner2 else None) or request.partner2
    date_val = (c.date if c and c.date else None) or request.date
    venue_val = (c.venue if c and c.venue else None) or request.venue
    quote_val = (c.quote if c and c.quote else None) or request.quote
    vow_val = (c.vowSnippet if c and c.vowSnippet is not None else None) or request.vowSnippet

    if p1:
        couple.partner1 = p1.strip()
    if p2:
        couple.partner2 = p2.strip()
    if date_val:
        couple.wedding_date = date_val.strip()
    if venue_val:
        couple.venue = venue_val.strip()
    if quote_val:
        couple.quote = quote_val.strip()
    if vow_val is not None:
        couple.vow_snippet = vow_val.strip()

    db.commit()
    db.refresh(couple)
    return {"success": True, "couple": couple.to_dict()}

@app.post("/api/music", summary="更新背景音乐配置 (需管理员登录)")
def update_music_config(
    request: MusicRequest,
    db: Session = Depends(get_db),
    _admin: AdminUser = Depends(get_current_admin),
):
    """更新背景音乐选项及音量"""
    music_record = db.query(WeddingMusic).filter(WeddingMusic.id == 1).first()
    if not music_record:
        music_record = WeddingMusic(id=1)
        db.add(music_record)

    if request.music:
        music_record.source = request.music.source
        music_record.title = request.music.title or music_record.title
        music_record.artist = request.music.artist or music_record.artist
        music_record.volume = request.music.volume if request.music.volume is not None else music_record.volume
        if request.music.fileName:
            music_record.file_name = request.music.fileName

    # 如果带有 base64 音乐流，写入为本地 custom_music.mp3
    if request.customAudioDataUrl:
        try:
            match = re.match(r"^data:([^;]+);base64,(.+)$", request.customAudioDataUrl)
            if match:
                raw_bytes = base64.b64decode(match.group(2))
                audio_target = Config.UPLOAD_DIR / "custom_music.mp3"
                with open(audio_target, "wb") as f:
                    f.write(raw_bytes)
                music_record.audio_path = str(audio_target)
                music_record.file_name = request.fileName or "custom_wedding_song.mp3"
                music_record.source = "uploaded"
        except Exception as e:
            print(f"[Error] 保存自定义音频失败: {e}")

    # 如果传入 null，代表清除自定义音乐
    if request.customAudioDataUrl is None and request.music and request.music.source == "builtin":
        audio_target = Config.UPLOAD_DIR / "custom_music.mp3"
        if audio_target.exists():
            try:
                os.remove(audio_target)
            except Exception:
                pass
        music_record.file_name = None
        music_record.audio_path = None

    db.commit()
    db.refresh(music_record)
    return {"success": True, "music": music_record.to_dict()}

@app.post("/api/music/upload", summary="上传自定义婚礼背景音乐 MP3 (需管理员登录)")
async def upload_music_binary(
    request: Request,
    db: Session = Depends(get_db),
    _admin: AdminUser = Depends(get_current_admin),
):
    """接收 MP3 二进制流或表单并存入磁盘"""
    try:
        content_type = request.headers.get("content-type", "")
        audio_target = Config.UPLOAD_DIR / "custom_music.mp3"
        file_name = request.query_params.get("fileName", "custom_wedding_song.mp3")

        # 读取二进制请求体
        audio_bytes = await request.body()
        if not audio_bytes:
            raise HTTPException(status_code=400, detail="音频数据为空")

        with open(audio_target, "wb") as f:
            f.write(audio_bytes)

        # 更新数据库
        music_record = db.query(WeddingMusic).filter(WeddingMusic.id == 1).first()
        if not music_record:
            music_record = WeddingMusic(id=1)
            db.add(music_record)

        clean_title = Path(file_name).stem or "自选婚礼背景音乐"
        music_record.source = "uploaded"
        music_record.title = clean_title
        music_record.artist = "自选婚礼背景音乐"
        music_record.file_name = file_name
        music_record.audio_path = str(audio_target)

        db.commit()
        return {
            "success": True,
            "audioUrl": f"/api/music/audio?t={int(time.time())}",
            "fileName": file_name
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"音频上传保存失败: {e}")

@app.get("/api/music/audio", summary="流式播放自定义背景音乐 MP3")
def stream_music_audio():
    """提供支持分段 Range 请求的高性能 MP3 流媒体播放服务"""
    audio_file = Config.UPLOAD_DIR / "custom_music.mp3"
    if not audio_file.exists():
        raise HTTPException(status_code=404, detail="未找到自定义背景音乐")

    return FileResponse(
        path=str(audio_file),
        media_type="audio/mpeg",
        headers={
            "Accept-Ranges": "bytes",
            "Cache-Control": "public, max-age=86400"
        }
    )

# ==========================================================
# 微信 JS-SDK 分享卡片 (自定义标题 / 描述 / 缩略图, 点击卡片跳转相册)
# ==========================================================
_wechat_token_cache = {"access_token": "", "expires_at": 0.0}
_wechat_ticket_cache = {"ticket": "", "expires_at": 0.0}

def _wechat_configured() -> bool:
    return bool(Config.WECHAT_APP_ID and Config.WECHAT_APP_SECRET)

def _fetch_wechat_json(url: str) -> dict:
    with urllib.request.urlopen(url, timeout=8) as resp:
        return json.loads(resp.read().decode("utf-8"))

def _get_wechat_access_token() -> str:
    now = time.time()
    if _wechat_token_cache["access_token"] and _wechat_token_cache["expires_at"] > now:
        return _wechat_token_cache["access_token"]
    params = urllib.parse.urlencode({
        "grant_type": "client_credential",
        "appid": Config.WECHAT_APP_ID,
        "secret": Config.WECHAT_APP_SECRET,
    })
    data = _fetch_wechat_json(f"https://api.weixin.qq.com/cgi-bin/token?{params}")
    token = data.get("access_token")
    if not token:
        raise RuntimeError(f"获取 access_token 失败: {data.get('errmsg') or data}")
    _wechat_token_cache.update({
        "access_token": token,
        "expires_at": now + max(60, int(data.get("expires_in", 7200)) - 300),
    })
    return token

def _get_wechat_jsapi_ticket() -> str:
    now = time.time()
    if _wechat_ticket_cache["ticket"] and _wechat_ticket_cache["expires_at"] > now:
        return _wechat_ticket_cache["ticket"]
    token = _get_wechat_access_token()
    params = urllib.parse.urlencode({"access_token": token, "type": "jsapi"})
    data = _fetch_wechat_json(f"https://api.weixin.qq.com/cgi-bin/ticket/getticket?{params}")
    ticket = data.get("ticket")
    if not ticket:
        raise RuntimeError(f"获取 jsapi_ticket 失败: {data.get('errmsg') or data}")
    _wechat_ticket_cache.update({
        "ticket": ticket,
        "expires_at": now + max(60, int(data.get("expires_in", 7200)) - 300),
    })
    return ticket

@app.get("/api/wechat/jsapi-signature", summary="获取微信 JS-SDK 分享签名")
def wechat_jsapi_signature(url: str = ""):
    """返回 wx.config 所需的签名信息; 未配置公众号时返回 enabled=false"""
    if not _wechat_configured():
        return {"enabled": False, "reason": "not_configured"}

    page_url = (url or "").split("#")[0].strip()
    if not page_url:
        raise HTTPException(status_code=400, detail="缺少 url 参数")

    try:
        ticket = _get_wechat_jsapi_ticket()
    except Exception as exc:
        print(f"[WeChat] 获取 jsapi_ticket 失败: {exc}")
        return {"enabled": False, "reason": "ticket_error"}

    nonce = secrets.token_hex(8)
    timestamp = int(time.time())
    raw = f"jsapi_ticket={ticket}&noncestr={nonce}&timestamp={timestamp}&url={page_url}"
    signature = hashlib.sha1(raw.encode("utf-8")).hexdigest()
    return {
        "enabled": True,
        "appId": Config.WECHAT_APP_ID,
        "timestamp": timestamp,
        "nonceStr": nonce,
        "signature": signature,
    }

# ==========================================================
# 微信/社交链接分享卡片 meta 注入 (服务端渲染首屏 HTML 时写入动态标题、描述与缩略图)
# ==========================================================
FRONTEND_DIST = Path(__file__).resolve().parent.parent / "dist"
FRONTEND_INDEX = FRONTEND_DIST / "index.html"
DEFAULT_SHARE_IMAGE = "/assets/images/wedding_ceremony_kiss_1793610176434.jpg"

def _absolute_media_url(request: Request, url: str) -> str:
    if not url:
        url = DEFAULT_SHARE_IMAGE
    if url.startswith("http://") or url.startswith("https://"):
        return url
    return str(request.base_url).rstrip("/") + (url if url.startswith("/") else f"/{url}")

def _inject_share_meta(html_text: str, title: str, desc: str, image_url: str, page_url: str) -> str:
    def esc(value: str) -> str:
        return html.escape(value or "", quote=True)

    replacements = [
        (r"<title>.*?</title>", f"<title>{esc(title)}</title>"),
        (r'<meta name="description" content="[^"]*"', f'<meta name="description" content="{esc(desc)}"'),
        (r'<meta property="og:title" content="[^"]*"', f'<meta property="og:title" content="{esc(title)}"'),
        (r'<meta property="og:description" content="[^"]*"', f'<meta property="og:description" content="{esc(desc)}"'),
        (r'<meta property="og:image" content="[^"]*"', f'<meta property="og:image" content="{esc(image_url)}"'),
    ]
    for pattern, repl in replacements:
        html_text = re.sub(pattern, repl, html_text, count=1, flags=re.S)

    if 'property="og:url"' not in html_text:
        extra = (
            f'\n    <meta property="og:url" content="{esc(page_url)}" />'
            f'\n    <meta name="twitter:image" content="{esc(image_url)}" />'
        )
        html_text = html_text.replace("</head>", extra + "\n  </head>", 1)
    return html_text

@app.get("/", include_in_schema=False)
def serve_frontend_index(request: Request, db: Session = Depends(get_db)):
    """返回前台页面, 并把新人资料、首图注入为微信/社交分享卡片信息"""
    if not FRONTEND_INDEX.is_file():
        raise HTTPException(status_code=404, detail="前端尚未构建, 请先执行 npm run build")

    html_text = FRONTEND_INDEX.read_text(encoding="utf-8")
    try:
        couple = db.query(WeddingCouple).filter(WeddingCouple.id == 1).first()
        first_photo = (
            db.query(WeddingPhoto)
            .order_by(WeddingPhoto.sort_order.asc(), WeddingPhoto.created_at.asc())
            .first()
        )
        partner1 = couple.partner1 if couple else "毛路明"
        partner2 = couple.partner2 if couple else "扶莹莹"
        date_text = couple.wedding_date if couple else "2026.11.13 农历十月初五"
        venue = couple.venue if couple else "安阳市汤阴县中翊酒店水晶厅"
        quote = couple.quote if couple else "执子之手，与子偕老"
        title = f"{partner1} ＆ {partner2} · 婚礼相册邀请函"
        desc = f"诚邀见证 {date_text} · {venue} · {quote}"
        image_url = _absolute_media_url(request, first_photo.url if first_photo else "")
    except Exception as exc:
        print(f"[ShareMeta] 读取分享资料失败: {exc}")
        title = "婚礼相册邀请函"
        desc = "诚邀见证我们的婚礼 · 执子之手，与子偕老"
        image_url = _absolute_media_url(request, "")

    page_url = str(request.base_url)
    return HTMLResponse(_inject_share_meta(html_text, title, desc, image_url, page_url))

# ==========================================================
# 托管前端打包产物 (执行 npm run build 后, 仅启动本服务即可访问前台与后台)
# /api 路由注册在挂载之前, 优先匹配; 其余请求回落到 dist 静态文件
# ==========================================================
if FRONTEND_DIST.is_dir():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIST), html=True), name="frontend")

# 允许直接执行 python app.py 启动服务
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app:app",
        host=Config.SERVER_HOST,
        port=Config.SERVER_PORT,
        reload=True
    )
