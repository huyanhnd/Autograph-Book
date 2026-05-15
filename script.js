// ============================================================
// AUTOGRAPH BOOK - LOGIC
// Backend: Supabase (PostgreSQL + Storage)
// ============================================================

let sb; // Supabase client
let currentPersonId = null;
let isAdminMode = false; // true khi modal đang mở cho admin
let adminPassword = null; // cache admin password trong session
let appData = {
  config: { siteTitle: 'Lưu Bút ✨', siteSubtitle: 'Đang tải...' },
  people: []
};

// Khởi tạo trang
document.addEventListener('DOMContentLoaded', () => {
  createStars();
  setupKeyboardEvents();
  setupPasteHandler();
  initApp();
});

// Kết nối Supabase và load data
function initApp() {
  if (!CONFIG.supabaseUrl || !CONFIG.supabaseAnonKey ||
      CONFIG.supabaseUrl === 'YOUR_SUPABASE_URL') {
    showError('Chưa cấu hình Supabase!',
      'Mở file config.js và điền supabaseUrl + supabaseAnonKey. Xem README.md để biết cách setup.');
    return;
  }
  sb = supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey);
  loadData();
}

// Load config + danh sách người (KHÔNG có password, KHÔNG có message)
async function loadData() {
  showLoading();

  try {
    const { data: configRows } = await sb.from('config').select('*');
    if (configRows) {
      configRows.forEach(row => { appData.config[row.key] = row.value; });
    }

    const { data: people, error } = await sb.rpc('get_people');
    if (error) throw error;

    appData.people = people || [];

    if (appData.people.length === 0) {
      showError('Chưa có dữ liệu!', 'Chạy SQL setup trong Supabase SQL Editor. Xem README.md.');
      return;
    }

    hideLoading();
    renderMainPage();
  } catch (err) {
    showError('Không thể kết nối Supabase',
      'Kiểm tra URL và Anon Key trong config.js. Lỗi: ' + err.message);
  }
}

// Hiển thị loading
function showLoading() {
  document.getElementById('site-title').textContent = '✨';
  document.getElementById('site-subtitle').textContent = 'Đang tải dữ liệu...';
  document.getElementById('people-grid').innerHTML = `
    <div class="loading-spinner">
      <div class="spinner"></div>
      <p>Đang kết nối...</p>
    </div>
  `;
}

function hideLoading() {
  document.getElementById('people-grid').innerHTML = '';
}

// Hiển thị lỗi
function showError(title, detail) {
  document.getElementById('site-title').textContent = '😢';
  document.getElementById('site-subtitle').textContent = title;
  document.getElementById('people-grid').innerHTML = `
    <div class="error-box">
      <p>${escapeHtml(detail)}</p>
    </div>
  `;
}

// Pagination
const ITEMS_PER_PAGE = 8;
let currentPage = 1;

// Render trang chính
function renderMainPage() {
  document.getElementById('site-title').textContent = appData.config.siteTitle;
  document.getElementById('site-subtitle').textContent = appData.config.siteSubtitle;

  // Áp dụng background image nếu có
  applyBgImage(appData.config.bgImage);

  renderPeoplePage(currentPage);
}

function renderPeoplePage(page) {
  currentPage = page;
  const grid = document.getElementById('people-grid');
  grid.innerHTML = '';

  const totalPages = Math.ceil(appData.people.length / ITEMS_PER_PAGE);
  const start = (page - 1) * ITEMS_PER_PAGE;
  const end = start + ITEMS_PER_PAGE;
  const pageItems = appData.people.slice(start, end);

  pageItems.forEach((person, index) => {
    const card = document.createElement('div');
    card.className = 'person-card';
    card.style.setProperty('--card-color', person.color);
    card.style.animationDelay = `${index * 0.1}s`;
    card.innerHTML = `
      <span class="card-lock">🔒</span>
      ${renderAvatar(person.avatar, person.name, 'card-avatar')}
      <span class="card-name">${escapeHtml(person.name)}</span>
    `;
    card.addEventListener('click', () => openPasswordModal(person.id));
    grid.appendChild(card);
  });

  renderPagination(totalPages, page);
}

function renderPagination(totalPages, activePage) {
  const container = document.getElementById('pagination');
  container.innerHTML = '';
  if (totalPages <= 1) return;

  // Previous arrow
  const prev = document.createElement('button');
  prev.className = 'page-arrow';
  prev.textContent = '‹';
  prev.disabled = activePage === 1;
  prev.addEventListener('click', () => renderPeoplePage(activePage - 1));
  container.appendChild(prev);

  for (let i = 1; i <= totalPages; i++) {
    const btn = document.createElement('button');
    btn.textContent = i;
    if (i === activePage) btn.className = 'active';
    btn.addEventListener('click', () => renderPeoplePage(i));
    container.appendChild(btn);
  }

  // Next arrow
  const next = document.createElement('button');
  next.className = 'page-arrow';
  next.textContent = '›';
  next.disabled = activePage === totalPages;
  next.addEventListener('click', () => renderPeoplePage(activePage + 1));
  container.appendChild(next);
}

// Tạo hiệu ứng sao
function createStars() {
  document.querySelectorAll('.stars').forEach(container => {
    for (let i = 0; i < 80; i++) {
      const star = document.createElement('div');
      star.className = 'star';
      star.style.left = `${Math.random() * 100}%`;
      star.style.top = `${Math.random() * 100}%`;
      star.style.setProperty('--duration', `${2 + Math.random() * 3}s`);
      star.style.animationDelay = `${Math.random() * 5}s`;
      star.style.width = `${1 + Math.random() * 2}px`;
      star.style.height = star.style.width;
      container.appendChild(star);
    }
  });
}

// Mở modal nhập mật khẩu (cho người dùng)
function openPasswordModal(personId) {
  const person = appData.people.find(p => p.id === personId);
  if (!person) return;

  currentPersonId = personId;
  isAdminMode = false;

  document.getElementById('modal-avatar').innerHTML = renderAvatar(person.avatar, person.name, 'modal-avatar-inner');
  document.getElementById('modal-name').textContent = person.name;
  document.getElementById('modal-prompt').textContent = 'Nhập mật khẩu để mở lưu bút:';
  document.getElementById('password-input').value = '';
  document.getElementById('password-error').classList.add('hidden');

  const modal = document.getElementById('password-modal');
  modal.classList.remove('hidden');

  setTimeout(() => {
    document.getElementById('password-input').focus();
  }, 100);
}

// Mở modal nhập mật khẩu admin
function openAdminPasswordModal() {
  isAdminMode = true;
  currentPersonId = null;

  document.getElementById('modal-avatar').innerHTML = '<span class="modal-avatar-inner">⚙️</span>';
  document.getElementById('modal-name').textContent = 'Quản trị';
  document.getElementById('modal-prompt').textContent = 'Nhập mật khẩu admin:';
  document.getElementById('password-input').value = '';
  document.getElementById('password-error').classList.add('hidden');

  const modal = document.getElementById('password-modal');
  modal.classList.remove('hidden');

  setTimeout(() => {
    document.getElementById('password-input').focus();
  }, 100);
}

// Đóng modal
function closePasswordModal() {
  document.getElementById('password-modal').classList.add('hidden');
  currentPersonId = null;
  isAdminMode = false;
}

// Xác minh mật khẩu qua Supabase RPC (server-side, an toàn)
async function submitPassword() {
  const input = document.getElementById('password-input');
  const errorEl = document.getElementById('password-error');
  const btnSubmit = document.querySelector('.btn-submit');

  input.disabled = true;
  btnSubmit.disabled = true;

  try {
    if (isAdminMode) {
      // Admin login
      const { data, error } = await sb.rpc('verify_admin', { p_password: input.value });
      if (error) throw error;
      if (data && data.success) {
        adminPassword = input.value;
        closePasswordModal();
        openAdminPage();
      } else {
        errorEl.textContent = 'Sai mật khẩu admin! 😅';
        errorEl.classList.remove('hidden');
        input.value = '';
        errorEl.style.animation = 'none';
        void errorEl.offsetHeight;
        errorEl.style.animation = 'shake 0.5s ease';
      }
    } else {
      // User login
      const person = appData.people.find(p => p.id === currentPersonId);
      if (!person) return;

      const { data, error } = await sb.rpc('verify_password', {
        p_id: currentPersonId,
        p_password: input.value
      });

      if (error) throw error;

      if (data && data.success) {
        closePasswordModal();
        openPersonalPage(person, data.message);
      } else {
        errorEl.textContent = 'Sai mật khẩu rồi! Thử lại nhé 😅';
        errorEl.classList.remove('hidden');
        input.value = '';
        errorEl.style.animation = 'none';
        void errorEl.offsetHeight;
        errorEl.style.animation = 'shake 0.5s ease';
      }
    }
  } catch (err) {
    errorEl.textContent = 'Lỗi kết nối: ' + err.message;
    errorEl.classList.remove('hidden');
  } finally {
    input.disabled = false;
    btnSubmit.disabled = false;
    input.focus();
  }
}

// Mở trang lưu bút cá nhân (message đến từ verify_password RPC)
async function openPersonalPage(person, message) {
  document.getElementById('personal-avatar').innerHTML = renderAvatar(person.avatar, person.name, 'personal-avatar-inner');
  document.getElementById('personal-name').textContent = person.name;
  document.getElementById('personal-message').innerHTML = renderMessage(message);

  // Load reply từ Supabase
  const { data } = await sb
    .from('replies')
    .select('reply')
    .eq('person_id', person.id)
    .maybeSingle();

  setEditorContent(data?.reply || '');

  document.getElementById('save-status').classList.add('hidden');
  document.getElementById('upload-status').classList.add('hidden');

  // Switch pages
  document.getElementById('main-page').classList.remove('active');
  document.getElementById('main-page').classList.add('hidden');
  document.getElementById('personal-page').classList.remove('hidden');
  document.getElementById('personal-page').classList.add('active');

  currentPersonId = person.id;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Quay lại trang chính
function goBack() {
  document.getElementById('personal-page').classList.remove('active');
  document.getElementById('personal-page').classList.add('hidden');
  document.getElementById('main-page').classList.remove('hidden');
  document.getElementById('main-page').classList.add('active');

  currentPersonId = null;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Lưu reply (upload ảnh lên Supabase Storage + upsert text vào replies)
async function saveReply() {
  if (!currentPersonId) return;

  const { text, pendingImages } = getEditorContent();
  const statusEl = document.getElementById('save-status');
  const uploadEl = document.getElementById('upload-status');
  const btnSave = document.querySelector('.btn-save');

  btnSave.disabled = true;
  let finalText = text;

  // Upload ảnh lên Supabase Storage
  if (pendingImages.length > 0) {
    btnSave.textContent = `⏳ Đang upload ${pendingImages.length} ảnh...`;
    uploadEl.innerHTML = '<span class="upload-spinner"></span> Đang xử lý ảnh...';
    uploadEl.classList.remove('hidden');

    for (let i = 0; i < pendingImages.length; i++) {
      const img = pendingImages[i];
      const fileName = `${currentPersonId}/${Date.now()}_${i}.${img.ext}`;

      // Base64 → Blob
      const binaryStr = atob(img.data);
      const bytes = new Uint8Array(binaryStr.length);
      for (let j = 0; j < binaryStr.length; j++) {
        bytes[j] = binaryStr.charCodeAt(j);
      }
      const blob = new Blob([bytes], { type: img.mimeType });

      const { error: uploadErr } = await sb.storage
        .from('images')
        .upload(fileName, blob, { contentType: img.mimeType });

      if (uploadErr) {
        statusEl.textContent = '❌ Lỗi upload ảnh: ' + uploadErr.message;
        statusEl.classList.remove('hidden');
        btnSave.disabled = false;
        btnSave.textContent = '💾 Lưu lại';
        uploadEl.classList.add('hidden');
        return;
      }

      const { data: urlData } = sb.storage.from('images').getPublicUrl(fileName);
      finalText = finalText.replace(`[PENDING_IMG_${i}]`, `[img:${urlData.publicUrl}]`);
    }
  }

  btnSave.textContent = '⏳ Đang lưu...';

  try {
    const { error } = await sb.from('replies').upsert({
      person_id: currentPersonId,
      reply: finalText,
      updated_at: new Date().toISOString()
    });

    if (error) throw error;

    setEditorContent(finalText);
    statusEl.textContent = '✅ Đã lưu thành công!';
    statusEl.classList.remove('hidden');
  } catch (err) {
    statusEl.textContent = '❌ Lỗi: ' + err.message;
    statusEl.classList.remove('hidden');
  } finally {
    btnSave.disabled = false;
    btnSave.textContent = '💾 Lưu lại';
    uploadEl.classList.add('hidden');
    setTimeout(() => statusEl.classList.add('hidden'), 4000);
  }
}

// Keyboard events
function setupKeyboardEvents() {
  document.addEventListener('keydown', (e) => {
    // Enter để submit password
    if (e.key === 'Enter' && !document.getElementById('password-modal').classList.contains('hidden')) {
      submitPassword();
    }
    // Escape để đóng modal
    if (e.key === 'Escape') {
      if (!document.getElementById('password-modal').classList.contains('hidden')) {
        closePasswordModal();
      }
    }
  });

  // Click backdrop để đóng modal
  document.querySelector('.modal-backdrop')?.addEventListener('click', closePasswordModal);
}

// Render avatar: hỗ trợ cả emoji và URL hình ảnh
// Nếu avatar là URL (bắt đầu bằng http) → hiện <img>
// Nếu là emoji → hiện text như cũ
function renderAvatar(avatar, name, className) {
  if (avatar && (avatar.startsWith('http://') || avatar.startsWith('https://'))) {
    return `<img class="${className} avatar-img" src="${escapeHtml(avatar)}" alt="${escapeHtml(name)}" loading="lazy">`;
  }
  return `<span class="${className}">${avatar || '👤'}</span>`;
}

// Render message: hỗ trợ chèn ảnh bằng cú pháp [img:URL]
function renderMessage(text) {
  if (!text) return '';
  // If message contains HTML tags (from rich editor), render directly but sanitize scripts
  if (/<[a-z][\s\S]*>/i.test(text)) {
    // Allow img, br, p, div, span, strong, em, u — strip dangerous tags
    const div = document.createElement('div');
    div.innerHTML = text;
    // Remove script/style/iframe etc
    div.querySelectorAll('script,style,iframe,object,embed,link').forEach(el => el.remove());
    // Ensure img tags have the message-img class
    div.querySelectorAll('img').forEach(img => {
      img.classList.add('message-img');
      img.setAttribute('loading', 'lazy');
    });
    return div.innerHTML;
  }
  // Plain text fallback (old format)
  let safe = escapeHtml(text);
  safe = safe.replace(/\n/g, '<br>');
  safe = safe.replace(/\[img:(https:\/\/[^\]]+)\]/g, '<img class="message-img" src="$1" alt="Ảnh" loading="lazy">');
  return safe;
}

// ---- EDITOR: contenteditable với paste ảnh inline ----

// Paste ảnh vào editor → hiện ngay (base64), chưa upload
function setupPasteHandler() {
  document.addEventListener('paste', (e) => {
    const activeEl = document.activeElement;
    // Support paste in any .reply-editor (main editor + admin message editors)
    if (!activeEl || !activeEl.classList.contains('reply-editor')) return;

    const items = e.clipboardData?.items;
    if (!items) return;

    for (const item of items) {
      if (item.type.startsWith('image/')) {
        e.preventDefault();
        const file = item.getAsFile();
        if (!file) return;

        if (file.size > 50 * 1024 * 1024) {
          alert('Ảnh quá lớn (tối đa 50MB)');
          return;
        }

        const reader = new FileReader();
        reader.onload = (ev) => {
          const img = document.createElement('img');
          img.src = ev.target.result;
          img.className = 'editor-img';
          const sel = window.getSelection();
          if (sel.rangeCount) {
            const range = sel.getRangeAt(0);
            range.deleteContents();
            range.insertNode(img);
            range.setStartAfter(img);
            range.collapse(true);
            sel.removeAllRanges();
            sel.addRange(range);
          } else {
            activeEl.appendChild(img);
          }
          const br = document.createElement('br');
          img.after(br);
        };
        reader.readAsDataURL(file);
        return;
      }
    }
  });

  // Hỗ trợ kéo thả ảnh vào bất kỳ .reply-editor nào
  document.addEventListener('dragover', (e) => {
    if (e.target.closest('.reply-editor')) e.preventDefault();
  });
  document.addEventListener('drop', (e) => {
    const editor = e.target.closest('.reply-editor');
    if (!editor) return;
    const file = e.dataTransfer?.files[0];
    if (file && file.type.startsWith('image/')) {
      e.preventDefault();
      if (file.size > 50 * 1024 * 1024) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = document.createElement('img');
        img.src = ev.target.result;
        img.className = 'editor-img';
        editor.appendChild(img);
        editor.appendChild(document.createElement('br'));
      };
      reader.readAsDataURL(file);
    }
  });
}

// Lấy nội dung editor → { text (với placeholder), pendingImages[] }
function getEditorContent() {
  const editor = document.getElementById('reply-editor');
  let html = editor.innerHTML;
  const pendingImages = [];

  // Tìm tất cả ảnh base64 → thay bằng placeholder, lưu data
  let imgIndex = 0;
  html = html.replace(/<img[^>]+src="(data:([^;]+);base64,([^"]+))"[^>]*>/gi, (match, fullSrc, mimeType, base64) => {
    pendingImages.push({
      data: base64,
      mimeType: mimeType,
      ext: mimeType.split('/')[1] || 'png'
    });
    return `[PENDING_IMG_${imgIndex++}]`;
  });

  // Ảnh đã upload (https URL) → giữ nguyên dạng [img:url]
  html = html.replace(/<img[^>]+src="(https?:\/\/[^"]+)"[^>]*>/gi, (match, src) => {
    return `[img:${src}]`;
  });

  // HTML → text
  let text = html;
  text = text.replace(/<div><br\s*\/?><\/div>/gi, '\n');
  text = text.replace(/<div>/gi, '\n');
  text = text.replace(/<\/div>/gi, '');
  text = text.replace(/<br\s*\/?>/gi, '\n');
  text = text.replace(/<[^>]+>/g, '');
  // Decode HTML entities
  const temp = document.createElement('div');
  temp.innerHTML = text;
  text = temp.textContent;
  // Trim thừa
  text = text.replace(/^\n+/, '').replace(/\n{3,}/g, '\n\n');

  return { text, pendingImages };
}

// Set nội dung editor từ text (chứa [img:url])
function setEditorContent(text) {
  const editor = document.getElementById('reply-editor');
  if (!text) {
    editor.innerHTML = '';
    return;
  }
  let html = escapeHtml(text);
  html = html.replace(/\n/g, '<br>');
  // [img:url] → <img> hiện ảnh thật
  html = html.replace(/\[img:(https:\/\/[^\]]+)\]/g, '<img class="editor-img" src="$1">');
  editor.innerHTML = html;
}

// Escape HTML để tránh XSS
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Áp dụng ảnh nền
function applyBgImage(url) {
  if (url) {
    document.body.style.backgroundImage = `url("${url}")`;
    document.body.style.backgroundSize = 'cover';
    document.body.style.backgroundPosition = 'center';
    document.body.style.backgroundAttachment = 'fixed';
  } else {
    document.body.style.backgroundImage = '';
    document.body.style.backgroundSize = '';
    document.body.style.backgroundPosition = '';
    document.body.style.backgroundAttachment = '';
  }
}

// ============================================================
// ADMIN PANEL
// ============================================================

let adminPeople = []; // full people list with messages

function switchToPage(showId) {
  ['main-page', 'personal-page', 'admin-page'].forEach(id => {
    const el = document.getElementById(id);
    el.classList.remove('active');
    el.classList.add('hidden');
  });
  const target = document.getElementById(showId);
  target.classList.remove('hidden');
  target.classList.add('active');
  window.scrollTo({ top: 0, behavior: 'smooth' });

  // Hide bg image on admin page (solid background), show on others
  if (showId === 'admin-page') {
    document.body.style.backgroundImage = 'none';
  } else {
    applyBgImage(appData.config.bgImage);
  }
}

// Mở trang admin
async function openAdminPage() {
  switchToPage('admin-page');
  await loadAdminData();
}

// Đóng admin
function closeAdmin() {
  adminPassword = null;
  switchToPage('main-page');
  loadData(); // reload main page data
}

// Load admin data
async function loadAdminData() {
  // Load config
  const { data: configRows } = await sb.from('config').select('*');
  if (configRows) {
    configRows.forEach(row => { appData.config[row.key] = row.value; });
  }

  document.getElementById('admin-site-title').value = appData.config.siteTitle || '';
  document.getElementById('admin-site-subtitle').value = appData.config.siteSubtitle || '';

  const bgUrl = appData.config.bgImage || '';
  document.getElementById('admin-bg-url').value = bgUrl;
  const bgPreview = document.getElementById('admin-bg-preview');
  if (bgUrl) {
    bgPreview.src = bgUrl;
    bgPreview.classList.remove('hidden');
  } else {
    bgPreview.classList.add('hidden');
  }

  // Load people
  const { data } = await sb.rpc('admin_get_people', { p_password: adminPassword });
  if (data && data.success) {
    adminPeople = data.people || [];
    renderAdminPeopleList();
  }
}

// Render danh sách người trong admin
function renderAdminPeopleList() {
  const container = document.getElementById('admin-people-list');
  container.innerHTML = '';

  if (adminPeople.length === 0) {
    container.innerHTML = '<p style="color:var(--text-secondary);text-align:center;">Chưa có ai.</p>';
    return;
  }

  // Dropdown selector
  const selectWrapper = document.createElement('div');
  selectWrapper.className = 'admin-select-wrapper';
  selectWrapper.innerHTML = `
    <select id="admin-person-select" class="admin-select" onchange="showPersonDetail(this.value)">
      <option value="">-- Chọn người để chỉnh sửa --</option>
      ${adminPeople.map(p => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}</option>`).join('')}
    </select>
  `;
  container.appendChild(selectWrapper);

  // Detail panel (hidden by default)
  const detailDiv = document.createElement('div');
  detailDiv.id = 'admin-person-detail';
  detailDiv.className = 'admin-person-detail hidden';
  container.appendChild(detailDiv);
}

function showPersonDetail(personId) {
  const detailDiv = document.getElementById('admin-person-detail');
  if (!personId) {
    detailDiv.classList.add('hidden');
    detailDiv.innerHTML = '';
    return;
  }

  const person = adminPeople.find(p => p.id === personId);
  if (!person) return;

  detailDiv.classList.remove('hidden');
  detailDiv.innerHTML = `
    <div class="admin-person-card" style="--card-color: ${person.color}">
      <div class="admin-person-header">
        <div class="admin-person-avatar-wrapper">
          ${renderAvatar(person.avatar, person.name, 'admin-person-avatar')}
          <label class="admin-avatar-upload-btn" title="Upload ảnh đại diện">
            📷
            <input type="file" accept="image/*" onchange="uploadAvatarFor('${escapeHtml(person.id)}', this)" hidden>
          </label>
        </div>
        <div class="admin-person-info">
          <strong>${escapeHtml(person.name)}</strong>
          <span class="admin-person-id">#${escapeHtml(person.id)}</span>
        </div>
        <button class="admin-person-delete" onclick="deletePerson('${escapeHtml(person.id)}', '${escapeHtml(person.name)}')" title="Xóa">🗑️</button>
      </div>
      <div class="admin-person-fields">
        <div class="admin-form-group">
          <label>Tên</label>
          <input type="text" class="admin-input" id="edit-name-${person.id}" value="${escapeHtml(person.name)}">
        </div>
        <div class="admin-form-group">
          <label>Avatar (emoji / URL)</label>
          <div class="admin-avatar-input-group">
            <input type="text" class="admin-input" id="edit-avatar-${person.id}" value="${escapeHtml(person.avatar)}">
            <label class="btn-upload-file">
              📁
              <input type="file" accept="image/*" onchange="uploadAvatarFor('${escapeHtml(person.id)}', this)" hidden>
            </label>
          </div>
        </div>
        <div class="admin-form-group">
          <label>Màu card</label>
          <div class="admin-color-input-group">
            <input type="color" id="edit-color-picker-${person.id}" value="${person.color}" oninput="document.getElementById('edit-color-${person.id}').value=this.value">
            <input type="text" class="admin-input" id="edit-color-${person.id}" value="${escapeHtml(person.color)}" oninput="document.getElementById('edit-color-picker-${person.id}').value=this.value">
          </div>
        </div>
        <div class="admin-form-group">
          <label>Lời nhắn từ bạn</label>
          <div class="reply-editor admin-message-editor" id="edit-message-${person.id}" contenteditable="true" data-placeholder="Lời nhắn dành cho người này... Paste ảnh bằng Ctrl+V">${person.message}</div>
        </div>
        <div class="admin-form-group">
          <label>Mật khẩu mới (để trống = không đổi)</label>
          <input type="text" class="admin-input" id="edit-pass-${person.id}" placeholder="Nhập mật khẩu mới...">
        </div>
        <div class="admin-person-actions">
          <button class="btn-admin-save" onclick="savePersonEdit('${escapeHtml(person.id)}')">💾 Lưu</button>
          <span id="edit-status-${person.id}" class="save-status hidden"></span>
        </div>
      </div>
    </div>
  `;
}

// Upload avatar cho người
async function uploadAvatarFor(personId, inputEl) {
  const file = inputEl.files[0];
  if (!file) return;
  if (file.size > 50 * 1024 * 1024) { alert('Ảnh quá lớn (tối đa 50MB)'); return; }

  const fileName = `avatars/${personId}_${Date.now()}.${file.name.split('.').pop()}`;
  const { error } = await sb.storage.from('images').upload(fileName, file, { contentType: file.type });
  if (error) { alert('Lỗi upload: ' + error.message); return; }

  const { data: urlData } = sb.storage.from('images').getPublicUrl(fileName);
  const avatarUrl = urlData.publicUrl;

  // Cập nhật input field
  const avatarInput = document.getElementById(`edit-avatar-${personId}`);
  if (avatarInput) avatarInput.value = avatarUrl;

  // Nếu là form thêm mới
  if (personId === '__new__') {
    document.getElementById('new-person-avatar').value = avatarUrl;
  }

  inputEl.value = ''; // reset
}

function uploadAvatarForNew(inputEl) {
  uploadAvatarFor('__new__', inputEl);
}

// Lưu chỉnh sửa cho 1 người
async function savePersonEdit(personId) {
  const statusEl = document.getElementById(`edit-status-${personId}`);
  const name = document.getElementById(`edit-name-${personId}`).value.trim();
  const avatar = document.getElementById(`edit-avatar-${personId}`).value.trim();
  const color = document.getElementById(`edit-color-${personId}`).value.trim();
  const message = document.getElementById(`edit-message-${personId}`).innerHTML;
  const newPass = document.getElementById(`edit-pass-${personId}`).value;

  statusEl.textContent = '⏳ Đang lưu...';
  statusEl.classList.remove('hidden');

  try {
    // Update person info
    const { data, error } = await sb.rpc('admin_update_person', {
      p_admin_password: adminPassword,
      p_id: personId,
      p_name: name,
      p_avatar: avatar,
      p_color: color,
      p_message: message
    });
    if (error) throw error;
    if (!data.success) throw new Error(data.message || 'Lỗi');

    // Change password if provided
    if (newPass) {
      const { data: passData, error: passErr } = await sb.rpc('admin_change_user_password', {
        p_admin_password: adminPassword,
        p_id: personId,
        p_new_password: newPass
      });
      if (passErr) throw passErr;
      if (!passData.success) throw new Error(passData.message || 'Lỗi đổi password');
      document.getElementById(`edit-pass-${personId}`).value = '';
    }

    statusEl.textContent = '✅ Đã lưu!';
    // Update local data
    const p = adminPeople.find(x => x.id === personId);
    if (p) { p.name = name; p.avatar = avatar; p.color = color; p.message = message; }
  } catch (err) {
    statusEl.textContent = '❌ Lỗi: ' + err.message;
  }

  setTimeout(() => statusEl.classList.add('hidden'), 3000);
}

// Xóa người
async function deletePerson(personId, personName) {
  if (!confirm(`Xóa "${personName}" khỏi lưu bút? Hành động này không thể hoàn tác.`)) return;

  const { data, error } = await sb.rpc('admin_remove_person', {
    p_admin_password: adminPassword,
    p_id: personId
  });

  if (error) { alert('Lỗi: ' + error.message); return; }
  if (!data.success) { alert('Lỗi: ' + (data.message || 'Unauthorized')); return; }

  adminPeople = adminPeople.filter(p => p.id !== personId);
  renderAdminPeopleList();
}

// Form thêm người mới
function showAddPersonForm() {
  document.getElementById('admin-add-form').classList.remove('hidden');
}

function hideAddPersonForm() {
  document.getElementById('admin-add-form').classList.add('hidden');
  document.getElementById('new-person-id').value = '';
  document.getElementById('new-person-name').value = '';
  document.getElementById('new-person-pass').value = '';
  document.getElementById('new-person-avatar').value = '';
  document.getElementById('new-person-color').value = '#667eea';
  document.getElementById('new-person-color-text').value = '#667eea';
  document.getElementById('new-person-message').value = '';
}

async function addNewPerson() {
  const statusEl = document.getElementById('admin-add-status');
  const id = document.getElementById('new-person-id').value.trim();
  const name = document.getElementById('new-person-name').value.trim();
  const pass = document.getElementById('new-person-pass').value;
  const avatar = document.getElementById('new-person-avatar').value.trim() || '👤';
  const color = document.getElementById('new-person-color-text').value.trim() || '#667eea';
  const message = document.getElementById('new-person-message').innerHTML;

  if (!id || !name || !pass) {
    statusEl.textContent = '❌ Cần điền ID, tên và mật khẩu!';
    statusEl.classList.remove('hidden');
    return;
  }

  statusEl.textContent = '⏳ Đang thêm...';
  statusEl.classList.remove('hidden');

  try {
    const sortOrder = adminPeople.length + 1;
    const { data, error } = await sb.rpc('admin_add_person', {
      p_admin_password: adminPassword,
      p_id: id,
      p_name: name,
      p_password: pass,
      p_avatar: avatar,
      p_color: color,
      p_message: message,
      p_sort_order: sortOrder
    });
    if (error) throw error;
    if (!data.success) throw new Error(data.message || 'Lỗi');

    statusEl.textContent = '✅ Đã thêm!';
    hideAddPersonForm();
    await loadAdminData(); // reload
  } catch (err) {
    statusEl.textContent = '❌ Lỗi: ' + err.message;
  }

  setTimeout(() => statusEl.classList.add('hidden'), 3000);
}

async function saveAdminConfig() {
  const statusEl = document.getElementById('admin-config-status');
  const title = document.getElementById('admin-site-title').value;
  const subtitle = document.getElementById('admin-site-subtitle').value;
  const bgUrl = document.getElementById('admin-bg-url').value.trim();
  statusEl.textContent = '⏳ Đang lưu...';
  statusEl.classList.remove('hidden');

  try {
    for (const [key, val] of [['siteTitle', title], ['siteSubtitle', subtitle], ['bgImage', bgUrl]]) {
      const { data, error } = await sb.rpc('admin_update_config', {
        p_admin_password: adminPassword,
        p_key: key,
        p_value: val
      });
      if (error) throw error;
      if (!data.success) throw new Error(data.message || 'Lỗi');
    }

    appData.config.siteTitle = title;
    appData.config.siteSubtitle = subtitle;
    appData.config.bgImage = bgUrl;

    applyBgImage(bgUrl);
    statusEl.textContent = '✅ Đã lưu cài đặt!';
  } catch (err) {
    statusEl.textContent = '❌ Lỗi: ' + err.message;
  }

  setTimeout(() => statusEl.classList.add('hidden'), 3000);
}

// Upload ảnh nền
async function uploadBgImage(inputEl) {
  const file = inputEl.files[0];
  if (!file) return;
  if (file.size > 50 * 1024 * 1024) { alert('Ảnh quá lớn (tối đa 50MB)'); return; }

  const fileName = `bg/bg_${Date.now()}.${file.name.split('.').pop()}`;
  const { error } = await sb.storage.from('images').upload(fileName, file, { contentType: file.type });
  if (error) { alert('Lỗi upload: ' + error.message); return; }

  const { data: urlData } = sb.storage.from('images').getPublicUrl(fileName);
  document.getElementById('admin-bg-url').value = urlData.publicUrl;

  const bgPreview = document.getElementById('admin-bg-preview');
  bgPreview.src = urlData.publicUrl;
  bgPreview.classList.remove('hidden');

  inputEl.value = '';
}

// Xóa ảnh nền
function removeBgImage() {
  document.getElementById('admin-bg-url').value = '';
  document.getElementById('admin-bg-preview').classList.add('hidden');
}

// Đổi mật khẩu admin
async function changeAdminPass() {
  const statusEl = document.getElementById('admin-pass-status');
  const oldPass = document.getElementById('admin-old-pass').value;
  const newPass = document.getElementById('admin-new-pass').value;

  if (!oldPass || !newPass) {
    statusEl.textContent = '❌ Cần điền cả mật khẩu cũ và mới!';
    statusEl.classList.remove('hidden');
    return;
  }

  statusEl.textContent = '⏳ Đang đổi...';
  statusEl.classList.remove('hidden');

  try {
    const { data, error } = await sb.rpc('change_admin_password', {
      p_old: oldPass,
      p_new: newPass
    });
    if (error) throw error;
    if (!data.success) throw new Error(data.message || 'Mật khẩu cũ không đúng');

    adminPassword = newPass;
    document.getElementById('admin-old-pass').value = '';
    document.getElementById('admin-new-pass').value = '';
    statusEl.textContent = '✅ Đã đổi mật khẩu admin!';
  } catch (err) {
    statusEl.textContent = '❌ ' + err.message;
  }

  setTimeout(() => statusEl.classList.add('hidden'), 3000);
}
