"""
MySQL 数据库连接测试与健康诊断脚本
使用方式:
    python test_connection.py
"""
import sys
from config import Config
from sqlalchemy import text

print("=" * 60)
print("正在测试本地 MySQL 数据库连接...")
print(f"主机地址: {Config.MYSQL_HOST}:{Config.MYSQL_PORT}")
print(f"用户账号: {Config.MYSQL_USER}")
print(f"数据库名: {Config.MYSQL_DATABASE}")
print("=" * 60)

try:
    from database import engine, SessionLocal, WeddingCouple, WeddingPhoto, WeddingMusic, init_db

    # 1. 尝试连接并执行测试 SQL
    with engine.connect() as conn:
        result = conn.execute(text("SELECT VERSION()")).scalar()
        print(f"[OK] 成功连接至 MySQL 服务器！版本号: {result}")

    # 2. 自动检查或初始化表结构
    print("正在检查并初始化婚礼数据表...")
    init_db()

    # 3. 统计现有数据条数
    db = SessionLocal()
    couple = db.query(WeddingCouple).first()
    photo_count = db.query(WeddingPhoto).count()
    music = db.query(WeddingMusic).first()
    db.close()

    print("[OK] 数据表与默认数据检查完成：")
    if couple:
        print(f"     新人信息: {couple.partner1} & {couple.partner2} (婚礼日期: {couple.wedding_date})")
    print(f"     相册照片: 共 {photo_count} 张照片")
    if music:
        print(f"     背景音乐: {music.title} (音量: {music.volume})")

    print("\n恭喜！本地 MySQL 数据库已完全就绪，你可以直接运行 `python app.py` 启动后端服务！")

except Exception as err:
    print("\n[FAIL] 连接本地 MySQL 失败，错误详情:")
    print(f"       {err}\n")
    print("排查建议:")
    print("1. 确认 MySQL 服务是否已经启动 (例如在服务管理器中检查 MySQL 服务状态，或使用 docker ps 检查容器)。")
    print("2. 确认 `backend/.env` 中的 `MYSQL_PASSWORD` 是否与你本地 MySQL 的 root 密码一致。")
    print("3. 如果提示 'Unknown database wedding_db'，请先在 MySQL 中执行：CREATE DATABASE wedding_db CHARACTER SET utf8mb4;")
    sys.exit(1)
