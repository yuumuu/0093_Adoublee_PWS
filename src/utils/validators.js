const AppError = require('./AppError');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function requireString(value, fieldName, { min = 1, max = 255 } = {}) {
  if (typeof value !== 'string') {
    throw AppError.unprocessable(`Field '${fieldName}' wajib berupa teks.`);
  }
  const trimmed = value.trim();
  if (trimmed.length < min) {
    throw AppError.unprocessable(`Field '${fieldName}' minimal ${min} karakter.`);
  }
  if (trimmed.length > max) {
    throw AppError.unprocessable(`Field '${fieldName}' maksimal ${max} karakter.`);
  }
  return trimmed;
}

function optionalString(value, fieldName, { min = 0, max = 255 } = {}) {
  if (value === undefined || value === null || value === '') return undefined;
  return requireString(value, fieldName, { min, max });
}

function requireEmail(value, fieldName = 'email') {
  const email = requireString(value, fieldName, { min: 3, max: 255 }).toLowerCase();
  if (!EMAIL_REGEX.test(email)) {
    throw AppError.unprocessable(`Format '${fieldName}' tidak valid.`);
  }
  return email;
}

function requirePassword(value, fieldName = 'password', minLength = 8) {
  if (typeof value !== 'string' || value.length < minLength) {
    throw AppError.unprocessable(`Field '${fieldName}' minimal ${minLength} karakter.`);
  }
  return value;
}

function requireBoolean(value, fieldName) {
  if (typeof value === 'boolean') return value;
  if (value === 'true' || value === '1' || value === 1) return true;
  if (value === 'false' || value === '0' || value === 0) return false;
  throw AppError.unprocessable(`Field '${fieldName}' wajib bernilai boolean (true/false).`);
}

function requireArrayOfStrings(value, fieldName, { minItems = 1 } = {}) {
  if (!Array.isArray(value) || value.length < minItems) {
    throw AppError.unprocessable(`Field '${fieldName}' wajib berupa array minimal ${minItems} item.`);
  }
  const cleaned = value.map((item) => {
    if (typeof item !== 'string' || item.trim() === '') {
      throw AppError.unprocessable(`Setiap item di '${fieldName}' wajib berupa teks non-kosong.`);
    }
    return item.trim();
  });
  return cleaned;
}

function requirePositiveInt(value, fieldName) {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed < 1 || String(parsed) !== String(value).trim()) {
    throw AppError.unprocessable(`Field '${fieldName}' wajib berupa angka bulat positif.`);
  }
  return parsed;
}

function requireEnum(value, fieldName, allowedValues) {
  if (!allowedValues.includes(value)) {
    throw AppError.unprocessable(
      `Field '${fieldName}' harus salah satu dari: ${allowedValues.join(', ')}.`
    );
  }
  return value;
}

module.exports = {
  requireString,
  optionalString,
  requireEmail,
  requirePassword,
  requireBoolean,
  requireArrayOfStrings,
  requirePositiveInt,
  requireEnum,
};
