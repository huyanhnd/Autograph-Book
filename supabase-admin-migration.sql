-- ============================================================
-- ADMIN MIGRATION - Chạy SAU khi đã chạy supabase-setup.sql
-- Thêm tính năng trang quản trị cho chủ app
-- ============================================================

-- Thêm admin password vào config (mặc định: "admin123" — ĐỔI NGAY!)
INSERT INTO config (key, value)
VALUES ('adminPassword', crypt('admin123', gen_salt('bf')))
ON CONFLICT (key) DO NOTHING;

-- Thêm config background image (mặc định trống = dùng gradient)
INSERT INTO config (key, value)
VALUES ('bgImage', '')
ON CONFLICT (key) DO NOTHING;

-- ============================================================
-- ADMIN RPC FUNCTIONS
-- ============================================================

-- Xác minh admin password
CREATE OR REPLACE FUNCTION verify_admin(p_password TEXT)
RETURNS JSON AS $$
DECLARE
  stored_hash TEXT;
  result JSON;
BEGIN
  SELECT value INTO stored_hash FROM config WHERE key = 'adminPassword';
  IF stored_hash IS NOT NULL AND stored_hash = crypt(p_password, stored_hash) THEN
    result := '{"success": true}'::JSON;
  ELSE
    result := '{"success": false}'::JSON;
  END IF;
  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Đổi admin password
CREATE OR REPLACE FUNCTION change_admin_password(p_old TEXT, p_new TEXT)
RETURNS JSON AS $$
DECLARE
  stored_hash TEXT;
BEGIN
  SELECT value INTO stored_hash FROM config WHERE key = 'adminPassword';
  IF stored_hash IS NOT NULL AND stored_hash = crypt(p_old, stored_hash) THEN
    UPDATE config SET value = crypt(p_new, gen_salt('bf')) WHERE key = 'adminPassword';
    RETURN '{"success": true}'::JSON;
  ELSE
    RETURN '{"success": false, "message": "Mật khẩu cũ không đúng"}'::JSON;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Admin lấy TẤT CẢ người (kèm message, KHÔNG có password_hash)
CREATE OR REPLACE FUNCTION admin_get_people(p_password TEXT)
RETURNS JSON AS $$
DECLARE
  stored_hash TEXT;
  result JSON;
BEGIN
  SELECT value INTO stored_hash FROM config WHERE key = 'adminPassword';
  IF stored_hash IS NULL OR stored_hash != crypt(p_password, stored_hash) THEN
    RETURN '{"success": false}'::JSON;
  END IF;

  SELECT json_build_object(
    'success', true,
    'people', COALESCE(json_agg(
      json_build_object(
        'id', p.id,
        'name', p.name,
        'avatar', p.avatar,
        'color', p.color,
        'message', p.message,
        'sort_order', p.sort_order
      ) ORDER BY p.sort_order, p.id
    ), '[]'::JSON)
  ) INTO result FROM people p;

  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Admin thêm người (trả về id)
CREATE OR REPLACE FUNCTION admin_add_person(
  p_admin_password TEXT,
  p_id TEXT,
  p_name TEXT,
  p_password TEXT,
  p_avatar TEXT DEFAULT '👤',
  p_color TEXT DEFAULT '#667eea',
  p_message TEXT DEFAULT '',
  p_sort_order INT DEFAULT 0
) RETURNS JSON AS $$
DECLARE
  stored_hash TEXT;
BEGIN
  SELECT value INTO stored_hash FROM config WHERE key = 'adminPassword';
  IF stored_hash IS NULL OR stored_hash != crypt(p_admin_password, stored_hash) THEN
    RETURN '{"success": false, "message": "Unauthorized"}'::JSON;
  END IF;

  INSERT INTO people (id, name, password_hash, avatar, color, message, sort_order)
  VALUES (p_id, p_name, crypt(p_password, gen_salt('bf')), p_avatar, p_color, p_message, p_sort_order);

  RETURN json_build_object('success', true, 'id', p_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Admin xóa người
CREATE OR REPLACE FUNCTION admin_remove_person(p_admin_password TEXT, p_id TEXT)
RETURNS JSON AS $$
DECLARE
  stored_hash TEXT;
BEGIN
  SELECT value INTO stored_hash FROM config WHERE key = 'adminPassword';
  IF stored_hash IS NULL OR stored_hash != crypt(p_admin_password, stored_hash) THEN
    RETURN '{"success": false, "message": "Unauthorized"}'::JSON;
  END IF;

  DELETE FROM people WHERE id = p_id;
  RETURN '{"success": true}'::JSON;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Admin cập nhật thông tin người (name, avatar, color, message, sort_order)
CREATE OR REPLACE FUNCTION admin_update_person(
  p_admin_password TEXT,
  p_id TEXT,
  p_name TEXT DEFAULT NULL,
  p_avatar TEXT DEFAULT NULL,
  p_color TEXT DEFAULT NULL,
  p_message TEXT DEFAULT NULL,
  p_sort_order INT DEFAULT NULL
) RETURNS JSON AS $$
DECLARE
  stored_hash TEXT;
BEGIN
  SELECT value INTO stored_hash FROM config WHERE key = 'adminPassword';
  IF stored_hash IS NULL OR stored_hash != crypt(p_admin_password, stored_hash) THEN
    RETURN '{"success": false, "message": "Unauthorized"}'::JSON;
  END IF;

  UPDATE people SET
    name = COALESCE(p_name, name),
    avatar = COALESCE(p_avatar, avatar),
    color = COALESCE(p_color, color),
    message = COALESCE(p_message, message),
    sort_order = COALESCE(p_sort_order, sort_order)
  WHERE id = p_id;

  RETURN '{"success": true}'::JSON;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Admin đổi password cho 1 người
CREATE OR REPLACE FUNCTION admin_change_user_password(p_admin_password TEXT, p_id TEXT, p_new_password TEXT)
RETURNS JSON AS $$
DECLARE
  stored_hash TEXT;
BEGIN
  SELECT value INTO stored_hash FROM config WHERE key = 'adminPassword';
  IF stored_hash IS NULL OR stored_hash != crypt(p_admin_password, stored_hash) THEN
    RETURN '{"success": false, "message": "Unauthorized"}'::JSON;
  END IF;

  UPDATE people SET password_hash = crypt(p_new_password, gen_salt('bf')) WHERE id = p_id;
  RETURN '{"success": true}'::JSON;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Admin cập nhật config (title, subtitle, bgImage)
CREATE OR REPLACE FUNCTION admin_update_config(p_admin_password TEXT, p_key TEXT, p_value TEXT)
RETURNS JSON AS $$
DECLARE
  stored_hash TEXT;
BEGIN
  SELECT value INTO stored_hash FROM config WHERE key = 'adminPassword';
  IF stored_hash IS NULL OR stored_hash != crypt(p_admin_password, stored_hash) THEN
    RETURN '{"success": false, "message": "Unauthorized"}'::JSON;
  END IF;

  -- Không cho sửa adminPassword qua hàm này
  IF p_key = 'adminPassword' THEN
    RETURN '{"success": false, "message": "Use change_admin_password()"}'::JSON;
  END IF;

  INSERT INTO config (key, value) VALUES (p_key, p_value)
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;

  RETURN '{"success": true}'::JSON;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
