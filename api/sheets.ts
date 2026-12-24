const ALLOWED_GAS_HOSTS = new Set([
  'script.google.com',
  'script.googleusercontent.com',
]);

function getValidatedGasUrl(): string | null {
  const raw = (process.env.GAS_WEB_APP_URL || '').trim();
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

  const { action, payload, token } = req.body || {};
  if (!action || typeof action !== 'string') {
    return res.status(400).json({ ok: false, error: 'Parameter action wajib dikirim.' });
  }

  try {
    const upstream = await fetch(gasUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow',
      body: JSON.stringify({
        action,
        payload: payload || {},
        token: token || '',
        sharedSecret: process.env.GAS_SHARED_SECRET || '',
      }),
    });
    const text = await upstream.text();
    const data = JSON.parse(text);
    return res.status(200).json(data);
  } catch {
    return res.status(502).json({
      ok: false,
      error: 'Gagal terhubung ke Google Apps Script Web App.',
    });
  }
}
