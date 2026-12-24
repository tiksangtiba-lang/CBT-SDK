const MONTH_SHORT_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

/**
 * Mengubah berbagai format tanggal dari Google Sheets (ISO `2026-12-24`,
 * atau string Date JS seperti `Thu Dec 24 2026 00:00:00 GMT+0700 (...)`)
 * menjadi format nilai `<input type="date">` (`YYYY-MM-DD`).
 */
export function toDateInputValue(raw?: string): string {
  if (!raw) return new Date().toISOString().slice(0, 10);
  const s = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const isoMatch = s.match(/^(\d{4}-\d{2}-\d{2})T/);
  if (isoMatch) return isoMatch[1];

  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return new Date().toISOString().slice(0, 10);
}

/**
 * Menampilkan tanggal ujian dalam format ringkas Bahasa Indonesia (mis. `24 Des 2026`).
 */
export function formatExamDate(raw?: string): string {
  if (!raw) return '-';
  const s = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, m, d] = s.split('-').map(Number);
    return `${d} ${MONTH_SHORT_ID[(m - 1) % 12] || ''} ${y}`;
  }
  const isoMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})T/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    return `${Number(d)} ${MONTH_SHORT_ID[(Number(m) - 1) % 12] || ''} ${y}`;
  }
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    return `${parsed.getDate()} ${MONTH_SHORT_ID[parsed.getMonth()]} ${parsed.getFullYear()}`;
  }
  return s;
}

/**
 * Mengubah format jam dari Google Sheets (termasuk string epoch 1899 seperti
 * `Sat Dec 30 1899 15:45:00 GMT+0642 (...)`) menjadi `HH:mm`.
 */
export function formatExamTime(raw?: string, fallback = '08:00'): string {
  if (!raw) return fallback;
  const s = String(raw).trim();
  const simpleMatch = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (simpleMatch) {
    return `${simpleMatch[1].padStart(2, '0')}:${simpleMatch[2]}`;
  }
  const timeInDate = s.match(/\b(\d{1,2}):(\d{2})(?::\d{2})?\b/);
  if (timeInDate) {
    return `${timeInDate[1].padStart(2, '0')}:${timeInDate[2]}`;
  }
  return fallback;
}
