const env = require('../config/env');

// Pelacak kuota permintaan AI per user per hari di memori.
const dailyQuotaCounter = new Map();

function checkAndIncrementAiQuota(userId) {
  const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
  const key = `${userId}:${today}`;
  const current = dailyQuotaCounter.get(key) || 0;

  if (current >= env.ai.requestsPerUserPerDay) {
    return false;
  }

  dailyQuotaCounter.set(key, current + 1);
  return true;
}

function buildPrompt(stats, config, samples) {
  const lines = [
    'Berikut adalah statistik deteksi duplikasi data:',
    `- Total baris: ${stats.total_rows || 0}`,
    `- Jumlah kelompok duplikat: ${stats.duplicate_group_count || 0}`,
    `- Jumlah baris terdampak: ${stats.affected_row_count || 0}`,
    `- Kolom kunci: ${(config.key_columns || []).join(', ')}`,
    `- Normalisasi huruf kecil: ${config.normalize_case ? 'ya' : 'tidak'}`,
    `- Normalisasi trim: ${config.normalize_trim ? 'ya' : 'tidak'}`,
    '',
    `Sampel baris (maksimal ${env.ai.sampleRows}):`,
  ];

  samples.forEach((row, index) => {
    lines.push(`Baris ${index + 1}: ${JSON.stringify(row)}`);
  });

  lines.push('');
  lines.push(
    'Tuliskan ringkasan singkat dalam Bahasa Indonesia tentang hasil deteksi duplikasi ini, termasuk pola duplikasi yang terlihat dari sampel.'
  );

  return lines.join('\n');
}

/**
 * Buat ringkasan hasil analisis menggunakan AI (atau mode fake untuk belajar/testing).
 * Kegagalan AI TIDAK boleh menggagalkan analisis utama.
 */
async function summarizeDuplicates({ userId, stats, config, samples }) {
  if (!checkAndIncrementAiQuota(userId)) {
    return {
      summary: null,
      model: null,
      error: 'Batas permintaan AI per hari tercapai.',
    };
  }

  // Mode simulasi jika AI_PROVIDER=fake atau API key belum diisi.
  if (env.ai.provider === 'fake' || !env.ai.apiKey) {
    const groupCount = stats.duplicate_group_count || 0;
    const affectedCount = stats.affected_row_count || 0;
    return {
      summary: `Ditemukan ${groupCount} kelompok duplikasi yang melibatkan ${affectedCount} baris. (ringkasan simulasi)`,
      model: 'fake-ai-model',
      error: null,
    };
  }

  try {
    const prompt = buildPrompt(stats, config, samples.slice(0, env.ai.sampleRows));
    const response = await fetch(`${env.ai.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.ai.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: env.ai.model,
        messages: [
          {
            role: 'system',
            content:
              'Anda adalah asisten analis data yang membantu meringkas hasil deteksi duplikasi data tabular. Jawab dalam Bahasa Indonesia, ringkas, dan informatif.',
          },
          { role: 'user', content: prompt },
        ],
        temperature: 0.3,
        max_tokens: 500,
      }),
      signal: AbortSignal.timeout(env.ai.timeoutSeconds * 1000),
    });

    if (!response.ok) {
      throw new Error(`AI API merespons HTTP ${response.status}`);
    }

    const body = await response.json();
    const summary = body?.choices?.[0]?.message?.content || null;
    const model = body?.model || env.ai.model;

    return { summary, model, error: null };
  } catch (err) {
    return {
      summary: null,
      model: null,
      error: `AI gagal memberikan ringkasan: ${err.message}`,
    };
  }
}

module.exports = {
  summarizeDuplicates,
};
