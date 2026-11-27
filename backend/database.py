from sqlalchemy import create_engine, Column, Integer, String, Text, Float, Boolean, DateTime
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import declarative_base, sessionmaker
from datetime import datetime
from config import Config

_DB_URL = Config.get_sqlalchemy_database_url()

# 创建数据库引擎 (带有连接池与心跳检测)
engine = create_engine(
    _DB_URL,
    pool_size=10,
    max_overflow=20,
    pool_recycle=3600,
    pool_pre_ping=True,  # 自动重连断开的连接
    echo=False,
    connect_args={"check_same_thread": False} if _DB_URL.startswith("sqlite") else {},
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

# ==========================================================
# 1. 新人与婚礼资料数据模型
# ==========================================================
class WeddingCouple(Base):
    __tablename__ = "wedding_couple"

    id = Column(Integer, primary_key=True, index=True)
    partner1 = Column(String(50), nullable=False, default="毛路明")
    partner2 = Column(String(50), nullable=False, default="扶莹莹")
    wedding_date = Column(String(100), nullable=False, default="2026.11.13 农历十月初五")
    venue = Column(String(255), nullable=False, default="安阳市汤阴县中翊酒店水晶厅")
    quote = Column(String(255), default="执子之手，与子偕老")
    vow_snippet = Column(Text, default="愿以柴米油盐之温情，共度往后每一个日出日落。")
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    def to_dict(self):
        return {
            "partner1": self.partner1,
            "partner2": self.partner2,
            "date": self.wedding_date,
            "venue": self.venue,
            "quote": self.quote,
            "vowSnippet": self.vow_snippet or ""
        }

# ==========================================================
# 2. 婚礼照片数据模型
# ==========================================================
class WeddingPhoto(Base):
    __tablename__ = "wedding_photos"

    id = Column(String(100), primary_key=True, index=True)
    url = Column(Text, nullable=False)
    title = Column(String(100), default="")
    quote = Column(Text, default="")
    caption = Column(Text, default="")
    likes = Column(Integer, default=0)
    date_str = Column(String(50), default="2026.10.18")
    location = Column(String(150), default="")
    sort_order = Column(Integer, default=0, index=True)
    is_custom_upload = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "url": self.url,
            "title": self.title or "",
            "quote": self.quote or "",
            "caption": self.caption or "",
            "likes": self.likes or 0,
            "date": self.date_str or "2026.10.18",
            "location": self.location or "",
            "isCustomUpload": bool(self.is_custom_upload)
        }

# ==========================================================
# 3. 婚礼背景音乐数据模型
# ==========================================================
class WeddingMusic(Base):
    __tablename__ = "wedding_music"

    id = Column(Integer, primary_key=True, index=True)
    source = Column(String(20), nullable=False, default="builtin")  # 'builtin' | 'uploaded'
    title = Column(String(150), nullable=False, default="Serenade of Love (浪漫钢琴曲)")
    artist = Column(String(100), default="Wedding Acoustic Melody")
    volume = Column(Float, default=0.7)
    file_name = Column(String(255), nullable=True)
    audio_path = Column(String(255), nullable=True)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    def to_dict(self):
        return {
            "source": self.source or "builtin",
            "title": self.title or "Serenade of Love (浪漫钢琴曲)",
            "artist": self.artist or "Wedding Acoustic Melody",
            "volume": float(self.volume) if self.volume is not None else 0.7,
            "fileName": self.file_name
        }

# ==========================================================
# 4. 后台管理员账号数据模型
# ==========================================================
class AdminUser(Base):
    __tablename__ = "admin_users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), nullable=False, unique=True, index=True)
    password_hash = Column(String(255), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

# ==========================================================
# 5. 管理员登录会话数据模型 (仅存 Token 哈希)
# ==========================================================
class AdminSession(Base):
    __tablename__ = "admin_sessions"

    token_hash = Column(String(64), primary_key=True)
    username = Column(String(50), nullable=False, index=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    expires_at = Column(DateTime, nullable=False, index=True)

# 获取数据库会话生成器 (FastAPI Dependency)
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def _ensure_mysql_database_exists() -> None:
    """若 MySQL 中目标数据库尚不存在, 自动创建 (utf8mb4)"""
    url = engine.url
    if url.get_backend_name() != "mysql":
        return
    try:
        conn = engine.connect()
        conn.close()
        return
    except OperationalError as e:
        code = e.orig.args[0] if getattr(e, "orig", None) and e.orig.args else None
        if code != 1049:
            raise

    import pymysql
    conn = pymysql.connect(
        host=url.host,
        port=url.port or 3306,
        user=url.username,
        password=url.password or "",
        charset="utf8mb4",
    )
    try:
        with conn.cursor() as cur:
            cur.execute(
                f"CREATE DATABASE IF NOT EXISTS `{url.database}` "
                "DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
            )
        conn.commit()
    finally:
        conn.close()
    print(f"[OK] 已自动创建 MySQL 数据库: {url.database}")

# 自动建表与初始数据检测注入
def init_db():
    _ensure_mysql_database_exists()
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        # 1. 检查并初始化新人数据
        if db.query(WeddingCouple).count() == 0:
            default_couple = WeddingCouple(
                id=1,
                partner1="毛路明",
                partner2="扶莹莹",
                wedding_date="2026.11.13 农历十月初五",
                venue="安阳市汤阴县中翊酒店水晶厅",
                quote="执子之手，与子偕老",
                vow_snippet="愿以柴米油盐之温情，共度往后每一个日出日落。"
            )
            db.add(default_couple)

        # 2. 检查并初始化背景音乐
        if db.query(WeddingMusic).count() == 0:
            default_music = WeddingMusic(
                id=1,
                source="builtin",
                title="Serenade of Love (浪漫钢琴曲)",
                artist="Wedding Acoustic Melody",
                volume=0.70
            )
            db.add(default_music)

        # 3. 检查并初始化默认照片
        if db.query(WeddingPhoto).count() == 0:
            initial_photos = [
                WeddingPhoto(
                    id="photo-1",
                    url="/assets/images/wedding_ceremony_kiss_1793610176434.jpg",
                    title="晨光誓约",
                    quote="与你同行，不问归期，所往皆是欢喜",
                    caption="“在众山与晨曦的见证下，我将余生托付于你。”",
                    likes=128,
                    date_str="2026.10.18",
                    location="海景庄园 · 誓言长廊",
                    sort_order=0,
                    is_custom_upload=False
                ),
                WeddingPhoto(
                    id="photo-2",
                    url="/assets/images/wedding_bouquet_portrait_1793610193222.jpg",
                    title="纯白捧花",
                    quote="愿执子之手，与子偕老，此生共白头",
                    caption="“微风轻拂过白裙与花枝，心动在此刻定格。”",
                    likes=96,
                    date_str="2026.10.18",
                    location="庄园后花园 · 阳光草坪",
                    sort_order=1,
                    is_custom_upload=False
                ),
                WeddingPhoto(
                    id="photo-3",
                    url="/assets/images/wedding_champagne_toast_1793610193307.jpg",
                    title="香槟欢庆",
                    quote="春水初生，春林初盛，十里春风不如你",
                    caption="“杯盏轻碰的清脆声，是挚友亲朋最真挚的祝福。”",
                    likes=152,
                    date_str="2026.10.18",
                    location="橄榄树林 · 晚宴长桌",
                    sort_order=2,
                    is_custom_upload=False
                ),
                WeddingPhoto(
                    id="photo-4",
                    url="/assets/images/wedding_reception_dance_1793610177843.jpg",
                    title="第一支舞",
                    quote="斯人若彩虹，遇上方知有",
                    caption="“星光垂落在旋转的裙摆上，世界只剩下彼此的呼吸。”",
                    likes=214,
                    date_str="2026.10.18",
                    location="石筑礼堂 · 晚宴舞池",
                    sort_order=3,
                    is_custom_upload=False
                ),
                WeddingPhoto(
                    id="photo-5",
                    url="/assets/images/wedding_rings_minimal_1793610178202.jpg",
                    title="信物相牵",
                    quote="以爱之名，共度余生，柴米油盐皆成诗",
                    caption="“执子之手，从青丝到白首的无言承诺。”",
                    likes=177,
                    date_str="2026.10.18",
                    location="晨光仪式台",
                    sort_order=4,
                    is_custom_upload=False
                )
            ]
            for p in initial_photos:
                db.add(p)

        db.commit()

        # 4. 检查并初始化默认管理员账号
        from auth import seed_default_admin
        seed_default_admin(db)
    except Exception as e:
        db.rollback()
        print(f"[Database Init Warning] {e}")
    finally:
        db.close()
