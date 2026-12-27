const { parse } = require('csv-parse/sync');
const ExcelJS = require('exceljs');
const AppError = require('./AppError');

/**
 * Konversi nilai sel ExcelJS (bisa berupa object richText/formula/Date/primitif) menjadi string bersih.
 */
function normalizeCellValue(value) {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object') {
    if (Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text || '').join('');
    }
    if (value.result !== undefined) return String(value.result ?? '');
    if (value.text !== undefined) return String(value.text ?? '');
    return String(value);
  }
  return String(value);
}

/**
 * Parse berkas CSV atau XLSX dari Buffer menjadi header kolom + array baris string.
 * Baris pertama (`rows[0]`) selalu header.
 */
async function parseTabularBuffer(buffer, extension, { maxRows = 10000, maxColumns = 50 } = {}) {
  const ext = String(extension).toLowerCase();
  let rows = [];

  if (ext === 'csv') {
    rows = parse(buffer, {
      bom: true,
      skip_empty_lines: true,
      relax_column_count: true,
    }).map((row) => row.map((cell) => (cell === null || cell === undefined ? '' : String(cell))));
  } else if (ext === 'xlsx') {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);
    const worksheet = workbook.worksheets[0];

    if (!worksheet) {
      throw AppError.unprocessable('Berkas XLSX tidak memiliki lembar kerja.');
    }

    worksheet.eachRow({ includeEmpty: false }, (row) => {
      // ExcelJS row.values ber-index mulai dari 1 (index 0 kosong).
      const values = row.values.slice(1).map(normalizeCellValue);
      rows.push(values);
    });
  } else {
    throw AppError.unprocessable('Hanya berkas .csv dan .xlsx yang diperbolehkan.');
  }

  if (rows.length === 0) {
    throw AppError.unprocessable('Berkas tidak memiliki data.');
  }

  const columns = rows[0].map((col) => String(col));
  if (columns.length === 0) {
    throw AppError.unprocessable('Header kolom tidak ditemukan.');
  }
  if (columns.length > maxColumns) {
    throw AppError.unprocessable(
      `Maksimal ${maxColumns} kolom. Ditemukan ${columns.length} kolom.`
    );
  }

  const dataRowCount = rows.length - 1;
  if (dataRowCount > maxRows) {
    throw AppError.unprocessable(`Maksimal ${maxRows} baris. Ditemukan ${dataRowCount} baris.`);
  }

  return {
    columns,
    rows,
    rowCount: dataRowCount,
  };
}

/**
 * Algoritma inti Adoublee: normalisasi nilai kolom kunci lalu kelompokkan baris yang duplikat.
 */
function detectDuplicates(rows, { keyColumns, normalizeCase = true, normalizeTrim = true }) {
  if (!Array.isArray(keyColumns) || keyColumns.length === 0) {
    throw AppError.unprocessable('Minimal satu kolom kunci harus dipilih.');
  }

  if (!Array.isArray(rows) || rows.length === 0) {
    return {
      duplicateGroups: [],
      duplicateGroupCount: 0,
      affectedRowCount: 0,
      totalRows: 0,
    };
  }

  const header = rows[0];
  const dataRows = rows.slice(1);

  // Cari posisi index setiap kolom kunci pada header.
  const keyIndexes = keyColumns.map((colName) => {
    const index = header.indexOf(colName);
    if (index === -1) {
      throw AppError.unprocessable(`Kolom kunci tidak ditemukan pada sumber: ${colName}`);
    }
    return index;
  });

  const groupMap = new Map();

  dataRows.forEach((dataRow, idx) => {
    const rowNumber = idx + 1; // 1-based, tidak termasuk header

    const keyParts = keyIndexes.map((colIndex) => {
      let val = dataRow[colIndex] !== undefined && dataRow[colIndex] !== null ? String(dataRow[colIndex]) : '';
      if (normalizeTrim) val = val.trim();
      if (normalizeCase) val = val.toLowerCase();
      return val;
    });

    const normalizedKey = keyParts.join('||');
    if (!groupMap.has(normalizedKey)) {
      groupMap.set(normalizedKey, {
        key_value: dataRow[keyIndexes[0]] !== undefined ? String(dataRow[keyIndexes[0]]) : '',
        row_numbers: [],
      });
    }

    groupMap.get(normalizedKey).row_numbers.push(rowNumber);
  });

  const duplicateGroups = [];
  let affectedRowCount = 0;

  for (const group of groupMap.values()) {
    if (group.row_numbers.length > 1) {
      duplicateGroups.push({
        key_value: group.key_value,
        row_numbers: group.row_numbers,
        row_count: group.row_numbers.length,
      });
      affectedRowCount += group.row_numbers.length;
    }
  }

  return {
    duplicateGroups,
    duplicateGroupCount: duplicateGroups.length,
    affectedRowCount,
    totalRows: rows.length,
  };
}

module.exports = {
  parseTabularBuffer,
  detectDuplicates,
};
