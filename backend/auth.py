"""
管理员认证模块:
- PBKDF2-SHA256 密码哈希 (仅使用 Python 标准库, 无额外依赖)
- 数据库持久化会话 Token (仅存哈希, 服务重启不失效)
- FastAPI 依赖注入鉴权 + 登录失败限流
"""

import hashlib
import hmac
import secrets
import time
from datetime import datetime, timedelta
from typing import Optional

from fastapi import Depends, HTTPException, Request
from sqlalchemy.orm import Session

from config import Config
from database import AdminSession, AdminUser, get_db

PBKDF2_ITERATIONS = 260_000

# 登录失败限流: 10 分钟内失败 8 次则锁定 10 分钟
FAIL_WINDOW_SECONDS = 600
MAX_FAILURES = 8
LOCK_SECONDS = 600

_failed_attempts: dict[str, list[float]] = {}
_locked_until: dict[str, float] = {}


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), bytes.fromhex(salt), PBKDF2_ITERATIONS
    ).hex()
    return f"pbkdf2_sha256${PBKDF2_ITERATIONS}${salt}${digest}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        algo, iterations, salt, digest = stored_hash.split("$", 3)
        if algo != "pbkdf2_sha256":
            return False
        calc = hashlib.pbkdf2_hmac(
            "sha256", password.encode("utf-8"), bytes.fromhex(salt), int(iterations)
        ).hex()
        return hmac.compare_digest(calc, digest)
    except (ValueError, TypeError):
        return False


def _token_digest(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def create_admin_session(db: Session, user: AdminUser) -> tuple[str, datetime]:
    """创建会话, 返回 (明文Token, 过期时间); 数据库仅保存 Token 哈希"""
    now = datetime.utcnow()
    db.query(AdminSession).filter(AdminSession.expires_at < now).delete()
    token = secrets.token_urlsafe(32)
    expires_at = now + timedelta(days=max(1, Config.ADMIN_SESSION_DAYS))
    db.add(
        AdminSession(
            token_hash=_token_digest(token),
            username=user.username,
            expires_at=expires_at,
        )
    )
    db.commit()
    return token, expires_at


def revoke_session(db: Session, token: str) -> None:
    db.query(AdminSession).filter(AdminSession.token_hash == _token_digest(token)).delete()
    db.commit()


def revoke_all_sessions(db: Session, username: str) -> None:
    db.query(AdminSession).filter(AdminSession.username == username).delete()
    db.commit()


def seed_default_admin(db: Session) -> None:
    """首次启动时自动创建默认管理员账号"""
    if db.query(AdminUser).count() > 0:
        return
    db.add(
        AdminUser(
            username=Config.ADMIN_USERNAME,
            password_hash=hash_password(Config.ADMIN_INITIAL_PASSWORD),
        )
    )
    db.commit()
    print(f"[OK] 已创建默认管理员账号: {Config.ADMIN_USERNAME} (密码请在后台「安全设置」中修改)")


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def check_login_allowed(request: Request) -> None:
    ip = _client_ip(request)
    now = time.time()
    locked_until = _locked_until.get(ip, 0)
    if locked_until > now:
        remain = int(locked_until - now)
        raise HTTPException(
            status_code=429,
            detail=f"登录失败次数过多，请 {max(1, remain // 60)} 分钟后再试",
        )


def record_login_failure(request: Request) -> None:
    ip = _client_ip(request)
    now = time.time()
    attempts = [t for t in _failed_attempts.get(ip, []) if now - t < FAIL_WINDOW_SECONDS]
    attempts.append(now)
    _failed_attempts[ip] = attempts
    if len(attempts) >= MAX_FAILURES:
        _locked_until[ip] = now + LOCK_SECONDS
        _failed_attempts[ip] = []


def clear_login_failures(request: Request) -> None:
    ip = _client_ip(request)
    _failed_attempts.pop(ip, None)
    _locked_until.pop(ip, None)


def get_current_admin(request: Request, db: Session = Depends(get_db)) -> AdminUser:
    """FastAPI 鉴权依赖: 从 Authorization: Bearer <token> 解析当前管理员"""
    header = request.headers.get("authorization", "")
    if not header.lower().startswith("bearer "):
        raise HTTPException(
            status_code=401, detail="未登录，请先登录后台", headers={"WWW-Authenticate": "Bearer"}
        )

    token = header[7:].strip()
    if not token:
        raise HTTPException(status_code=401, detail="无效的登录凭证")

    session: Optional[AdminSession] = (
        db.query(AdminSession).filter(AdminSession.token_hash == _token_digest(token)).first()
    )
    if session is None or session.expires_at < datetime.utcnow():
        if session is not None:
            db.delete(session)
            db.commit()
        raise HTTPException(
            status_code=401, detail="登录已过期，请重新登录", headers={"WWW-Authenticate": "Bearer"}
        )

    user: Optional[AdminUser] = (
        db.query(AdminUser).filter(AdminUser.username == session.username).first()
    )
    if user is None:
        db.delete(session)
        db.commit()
        raise HTTPException(status_code=401, detail="账号不存在，请重新登录")

    return user


def change_admin_password(db: Session, user: AdminUser, current_password: str, new_password: str) -> str:
    """修改密码并吊销全部旧会话, 返回新的会话 Token"""
    if not verify_password(current_password, user.password_hash):
        raise HTTPException(status_code=400, detail="当前密码不正确")
    if len(new_password) < 6:
        raise HTTPException(status_code=400, detail="新密码长度至少 6 位")
    if new_password == current_password:
        raise HTTPException(status_code=400, detail="新密码不能与当前密码相同")

    user.password_hash = hash_password(new_password)
    user.updated_at = datetime.utcnow()
    db.commit()

    revoke_all_sessions(db, user.username)
    token, _ = create_admin_session(db, user)
    return token