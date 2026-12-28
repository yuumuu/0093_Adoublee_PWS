(() => {
  'use strict';

  const TOKEN_KEY = 'adoublee_admin_access_token';
  const REFRESH_KEY = 'adoublee_admin_refresh_token';
  const THEME_KEY = 'adoublee_admin_theme';

  const state = {
    adminUser: null,
    section: 'overview',
    usersPage: 1,
    resourcesTab: 'sources',
    resourcesPage: 1,
    auditPage: 1,
  };

  // ================= Helpers =================
  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function formatDate(iso) {
    if (!iso) return '-';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '-';
    return date.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  function showToast(message, variant = 'success') {
    const container = $('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast toast-${variant}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3500);
  }

  function getTokens() {
    return {
      accessToken: localStorage.getItem(TOKEN_KEY) || '',
      refreshToken: localStorage.getItem(REFRESH_KEY) || '',
    };
  }

  function saveTokens(accessToken, refreshToken) {
    if (accessToken) localStorage.setItem(TOKEN_KEY, accessToken);
    if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken);
  }

  function clearTokens() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REFRESH_KEY);
  }

  function debounce(fn, delayMs = 300) {
    let timer = null;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delayMs);
    };
  }

  // ================= Theme =================
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
    $('theme-toggle').textContent = theme === 'dark' ? 'Mode Terang' : 'Mode Gelap';
  }

  // ================= API Client (dengan auto refresh token) =================
  async function tryRefreshToken() {
    const { refreshToken } = getTokens();
    if (!refreshToken) return false;

    const response = await fetch('/api/v1/auth/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });

    if (!response.ok) return false;
    const body = await response.json();
    saveTokens(body.access_token, body.refresh_token);
    return true;
  }

  async function apiFetch(path, options = {}, allowRetry = true) {
    const { accessToken } = getTokens();
    const headers = { ...(options.headers || {}) };
    if (options.body && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }

    const response = await fetch(`/api/v1${path}`, { ...options, headers });

    if (response.status === 401 && allowRetry && (await tryRefreshToken())) {
      return apiFetch(path, options, false);
    }

    if (response.status === 204) {
      return null;
    }

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const msg = data.detail || data.message || `Request gagal (${response.status})`;
      const err = new Error(msg);
      err.status = response.status;
      throw err;
    }

    return data;
  }

  // ================= Views & Navigation =================
  function showLoginView(errorMessage = '') {
    $('app-view').classList.add('hidden');
    $('login-view').classList.remove('hidden');
    const errorBox = $('login-error');
    if (errorMessage) {
      errorBox.textContent = errorMessage;
      errorBox.classList.remove('hidden');
    } else {
      errorBox.classList.add('hidden');
    }
  }

  function showAppView(user) {
    state.adminUser = user;
    $('admin-name').textContent = user.name;
    $('admin-email').textContent = user.email;
    $('login-view').classList.add('hidden');
    $('app-view').classList.remove('hidden');
  }

  function switchSection(sectionName) {
    state.section = sectionName;

    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.section === sectionName);
    });

    document.querySelectorAll('.panel').forEach((panel) => {
      panel.classList.toggle('hidden', panel.id !== `section-${sectionName}`);
    });

    if (sectionName === 'overview') loadStats();
    if (sectionName === 'users') loadUsers();
    if (sectionName === 'resources') {
      loadUserFilterOptions();
      loadResources();
    }
    if (sectionName === 'audit-logs') loadAuditLogs();
  }

  // ================= Section 1: Stats =================
  async function loadStats() {
    try {
      const res = await apiFetch('/admin/stats');
      const d = res.data || {};
      $('stat-users').textContent = d.users ?? 0;
      $('stat-sources').textContent = d.sources ?? 0;
      $('stat-configs').textContent = d.configs ?? 0;
      $('stat-analyses').textContent = d.analyses ?? 0;
      $('stat-reports').textContent = d.reports ?? 0;
      $('stat-shares').textContent = d.shares ?? 0;
      $('stat-active-shares').textContent = d.active_shares ?? 0;
      $('stat-audit-logs').textContent = d.audit_logs ?? 0;
    } catch (err) {
      showToast(err.message, 'danger');
    }
  }

  // ================= Section 2: Users =================
  async function loadUsers() {
    const search = $('users-search').value.trim();
    const role = $('users-role-filter').value;
    const params = new URLSearchParams({
      page: String(state.usersPage),
      per_page: '10',
    });
    if (search) params.set('search', search);
    if (role) params.set('role', role);

    const tbody = $('users-tbody');
    tbody.innerHTML = '<tr><td colspan="5" class="empty-cell">Memuat data...</td></tr>';

    try {
      const res = await apiFetch(`/admin/users?${params.toString()}`);
      const items = res.data || [];
      const meta = res.meta || {};

      if (items.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="empty-cell">Tidak ada pengguna ditemukan.</td></tr>';
      } else {
        tbody.innerHTML = items
          .map((u) => {
            const isSelf = state.adminUser && u.id === state.adminUser.id;
            const statusBadge = u.is_active
              ? '<span class="badge badge-green">aktif</span>'
              : '<span class="badge badge-red">nonaktif</span>';
            const actions = isSelf
              ? '<span class="muted">Akun Anda</span>'
              : `<div class="row-actions">
                  <button type="button" class="btn btn-secondary btn-xs" data-action="toggle-user" data-id="${u.id}">
                    ${u.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                  </button>
                  <button type="button" class="btn btn-danger btn-xs" data-action="delete-user" data-id="${u.id}">
                    Hapus
                  </button>
                </div>`;

            return `<tr>
              <td><strong>${escapeHtml(u.name)}</strong></td>
              <td>${escapeHtml(u.email)}</td>
              <td><span class="badge">${escapeHtml(u.role)}</span></td>
              <td>${statusBadge}</td>
              <td class="text-right">${actions}</td>
            </tr>`;
          })
          .join('');
      }

      $('users-meta').textContent = `Halaman ${meta.page || 1} dari ${meta.total_pages || 1} (${meta.total || 0} pengguna)`;
      $('users-prev').disabled = !meta.has_prev;
      $('users-next').disabled = !meta.has_next;
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="5" class="empty-cell">${escapeHtml(err.message)}</td></tr>`;
    }
  }

  async function handleCreateUser(event) {
    event.preventDefault();
    const payload = {
      name: $('new-user-name').value.trim(),
      email: $('new-user-email').value.trim(),
      password: $('new-user-password').value,
      role: $('new-user-role').value,
    };

    try {
      await apiFetch('/admin/users', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      $('create-user-form').reset();
      showToast('Pengguna berhasil dibuat.');
      state.usersPage = 1;
      loadUsers();
      loadStats();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  }

  // ================= Section 3: Monitoring Resources =================
  async function loadUserFilterOptions() {
    const select = $('resources-user-filter');
    const currentValue = select.value;
    try {
      const res = await apiFetch('/admin/users?page=1&per_page=50');
      const users = res.data || [];
      select.innerHTML =
        '<option value="">Semua Pengguna</option>' +
        users
          .map(
            (u) =>
              `<option value="${u.id}">${escapeHtml(u.name)} (${escapeHtml(u.email)})</option>`
          )
          .join('');
      select.value = currentValue;
    } catch (_) {
      // Abaikan jika gagal memuat dropdown filter.
    }
  }

  function renderResourceSummary(tab, item) {
    if (tab === 'sources') {
      return `<strong>${escapeHtml(item.name)}</strong> <span class="badge">${escapeHtml(item.type)}</span>`;
    }
    if (tab === 'analyses') {
      return `<strong>${escapeHtml(item.label)}</strong> <span class="badge">${escapeHtml(item.status)}</span>`;
    }
    if (tab === 'reports') {
      return `<strong>${escapeHtml(item.title)}</strong> <span class="muted">(${item.duplicate_group_count || 0} grup)</span>`;
    }
    const title = item.report ? item.report.title : `Report #${item.report_id}`;
    const badgeClass = item.is_active ? 'badge-green' : 'badge-red';
    const badgeLabel = item.is_active ? 'active' : 'inactive';
    return `<strong>${escapeHtml(title)}</strong> <span class="badge ${badgeClass}">${badgeLabel}</span>`;
  }

  async function loadResources() {
    const tab = state.resourcesTab;
    const userId = $('resources-user-filter').value;
    const params = new URLSearchParams({
      page: String(state.resourcesPage),
      per_page: '12',
    });
    if (userId) params.set('user_id', userId);

    const tbody = $('resources-tbody');
    tbody.innerHTML = '<tr><td colspan="5" class="empty-cell">Memuat data...</td></tr>';

    try {
      const res = await apiFetch(`/admin/${tab}?${params.toString()}`);
      const items = res.data || [];
      const meta = res.meta || {};

      if (items.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="empty-cell">Tidak ada data pada tab ini.</td></tr>';
      } else {
        tbody.innerHTML = items
          .map((item) => {
            const owner = item.user ? item.user.email : `User #${item.user_id || '-'}`;
            const revokeBtn =
              tab === 'shares' && item.is_active
                ? `<button type="button" class="btn btn-secondary btn-xs" data-action="revoke-share" data-id="${item.id}">Revoke</button>`
                : '';

            return `<tr>
              <td class="mono">#${item.id}</td>
              <td>${escapeHtml(owner)}</td>
              <td>${renderResourceSummary(tab, item)}</td>
              <td>${escapeHtml(formatDate(item.created_at))}</td>
              <td class="text-right">
                <div class="row-actions">
                  ${revokeBtn}
                  <button type="button" class="btn btn-danger btn-xs" data-action="delete-resource" data-tab="${tab}" data-id="${item.id}">
                    Hapus
                  </button>
                </div>
              </td>
            </tr>`;
          })
          .join('');
      }

      $('resources-meta').textContent = `Halaman ${meta.page || 1} dari ${meta.total_pages || 1} (${meta.total || 0} item)`;
      $('resources-prev').disabled = !meta.has_prev;
      $('resources-next').disabled = !meta.has_next;
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="5" class="empty-cell">${escapeHtml(err.message)}</td></tr>`;
    }
  }

  // ================= Section 4: Audit Logs =================
  async function loadAuditLogs() {
    const action = $('audit-action-filter').value.trim();
    const params = new URLSearchParams({
      page: String(state.auditPage),
      per_page: '20',
    });
    if (action) params.set('action', action);

    const tbody = $('audit-tbody');
    tbody.innerHTML = '<tr><td colspan="5" class="empty-cell">Memuat data...</td></tr>';

    try {
      const res = await apiFetch(`/admin/audit-logs?${params.toString()}`);
      const items = res.data || [];
      const meta = res.meta || {};

      if (items.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="empty-cell">Belum ada catatan audit.</td></tr>';
      } else {
        tbody.innerHTML = items
          .map((log) => {
            const actor = log.actor ? log.actor.email : 'Guest / System';
            return `<tr>
              <td>${escapeHtml(formatDate(log.created_at))}</td>
              <td><strong>${escapeHtml(actor)}</strong></td>
              <td><span class="badge">${escapeHtml(log.action)}</span></td>
              <td>${escapeHtml(log.target_type)} #${log.target_id}</td>
              <td class="mono">${escapeHtml(log.ip || '-')}</td>
            </tr>`;
          })
          .join('');
      }

      $('audit-meta').textContent = `Halaman ${meta.page || 1} dari ${meta.total_pages || 1} (${meta.total || 0} log)`;
      $('audit-prev').disabled = !meta.has_prev;
      $('audit-next').disabled = !meta.has_next;
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="5" class="empty-cell">${escapeHtml(err.message)}</td></tr>`;
    }
  }

  // ================= Auth Flow =================
  async function verifyAdminSession() {
    const { accessToken } = getTokens();
    if (!accessToken) {
      showLoginView();
      return;
    }

    try {
      const me = await apiFetch('/me');
      if (!me.data || me.data.role !== 'admin') {
        clearTokens();
        showLoginView('Akses ditolak. Halaman ini khusus untuk role admin.');
        return;
      }
      showAppView(me.data);
      switchSection('overview');
    } catch (_) {
      clearTokens();
      showLoginView();
    }
  }

  async function handleLogin(event) {
    event.preventDefault();
    const btn = $('login-submit');
    btn.disabled = true;
    $('login-error').classList.add('hidden');

    try {
      const response = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: $('login-email').value.trim(),
          password: $('login-password').value,
        }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(body.detail || 'Login gagal. Periksa email dan password.');
      }

      if (!body.user || body.user.role !== 'admin') {
        throw new Error('Akun ini bukan admin. Gunakan akun admin untuk masuk.');
      }

      saveTokens(body.access_token, body.refresh_token);
      $('login-form').reset();
      showAppView(body.user);
      switchSection('overview');
      showToast(`Selamat datang, ${body.user.name}.`);
    } catch (err) {
      showLoginView(err.message);
    } finally {
      btn.disabled = false;
    }
  }

  async function handleLogout() {
    try {
      await apiFetch('/auth/logout', { method: 'POST' }, false);
    } catch (_) {
      // Tetap hapus token lokal meskipun request logout gagal.
    }
    clearTokens();
    state.adminUser = null;
    showLoginView();
    showToast('Anda telah keluar.');
  }

  // ================= Event Bindings =================
  function bindEvents() {
    $('login-form').addEventListener('submit', handleLogin);
    $('logout-btn').addEventListener('click', handleLogout);
    $('theme-toggle').addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') || 'dark';
      applyTheme(current === 'dark' ? 'light' : 'dark');
    });

    $('refresh-stats-btn').addEventListener('click', loadStats);
    $('create-user-form').addEventListener('submit', handleCreateUser);

    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchSection(btn.dataset.section));
    });

    document.querySelectorAll('[data-goto]').forEach((btn) => {
      btn.addEventListener('click', () => switchSection(btn.dataset.goto));
    });

    // Users controls
    $('users-search').addEventListener(
      'input',
      debounce(() => {
        state.usersPage = 1;
        loadUsers();
      })
    );
    $('users-role-filter').addEventListener('change', () => {
      state.usersPage = 1;
      loadUsers();
    });
    $('users-prev').addEventListener('click', () => {
      if (state.usersPage > 1) {
        state.usersPage -= 1;
        loadUsers();
      }
    });
    $('users-next').addEventListener('click', () => {
      state.usersPage += 1;
      loadUsers();
    });

    $('users-tbody').addEventListener('click', async (event) => {
      const btn = event.target.closest('button[data-action]');
      if (!btn) return;
      const { action, id } = btn.dataset;

      try {
        if (action === 'toggle-user') {
          await apiFetch(`/admin/users/${id}/toggle-active`, { method: 'POST' });
          showToast('Status pengguna diperbarui.');
          loadUsers();
        } else if (action === 'delete-user') {
          if (!window.confirm('Yakin ingin menghapus pengguna ini beserta seluruh datanya?')) return;
          await apiFetch(`/admin/users/${id}`, { method: 'DELETE' });
          showToast('Pengguna dihapus.');
          loadUsers();
          loadStats();
        }
      } catch (err) {
        showToast(err.message, 'danger');
      }
    });

    // Resources controls
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.resourcesTab = btn.dataset.tab;
        state.resourcesPage = 1;
        document.querySelectorAll('.tab-btn').forEach((b) => {
          b.classList.toggle('active', b.dataset.tab === state.resourcesTab);
        });
        loadResources();
      });
    });

    $('resources-user-filter').addEventListener('change', () => {
      state.resourcesPage = 1;
      loadResources();
    });
    $('resources-prev').addEventListener('click', () => {
      if (state.resourcesPage > 1) {
        state.resourcesPage -= 1;
        loadResources();
      }
    });
    $('resources-next').addEventListener('click', () => {
      state.resourcesPage += 1;
      loadResources();
    });

    $('resources-tbody').addEventListener('click', async (event) => {
      const btn = event.target.closest('button[data-action]');
      if (!btn) return;
      const { action, id, tab } = btn.dataset;

      try {
        if (action === 'revoke-share') {
          await apiFetch(`/admin/shares/${id}/revoke`, { method: 'POST' });
          showToast('Tautan share dicabut.');
          loadResources();
          loadStats();
        } else if (action === 'delete-resource') {
          if (!window.confirm('Yakin ingin menghapus item ini?')) return;
          await apiFetch(`/admin/${tab}/${id}`, { method: 'DELETE' });
          showToast('Item berhasil dihapus.');
          loadResources();
          loadStats();
        }
      } catch (err) {
        showToast(err.message, 'danger');
      }
    });

    // Audit Logs controls
    $('audit-action-filter').addEventListener(
      'input',
      debounce(() => {
        state.auditPage = 1;
        loadAuditLogs();
      })
    );
    $('audit-prev').addEventListener('click', () => {
      if (state.auditPage > 1) {
        state.auditPage -= 1;
        loadAuditLogs();
      }
    });
    $('audit-next').addEventListener('click', () => {
      state.auditPage += 1;
      loadAuditLogs();
    });
  }

  // ================= Init =================
  applyTheme(localStorage.getItem(THEME_KEY) || 'dark');
  bindEvents();
  verifyAdminSession();
})();
