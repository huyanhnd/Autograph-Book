-- ============================================================
-- SUPABASE SETUP - Lưu Bút
-- Chạy TOÀN BỘ SQL này trong Supabase SQL Editor (1 lần duy nhất)
-- ============================================================

-- Bật pgcrypto để hash password an toàn
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================
-- BẢNG DỮ LIỆU
-- ============================================================

-- Bảng cấu hình (tiêu đề, phụ đề)
CREATE TABLE config (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Bảng người dùng (password được hash, KHÔNG lưu plaintext)
CREATE TABLE people (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  avatar TEXT DEFAULT '👤',
  color TEXT DEFAULT '#667eea',
  message TEXT DEFAULT '',
  sort_order INT DEFAULT 0
);

-- Bảng reply (mỗi người 1 reply)
CREATE TABLE replies (
  person_id TEXT PRIMARY KEY REFERENCES people(id) ON DELETE CASCADE,
  reply TEXT DEFAULT '',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- ROW LEVEL SECURITY (Bảo mật)
-- ============================================================

ALTER TABLE config ENABLE ROW LEVEL SECURITY;
ALTER TABLE people ENABLE ROW LEVEL SECURITY;
ALTER TABLE replies ENABLE ROW LEVEL SECURITY;

-- Config: ai cũng đọc được
CREATE POLICY "Public read config" ON config
  FOR SELECT TO anon USING (true);

-- People: KHÔNG cho truy cập trực tiếp (chỉ qua RPC function)
-- Không tạo policy = không ai SELECT/INSERT/UPDATE được bảng people

-- Replies: ai cũng đọc/ghi được
CREATE POLICY "Public read replies" ON replies
  FOR SELECT TO anon USING (true);
CREATE POLICY "Public insert replies" ON replies
  FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Public update replies" ON replies
  FOR UPDATE TO anon USING (true);

-- ============================================================
-- RPC FUNCTIONS (chạy server-side, an toàn)
-- ============================================================

-- Lấy danh sách người (KHÔNG trả về password và message)
CREATE OR REPLACE FUNCTION get_people()
RETURNS TABLE(id TEXT, name TEXT, avatar TEXT, color TEXT, sort_order INT) AS $$
  SELECT p.id, p.name, p.avatar, p.color, p.sort_order
  FROM people p
  ORDER BY p.sort_order, p.id;
$$ LANGUAGE sql SECURITY DEFINER;

-- Xác minh mật khẩu → trả về message nếu đúng, false nếu sai
CREATE OR REPLACE FUNCTION verify_password(p_id TEXT, p_password TEXT)
RETURNS JSON AS $$
DECLARE
  result JSON;
BEGIN
  SELECT json_build_object('success', true, 'message', p.message)
  INTO result
  FROM people p
  WHERE p.id = p_id
    AND p.password_hash = crypt(p_password, p.password_hash);

  IF result IS NULL THEN
    result := '{"success": false}'::JSON;
  END IF;

  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================
-- HELPER FUNCTIONS (quản lý người dùng)
-- ============================================================

-- Thêm người mới (tự động hash password)
CREATE OR REPLACE FUNCTION add_person(
  p_id TEXT,
  p_name TEXT,
  p_password TEXT,
  p_avatar TEXT DEFAULT '👤',
  p_color TEXT DEFAULT '#667eea',
  p_message TEXT DEFAULT '',
  p_sort_order INT DEFAULT 0
) RETURNS VOID AS $$
  INSERT INTO people (id, name, password_hash, avatar, color, message, sort_order)
  VALUES (p_id, p_name, crypt(p_password, gen_salt('bf')), p_avatar, p_color, p_message, p_sort_order);
$$ LANGUAGE sql SECURITY DEFINER;

-- Đổi mật khẩu
CREATE OR REPLACE FUNCTION change_password(p_id TEXT, p_new_password TEXT)
RETURNS VOID AS $$
  UPDATE people SET password_hash = crypt(p_new_password, gen_salt('bf')) WHERE id = p_id;
$$ LANGUAGE sql SECURITY DEFINER;

-- Cập nhật lời nhắn
CREATE OR REPLACE FUNCTION update_message(p_id TEXT, p_message TEXT)
RETURNS VOID AS $$
  UPDATE people SET message = p_message WHERE id = p_id;
$$ LANGUAGE sql SECURITY DEFINER;

-- Xóa người
CREATE OR REPLACE FUNCTION remove_person(p_id TEXT)
RETURNS VOID AS $$
  DELETE FROM people WHERE id = p_id;
$$ LANGUAGE sql SECURITY DEFINER;

-- ============================================================
-- STORAGE (lưu ảnh paste vào lưu bút)
-- ============================================================

INSERT INTO storage.buckets (id, name, public)
VALUES ('images', 'images', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Allow anonymous uploads" ON storage.objects
  FOR INSERT TO anon WITH CHECK (bucket_id = 'images');

CREATE POLICY "Allow public reads" ON storage.objects
  FOR SELECT TO anon USING (bucket_id = 'images');

-- ============================================================
-- DỮ LIỆU MẪU
-- ============================================================

INSERT INTO config (key, value) VALUES
  ('siteTitle', 'Lưu Bút ✨'),
  ('siteSubtitle', 'Chọn ô có tên bạn để xem lời nhắn nhé!');

-- 8 người mẫu (password mặc định: "1234")
SELECT add_person('person1', 'Minh Anh',    '1234', '🌸', '#ff6b9d', 'Minh Anh ơi, cảm ơn bạn đã luôn bên mình nhé! 💕', 1);
SELECT add_person('person2', 'Hoàng Long',  '1234', '🐉', '#4ecdc4', 'Long ơi, nhớ những kỷ niệm thời đi học lắm! 🌟', 2);
SELECT add_person('person3', 'Thu Hà',      '1234', '🌻', '#f7dc6f', 'Hà à, bạn là người bạn tuyệt vời nhất! 🌈', 3);
SELECT add_person('person4', 'Đức Anh',     '1234', '⚡', '#a29bfe', 'Đức Anh, cảm ơn vì những tiếng cười nhé! 🚀', 4);
SELECT add_person('person5', 'Ngọc Linh',   '1234', '💎', '#fd79a8', 'Linh ơi, mãi là bạn tốt của nhau nha! 💫', 5);
SELECT add_person('person6', 'Quang Huy',   '1234', '🎸', '#00b894', 'Huy ơi, nhớ những ngày tháng tuyệt vời! 🎵', 6);
SELECT add_person('person7', 'Phương Thảo', '1234', '🦋', '#e17055', 'Thảo ơi, chúc bạn luôn tỏa sáng nhé! ✨', 7);
SELECT add_person('person8', 'Trung Kiên',  '1234', '🏀', '#0984e3', 'Kiên ơi, luôn giữ vững tinh thần nhé! 💪', 8);
