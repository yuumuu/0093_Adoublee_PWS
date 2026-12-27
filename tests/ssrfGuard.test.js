const test = require('node:test');
const assert = require('node:assert/strict');
const { isBlockedIp, parseGoogleSheetsUrl, detectExtensionFromUrl } = require('../src/utils/ssrfGuard');
const { detectDuplicates } = require('../src/utils/fileParser');

test('isBlockedIp memblokir IP privat, loopback, dan link-local', () => {
  assert.equal(isBlockedIp('127.0.0.1'), true);
  assert.equal(isBlockedIp('10.0.0.5'), true);
  assert.equal(isBlockedIp('172.16.0.1'), true);
  assert.equal(isBlockedIp('192.168.1.10'), true);
  assert.equal(isBlockedIp('169.254.169.254'), true);
  assert.equal(isBlockedIp('::1'), true);
  assert.equal(isBlockedIp('::ffff:127.0.0.1'), true);
  assert.equal(isBlockedIp('fe80::1'), true);
});

test('isBlockedIp mengizinkan IP publik normal', () => {
  assert.equal(isBlockedIp('8.8.8.8'), false);
  assert.equal(isBlockedIp('1.1.1.1'), false);
  assert.equal(isBlockedIp('93.184.216.34'), false);
});

test('parseGoogleSheetsUrl mengekstrak spreadsheet ID dan gid', () => {
  const url = 'https://docs.google.com/spreadsheets/d/1abcDEF_12345/edit#gid=987654';
  const result = parseGoogleSheetsUrl(url);
  assert.equal(result.gid, '987654');
  assert.equal(
    result.exportUrl,
    'https://docs.google.com/spreadsheets/d/1abcDEF_12345/export?format=csv&gid=987654'
  );
});

test('parseGoogleSheetsUrl melempar error jika URL tidak valid', () => {
  assert.throws(() => parseGoogleSheetsUrl('https://docs.google.com/spreadsheets/invalid'));
});

test('detectExtensionFromUrl mengenali ekstensi URL dan magic bytes XLSX', () => {
  assert.equal(detectExtensionFromUrl('https://example.com/data.csv', Buffer.from('a,b')), 'csv');
  assert.equal(detectExtensionFromUrl('https://example.com/data.xlsx', Buffer.from('')), 'xlsx');
  assert.equal(detectExtensionFromUrl('https://example.com/download', Buffer.from('PK\x03\x04')), 'xlsx');
  assert.equal(detectExtensionFromUrl('https://example.com/download', Buffer.from('name,email')), 'csv');
});

test('detectDuplicates mendeteksi duplikat dengan normalisasi case dan trim', () => {
  const rows = [
    ['id', 'email', 'name'],
    ['1', 'Budi@Example.com', 'Budi'],
    ['2', '  budi@example.com  ', 'Budi Duplikat'],
    ['3', 'ani@example.com', 'Ani'],
    ['4', 'BUDI@example.com', 'Budi Ketiga'],
  ];

  const result = detectDuplicates(rows, {
    keyColumns: ['email'],
    normalizeCase: true,
    normalizeTrim: true,
  });

  assert.equal(result.duplicateGroupCount, 1);
  assert.equal(result.affectedRowCount, 3);
  assert.deepEqual(result.duplicateGroups[0].row_numbers, [1, 2, 4]);
});

test('detectDuplicates melempar error jika kolom kunci tidak ada', () => {
  const rows = [
    ['id', 'email'],
    ['1', 'a@b.com'],
  ];

  assert.throws(() =>
    detectDuplicates(rows, {
      keyColumns: ['no_hp'],
      normalizeCase: true,
      normalizeTrim: true,
    })
  );
});
