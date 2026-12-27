const multer = require('multer');
const env = require('../config/env');
const AppError = require('../utils/AppError');

// Simpan file sementara di memori (Buffer) agar kompatibel dengan Vercel Serverless & Supabase Storage.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.limits.maxUploadSizeBytes,
  },
});

/**
 * Middleware unggah satu berkas dengan field name "file".
 * Mengubah error bawaan Multer menjadi format RFC 7807 (422).
 */
function uploadSingleFile(req, res, next) {
  const middleware = upload.single('file');
  middleware(req, res, (err) => {
    if (!err) return next();

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(
          AppError.unprocessable(`Ukuran berkas maksimal ${env.limits.maxUploadSizeKb} KB.`)
        );
      }
      return next(AppError.unprocessable(`Gagal mengunggah berkas: ${err.message}`));
    }

    return next(err);
  });
}

module.exports = { uploadSingleFile };
