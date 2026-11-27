import os
from pathlib import Path
from dotenv import load_dotenv

# 加载 .env 配置文件 (如果存在)
env_path = Path(__file__).parent / ".env"
load_dotenv(dotenv_path=env_path)

class Config:
    # 可选: 完整的 SQLAlchemy 数据库连接串覆盖 (例如 sqlite:///./local.db, 留空则使用下方 MySQL 配置)
    DATABASE_URL: str = os.getenv("DATABASE_URL", "")

    # MySQL 数据库配置
    MYSQL_HOST: str = os.getenv("MYSQL_HOST", "127.0.0.1")
    MYSQL_PORT: int = int(os.getenv("MYSQL_PORT", "3306"))
    MYSQL_USER: str = os.getenv("MYSQL_USER", "root")
    MYSQL_PASSWORD: str = os.getenv("MYSQL_PASSWORD", "")
    MYSQL_DATABASE: str = os.getenv("MYSQL_DATABASE", "wedding_db")

    # 服务端监听配置
    SERVER_HOST: str = os.getenv("BACKEND_HOST", "0.0.0.0")
    SERVER_PORT: int = int(os.getenv("BACKEND_PORT", "8000"))

    # 管理员账号配置 (首次启动时自动创建, 登录后可在后台修改密码)
    ADMIN_USERNAME: str = os.getenv("ADMIN_USERNAME", "admin")
    ADMIN_INITIAL_PASSWORD: str = os.getenv("ADMIN_INITIAL_PASSWORD", "admin123")
    # 登录会话有效期 (天)
    ADMIN_SESSION_DAYS: int = int(os.getenv("ADMIN_SESSION_DAYS", "7"))

    # 微信 JS-SDK 分享卡片配置 (公众号 AppID / AppSecret, 留空则退化为普通链接卡片)
    WECHAT_APP_ID: str = os.getenv("WECHAT_APP_ID", "")
    WECHAT_APP_SECRET: str = os.getenv("WECHAT_APP_SECRET", "")

    # 文件上传目录 (保存上传的婚纱照和自定义MP3)
    UPLOAD_DIR: Path = Path(__file__).parent / "uploads"

    # CORS 跨域白名单 (允许前端 React 页面进行跨域 API 请求)
    CORS_ORIGINS: list = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173,*"
        ).split(",")
        if origin.strip()
    ]

    @classmethod
    def get_sqlalchemy_database_url(cls) -> str:
        """生成 SQLAlchemy 格式的数据库连接字符串"""
        if cls.DATABASE_URL.strip():
            return cls.DATABASE_URL.strip()
        # 注意: 密码中如果有特殊字符, 可通过 urllib.parse.quote_plus 进行编码
        import urllib.parse
        encoded_password = urllib.parse.quote_plus(cls.MYSQL_PASSWORD)
        return (
            f"mysql+pymysql://{cls.MYSQL_USER}:{encoded_password}@"
            f"{cls.MYSQL_HOST}:{cls.MYSQL_PORT}/{cls.MYSQL_DATABASE}"
            f"?charset=utf8mb4"
        )

# 确保上传目录自动存在
Config.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
