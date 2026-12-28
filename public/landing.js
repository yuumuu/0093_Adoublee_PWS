(() => {
  'use strict';

  const THEME_KEY = 'adoublee_theme';

  // Data sampel lokal khusus pratinjau interaktif algoritma normalisasi Adoublee.
  const DEMO_ROWS = [
    { row: 1, nim: '23001', email: 'Budi@kampus.ac.id' },
    { row: 2, nim: '23002', email: '  budi@kampus.ac.id  ' },
    { row: 3, nim: '23003', email: 'ani@kampus.ac.id' },
    { row: 4, nim: '23004', email: 'DIMAS@kampus.ac.id' },
    { row: 5, nim: '23005', email: 'dimas@kampus.ac.id' },
  ];

  function createD2Icon(name, size = 16) {
    const svgNs = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNs, 'svg');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');

    const use = document.createElementNS(svgNs, 'use');
    use.setAttribute('href', `/icons-d2.svg#d2-${name}`);
    svg.appendChild(use);
    return svg;
  }

  function applyTheme(theme) {
    const safeTheme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', safeTheme);
    window.localStorage.setItem(THEME_KEY, safeTheme);

    const btn = document.getElementById('theme-toggle');
    if (btn) {
      const isDark = safeTheme === 'dark';
      const label = document.createElement('span');
      label.textContent = isDark ? 'Terang' : 'Gelap';
      btn.replaceChildren(createD2Icon(isDark ? 'sun-2' : 'moon', 16), label);
      btn.setAttribute('aria-pressed', String(isDark));
    }
  }

  function formatEmailVisible(raw) {
    // Tampilkan spasi tepi secara jujur dengan tanda titik tengah agar terlihat jelas.
    return raw.replace(/ /g, '\u00B7');
  }

  function renderDuplicateDemo() {
    const optCase = document.getElementById('opt-case');
    const optTrim = document.getElementById('opt-trim');
    const tbody = document.getElementById('demo-tbody');
    const summary = document.getElementById('demo-summary');
    if (!optCase || !optTrim || !tbody || !summary) return;

    const normalizeCase = optCase.checked;
    const normalizeTrim = optTrim.checked;

    const counts = new Map();
    const keyed = DEMO_ROWS.map((item) => {
      let key = item.email;
      if (normalizeTrim) key = key.trim();
      if (normalizeCase) key = key.toLowerCase();
      counts.set(key, (counts.get(key) || 0) + 1);
      return { ...item, key };
    });

    const dupGroups = [];
    const groupIndexByKey = new Map();
    counts.forEach((count, key) => {
      if (count > 1) {
        groupIndexByKey.set(key, dupGroups.length + 1);
        dupGroups.push({ key, count });
      }
    });

    const affectedRows = dupGroups.reduce((acc, g) => acc + g.count, 0);

    tbody.textContent = '';
    keyed.forEach((item) => {
      const tr = document.createElement('tr');
      const groupId = groupIndexByKey.get(item.key);
      if (groupId) {
        tr.className = 'is-dup';
      }

      const tdRow = document.createElement('td');
      tdRow.className = 'col-row';
      tdRow.textContent = String(item.row);

      const tdNim = document.createElement('td');
      tdNim.className = 'mono';
      tdNim.textContent = item.nim;

      const tdEmail = document.createElement('td');
      tdEmail.className = 'mono';
      tdEmail.textContent = formatEmailVisible(item.email);
      tdEmail.title = JSON.stringify(item.email);

      const tdResult = document.createElement('td');
      const tag = document.createElement('span');
      if (groupId) {
        tag.className = 'tag-dup';
        tag.textContent = `Grup #${groupId}`;
      } else {
        tag.className = 'tag-uniq';
        tag.textContent = 'Unik';
      }
      tdResult.appendChild(tag);

      tr.appendChild(tdRow);
      tr.appendChild(tdNim);
      tr.appendChild(tdEmail);
      tr.appendChild(tdResult);
      tbody.appendChild(tr);
    });

    if (dupGroups.length === 0) {
      summary.textContent = '0 grup duplikat, 0 baris terdampak';
    } else {
      summary.textContent = `${dupGroups.length} grup duplikat, ${affectedRows} baris terdampak`;
    }
  }

  async function loadServiceStatus() {
    const statusText = document.getElementById('status-text');
    const topVersion = document.getElementById('top-version');
    const refreshBtn = document.getElementById('status-refresh');
    if (!statusText) return;

    statusText.textContent = 'Memeriksa /api/v1...';
    statusText.className = 'status-text';
    if (refreshBtn) refreshBtn.disabled = true;

    try {
      const response = await window.fetch('/api/v1', {
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = await response.json();
      const label = document.createElement('span');
      label.textContent = `API aktif (HTTP 200) | ${data.stack || 'Express.js + PostgreSQL'}`;
      statusText.replaceChildren(createD2Icon('check-circle', 16), label);
      statusText.className = 'status-text is-ok';
      if (topVersion && data.version) {
        topVersion.textContent = `api/${data.version}`;
      }
    } catch (err) {
      const label = document.createElement('span');
      label.textContent = `Tidak dapat menjangkau /api/v1 (${err.message})`;
      statusText.replaceChildren(createD2Icon('danger-circle', 16), label);
      statusText.className = 'status-text is-err';
    } finally {
      if (refreshBtn) refreshBtn.disabled = false;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    applyTheme(window.localStorage.getItem(THEME_KEY) || 'light');

    const themeBtn = document.getElementById('theme-toggle');
    if (themeBtn) {
      themeBtn.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme') || 'light';
        applyTheme(current === 'dark' ? 'light' : 'dark');
      });
    }

    const optCase = document.getElementById('opt-case');
    const optTrim = document.getElementById('opt-trim');
    if (optCase) optCase.addEventListener('change', renderDuplicateDemo);
    if (optTrim) optTrim.addEventListener('change', renderDuplicateDemo);

    const refreshBtn = document.getElementById('status-refresh');
    if (refreshBtn) refreshBtn.addEventListener('click', loadServiceStatus);

    renderDuplicateDemo();
    loadServiceStatus();
  });
})();
