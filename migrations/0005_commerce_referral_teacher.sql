-- Zero-Fee Course Orders, 1-Level Referral Commission/Points Ledger & Standalone Teacher Auth (0005)

-- 1. Extend unified_users with permanent 1-level referrer lock + cash commission & points wallet
ALTER TABLE unified_users ADD COLUMN referred_by_user_id TEXT DEFAULT '';
ALTER TABLE unified_users ADD COLUMN points_balance INTEGER DEFAULT 0;
ALTER TABLE unified_users ADD COLUMN total_points_earned INTEGER DEFAULT 0;
ALTER TABLE unified_users ADD COLUMN commission_balance_cents INTEGER DEFAULT 0;
ALTER TABLE unified_users ADD COLUMN total_commission_cents INTEGER DEFAULT 0;
ALTER TABLE unified_users ADD COLUMN withdrawn_commission_cents INTEGER DEFAULT 0;
ALTER TABLE unified_users ADD COLUMN payout_account TEXT DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_unified_users_referrer ON unified_users(referred_by_user_id);

-- Backfill referred_by_user_id from existing referral_events if any
UPDATE unified_users
SET referred_by_user_id = (
  SELECT re.referrer_user_id
  FROM referral_events re
  WHERE re.invitee_user_id = unified_users.user_id
  LIMIT 1
)
WHERE referred_by_user_id = ''
  AND EXISTS (SELECT 1 FROM referral_events re WHERE re.invitee_user_id = unified_users.user_id);

-- 2. Extend store_settings with zero-fee payment QR codes (WeChat / Alipay)
ALTER TABLE store_settings ADD COLUMN pay_qr_wechat_data_url TEXT DEFAULT '';
ALTER TABLE store_settings ADD COLUMN pay_qr_alipay_data_url TEXT DEFAULT '';
ALTER TABLE store_settings ADD COLUMN pay_notice_zh TEXT DEFAULT '0 平台扣率直付给冯老师（微信/支付宝扫码或到店付款），提交付款后老师 5 分钟内核销开课，推荐人自动获得抽成与积分。';

-- 3. Courses & Packages Catalog (managed in Standalone Teacher Console)
CREATE TABLE IF NOT EXISTS courses (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  subtitle TEXT DEFAULT '',
  category TEXT NOT NULL DEFAULT 'course',
  cover_badge TEXT DEFAULT '',
  description TEXT DEFAULT '',
  price_cents INTEGER NOT NULL DEFAULT 0,
  original_price_cents INTEGER DEFAULT 0,
  grants_pro INTEGER DEFAULT 0,
  grants_friend INTEGER DEFAULT 1,
  commission_type TEXT NOT NULL DEFAULT 'percent',
  commission_rate_bp INTEGER DEFAULT 1000,
  commission_fixed_cents INTEGER DEFAULT 0,
  reward_points INTEGER DEFAULT 0,
  buyer_points INTEGER DEFAULT 0,
  sales_count INTEGER DEFAULT 0,
  sort_order INTEGER DEFAULT 100,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_courses_status_sort ON courses(status, sort_order ASC, updated_at DESC);

-- Seed 4 starter Jiayin Music courses (editable/archivable in Teacher Console)
INSERT OR IGNORE INTO courses (
  id, title, subtitle, category, cover_badge, description,
  price_cents, original_price_cents, grants_pro, grants_friend,
  commission_type, commission_rate_bp, commission_fixed_cents,
  reward_points, buyer_points, sales_count, sort_order, status, created_at, updated_at
) VALUES
(
  'course_trial_1v1',
  '吉他 1 对 1 精品体验课（含免费验琴调弦距）',
  '冯立宁老师亲授 45 分钟 · 零基础当场弹唱一段旋律',
  'course',
  '新手热选',
  '适合临城本地及线上新手：纠正左右手手型、免费检测/微调吉他弦距、定制专属入门计划。',
  4900, 12800, 0, 1,
  'percent', 2000, 0,
  50, 20, 0, 10, 'active', datetime('now'), datetime('now')
),
(
  'course_beginner_12',
  '零基础民谣吉他 12 节系统入门班',
  '学会常用和弦/扫弦/完整弹唱 5 首金曲 · 赠《指板光》全站 VIP',
  'course',
  '镇店爆款',
  '佳茵乐器王牌启蒙课程（12 节一对一/精品小班可选），报名即赠《指板光》全站 VIP 与专属练琴作业督学。',
  68000, 98000, 1, 1,
  'percent', 1000, 0,
  150, 100, 0, 20, 'active', datetime('now'), datetime('now')
),
(
  'course_fretglow_vip',
  '《指板光》年度全站 VIP 会员',
  '解锁全部进阶功能、专属曲谱跟弹、AI 吉他教练与双端特权',
  'vip',
  '线上升阶',
  '0 扣率直付开通年度全站 VIP，并自动升级佳茵认证好友特权（《词海擂台》同步畅玩）。',
  9900, 19900, 1, 1,
  'percent', 2000, 0,
  80, 50, 0, 30, 'active', datetime('now'), datetime('now')
),
(
  'course_guitar_bundle',
  '佳茵精选单板吉他 + 8 节启蒙课超值套餐',
  '老师亲自挑琴调好手感 · 买琴送全套配件与 8 节系统课',
  'bundle',
  '买琴最划算',
  '告别网上盲买烧火棍：冯老师逐把筛选调试低弦距手感，赠送琴包/变调夹/备用弦/拨片 + 8 节启蒙课 + 全站 VIP。',
  99900, 138000, 1, 1,
  'fixed', 0, 8000,
  200, 150, 0, 40, 'active', datetime('now'), datetime('now')
);

-- 4. Dual-Mode Course Orders (supports 0%-fee manual_qr now + future wechat_pay / alipay direct callback)
CREATE TABLE IF NOT EXISTS course_orders (
  order_no TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  buyer_name TEXT DEFAULT '',
  buyer_contact TEXT DEFAULT '',
  course_id TEXT NOT NULL,
  course_title TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  platform_fee_cents INTEGER DEFAULT 0,
  payment_channel TEXT NOT NULL DEFAULT 'manual_qr',
  payment_proof_url TEXT DEFAULT '',
  buyer_note TEXT DEFAULT '',
  external_trade_no TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending_pay',
  referrer_user_id TEXT DEFAULT '',
  referrer_invite_code TEXT DEFAULT '',
  commission_cents INTEGER DEFAULT 0,
  reward_points INTEGER DEFAULT 0,
  commission_settled INTEGER DEFAULT 0,
  teacher_note TEXT DEFAULT '',
  paid_at TEXT DEFAULT '',
  confirmed_by TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_course_orders_user ON course_orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_course_orders_referrer ON course_orders(referrer_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_course_orders_status ON course_orders(status, created_at DESC);

-- 5. Granted Course Entitlements
CREATE TABLE IF NOT EXISTS user_course_entitlements (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  course_id TEXT NOT NULL,
  order_no TEXT NOT NULL,
  granted_at TEXT NOT NULL,
  UNIQUE(user_id, course_id)
);

CREATE INDEX IF NOT EXISTS idx_entitlements_user ON user_course_entitlements(user_id);

-- 6. Immutable Commission & Points Audit Ledger
CREATE TABLE IF NOT EXISTS reward_ledger (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  entry_type TEXT NOT NULL,
  amount_cents INTEGER DEFAULT 0,
  points_delta INTEGER DEFAULT 0,
  order_no TEXT DEFAULT '',
  payout_id TEXT DEFAULT '',
  note TEXT DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_reward_ledger_user ON reward_ledger(user_id, created_at DESC);

-- 7. Referrer Cash Withdrawal & Points Redemption Requests
CREATE TABLE IF NOT EXISTS payout_requests (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  user_name TEXT DEFAULT '',
  kind TEXT NOT NULL DEFAULT 'cash',
  amount_cents INTEGER DEFAULT 0,
  points_amount INTEGER DEFAULT 0,
  payout_method TEXT DEFAULT 'wechat',
  payout_account TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  teacher_note TEXT DEFAULT '',
  processed_at TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_payout_requests_user ON payout_requests(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payout_requests_status ON payout_requests(status, created_at DESC);

-- 8. Standalone Teacher Console Auth & Persistent D1 Rate Limiting
CREATE TABLE IF NOT EXISTS teacher_auth_config (
  id TEXT PRIMARY KEY,
  password_hash TEXT NOT NULL DEFAULT '',
  owner_email TEXT NOT NULL DEFAULT '2010916032@qq.com',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS teacher_sessions (
  token TEXT PRIMARY KEY,
  label TEXT DEFAULT 'teacher',
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_teacher_sessions_exp ON teacher_sessions(expires_at);

CREATE TABLE IF NOT EXISTS auth_rate_limits (
  bucket_key TEXT PRIMARY KEY,
  hits INTEGER NOT NULL DEFAULT 0,
  window_start TEXT NOT NULL,
  locked_until TEXT DEFAULT ''
);
