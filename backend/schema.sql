-- ==========================================================
-- 婚礼相册专属数据库初始化脚本 (MySQL 5.7+ / 8.0+)
-- 字符集: utf8mb4 (支持各种符号与表情)
-- ==========================================================

CREATE DATABASE IF NOT EXISTS `wedding_db` 
  DEFAULT CHARACTER SET utf8mb4 
  COLLATE utf8mb4_unicode_ci;

USE `wedding_db`;

-- ----------------------------------------------------------
-- 1. 新人与婚礼资料表 (wedding_couple)
-- ----------------------------------------------------------
DROP TABLE IF EXISTS `wedding_couple`;
CREATE TABLE `wedding_couple` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键ID',
  `partner1` VARCHAR(50) NOT NULL DEFAULT '毛路明' COMMENT '新郎名字',
  `partner2` VARCHAR(50) NOT NULL DEFAULT '扶莹莹' COMMENT '新娘名字',
  `wedding_date` VARCHAR(100) NOT NULL DEFAULT '2026.11.13 农历十月初五' COMMENT '婚礼日期与农历',
  `venue` VARCHAR(255) NOT NULL DEFAULT '安阳市汤阴县中翊酒店水晶厅' COMMENT '婚礼举办场地',
  `quote` VARCHAR(255) DEFAULT '执子之手，与子偕老' COMMENT '核心誓约短语',
  `vow_snippet` TEXT COMMENT '誓言段落',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='新人基本信息表';

-- 插入默认新人数据
INSERT INTO `wedding_couple` (`id`, `partner1`, `partner2`, `wedding_date`, `venue`, `quote`, `vow_snippet`)
VALUES (
  1,
  '毛路明',
  '扶莹莹',
  '2026.11.13 农历十月初五',
  '安阳市汤阴县中翊酒店水晶厅',
  '执子之手，与子偕老',
  '愿以柴米油盐之温情，共度往后每一个日出日落。'
) ON DUPLICATE KEY UPDATE `partner1`=VALUES(`partner1`);

-- ----------------------------------------------------------
-- 2. 婚礼照片表 (wedding_photos)
-- ----------------------------------------------------------
DROP TABLE IF EXISTS `wedding_photos`;
CREATE TABLE `wedding_photos` (
  `id` VARCHAR(100) NOT NULL COMMENT '照片唯一标识符',
  `url` TEXT NOT NULL COMMENT '照片访问地址或路径',
  `title` VARCHAR(100) DEFAULT '' COMMENT '照片标题',
  `quote` TEXT COMMENT '照片底部浪漫寄语',
  `caption` TEXT COMMENT '照片副标题或长语录',
  `likes` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '获得祝福点赞数',
  `date_str` VARCHAR(50) DEFAULT '2026.10.18' COMMENT '拍摄日期',
  `location` VARCHAR(150) DEFAULT '' COMMENT '拍摄地点',
  `sort_order` INT NOT NULL DEFAULT 0 COMMENT '相册排序权重 (越小越靠前)',
  `is_custom_upload` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否为自定义上传照片 (0:初始示范, 1:自定义)',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`id`),
  INDEX `idx_sort_order` (`sort_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='婚礼相册照片表';

-- 插入初始默认相册数据
INSERT INTO `wedding_photos` (`id`, `url`, `title`, `quote`, `caption`, `likes`, `date_str`, `location`, `sort_order`, `is_custom_upload`)
VALUES 
(
  'photo-1',
  '/assets/images/wedding_ceremony_kiss_1793610176434.jpg',
  '晨光誓约',
  '与你同行，不问归期，所往皆是欢喜',
  '“在众山与晨曦的见证下，我将余生托付于你。”',
  128,
  '2026.10.18',
  '海景庄园 · 誓言长廊',
  0,
  0
),
(
  'photo-2',
  '/assets/images/wedding_bouquet_portrait_1793610193222.jpg',
  '纯白捧花',
  '愿执子之手，与子偕老，此生共白头',
  '“微风轻拂过白裙与花枝，心动在此刻定格。”',
  96,
  '2026.10.18',
  '庄园后花园 · 阳光草坪',
  1,
  0
),
(
  'photo-3',
  '/assets/images/wedding_champagne_toast_1793610193307.jpg',
  '香槟欢庆',
  '春水初生，春林初盛，十里春风不如你',
  '“杯盏轻碰的清脆声，是挚友亲朋最真挚的祝福。”',
  152,
  '2026.10.18',
  '橄榄树林 · 晚宴长桌',
  2,
  0
),
(
  'photo-4',
  '/assets/images/wedding_reception_dance_1793610177843.jpg',
  '第一支舞',
  '斯人若彩虹，遇上方知有',
  '“星光垂落在旋转的裙摆上，世界只剩下彼此的呼吸。”',
  214,
  '2026.10.18',
  '石筑礼堂 · 晚宴舞池',
  3,
  0
),
(
  'photo-5',
  '/assets/images/wedding_rings_minimal_1793610178202.jpg',
  '信物相牵',
  '以爱之名，共度余生，柴米油盐皆成诗',
  '“执子之手，从青丝到白首的无言承诺。”',
  177,
  '2026.10.18',
  '晨光仪式台',
  4,
  0
)
ON DUPLICATE KEY UPDATE `title`=VALUES(`title`);

-- ----------------------------------------------------------
-- 3. 背景音乐设置表 (wedding_music)
-- ----------------------------------------------------------
DROP TABLE IF EXISTS `wedding_music`;
CREATE TABLE `wedding_music` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键ID',
  `source` VARCHAR(20) NOT NULL DEFAULT 'builtin' COMMENT '音乐来源: builtin (内置合成钢琴), uploaded (自定义MP3)',
  `title` VARCHAR(150) NOT NULL DEFAULT 'Serenade of Love (浪漫钢琴曲)' COMMENT '乐曲名称',
  `artist` VARCHAR(100) NOT NULL DEFAULT 'Wedding Acoustic Melody' COMMENT '艺术家/类型',
  `volume` DECIMAL(3,2) NOT NULL DEFAULT 0.70 COMMENT '默认播放音量 (0.00 ~ 1.00)',
  `file_name` VARCHAR(255) DEFAULT NULL COMMENT '上传的MP3原始文件名',
  `audio_path` VARCHAR(255) DEFAULT NULL COMMENT '服务端MP3存储绝对/相对路径',
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '最后更新时间',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='婚礼背景音乐配置表';

-- 插入默认背景音乐数据
INSERT INTO `wedding_music` (`id`, `source`, `title`, `artist`, `volume`, `file_name`, `audio_path`)
VALUES (
  1,
  'builtin',
  'Serenade of Love (浪漫钢琴曲)',
  'Wedding Acoustic Melody',
  0.70,
  NULL,
  NULL
) ON DUPLICATE KEY UPDATE `source`=VALUES(`source`);

-- ----------------------------------------------------------
-- 4. 后台管理员账号表 (admin_users)
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS `admin_users` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键ID',
  `username` VARCHAR(50) NOT NULL COMMENT '管理员用户名',
  `password_hash` VARCHAR(255) NOT NULL COMMENT 'PBKDF2-SHA256 密码哈希',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_username` (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='后台管理员账号表';
-- 默认管理员账号 (admin / admin123) 由后端启动时自动创建, 密码经 PBKDF2 哈希后入库

-- ----------------------------------------------------------
-- 5. 管理员登录会话表 (admin_sessions)
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS `admin_sessions` (
  `token_hash` VARCHAR(64) NOT NULL COMMENT '登录 Token 的 SHA-256 哈希',
  `username` VARCHAR(50) NOT NULL COMMENT '所属管理员用户名',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `expires_at` DATETIME NOT NULL COMMENT '过期时间',
  PRIMARY KEY (`token_hash`),
  KEY `idx_admin_sessions_username` (`username`),
  KEY `idx_admin_sessions_expires` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='管理员登录会话表';
