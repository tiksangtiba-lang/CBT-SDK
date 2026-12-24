import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const ALLOWED_GAS_HOSTS = new Set([
  'script.google.com',
  'script.googleusercontent.com',
]);

/**
 * Opsional fallback URL Web App Apps Script (berakhiran /exec) HANYA di sisi server.
 * Prioritas utama tetap membaca process.env.GAS_WEB_APP_URL.
 * PENTING: Untuk repository GitHub Public, biarkan kosong dan atur GAS_WEB_APP_URL
 * di AI Studio Secrets / Environment Variables (atau aktifkan SHARED_SECRET/GAS_SHARED_SECRET bila diisi).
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Proxy status check
  app.get('/api/health', (_req, res) => {
    const gasUrl = getValidatedGasUrl();
    res.json({
      ok: true,
      gasConfigured: Boolean(gasUrl),
    });
  });

  // Main proxy to Google Apps Script Web App URL
  app.post('/api/sheets', async (req, res) => {
    const gasUrl = getValidatedGasUrl();
    if (!gasUrl) {
      res.status(503).json({
        ok: false,
        code: 'GAS_NOT_CONFIGURED',
        error: 'GAS_WEB_APP_URL belum dikonfigurasi pada environment server.',
      });
      return;
    }

    const { action, payload, token } = req.body || {};
    if (!action || typeof action !== 'string') {
      res.status(400).json({ ok: false, error: 'Parameter action wajib dikirim.' });
      return;
    }

    try {
      const upstream = await fetch(gasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        redirect: 'follow',
        body: JSON.stringify({
          action,
          payload: payload || {},
          token: token || req.headers.authorization?.replace(/^Bearer\s+/i, '') || '',
          sharedSecret: process.env.GAS_SHARED_SECRET || '',
        }),
      });

      const text = await upstream.text();
      let data: unknown;
      try {
        data = JSON.parse(text);
      } catch {
        res.status(502).json({
          ok: false,
          error:
            'Respon dari Google Apps Script bukan JSON valid. Pastikan Deployment diatur "Execute as: Me" dan "Who has access: Anyone".',
        });
        return;
      }

      res.json(data);
    } catch (err) {
      console.error('GAS proxy error:', err);
      res.status(502).json({
        ok: false,
        error: 'Gagal terhubung ke Google Apps Script Web App. Periksa URL dan koneksi internet.',
      });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProd || !fs.existsSync(distDir)) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`CBT SUMATIF SD server running at http://0.0.0.0:${port}`);
  });
}

startServer();
