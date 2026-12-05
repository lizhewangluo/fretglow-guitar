-- FretGlow × Jiayin Music Cloudflare D1 Schema (0001_init.sql)

CREATE TABLE IF NOT EXISTS student_profiles (
  student_id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  class_code TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  streak_days INTEGER DEFAULT 1,
  sessions_this_week INTEGER DEFAULT 0,
  total_minutes REAL DEFAULT 0,
  checkups_passed INTEGER DEFAULT 0,
  stats_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_student_class ON student_profiles(class_code, updated_at DESC);

CREATE TABLE IF NOT EXISTS homework_assignments (
  id TEXT PRIMARY KEY,
  class_code TEXT NOT NULL,
  title TEXT NOT NULL,
  song_id TEXT DEFAULT '',
  song_key TEXT DEFAULT 'C',
  target_bpm INTEGER DEFAULT 76,
  note_zh TEXT DEFAULT '',
  due_date TEXT DEFAULT '',
  chords_json TEXT DEFAULT '[]',
  active INTEGER DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_homework_class ON homework_assignments(class_code, active, created_at DESC);

CREATE TABLE IF NOT EXISTS store_bookings (
  id TEXT PRIMARY KEY,
  service_type TEXT NOT NULL,
  service_label TEXT NOT NULL,
  student_note TEXT DEFAULT '',
  contact TEXT DEFAULT '',
  status TEXT DEFAULT 'pending',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_bookings_created ON store_bookings(created_at DESC);

CREATE TABLE IF NOT EXISTS store_settings (
  id TEXT PRIMARY KEY,
  store_name TEXT NOT NULL,
  store_region TEXT NOT NULL,
  store_address TEXT DEFAULT '',
  wechat_id TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  qr_target_url TEXT NOT NULL,
  qr_image_data_url TEXT DEFAULT '',
  notice_zh TEXT DEFAULT '',
  updated_at TEXT NOT NULL
);

-- Seed verified factual store defaults (address/phone/wechat left blank for teacher to fill in /teacher admin)
INSERT OR IGNORE INTO store_settings (
  id, store_name, store_region, store_address, wechat_id, phone, qr_target_url, qr_image_data_url, notice_zh, updated_at
) VALUES (
  'default',
  '佳茵乐器',
  '河北省邢台市临城县 · 佳茵乐器',
  '',
  '',
  '',
  'https://fretglow-guitar.pages.dev',
  '',
  '临城周边琴友欢迎带琴到店免费检测弦距、纠正手型，或预约民谣 / 古典 / 电吉他体验课。',
  datetime('now')
);

-- Seed 3 starter weekly assignments for default class code JIAYIN2026
INSERT OR IGNORE INTO homework_assignments (
  id, class_code, title, song_id, song_key, target_bpm, note_zh, due_date, chords_json, active, created_at
) VALUES
  ('hw-seed-1', 'JIAYIN2026', '本周热身：10 秒逐弦绿色体检（C 和弦全绿通关）', 'canon-c', 'C', 72, '重点做到靠品丝 2mm、立指尖 90°、留虎口 O-gap，让 1 弦清脆不哑音。', '本周日', '["C","G/B","Am","Em","Fmaj7","C","Dm7","G7"]', 1, datetime('now')),
  ('hw-seed-2', 'JIAYIN2026', '本周主曲：《卡农 Canon in C》前 8 小节连贯跟弹', 'canon-c', 'C', 76, '先开启「越练越快」从 70% 速度起步，换和弦不停顿再冲 100% 原速。', '本周日', '["C","G/B","Am","Em","Fmaj7","C","Dm7","G7"]', 1, datetime('now')),
  ('hw-seed-3', 'JIAYIN2026', '少儿/入门必练：《小星星》C 调稳拍分解练习', 'twinkle-c', 'C', 84, '打开预备拍 1·2·3·4，跟着发光指板稳住每一拍，练完记得生成今日战报打卡！', '本周日', '["C","F","C","G7","C","F","G","C"]', 1, datetime('now'));
