# Lưu Bút - Autograph Book

Ứng dụng lưu bút online, giao diện đẹp, **backend Supabase (PostgreSQL)**.
Password được hash an toàn trên server, không bao giờ gửi về client.

---

## Tính năng

- **Bảo mật**: Password hash bằng bcrypt, xác minh server-side
- Mỗi ô có mật khẩu riêng, mở ra mới thấy lời nhắn
- Mỗi người viết lại → lưu vào database, bạn mở Supabase Dashboard là xem được
- Hỗ trợ paste/kéo thả ảnh vào lưu bút (lưu trên Supabase Storage)
- **Trang quản trị (Admin)**: Nút ⚙️ ở góc phải, nhập mật khẩu admin để:
  - Thêm/xóa/sửa người dùng
  - Upload ảnh đại diện cho từng người
  - Đổi mật khẩu cho từng người
  - Sửa lời nhắn từ bạn đến mọi người
  - Sửa tiêu đề/phụ đề trang
  - Upload ảnh nền custom cho app
  - Đổi mật khẩu admin
- Giao diện đẹp: sao, gradient, animation
- Responsive - điện thoại OK
- **Deploy miễn phí** trên Netlify/Vercel/GitHub Pages

---

## Tech Stack

| Layer | Công nghệ | Free tier |
|-------|-----------|-----------|
| Frontend | Vanilla HTML/CSS/JS (static) | Netlify/Vercel miễn phí |
| Database | Supabase (PostgreSQL) | 500MB, unlimited API |
| Auth | Supabase RPC + pgcrypto | Có sẵn |
| Storage | Supabase Storage (ảnh) | 1GB miễn phí |

---

## Cấu trúc file

```
config.js                    ← Cấu hình Supabase URL + Key
index.html                   ← Trang HTML chính
script.js                    ← Logic ứng dụng
style.css                    ← Giao diện
supabase-setup.sql           ← SQL tạo database (chạy 1 lần)
supabase-admin-migration.sql ← SQL thêm tính năng admin (chạy 1 lần, SAU setup.sql)
google-apps-script.js        ← [Legacy] Không dùng nữa
```

---

## Setup (Làm 1 lần)

### Bước 1: Tạo project Supabase

1. Vào [supabase.com](https://supabase.com) → đăng ký/đăng nhập (miễn phí)
2. Nhấn **New Project**
3. Đặt tên project (ví dụ: `luu-but`), chọn region gần Việt Nam (`Southeast Asia`)
4. Đặt **Database Password** (nhớ lưu lại, nhưng app không cần dùng)
5. Nhấn **Create new project** → đợi vài phút

### Bước 2: Chạy SQL tạo database

1. Trong Supabase Dashboard, vào **SQL Editor** (menu bên trái)
2. Nhấn **New query**
3. Mở file `supabase-setup.sql` trong project, **copy toàn bộ nội dung**
4. Dán vào SQL Editor
5. Nhấn **Run** (hoặc Ctrl+Enter)
6. Nếu thành công → bạn sẽ thấy `Success. No rows returned` (hoặc kết quả tương tự)

Kiểm tra: vào **Table Editor** (menu bên trái) → sẽ thấy 3 bảng: `config`, `people`, `replies`

### Bước 2b: Chạy SQL admin (trang quản trị)

1. Trong **SQL Editor**, nhấn **New query** thêm lần nữa
2. Mở file `supabase-admin-migration.sql`, **copy toàn bộ**
3. Dán vào SQL Editor → nhấn **Run**
4. Mật khẩu admin mặc định: `admin123` — **ĐỔI NGAY** sau khi vào trang admin

### Bước 3: Lấy URL và Key

1. Trong Supabase Dashboard, vào **Settings** (icon bánh răng) → **API**
2. Copy **Project URL** (dạng `https://xxxxx.supabase.co`)
3. Copy **anon public** key (chuỗi dài `eyJhbG...`)

### Bước 4: Dán vào config.js

Mở `config.js`, điền vào:

```js
const CONFIG = {
  supabaseUrl: "https://xxxxx.supabase.co",
  supabaseAnonKey: "eyJhbGciOiJIUzI1NiIs...",
};
```

**Xong!** Mở `index.html` bằng trình duyệt để test.

---

## Quản lý (qua trang Admin)

Nhấn nút **⚙️** ở góc phải dưới trang chính → nhập mật khẩu admin → vào trang quản trị.

### Trên trang Admin bạn có thể:

| Tính năng | Cách dùng |
|-----------|-----------|
| Sửa tiêu đề/phụ đề | Nhập vào ô → nhấn "Lưu cài đặt" |
| Đổi ảnh nền | Upload ảnh hoặc dán URL → nhấn "Lưu cài đặt" |
| Đổi mật khẩu admin | Nhập mật khẩu cũ + mới → nhấn "Đổi mật khẩu" |
| Sửa người (tên, avatar, màu, message) | Sửa trực tiếp trong card → nhấn "Lưu" |
| Upload ảnh đại diện | Nhấn 📷 cạnh avatar hoặc 📁 ở ô avatar → chọn ảnh |
| Đổi mật khẩu cho người | Nhập mật khẩu mới vào ô → nhấn "Lưu" |
| Xóa người | Nhấn 🗑️ → xác nhận |
| Thêm người mới | Nhấn "➕ Thêm người mới" → điền form → nhấn "Thêm" |

### Quản lý qua SQL (nâng cao)

Vẫn có thể quản lý trực tiếp bằng SQL nếu muốn:

```sql
SELECT add_person(
  'person9',           -- id (không trùng)
  'Tên Người Mới',    -- tên hiển thị
  'matkhau123',        -- mật khẩu (tự động hash)
  '🎀',               -- emoji avatar (hoặc URL ảnh)
  '#ff6b9d',           -- màu card
  'Lời nhắn dành cho bạn...', -- message
  9                    -- thứ tự hiển thị
);
```

### Xóa người

```sql
SELECT remove_person('person9');
```

### Đổi mật khẩu

```sql
SELECT change_password('person1', 'matkhaumoi');
```

### Sửa lời nhắn

```sql
SELECT update_message('person1', 'Lời nhắn mới...');
```

### Sửa tên, avatar, màu (SQL)

Vào **Table Editor** → bảng `people` → click vào ô cần sửa → edit trực tiếp.
(Trừ `password_hash` — dùng `change_password()` để đổi mật khẩu)

### Xem reply

Vào **Table Editor** → bảng `replies` → xem tất cả reply + timestamp.

---

## Deploy miễn phí

### Cách 1: Netlify (Đơn giản nhất)

1. Vào [netlify.com](https://netlify.com) → đăng ký
2. Kéo thả **cả thư mục project** vào trang Netlify
3. Xong! Netlify cho bạn 1 URL (ví dụ: `luu-but-abc.netlify.app`)

### Cách 2: Vercel

1. Push code lên GitHub
2. Vào [vercel.com](https://vercel.com) → Import từ GitHub
3. Deploy tự động mỗi khi push code

### Cách 3: GitHub Pages

1. Push code lên GitHub
2. Vào repo Settings → Pages → chọn branch `main` → Save
3. Truy cập `https://username.github.io/repo-name`

---

## Lưu ý

- **Mật khẩu admin mặc định**: `admin123` — **đổi ngay** sau khi vào trang admin lần đầu
- **Mật khẩu mẫu** cho tất cả người: `1234` — nhớ đổi trước khi share link
- **Supabase free tier**: Project tự động pause sau **1 tuần không hoạt động**. Khi có người truy cập, project tự wake up trong vài giây
- File `google-apps-script.js` là code phiên bản cũ, không cần dùng nữa
