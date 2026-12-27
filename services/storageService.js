const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const env = require('../config/env');

const LOCAL_UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads');

function hasSupabaseStorage() {
  return Boolean(env.supabase.url && env.supabase.serviceRoleKey);
}

function sanitizeFileName(originalName) {
  const cleaned = String(originalName || 'file.csv').replace(/[^a-zA-Z0-9._-]/g, '_');
  const randomPrefix = crypto.randomBytes(6).toString('hex');
  return `${randomPrefix}_${cleaned}`;
}

async function saveFile({ userId, originalName, buffer, mimeType = 'application/octet-stream' }) {
  const safeName = sanitizeFileName(originalName);
  const relativePath = `users/${userId}/${safeName}`;

  if (hasSupabaseStorage()) {
    const uploadUrl = `${env.supabase.url}/storage/v1/object/${env.supabase.storageBucket}/${relativePath}`;
    const response = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.supabase.serviceRoleKey}`,
        apikey: env.supabase.serviceRoleKey,
        'Content-Type': mimeType,
        'x-upsert': 'true',
      },
      body: buffer,
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Gagal upload ke Supabase Storage: ${response.status} ${errorText}`);
    }

    return {
      storagePath: `supabase:${relativePath}`,
      fileContent: null,
    };
  }

  if (env.isVercel) {
    return {
      storagePath: null,
      fileContent: buffer.toString('base64'),
    };
  }

  const fullPath = path.join(LOCAL_UPLOAD_ROOT, relativePath);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, buffer);

  return {
    storagePath: relativePath,
    fileContent: null,
  };
}

async function readFileBuffer(source) {
  if (source.file_content) {
    return Buffer.from(source.file_content, 'base64');
  }

  if (!source.storage_path) {
    throw new Error('Berkas sumber tidak tersedia.');
  }

  if (source.storage_path.startsWith('supabase:')) {
    if (!hasSupabaseStorage()) {
      throw new Error('Konfigurasi Supabase Storage belum lengkap.');
    }
    const remotePath = source.storage_path.slice('supabase:'.length);
    const downloadUrl = `${env.supabase.url}/storage/v1/object/${env.supabase.storageBucket}/${remotePath}`;
    const response = await fetch(downloadUrl, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${env.supabase.serviceRoleKey}`,
        apikey: env.supabase.serviceRoleKey,
      },
    });
    if (!response.ok) {
      throw new Error(`Gagal membaca berkas dari Supabase Storage (HTTP ${response.status}).`);
    }
    const arrayBuffer = await response.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }

  const fullPath = path.join(LOCAL_UPLOAD_ROOT, source.storage_path);
  return fs.readFile(fullPath);
}

async function deleteFile(source) {
  if (!source.storage_path) return;

  try {
    if (source.storage_path.startsWith('supabase:')) {
      if (!hasSupabaseStorage()) return;
      const remotePath = source.storage_path.slice('supabase:'.length);
      const deleteUrl = `${env.supabase.url}/storage/v1/object/${env.supabase.storageBucket}/${remotePath}`;
      await fetch(deleteUrl, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${env.supabase.serviceRoleKey}`,
          apikey: env.supabase.serviceRoleKey,
        },
      });
      return;
    }

    const fullPath = path.join(LOCAL_UPLOAD_ROOT, source.storage_path);
    await fs.unlink(fullPath);
  } catch (_) {
    // Abaikan jika file sudah terhapus sebelumnya.
  }
}

module.exports = {
  saveFile,
  readFileBuffer,
  deleteFile,
};
