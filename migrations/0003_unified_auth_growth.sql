-- FretGlow × Word PK Arena Unified Auth, SSO & 3-Tier Growth Fission Schema (0003)

CREATE TABLE IF NOT EXISTS unified_users (
  user_id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  phone TEXT DEFAULT '',
  wechat_id TEXT DEFAULT '',
  wechat_openid TEXT DEFAULT '',
  wechat_unionid TEXT DEFAULT '',
  avatar_url TEXT DEFAULT '',
  provider TEXT NOT NULL DEFAULT 'phone',
  student_class_code TEXT DEFAULT '',
  is_pro INTEGER DEFAULT 0,
  is_friend INTEGER DEFAULT 0,
  friend_status TEXT DEFAULT 'none',
  friend_applied_wechat TEXT DEFAULT '',
  friend_applied_at TEXT DEFAULT '',
  invite_code TEXT UNIQUE NOT NULL,
  referred_by_code TEXT DEFAULT '',
  invited_count INTEGER DEFAULT 0,
  ambassador_level INTEGER DEFAULT 0,
  free_unlimited_until TEXT DEFAULT '',
  revive_day TEXT DEFAULT '',
  revives_today INTEGER DEFAULT 0,
  share_unlocked_day TEXT DEFAULT '',
  total_revives INTEGER DEFAULT 0,
  total_shares INTEGER DEFAULT 0,
  newbie_revive_left INTEGER DEFAULT 0,
  unlocked_all_pk INTEGER DEFAULT 0,
  created_at TEXT NOT NULL,
  last_login_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_unified_users_phone ON unified_users(phone);
CREATE INDEX IF NOT EXISTS idx_unified_users_wechat_id ON unified_users(wechat_id);
CREATE INDEX IF NOT EXISTS idx_unified_users_openid ON unified_users(wechat_openid);
CREATE INDEX IF NOT EXISTS idx_unified_users_invite_code ON unified_users(invite_code);
CREATE INDEX IF NOT EXISTS idx_unified_users_friend_status ON unified_users(friend_status, updated_at DESC);

CREATE TABLE IF NOT EXISTS user_sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  source_app TEXT DEFAULT 'web',
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_user_sessions_user ON user_sessions(user_id);

CREATE TABLE IF NOT EXISTS referral_events (
  id TEXT PRIMARY KEY,
  referrer_user_id TEXT NOT NULL,
  invitee_user_id TEXT UNIQUE NOT NULL,
  invite_code TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_referral_events_referrer ON referral_events(referrer_user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS growth_config_kv (
  id TEXT PRIMARY KEY,
  friend_passcodes_json TEXT NOT NULL,
  daily_free_revives INTEGER DEFAULT 2,
  share_unlocks_daily_unlimited INTEGER DEFAULT 1,
  referral_bonus_days INTEGER DEFAULT 3,
  ambassador_threshold INTEGER DEFAULT 3,
  updated_at TEXT NOT NULL
);

INSERT OR IGNORE INTO growth_config_kv (
  id,
  friend_passcodes_json,
  daily_free_revives,
  share_unlocks_daily_unlimited,
  referral_bonus_days,
  ambassador_threshold,
  updated_at
) VALUES (
  'default',
  '["JY2026","0319","VIP888","FLINING","DY2026","LS2026","VIP666","JIAYIN"]',
  2,
  1,
  3,
  3,
  datetime('now')
);
