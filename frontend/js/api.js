const API = (() => {
  const BASE = '/api';

  const getToken   = () => localStorage.getItem('ss_token');
  const getUser    = () => JSON.parse(localStorage.getItem('ss_user') || 'null');
  const setAuth    = (token, user) => { localStorage.setItem('ss_token', token); localStorage.setItem('ss_user', JSON.stringify(user)); };
  const clearAuth  = () => { localStorage.removeItem('ss_token'); localStorage.removeItem('ss_user'); };
  const isLoggedIn = () => !!getToken();

  async function request(path, options = {}) {
    const token = getToken();
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res  = await fetch(BASE + path, { ...options, headers });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
  }

  async function upload(path, formData) {
    const token = getToken();
    const headers = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res  = await fetch(BASE + path, { method: 'POST', headers, body: formData });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Upload failed');
    return data;
  }

  const auth = {
    // ── Registration OTP flow ──
    sendOtp:        (b) => request('/auth/send-otp',        { method:'POST', body:JSON.stringify(b) }),
    verifyOtp:      (b) => request('/auth/verify-otp',      { method:'POST', body:JSON.stringify(b) }),
    resendOtp:      (b) => request('/auth/resend-otp',      { method:'POST', body:JSON.stringify(b) }),
    setPassword:    (b) => request('/auth/set-password',    { method:'POST', body:JSON.stringify(b) }),
    // ── Login ──
    login:          (b) => request('/auth/login',           { method:'POST', body:JSON.stringify(b) }),
    // ── Password reset OTP flow ──
    forgotPassword: (email) => request('/auth/forgot-password',  { method:'POST', body:JSON.stringify({ email }) }),
    verifyResetOtp: (b)     => request('/auth/verify-reset-otp', { method:'POST', body:JSON.stringify(b) }),
    resetPassword:  (b)     => request('/auth/reset-password',   { method:'POST', body:JSON.stringify(b) }),
    // ── Profile ──
    getProfile:     ()  => request('/auth/profile'),
    updateProfile:  (b) => request('/auth/profile',         { method:'PUT', body:JSON.stringify(b) }),
    changePassword: (b) => request('/auth/change-password', { method:'PUT', body:JSON.stringify(b) }),
  };

  const tasks = {
    getAll:           () => request('/tasks'),
    create:           (b)    => request('/tasks',                   { method:'POST', body:JSON.stringify(b) }),
    update:           (id,b) => request(`/tasks/${id}`,             { method:'PUT',  body:JSON.stringify(b) }),
    delete:           (id)   => request(`/tasks/${id}`,             { method:'DELETE' }),
    generateSchedule: ()     => request('/tasks/generate-schedule', { method:'POST' }),
    getDashboard:     ()     => request('/tasks/stats/dashboard'),
  };

  const subjects = {
    getAll:      ()        => request('/subjects'),
    create:      (fd)      => upload('/subjects', fd),
    update:      (id,b)    => request(`/subjects/${id}`,              { method:'PUT', body:JSON.stringify(b) }),
    delete:      (id)      => request(`/subjects/${id}`,              { method:'DELETE' }),
    toggleTopic: (sid,tid) => request(`/subjects/${sid}/topic/${tid}`,{ method:'PUT' }),
    getProgress: (period)  => request(`/subjects/progress/${period}`),
  };

  return { getToken, getUser, setAuth, clearAuth, isLoggedIn, auth, tasks, subjects };
})();

/* ─── UI HELPERS ─── */

function showAlert(container, message, type = 'error') {
  if (!container) return;
  const icons = { error:'⚠️', success:'✅', info:'ℹ️', warning:'⚡' };
  container.innerHTML = `<div class="alert alert-${type}">${icons[type] || '•'} ${message}</div>`;
  if (type === 'success') setTimeout(() => { if (container) container.innerHTML = ''; }, 5000);
}

function setLoading(btn, loading) {
  if (!btn) return;
  if (loading) { btn._orig = btn.innerHTML; btn.innerHTML = '<span class="spinner"></span> Please wait...'; btn.disabled = true; }
  else         { btn.innerHTML = btn._orig || 'Submit'; btn.disabled = false; }
}

function formatDate(date) {
  if (!date) return '—';
  return new Date(date).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' });
}

function formatDateShort(date) {
  if (!date) return '—';
  return new Date(date).toLocaleDateString('en-US', { month:'short', day:'numeric' });
}

function formatTime(time) {
  if (!time) return '';
  const [h, m] = time.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2,'0')} ${h >= 12 ? 'PM' : 'AM'}`;
}

function getDaysLeft(deadline) {
  const days = Math.ceil((new Date(deadline) - new Date()) / 86400000);
  if (days < 0)  return `${Math.abs(days)}d overdue`;
  if (days === 0) return 'Due today';
  if (days === 1) return '1 day left';
  return `${days} days left`;
}

function getDaysColor(deadline) {
  const days = Math.ceil((new Date(deadline) - new Date()) / 86400000);
  if (days < 0)  return 'var(--rose)';
  if (days <= 2) return 'var(--amber)';
  return 'var(--text-muted)';
}

function initPasswordToggle(inputId, btnId) {
  const input = document.getElementById(inputId);
  const btn   = document.getElementById(btnId);
  if (!input || !btn) return;
  btn.addEventListener('click', () => {
    input.type = input.type === 'password' ? 'text' : 'password';
    btn.textContent = input.type === 'password' ? '👁' : '🙈';
  });
}

function checkPasswordStrength(pw) {
  let score = 0;
  if (pw.length >= 8)                      score++;
  if (/[A-Z]/.test(pw))                    score++;
  if (/[0-9]/.test(pw))                    score++;
  if (/[@$!%*?&#^()\-_+=]/.test(pw))      score++;
  return score;
}

function updateStrengthBar(pw, barsEl, labelEl) {
  const score   = checkPasswordStrength(pw);
  const bars    = barsEl.querySelectorAll('.strength-bar');
  const labels  = ['', 'Weak', 'Fair', 'Good', 'Strong'];
  const classes = ['', 'weak', 'fair', 'good', 'strong'];
  bars.forEach((bar, i) => { bar.className = 'strength-bar'; if (i < score) bar.classList.add(classes[score]); });
  if (labelEl) labelEl.textContent = score > 0 ? labels[score] : '';
}

function requireAuth() {
  if (!API.isLoggedIn()) { window.location.href = '/index.html'; return false; }
  return true;
}

function logout() { API.clearAuth(); window.location.href = '/index.html'; }

function initSidebar(activePage) {
  const user = API.getUser();
  if (!user) return;
  document.querySelectorAll('.user-chip-name').forEach(el => el.textContent = user.name);
  document.querySelectorAll('.user-chip-email').forEach(el => el.textContent = user.email);
  document.querySelectorAll('.avatar').forEach(el => el.textContent = user.name.charAt(0).toUpperCase());
  document.querySelectorAll('.nav-item[data-page]').forEach(item =>
    item.classList.toggle('active', item.dataset.page === activePage)
  );
  document.getElementById('logoutBtn')?.addEventListener('click', logout);

  const hamburger = document.getElementById('hamburger');
  const sidebar   = document.getElementById('sidebar');
  const overlay   = document.getElementById('sidebarOverlay');
  hamburger?.addEventListener('click', () => { sidebar?.classList.toggle('open'); overlay && (overlay.style.display = sidebar.classList.contains('open') ? 'block' : 'none'); });
  overlay?.addEventListener('click', () => { sidebar?.classList.remove('open'); overlay.style.display = 'none'; });
}
