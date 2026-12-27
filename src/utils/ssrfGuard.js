const dns = require('dns').promises;
const net = require('net');
const path = require('path');

/**
 * Konversi IPv4 ke bilangan bulat 32-bit agar mudah dicek rentangnya.
 */
function ipv4ToLong(ip) {
  return ip.split('.').reduce((acc, octet) => ((acc << 8) + Number.parseInt(octet, 10)) >>> 0, 0);
}

const BLOCKED_IPV4_RANGES = [
  ['10.0.0.0', '10.255.255.255'],
  ['172.16.0.0', '172.31.255.255'],
  ['192.168.0.0', '192.168.255.255'],
  ['127.0.0.0', '127.255.255.255'],
  ['169.254.0.0', '169.254.255.255'],
  ['0.0.0.0', '0.255.255.255'],
  ['100.64.0.0', '100.127.255.255'],
  ['192.0.0.0', '192.0.0.255'],
  ['192.0.2.0', '192.0.2.255'],
  ['192.88.99.0', '192.88.99.255'],
  ['198.18.0.0', '198.19.255.255'],
  ['198.51.100.0', '198.51.100.255'],
  ['203.0.113.0', '203.0.113.255'],
  ['224.0.0.0', '239.255.255.255'],
  ['240.0.0.0', '255.255.255.255'],
];

/**
 * Cek apakah sebuah alamat IP (v4 atau v6) termasuk jaringan privat/loopback/terlarang.
 * Dipakai untuk mencegah serangan SSRF (Server-Side Request Forgery).
 */
function isBlockedIp(ip) {
  const normalized = String(ip).trim().toLowerCase();
  const version = net.isIP(normalized);

  if (version === 4) {
    const ipLong = ipv4ToLong(normalized);
    return BLOCKED_IPV4_RANGES.some(
      ([start, end]) => ipLong >= ipv4ToLong(start) && ipLong <= ipv4ToLong(end)
    );
  }

  if (version === 6) {
    // IPv4-mapped IPv6 seperti ::ffff:127.0.0.1
    if (normalized.startsWith('::ffff:')) {
      const mappedV4 = normalized.slice('::ffff:'.length);
      if (net.isIP(mappedV4) === 4) {
        return isBlockedIp(mappedV4);
      }
    }
    return (
      normalized === '::1' ||
      normalized === '::' ||
      normalized.startsWith('fe80') ||
      normalized.startsWith('fc') ||
      normalized.startsWith('fd')
    );
  }

  return true;
}

/**
 * Pastikan URL menggunakan HTTPS dan host-nya tidak mengarah ke IP privat/loopback.
 */
async function ensureSsrfSafe(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch (_) {
    throw new Error('URL tidak valid.');
  }

  if (parsed.protocol !== 'https:') {
    throw new Error('Hanya tautan HTTPS yang diperbolehkan (SSRF protection).');
  }

  const host = parsed.hostname.replace(/^\[|\]$/g, '');
  if (!host) {
    throw new Error('Host tidak valid.');
  }

  let addresses = [];
  if (net.isIP(host) !== 0) {
    addresses = [host];
  } else {
    try {
      const lookupResults = await dns.lookup(host, { all: true });
      addresses = lookupResults.map((item) => item.address);
    } catch (_) {
      throw new Error('Tidak dapat resolve host.');
    }
  }

  if (addresses.length === 0) {
    throw new Error('Tidak dapat resolve alamat IP host.');
  }

  for (const ip of addresses) {
    if (isBlockedIp(ip)) {
      throw new Error('Tujuan alamat IP pribadi/loopback tidak diperbolehkan (SSRF protection).');
    }
  }
}

function isGoogleSheetsUrl(url) {
  return String(url).includes('docs.google.com/spreadsheets');
}

/**
 * Ubah tautan Google Sheets biasa menjadi URL export CSV publik.
 */
function parseGoogleSheetsUrl(url) {
  const gidMatch = String(url).match(/[?&#]gid=(\d+)/);
  const gid = gidMatch ? gidMatch[1] : null;

  const idMatch = String(url).match(/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  if (!idMatch) {
    throw new Error('ID Google Spreadsheet tidak dapat diekstrak dari URL.');
  }

  const spreadsheetId = idMatch[1];
  const exportUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=csv&gid=${gid || '0'}`;

  return { exportUrl, gid };
}

/**
 * Deteksi ekstensi berkas (csv atau xlsx) dari URL atau magic bytes konten.
 */
function detectExtensionFromUrl(rawUrl, buffer) {
  try {
    const pathname = new URL(rawUrl).pathname || '';
    const ext = path.extname(pathname).replace('.', '').toLowerCase();
    if (ext === 'csv' || ext === 'xlsx') {
      return ext;
    }
  } catch (_) {
    // Abaikan dan lanjut deteksi magic bytes.
  }

  // Berkas XLSX adalah arsip ZIP yang selalu diawali bytes "PK".
  if (buffer && buffer.length >= 2 && buffer[0] === 0x50 && buffer[1] === 0x4b) {
    return 'xlsx';
  }

  return 'csv';
}

/**
 * Unduh isi URL secara aman dengan perlindungan SSRF, batas redirect (3), timeout (15s), dan batas ukuran.
 */
async function fetchWithSsrfGuard(url, maxSizeBytes = 10 * 1024 * 1024) {
  const maxRedirects = 3;
  let currentUrl = url;

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    await ensureSsrfSafe(currentUrl);

    const response = await fetch(currentUrl, {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(15000),
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) {
        throw new Error('Redirect tanpa header Location.');
      }
      if (hop === maxRedirects) {
        throw new Error('Terlalu banyak redirect (maksimal 3).');
      }
      currentUrl = new URL(location, currentUrl).toString();
      continue;
    }

    if (!response.ok) {
      throw new Error(`Gagal mengunduh tautan (HTTP ${response.status}).`);
    }

    const contentLength = response.headers.get('content-length');
    if (contentLength && Number.parseInt(contentLength, 10) > maxSizeBytes) {
      throw new Error('Ukuran respons melebihi batas maksimal.');
    }

    // Baca stream secara bertahap agar respons besar tidak menghabiskan memori.
    if (!response.body) {
      throw new Error('Respons tidak memiliki isi data.');
    }

    const reader = response.body.getReader();
    const chunks = [];
    let totalBytes = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxSizeBytes) {
        await reader.cancel();
        throw new Error('Ukuran respons melebihi batas maksimal.');
      }
      chunks.push(Buffer.from(value));
    }

    return Buffer.concat(chunks);
  }

  throw new Error('Terlalu banyak redirect (maksimal 3).');
}

module.exports = {
  isBlockedIp,
  ensureSsrfSafe,
  isGoogleSheetsUrl,
  parseGoogleSheetsUrl,
  detectExtensionFromUrl,
  fetchWithSsrfGuard,
};
