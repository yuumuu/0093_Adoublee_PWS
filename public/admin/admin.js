(() => {
  'use strict';

  const TOKEN_KEY = 'adoublee_admin_access_token';
  const REFRESH_KEY = 'adoublee_admin_refresh_token';
  const THEME_KEY = 'adoublee_theme';

  const state = {
    adminUser: null,
    section: 'overview',
    usersPage: 1,
    resourcesTab: 'sources',
    resourcesPage: 1,
    auditPage: 1,
    pendingConfirm: null,
  };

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
    toast.className = variant === 'danger' ? 'toast toast-danger' : 'toast';
    toast.textContent = message;
    container.appendChild(toast);
    window.setTimeout(() => toast.remove(), 3600);
  }

  function renderTableState(tbody, colSpan, message, actionLabel, onAction) {
    tbody.textContent = '';
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = colSpan;
    td.className = 'state-cell';

    const wrap = document.createElement('div');
    wrap.className = 'state-cell-content';

    const text = document.createElement('span');
    text.textContent = message;
    wrap.appendChild(text);

    if (actionLabel && typeof onAction === 'function') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-outline btn-sm';
      btn.textContent = actionLabel;
      btn.addEventListener('click', onAction);
      wrap.appendChild(btn);
    }

    td.appendChild(wrap);
    tr.appendChild(td);
    tbody.appendChild(tr);
  }

  function getTokens() {
    return {
      accessToken: window.localStorage.getItem(TOKEN_KEY) || '',
      refreshToken: window.localStorage.getItem(REFRESH_KEY) || '',
    };
  }

  function saveTokens(accessToken, refreshToken) {
    if (accessToken) window.localStorage.setItem(TOKEN_KEY, accessToken);
    if (refreshToken) window.localStorage.setItem(REFRESH_KEY, refreshToken);
  }

  function clearTokens() {
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(REFRESH_KEY);
  }

  function debounce(fn, delayMs = 300) {
    let timer = null;
    return (...args) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => fn(...args), delayMs);
    };
  }

  function iconHtml(name, size = 16) {
    const safeName = escapeHtml(name);
    const safeSize = Number(size) || 16;
    return `<svg class="icon" width="${safeSize}" height="${safeSize}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="/icons-d2.svg#d2-${safeName}"></use></svg>`;
  }

  function setButtonIconLabel(btn, iconName, label, size = 16) {
    if (!btn) return;
    const svgNs = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNs, 'svg');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');

    const use = document.createElementNS(svgNs, 'use');
    use.setAttribute('href', `/icons-d2.svg#d2-${iconName}`);
    svg.appendChild(use);

    const span = document.createElement('span');
    span.textContent = label;
    btn.replaceChildren(svg, span);
  }

  // Theme
  function applyTheme(theme) {
    const safeTheme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', safeTheme);
    window.localStorage.setItem(THEME_KEY, safeTheme);

    const isDark = safeTheme === 'dark';
    const label = isDark ? 'Terang' : 'Gelap';
    const iconName = isDark ? 'sun-2' : 'moon';
    ['theme-toggle', 'login-theme-toggle', 'drawer-theme-toggle'].forEach((id) => {
      const btn = $(id);
      if (btn) {
        setButtonIconLabel(btn, iconName, label, 16);
        btn.setAttribute('aria-pressed', String(isDark));
      }
    });
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    applyTheme(current === 'dark' ? 'light' : 'dark');
  }

  // Mobile Drawer
  function openDrawer() {
    $('drawer-backdrop').classList.remove('hidden');
    $('mobile-nav-drawer').classList.remove('hidden');
    $('mobile-menu-btn').setAttribute('aria-expanded', 'true');
    $('drawer-close-btn').focus();
  }

  function closeDrawer(restoreFocus = true) {
    const wasOpen = !$('mobile-nav-drawer').classList.contains('hidden');
    $('drawer-backdrop').classList.add('hidden');
    $('mobile-nav-drawer').classList.add('hidden');
    $('mobile-menu-btn').setAttribute('aria-expanded', 'false');
    if (wasOpen && restoreFocus) {
      $('mobile-menu-btn').focus();
    }
  }

  // Confirm Dialog
  function openConfirmDialog({ title, message, confirmText = 'Ya, lanjutkan', onConfirm }) {
    state.pendingConfirm = onConfirm;
    $('confirm-title').textContent = title;
    $('confirm-message').textContent = message;
    $('confirm-ok-btn').textContent = confirmText;

    const dialog = $('confirm-dialog');
    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
    }
  }

  function closeConfirmDialog() {
    const dialog = $('confirm-dialog');
    if (dialog.open) {
      dialog.close();
    }
    state.pendingConfirm = null;
  }

  // API Client
  async function tryRefreshToken() {
    const { refreshToken } = getTokens();
    if (!refreshToken) return false;

    const response = await window.fetch('/api/v1/auth/refresh', {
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

    const response = await window.fetch(`/api/v1${path}`, { ...options, headers });

    if (response.status === 401 && allowRetry && (await tryRefreshToken())) {
      return apiFetch(path, options, false);
    }

    if (response.status === 204) {
      return null;
    }

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const msg = data.detail || data.message || `Permintaan gagal (HTTP ${response.status}).`;
      const err = new Error(msg);
      err.status = response.status;
      throw err;
    }

    return data;
  }

  // Views & Navigation
  function showLoginView(errorMessage = '') {
    closeDrawer(false);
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
    $('admin-email-top').textContent = user.email;
    $('admin-name-drawer').textContent = user.name;
    $('admin-email-drawer').textContent = user.email;
    $('login-view').classList.add('hidden');
    $('app-view').classList.remove('hidden');
  }

  function switchSection(sectionName) {
    state.section = sectionName;
    closeDrawer(false);

    document.querySelectorAll('.nav-tab, .drawer-link[data-section]').forEach((btn) => {
      const isCurrent = btn.dataset.section === sectionName;
      btn.classList.toggle('active', isCurrent);
      if (isCurrent) {
        btn.setAttribute('aria-current', 'page');
      } else {
        btn.removeAttribute('aria-current');
      }
    });

    document.querySelectorAll('.panel').forEach((panel) => {
      panel.classList.toggle('hidden', panel.id !== `section-${sectionName}`);
    });

    if (sectionName === 'overview') loadOverview();
    if (sectionName === 'users') loadUsers();
    if (sectionName === 'resources') {
      loadUserFilterOptions();
      loadResources();
    }
    if (sectionName === 'audit-logs') loadAuditLogs();
  }

  // Section 1: Triage Operasional
  async function loadOverview() {
    $('overview-error').classList.add('hidden');
    renderTableState($('recent-analyses-tbody'), 4, 'Memuat analisis terbaru...');
    $('recent-audit-list').innerHTML = '<li class="feed-state">Memuat catatan audit...</li>';

    try {
      const [statsRes, analysesRes, auditRes] = await Promise.all([
        apiFetch('/admin/stats'),
        apiFetch('/admin/analyses?page=1&per_page=6'),
        apiFetch('/admin/audit-logs?page=1&per_page=6'),
      ]);

      const d = statsRes.data || {};
      $('stat-users').textContent = d.users ?? 0;
      $('stat-sources').textContent = d.sources ?? 0;
      $('stat-configs').textContent = d.configs ?? 0;
      $('stat-analyses').textContent = d.analyses ?? 0;
      $('stat-reports').textContent = d.reports ?? 0;
      $('stat-active-shares').textContent = d.active_shares ?? 0;
      $('stat-audit-logs').textContent = d.audit_logs ?? 0;

      const analyses = analysesRes.data || [];
      if (analyses.length === 0) {
        renderTableState(
          $('recent-analyses-tbody'),
          4,
          'Belum ada analisis. Unggah CSV lewat API lalu jalankan analisis.'
        );
      } else {
        $('recent-analyses-tbody').innerHTML = analyses
          .map((item) => {
            const statusClass =
              item.status === 'done'
                ? 'status-ok'
                : item.status === 'failed'
                  ? 'status-bad'
                  : '';
            const owner = item.user ? item.user.email : `User #${item.user_id || '-'}`;
            return `<tr>
              <td class="cell-primary">${escapeHtml(item.label)}</td>
              <td class="cell-secondary">${escapeHtml(owner)}</td>
              <td><span class="status-tag ${statusClass}">${escapeHtml(item.status)}</span></td>
              <td class="cell-secondary">${escapeHtml(formatDate(item.created_at))}</td>
            </tr>`;
          })
          .join('');
      }

      const logs = auditRes.data || [];
      if (logs.length === 0) {
        $('recent-audit-list').innerHTML = '<li class="feed-state">Belum ada aktivitas tercatat.</li>';
      } else {
        $('recent-audit-list').innerHTML = logs
          .map((log) => {
            const actor = log.actor ? log.actor.email : 'System / Guest';
            const badgeClass = log.action === 'login.failed' ? 'status-bad' : '';
            return `<li class="feed-row">
              <div class="feed-top">
                <span class="status-tag ${badgeClass}">${escapeHtml(log.action)}</span>
                <span class="feed-time">${escapeHtml(formatDate(log.created_at))}</span>
              </div>
              <div class="feed-meta">${escapeHtml(actor)} | ${escapeHtml(log.target_type)} #${log.target_id}</div>
            </li>`;
          })
          .join('');
      }
    } catch (err) {
      $('overview-error-text').textContent = `Gagal memuat triage: ${err.message}`;
      $('overview-error').classList.remove('hidden');
      renderTableState($('recent-analyses-tbody'), 4, 'Gagal memuat analisis.', 'Coba lagi', loadOverview);
      $('recent-audit-list').innerHTML = '<li class="feed-state">Gagal memuat audit log.</li>';
    }
  }

  // Section 2: Pengguna
  function setCreateUserPanelOpen(isOpen) {
    $('create-user-panel').classList.toggle('hidden', !isOpen);
    $('toggle-create-user-btn').setAttribute('aria-expanded', String(isOpen));
    if (isOpen) $('new-user-name').focus();
  }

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
    renderTableState(tbody, 4, 'Memuat daftar pengguna...');

    try {
      const res = await apiFetch(`/admin/users?${params.toString()}`);
      const items = res.data || [];
      const meta = res.meta || {};

      if (items.length === 0) {
        const hasFilter = Boolean(search || role);
        renderTableState(
          tbody,
          4,
          hasFilter
            ? 'Tidak ada pengguna yang cocok dengan filter.'
            : 'Belum ada pengguna terdaftar.',
          hasFilter ? 'Reset filter' : 'Tambah Pengguna',
          () => {
            if (hasFilter) {
              $('users-search').value = '';
              $('users-role-filter').value = '';
              state.usersPage = 1;
              loadUsers();
            } else {
              setCreateUserPanelOpen(true);
            }
          }
        );
      } else {
        tbody.innerHTML = items
          .map((u) => {
            const isSelf = state.adminUser && u.id === state.adminUser.id;
            const statusClass = u.is_active ? 'status-ok' : 'status-bad';
            const statusLabel = u.is_active ? 'aktif' : 'nonaktif';
            const actions = isSelf
              ? '<span class="cell-secondary">Akun aktif Anda</span>'
              : `<div class="row-actions">
                  <button type="button" class="btn btn-outline btn-sm" data-action="toggle-user" data-id="${u.id}">
                    ${iconHtml(u.is_active ? 'user-block' : 'user-check', 15)}<span>${u.is_active ? 'Nonaktifkan' : 'Aktifkan'}</span>
                  </button>
                  <button type="button" class="btn btn-danger btn-sm" data-action="delete-user" data-id="${u.id}" data-label="${escapeHtml(u.email)}">
                    ${iconHtml('trash-bin-trash', 15)}<span>Hapus</span>
                  </button>
                </div>`;

            return `<tr>
              <td>
                <div class="cell-primary">${escapeHtml(u.name)}</div>
                <div class="cell-secondary mono">${escapeHtml(u.email)}</div>
              </td>
              <td><span class="status-tag">${escapeHtml(u.role)}</span></td>
              <td><span class="status-tag ${statusClass}">${statusLabel}</span></td>
              <td class="text-right">${actions}</td>
            </tr>`;
          })
          .join('');
      }

      $('users-meta').textContent = `Halaman ${meta.page || 1} dari ${meta.total_pages || 1} (${meta.total || 0} pengguna)`;
      $('users-prev').disabled = !meta.has_prev;
      $('users-next').disabled = !meta.has_next;
    } catch (err) {
      renderTableState(tbody, 4, `Gagal memuat pengguna: ${err.message}`, 'Coba lagi', loadUsers);
    }
  }

  async function handleCreateUser(event) {
    event.preventDefault();
    const submitBtn = $('create-user-submit');
    submitBtn.disabled = true;

    try {
      await apiFetch('/admin/users', {
        method: 'POST',
        body: JSON.stringify({
          name: $('new-user-name').value.trim(),
          email: $('new-user-email').value.trim(),
          password: $('new-user-password').value,
          role: $('new-user-role').value,
        }),
      });
      $('create-user-form').reset();
      setCreateUserPanelOpen(false);
      showToast('Pengguna baru berhasil disimpan.');
      state.usersPage = 1;
      loadUsers();
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      submitBtn.disabled = false;
    }
  }

  // Section 3: Resources
  async function loadUserFilterOptions() {
    const select = $('resources-user-filter');
    const currentValue = select.value;
    try {
      const res = await apiFetch('/admin/users?page=1&per_page=50');
      const users = res.data || [];
      select.innerHTML =
        '<option value="">Semua pengguna</option>' +
        users
          .map(
            (u) =>
              `<option value="${u.id}">${escapeHtml(u.name)} (${escapeHtml(u.email)})</option>`
          )
          .join('');
      select.value = currentValue;
    } catch (_) {
      // Abaikan jika gagal memuat dropdown pemilik.
    }
  }

  function renderResourceSummary(tab, item) {
    if (tab === 'sources') {
      return `<strong>${escapeHtml(item.name)}</strong> <span class="status-tag">${escapeHtml(item.type)}</span>`;
    }
    if (tab === 'analyses') {
      const statusClass =
        item.status === 'done' ? 'status-ok' : item.status === 'failed' ? 'status-bad' : '';
      return `<strong>${escapeHtml(item.label)}</strong> <span class="status-tag ${statusClass}">${escapeHtml(item.status)}</span>`;
    }
    if (tab === 'reports') {
      return `<strong>${escapeHtml(item.title)}</strong> <span class="cell-secondary">(${item.duplicate_group_count || 0} grup)</span>`;
    }
    const title = item.report ? item.report.title : `Report #${item.report_id}`;
    const statusClass = item.is_active ? 'status-ok' : 'status-bad';
    const statusLabel = item.is_active ? 'aktif' : 'nonaktif';
    return `<strong>${escapeHtml(title)}</strong> <span class="status-tag ${statusClass}">${statusLabel}</span>`;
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
    renderTableState(tbody, 5, `Memuat ${tab}...`);

    try {
      const res = await apiFetch(`/admin/${tab}?${params.toString()}`);
      const items = res.data || [];
      const meta = res.meta || {};

      if (items.length === 0) {
        renderTableState(
          tbody,
          5,
          userId ? `Pengguna ini belum memiliki data ${tab}.` : `Belum ada data ${tab}.`,
          userId ? 'Tampilkan semua' : '',
          userId
            ? () => {
                $('resources-user-filter').value = '';
                state.resourcesPage = 1;
                loadResources();
              }
            : null
        );
      } else {
        tbody.innerHTML = items
          .map((item) => {
            const owner = item.user ? item.user.email : `User #${item.user_id || '-'}`;
            const revokeBtn =
              tab === 'shares' && item.is_active
                ? `<button type="button" class="btn btn-outline btn-sm" data-action="revoke-share" data-id="${item.id}">${iconHtml('unlink-minimalistic', 15)}<span>Revoke</span></button>`
                : '';

            return `<tr>
              <td class="mono">#${item.id}</td>
              <td class="cell-secondary">${escapeHtml(owner)}</td>
              <td>${renderResourceSummary(tab, item)}</td>
              <td class="cell-secondary">${escapeHtml(formatDate(item.created_at))}</td>
              <td class="text-right">
                <div class="row-actions">
                  ${revokeBtn}
                  <button type="button" class="btn btn-danger btn-sm" data-action="delete-resource" data-tab="${tab}" data-id="${item.id}">
                    ${iconHtml('trash-bin-trash', 15)}<span>Hapus</span>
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
      renderTableState(tbody, 5, `Gagal memuat ${tab}: ${err.message}`, 'Coba lagi', loadResources);
    }
  }

  // Section 4: Audit Logs
  async function loadAuditLogs() {
    const action = $('audit-action-filter').value.trim();
    const params = new URLSearchParams({
      page: String(state.auditPage),
      per_page: '20',
    });
    if (action) params.set('action', action);

    const tbody = $('audit-tbody');
    renderTableState(tbody, 5, 'Memuat catatan audit...');

    try {
      const res = await apiFetch(`/admin/audit-logs?${params.toString()}`);
      const items = res.data || [];
      const meta = res.meta || {};

      if (items.length === 0) {
        renderTableState(
          tbody,
          5,
          action ? `Tidak ada log dengan action "${action}".` : 'Belum ada catatan audit.',
          action ? 'Reset filter' : '',
          action
            ? () => {
                $('audit-action-filter').value = '';
                state.auditPage = 1;
                loadAuditLogs();
              }
            : null
        );
      } else {
        tbody.innerHTML = items
          .map((log) => {
            const actor = log.actor ? log.actor.email : 'System / Guest';
            const badgeClass = log.action === 'login.failed' ? 'status-bad' : '';
            return `<tr>
              <td class="cell-secondary">${escapeHtml(formatDate(log.created_at))}</td>
              <td class="cell-primary">${escapeHtml(actor)}</td>
              <td><span class="status-tag ${badgeClass}">${escapeHtml(log.action)}</span></td>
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
      renderTableState(tbody, 5, `Gagal memuat audit log: ${err.message}`, 'Coba lagi', loadAuditLogs);
    }
  }

  // Auth Flow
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
        showLoginView('Akses ditolak. Konsol ini khusus untuk pengguna berperan admin.');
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
    const email = $('login-email').value.trim();
    const password = $('login-password').value;

    if (!email || !password) {
      showLoginView('Email dan password wajib diisi.');
      return;
    }

    const btn = $('login-submit');
    btn.disabled = true;
    setButtonIconLabel(btn, 'refresh', 'Memeriksa akun...', 16);
    $('login-error').classList.add('hidden');

    try {
      const response = await window.fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(body.detail || 'Login gagal. Periksa email dan password Anda.');
      }

      if (!body.user || body.user.role !== 'admin') {
        throw new Error('Akun ini bukan admin. Gunakan akun admin untuk masuk.');
      }

      saveTokens(body.access_token, body.refresh_token);
      $('login-form').reset();
      showAppView(body.user);
      switchSection('overview');
      showToast(`Masuk sebagai ${body.user.name}.`);
    } catch (err) {
      showLoginView(err.message);
    } finally {
      btn.disabled = false;
      setButtonIconLabel(btn, 'login-2', 'Masuk', 16);
    }
  }

  async function handleLogout() {
    try {
      await apiFetch('/auth/logout', { method: 'POST' }, false);
    } catch (_) {
      // Tetap bersihkan token lokal.
    }
    clearTokens();
    state.adminUser = null;
    showLoginView();
    showToast('Sesi admin ditutup.');
  }

  // Event Bindings
  function bindEvents() {
    $('login-form').addEventListener('submit', handleLogin);
    $('logout-btn').addEventListener('click', handleLogout);
    $('drawer-logout-btn').addEventListener('click', handleLogout);

    $('theme-toggle').addEventListener('click', toggleTheme);
    $('login-theme-toggle').addEventListener('click', toggleTheme);
    $('drawer-theme-toggle').addEventListener('click', toggleTheme);

    $('mobile-menu-btn').addEventListener('click', openDrawer);
    $('drawer-close-btn').addEventListener('click', () => closeDrawer(true));
    $('drawer-backdrop').addEventListener('click', () => closeDrawer(true));

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !$('mobile-nav-drawer').classList.contains('hidden')) {
        closeDrawer(true);
      }
    });

    $('confirm-cancel-btn').addEventListener('click', closeConfirmDialog);
    $('confirm-dialog').addEventListener('cancel', () => {
      state.pendingConfirm = null;
    });
    $('confirm-ok-btn').addEventListener('click', async () => {
      const action = state.pendingConfirm;
      closeConfirmDialog();
      if (typeof action === 'function') await action();
    });

    $('refresh-overview-btn').addEventListener('click', loadOverview);
    $('overview-retry-btn').addEventListener('click', loadOverview);

    document.querySelectorAll('.nav-tab, .drawer-link[data-section]').forEach((btn) => {
      btn.addEventListener('click', () => switchSection(btn.dataset.section));
    });

    document.querySelectorAll('[data-goto]').forEach((btn) => {
      btn.addEventListener('click', () => switchSection(btn.dataset.goto));
    });

    $('toggle-create-user-btn').addEventListener('click', () => {
      const isHidden = $('create-user-panel').classList.contains('hidden');
      setCreateUserPanelOpen(isHidden);
    });
    $('cancel-create-user-btn').addEventListener('click', () => setCreateUserPanelOpen(false));
    $('create-user-form').addEventListener('submit', handleCreateUser);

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
    $('users-reset-btn').addEventListener('click', () => {
      $('users-search').value = '';
      $('users-role-filter').value = '';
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
      const { action, id, label } = btn.dataset;

      try {
        if (action === 'toggle-user') {
          await apiFetch(`/admin/users/${id}/toggle-active`, { method: 'POST' });
          showToast('Status pengguna diperbarui.');
          loadUsers();
        } else if (action === 'delete-user') {
          openConfirmDialog({
            title: 'Hapus akun pengguna',
            message: `Akun ${label || `#${id}`} beserta seluruh datanya akan dihapus permanen.`,
            confirmText: 'Hapus',
            onConfirm: async () => {
              try {
                await apiFetch(`/admin/users/${id}`, { method: 'DELETE' });
                showToast('Pengguna dihapus.');
                loadUsers();
              } catch (err) {
                showToast(err.message, 'danger');
              }
            },
          });
        }
      } catch (err) {
        showToast(err.message, 'danger');
      }
    });

    document.querySelectorAll('.subtab').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.resourcesTab = btn.dataset.tab;
        state.resourcesPage = 1;
        document.querySelectorAll('.subtab').forEach((b) => {
          const active = b.dataset.tab === state.resourcesTab;
          b.classList.toggle('active', active);
          b.setAttribute('aria-selected', String(active));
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
          showToast('Tautan berbagi dicabut.');
          loadResources();
        } else if (action === 'delete-resource') {
          openConfirmDialog({
            title: `Hapus ${tab} #${id}`,
            message: 'Item ini akan dihapus permanen dari database.',
            confirmText: 'Hapus',
            onConfirm: async () => {
              try {
                await apiFetch(`/admin/${tab}/${id}`, { method: 'DELETE' });
                showToast('Item dihapus.');
                loadResources();
              } catch (err) {
                showToast(err.message, 'danger');
              }
            },
          });
        }
      } catch (err) {
        showToast(err.message, 'danger');
      }
    });

    $('audit-action-filter').addEventListener(
      'input',
      debounce(() => {
        state.auditPage = 1;
        loadAuditLogs();
      })
    );
    $('audit-reset-btn').addEventListener('click', () => {
      $('audit-action-filter').value = '';
      state.auditPage = 1;
      loadAuditLogs();
    });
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

  document.addEventListener('DOMContentLoaded', () => {
    applyTheme(window.localStorage.getItem(THEME_KEY) || 'light');
    bindEvents();
    verifyAdminSession();
  });
})();
