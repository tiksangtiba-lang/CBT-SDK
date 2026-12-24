const ALLOWED_GAS_HOSTS = new Set([
  'script.google.com',
  'script.googleusercontent.com',
]);

/**
 * Opsional fallback URL Web App Apps Script (berakhiran /exec) HANYA di sisi server.
 * Prioritas utama tetap membaca process.env.GAS_WEB_APP_URL.
 * PENTING: Untuk repository GitHub Public, biarkan kosong dan atur GAS_WEB_APP_URL
 * di Vercel Environment Variables (atau aktifkan SHARED_SECRET/GAS_SHARED_SECRET bila diisi).
 */
const DEFAULT_GAS_WEB_APP_URL =
  'https://script.google.com/macros/s/AKfycbxBW6_gDiGSgKfnAtxxr3D3yc2f8Y4vs8ZSzIy2HbgYxgnm3IHk99B8tfMKUONMW3fUyA/exec';

function getValidatedGasUrl(): string | null {
  const raw = (process.env.GAS_WEB_APP_URL || DEFAULT_GAS_WEB_APP_URL || '').trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' || !ALLOWED_GAS_HOSTS.has(parsed.hostname)) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method tidak diizinkan.' });
  }
  const gasUrl = getValidatedGasUrl();
  if (!gasUrl) {
    return res.status(503).json({
      ok: false,
      code: 'GAS_NOT_CONFIGURED',
      error: 'GAS_WEB_APP_URL belum diatur di Environment Variables Vercel.',
    });
  }

  let body: Record<string, any> = {};
  if (typeof req.body === 'string') {
    try {
      body = JSON.parse(req.body);
    } catch {
      return res.status(400).json({ ok: false, error: 'Body JSON tidak valid.' });
    }
  } else if (req.body && typeof req.body === 'object') {
    body = req.body;
  }

  const { action, payload, token } = body;
  if (!action || typeof action !== 'string') {
    return res.status(400).json({ ok: false, error: 'Parameter action wajib dikirim.' });
  }

  const authHeader =
    typeof req.headers?.authorization === 'string'
      ? req.headers.authorization
      : typeof req.headers?.Authorization === 'string'
      ? req.headers.Authorization
      : '';
  const resolvedToken =
    (typeof token === 'string' && token) || authHeader.replace(/^Bearer\s+/i, '') || '';

  try {
    const upstream = await fetch(gasUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow',
      body: JSON.stringify({
        action,
        payload: payload || {},
        token: resolvedToken,
        sharedSecret: process.env.GAS_SHARED_SECRET || '',
      }),
    });
    const text = await upstream.text();
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      return res.status(502).json({
        ok: false,
        error:
          'Respon dari Google Apps Script bukan JSON valid. Pastikan Deployment diatur "Execute as: Me" dan "Who has access: Anyone".',
      });
    }
    return res.status(200).json(data);
  } catch {
    return res.status(502).json({
      ok: false,
      error: 'Gagal terhubung ke Google Apps Script Web App.',
    });
  }
}
