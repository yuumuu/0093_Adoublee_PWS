(() => {
  'use strict';

  const AUTH_STORAGE_KEY = 'authorized';
  const BANNER_ID = 'adoublee-swagger-auth-banner';

  function decodeJwtPayload(token) {
    try {
      const parts = String(token || '').split('.');
      if (parts.length !== 3) return null;
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
      return JSON.parse(window.atob(padded));
    } catch (_) {
      return null;
    }
  }

  function isJwtExpired(token) {
    const payload = decodeJwtPayload(token);
    if (!payload || typeof payload.exp !== 'number') return false;
    return payload.exp <= Math.floor(Date.now() / 1000);
  }

  function showBanner(message, tone = 'info') {
    const root = document.getElementById('swagger-ui');
    if (!root || !root.parentNode) return;

    let banner = document.getElementById(BANNER_ID);
    if (!banner) {
      banner = document.createElement('div');
      banner.id = BANNER_ID;
      banner.setAttribute('role', 'status');
      banner.style.maxWidth = '1460px';
      banner.style.margin = '12px auto 0';
      banner.style.padding = '10px 16px';
      banner.style.borderRadius = '6px';
      banner.style.fontFamily = 'system-ui, -apple-system, sans-serif';
      banner.style.fontSize = '13px';
      banner.style.lineHeight = '1.5';
      banner.style.display = 'flex';
      banner.style.alignItems = 'center';
      banner.style.justifyContent = 'space-between';
      banner.style.gap = '12px';
      root.parentNode.insertBefore(banner, root);
    }

    const styles = {
      ok: { bg: '#E6F4F1', border: '#0F766E', color: '#115E59' },
      warn: { bg: '#FDECEC', border: '#B91C1C', color: '#991B1B' },
      info: { bg: '#EFECE5', border: '#767067', color: '#18181B' },
    };
    const palette = styles[tone] || styles.info;

    banner.style.background = palette.bg;
    banner.style.border = `1px solid ${palette.border}`;
    banner.style.color = palette.color;
    banner.textContent = '';

    const text = document.createElement('span');
    text.textContent = message;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = 'Tutup';
    closeBtn.setAttribute('aria-label', 'Tutup pemberitahuan token');
    closeBtn.style.background = 'transparent';
    closeBtn.style.border = `1px solid ${palette.border}`;
    closeBtn.style.color = palette.color;
    closeBtn.style.borderRadius = '4px';
    closeBtn.style.padding = '4px 10px';
    closeBtn.style.cursor = 'pointer';
    closeBtn.style.fontSize = '12px';
    closeBtn.style.fontWeight = '600';
    closeBtn.addEventListener('click', () => banner.remove());

    banner.appendChild(text);
    banner.appendChild(closeBtn);
  }

  function clearStoredAuth() {
    try {
      const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.bearerAuth) {
          delete parsed.bearerAuth;
          window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(parsed));
        }
      }
    } catch (_) {
      window.localStorage.removeItem(AUTH_STORAGE_KEY);
    }

    if (window.ui && window.ui.authActions && typeof window.ui.authActions.logout === 'function') {
      window.ui.authActions.logout(['bearerAuth']);
    }
  }

  function applyBearerToken(token) {
    if (!token || !window.ui || !window.ui.authActions) return false;
    const payload = {
      bearerAuth: {
        name: 'bearerAuth',
        schema: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
        value: token,
      },
    };

    // Swagger UI v5 menggunakan authorizeWithPersistOption untuk OpenAPI 3 http/bearer
    // agar token sekaligus tersimpan ke localStorage dan tidak memicu bug preauthorizeApiKey.
    if (typeof window.ui.authActions.authorizeWithPersistOption === 'function') {
      window.ui.authActions.authorizeWithPersistOption(payload);
      return true;
    }

    if (typeof window.ui.authActions.authorize === 'function') {
      window.ui.authActions.authorize(payload);
      try {
        window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(payload));
      } catch (_) {
        // Abaikan jika localStorage tidak tersedia.
      }
      return true;
    }

    return false;
  }

  function checkAndClearExpiredToken() {
    try {
      const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      const savedToken = parsed && parsed.bearerAuth ? parsed.bearerAuth.value : '';
      if (savedToken && isJwtExpired(savedToken)) {
        clearStoredAuth();
        showBanner(
          'Token tersimpan sebelumnya sudah kedaluwarsa dan dibersihkan otomatis. Jalankan POST /auth/login untuk masuk lagi.',
          'warn'
        );
      }
    } catch (_) {
      // Abaikan jika format localStorage bukan JSON.
    }
  }

  function getRequestUrl(input) {
    if (typeof input === 'string') return input;
    if (input && typeof input.url === 'string') return input.url;
    return '';
  }

  function getRequestMethod(input, init) {
    if (init && init.method) return String(init.method).toUpperCase();
    if (input && input.method) return String(input.method).toUpperCase();
    return 'GET';
  }

  // Pantau panggilan fetch dari tombol Execute Swagger UI untuk memasang/menghapus token otomatis.
  if (typeof window.fetch === 'function' && !window.__adoubleeSwaggerFetchWrapped) {
    window.__adoubleeSwaggerFetchWrapped = true;
    const originalFetch = window.fetch.bind(window);

    window.fetch = async (input, init) => {
      const response = await originalFetch(input, init);
      const url = getRequestUrl(input);
      const method = getRequestMethod(input, init);

      if (
        method === 'POST' &&
        (response.status === 200 || response.status === 201) &&
        /\/api\/v1\/auth\/(login|register|refresh)(?:[?#]|$)/.test(url)
      ) {
        response
          .clone()
          .json()
          .then((data) => {
            if (data && data.access_token) {
              const applied = applyBearerToken(data.access_token);
              if (applied) {
                const email = data.user && data.user.email ? ` (${data.user.email})` : '';
                showBanner(
                  `Token Bearer otomatis dipasang dari respons login${email}. Endpoint terlindungi siap dijalankan.`,
                  'ok'
                );
              }
            }
          })
          .catch(() => {});
      } else if (
        method === 'POST' &&
        response.status === 204 &&
        /\/api\/v1\/auth\/logout(?:[?#]|$)/.test(url)
      ) {
        clearStoredAuth();
        showBanner('Sesi Swagger UI dibersihkan setelah logout berhasil.', 'info');
      }

      return response;
    };
  }

  // Tunggu sampai instance Swagger UI (window.ui) siap lalu bersihkan token kedaluwarsa jika ada.
  let attempts = 0;
  const readyTimer = window.setInterval(() => {
    attempts += 1;
    if (window.ui || attempts >= 20) {
      window.clearInterval(readyTimer);
      checkAndClearExpiredToken();
    }
  }, 250);
})();
