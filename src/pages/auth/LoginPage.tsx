import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  LogIn,
  ShieldCheck,
  GraduationCap,
  User,
  AlertCircle,
  Loader2,
  FileSpreadsheet,
  Copy,
  Download,
  RefreshCw,
  Check,
  UserPlus,
} from 'lucide-react';
import type { SchoolProfile } from '../../types/cbt';
import { DEFAULT_SCHOOL_LOGO, LOGIN_CAMPUS_HERO } from '../../lib/assets';
import { sanitizeUrl } from '../../lib/crypto';
import { useToast } from '../../components/Toast';

type LoginTab = 'siswa' | 'guru' | 'admin';

interface LoginPageProps {
  school: SchoolProfile;
  authLoading: boolean;
  gasConfigured: boolean;
  needsBootstrap: boolean;
  connectionError: string;
  error: string;
  onStaffLogin: (role: 'admin' | 'guru', email: string, password: string) => Promise<void>;
  onBootstrapAdmin: (fullName: string, email: string, password: string) => Promise<void>;
  onStudentLogin: (nis: string, password: string) => Promise<void>;
  onRetryConnection: () => Promise<void>;
}

export function LoginPage({
  school,
  authLoading,
  gasConfigured,
  needsBootstrap,
  connectionError,
  error,
  onStaffLogin,
  onBootstrapAdmin,
  onStudentLogin,
  onRetryConnection,
}: LoginPageProps) {
  const { notify } = useToast();
  const [tab, setTab] = useState<LoginTab>('siswa');

  // Student form
  const [nis, setNis] = useState('');
  const [studentPassword, setStudentPassword] = useState('');

  // Staff login form
  const [email, setEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');

  // Bootstrap admin form
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminConfirm, setAdminConfirm] = useState('');

  const [showPass, setShowPass] = useState(false);
  const [localError, setLocalError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const logoSrc = sanitizeUrl(school.logoUrl) || DEFAULT_SCHOOL_LOGO;
  const displayError = localError || error;

  const handleStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    if (!nis.trim()) {
      setLocalError('Silakan masukkan NIS atau nomor peserta ujian.');
      return;
    }
    if (!studentPassword) {
      setLocalError('Silakan masukkan password siswa.');
      return;
    }
    setSubmitting(true);
    try {
      await onStudentLogin(nis.trim(), studentPassword);
    } finally {
      setSubmitting(false);
    }
  };

  const handleStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    if (!email.trim()) {
      setLocalError('Silakan masukkan email akun.');
      return;
    }
    if (!staffPassword) {
      setLocalError('Silakan masukkan password.');
      return;
    }
    setSubmitting(true);
    try {
      await onStaffLogin(tab === 'admin' ? 'admin' : 'guru', email.trim(), staffPassword);
    } finally {
      setSubmitting(false);
    }
  };

  const handleBootstrapSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    if (!adminName.trim() || !adminEmail.trim()) {
      setLocalError('Nama lengkap dan email admin wajib diisi.');
      return;
    }
    if (adminPassword.length < 6) {
      setLocalError('Password admin minimal 6 karakter.');
      return;
    }
    if (adminPassword !== adminConfirm) {
      setLocalError('Konfirmasi password tidak cocok.');
      return;
    }
    setSubmitting(true);
    try {
      await onBootstrapAdmin(adminName.trim(), adminEmail.trim(), adminPassword);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCodeGs = async () => {
    try {
      const res = await fetch('/Code.gs');
      if (!res.ok) throw new Error('Gagal memuat berkas Code.gs');
      const code = await res.text();
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      notify('Kode Code.gs berhasil disalin ke clipboard!', 'success');
      setTimeout(() => setCopiedCode(false), 2500);
    } catch {
      notify('Gagal menyalin otomatis. Gunakan tombol Unduh Code.gs.', 'error');
    }
  };

  const handleDownloadCodeGs = async () => {
    try {
      const res = await fetch('/Code.gs');
      if (!res.ok) throw new Error('Gagal memuat berkas Code.gs');
      const code = await res.text();
      const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Code.gs';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      notify('File Code.gs berhasil diunduh.', 'success');
    } catch {
      notify('Gagal mengunduh file Code.gs.', 'error');
    }
  };

  const handleRetry = async () => {
    setRetrying(true);
    try {
      await onRetryConnection();
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-10">
        <div className="w-full max-w-5xl bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Left Hero Column */}
          <div className="hidden lg:flex lg:col-span-5 relative flex-col justify-between bg-blue-900 overflow-hidden">
            <img
              src={LOGIN_CAMPUS_HERO}
              alt="Ruang laboratorium komputer sekolah dasar"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-blue-950/60 to-blue-950/35" />

            <div className="relative p-8 flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-white p-1 border border-white/20 shrink-0 flex items-center justify-center">
                <img
                  src={logoSrc}
                  alt={`Logo ${school.name}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="text-white">
                <div className="font-display font-bold text-base leading-tight">
                  {school.name}
                </div>
                <div className="text-xs text-blue-100">
                  NPSN {school.npsn || '-'} · {school.city || 'Indonesia'}
                </div>
              </div>
            </div>

            <div className="relative p-8 space-y-3">
              <h2 className="font-display text-2xl font-bold text-white leading-snug text-balance">
                CBT Penilaian Sumatif SD Berbasis Google Spreadsheet
              </h2>
              <p className="text-sm text-blue-100 leading-relaxed max-w-md">
                Mendukung pelaksanaan Sumatif Harian, STS, SAS, dan SAT dengan penyimpanan
                jawaban otomatis ke Spreadsheet sekolah, tanpa perlu akun Google bagi siswa.
              </p>
              <div className="pt-2 flex items-center gap-3 text-xs text-blue-100">
                <span>Tahun Ajaran {school.academicYear}</span>
                <span aria-hidden="true">·</span>
                <span>Semester {school.semester}</span>
              </div>
            </div>
          </div>

          {/* Right Form Column */}
          <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between">
            <div>
              {/* School Header */}
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 rounded-xl border border-slate-200 bg-white p-1 shrink-0 flex items-center justify-center">
                  <img
                    src={logoSrc}
                    alt={`Logo ${school.name}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div>
                  <h1 className="font-display font-bold text-xl text-slate-900 leading-tight">
                    CBT Penilaian Sumatif SD
                  </h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {school.name} · Sistem Penilaian Digital Sekolah Dasar
                  </p>
                </div>
              </div>

              {/* Setup Guide when Google Apps Script URL is not yet configured */}
              {!gasConfigured ? (
                <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-5 space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-blue-700 text-white flex items-center justify-center shrink-0">
                      <FileSpreadsheet className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-display text-base font-bold text-slate-900">
                        Hubungkan Google Spreadsheet Sekolah
                      </h2>
                      <p className="text-xs text-slate-700 mt-1 leading-relaxed">
                        {connectionError ||
                          'Aplikasi ini terhubung langsung ke Google Spreadsheet Anda melalui Google Apps Script Web App URL.'}
                      </p>
                    </div>
                  </div>

                  <ol className="text-xs text-slate-800 space-y-2 list-decimal list-inside bg-white border border-blue-100 rounded-lg p-4 leading-relaxed">
                    <li>
                      Buka <strong>Google Spreadsheet</strong> yang sudah Anda miliki, lalu klik menu{' '}
                      <strong>Extensions → Apps Script</strong>.
                    </li>
                    <li>
                      Salin atau unduh berkas <code className="font-mono bg-slate-100 px-1 rounded">Code.gs</code>,
                      tempel menggantikan isi editor, lalu klik <strong>Save</strong>.
                    </li>
                    <li>
                      Pilih fungsi <code className="font-mono bg-slate-100 px-1 rounded">setupSheets</code> lalu
                      klik <strong>Run</strong> (tab yang belum ada dibuat otomatis tanpa menghapus data lama).
                    </li>
                    <li>
                      Klik <strong>Deploy → New deployment → Web app</strong>. Atur{' '}
                      <em>Execute as: Me</em> dan <em>Who has access: Anyone</em>.
                    </li>
                    <li>
                      Simpan URL Web App (berakhiran <code className="font-mono bg-slate-100 px-1 rounded">/exec</code>)
                      ke variabel environment <code className="font-mono bg-slate-100 px-1 rounded">GAS_WEB_APP_URL</code>{' '}
                      di <strong>Vercel → Settings → Environment Variables</strong> atau panel <strong>Secrets</strong>{' '}
                      (opsional tambahkan <code className="font-mono bg-slate-100 px-1 rounded">GAS_SHARED_SECRET</code>),
                      lalu lakukan <strong>Redeploy</strong>.
                    </li>
                  </ol>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleCopyCodeGs}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      {copiedCode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      {copiedCode ? 'Kode Disalin' : 'Salin Kode Code.gs'}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadCodeGs}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      <Download className="w-4 h-4 text-blue-700" />
                      Unduh Code.gs
                    </button>
                    <button
                      type="button"
                      onClick={handleRetry}
                      disabled={retrying}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-blue-700 border border-blue-300 text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-60"
                    >
                      <RefreshCw className={`w-4 h-4 ${retrying ? 'animate-spin' : ''}`} />
                      Uji Ulang Koneksi
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Friendly retry banner for transient network/secret errors */}
                  {connectionError && (
                    <div
                      role="alert"
                      className="mb-5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs leading-relaxed flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                        <span>{connectionError}</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleRetry}
                        disabled={retrying}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-semibold rounded-lg cursor-pointer shrink-0 disabled:opacity-60"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${retrying ? 'animate-spin' : ''}`} />
                        Coba Lagi
                      </button>
                    </div>
                  )}

                  {/* First-run admin bootstrap banner */}
                  {needsBootstrap && (
                    <div className="mb-5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs leading-relaxed flex items-start gap-2.5">
                      <UserPlus className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                      <div>
                        <strong>Spreadsheet Baru Terdeteksi:</strong> Belum ada akun Administrator.
                        Silakan buka tab <strong>Admin</strong> untuk membuat akun Admin pertama.
                      </div>
                    </div>
                  )}

                  {/* Role Switcher Tabs */}
                  <div
                    className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl mb-6"
                    role="tablist"
                    aria-label="Pilih jenis pengguna"
                  >
                    {([
                      { key: 'siswa', label: 'Siswa', icon: User },
                      { key: 'guru', label: 'Guru', icon: GraduationCap },
                      { key: 'admin', label: 'Admin', icon: ShieldCheck },
                    ] as const).map((item) => {
                      const Icon = item.icon;
                      const active = tab === item.key;
                      return (
                        <button
                          key={item.key}
                          role="tab"
                          aria-selected={active}
                          onClick={() => {
                            setTab(item.key);
                            setLocalError('');
                          }}
                          className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-white text-blue-700 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          {item.label}
                        </button>
                      );
                    })}
                  </div>

                  {displayError && (
                    <div
                      role="alert"
                      className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-2.5"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                      <span>{displayError}</span>
                    </div>
                  )}

                  {tab === 'siswa' ? (
                    <form onSubmit={handleStudentSubmit} className="space-y-4">
                      <div className="p-3.5 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-900 leading-relaxed">
                        Siswa masuk langsung menggunakan <strong>NIS</strong> dan{' '}
                        <strong>password</strong> dari pengawas ruang tanpa perlu akun Google.
                      </div>

                      <div>
                        <label
                          htmlFor="nis-input"
                          className="block text-sm font-medium text-slate-700 mb-1.5"
                        >
                          NIS / Nomor Peserta
                        </label>
                        <input
                          id="nis-input"
                          type="text"
                          value={nis}
                          onChange={(e) => setNis(e.target.value)}
                          placeholder="Contoh: 2026001"
                          autoComplete="username"
                          className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="student-password"
                          className="block text-sm font-medium text-slate-700 mb-1.5"
                        >
                          Password Siswa
                        </label>
                        <div className="relative">
                          <input
                            id="student-password"
                            type={showPass ? 'text' : 'password'}
                            value={studentPassword}
                            onChange={(e) => setStudentPassword(e.target.value)}
                            placeholder="Masukkan password"
                            autoComplete="current-password"
                            className="w-full px-3.5 py-2.5 pr-11 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPass(!showPass)}
                            aria-label={showPass ? 'Sembunyikan password' : 'Tampilkan password'}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer"
                          >
                            {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={submitting || authLoading}
                        className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                      >
                        {submitting ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <LogIn className="w-4 h-4" />
                        )}
                        Masuk Ruang Ujian Siswa
                      </button>
                    </form>
                  ) : tab === 'admin' && needsBootstrap ? (
                    <form onSubmit={handleBootstrapSubmit} className="space-y-4">
                      <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed">
                        <strong className="text-slate-900">Buat Akun Admin Pertama:</strong> Formulir ini
                        hanya muncul sekali saat tab <code className="font-mono">users</code> di Spreadsheet
                        masih kosong.
                      </div>

                      <div>
                        <label
                          htmlFor="admin-name"
                          className="block text-sm font-medium text-slate-700 mb-1"
                        >
                          Nama Lengkap Admin
                        </label>
                        <input
                          id="admin-name"
                          type="text"
                          required
                          value={adminName}
                          onChange={(e) => setAdminName(e.target.value)}
                          placeholder="Contoh: Operator Sekolah"
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="admin-email"
                          className="block text-sm font-medium text-slate-700 mb-1"
                        >
                          Email Login Admin
                        </label>
                        <input
                          id="admin-email"
                          type="email"
                          required
                          value={adminEmail}
                          onChange={(e) => setAdminEmail(e.target.value)}
                          placeholder="admin@sekolah.sch.id"
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor="admin-pass"
                            className="block text-sm font-medium text-slate-700 mb-1"
                          >
                            Password (min. 6)
                          </label>
                          <div className="relative">
                            <input
                              id="admin-pass"
                              type={showPass ? 'text' : 'password'}
                              required
                              minLength={6}
                              value={adminPassword}
                              onChange={(e) => setAdminPassword(e.target.value)}
                              className="w-full px-3.5 py-2.5 pr-10 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPass(!showPass)}
                              aria-label={showPass ? 'Sembunyikan password' : 'Tampilkan password'}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 cursor-pointer"
                            >
                              {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>
                        <div>
                          <label
                            htmlFor="admin-confirm"
                            className="block text-sm font-medium text-slate-700 mb-1"
                          >
                            Konfirmasi Password
                          </label>
                          <input
                            id="admin-confirm"
                            type={showPass ? 'text' : 'password'}
                            required
                            minLength={6}
                            value={adminConfirm}
                            onChange={(e) => setAdminConfirm(e.target.value)}
                            className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={submitting || authLoading}
                        className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                      >
                        {submitting ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <UserPlus className="w-4 h-4" />
                        )}
                        Buat Akun Admin &amp; Masuk
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleStaffSubmit} className="space-y-4">
                      <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 leading-relaxed">
                        {tab === 'admin'
                          ? 'Masuk menggunakan email dan password Administrator yang tersimpan di Google Spreadsheet.'
                          : 'Masuk menggunakan email dan password Guru yang telah dibuat oleh Administrator sekolah.'}
                      </div>

                      <div>
                        <label
                          htmlFor="staff-email"
                          className="block text-sm font-medium text-slate-700 mb-1.5"
                        >
                          Email {tab === 'admin' ? 'Administrator' : 'Guru'}
                        </label>
                        <input
                          id="staff-email"
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder={tab === 'admin' ? 'admin@sekolah.sch.id' : 'guru@sekolah.sch.id'}
                          autoComplete="username"
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="staff-password"
                          className="block text-sm font-medium text-slate-700 mb-1.5"
                        >
                          Password
                        </label>
                        <div className="relative">
                          <input
                            id="staff-password"
                            type={showPass ? 'text' : 'password'}
                            required
                            value={staffPassword}
                            onChange={(e) => setStaffPassword(e.target.value)}
                            placeholder="Masukkan password"
                            autoComplete="current-password"
                            className="w-full px-3.5 py-2.5 pr-11 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPass(!showPass)}
                            aria-label={showPass ? 'Sembunyikan password' : 'Tampilkan password'}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer"
                          >
                            {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={submitting || authLoading}
                        className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                      >
                        {submitting ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <LogIn className="w-4 h-4" />
                        )}
                        Masuk sebagai {tab === 'admin' ? 'Administrator' : 'Guru'}
                      </button>
                    </form>
                  )}
                </>
              )}
            </div>

            <footer className="pt-8 mt-8 border-t border-slate-200 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
              <span>© {new Date().getFullYear()} {school.name}</span>
              <span>CBT SUMATIF SD · {school.address || school.city || 'Indonesia'}</span>
            </footer>
          </div>
        </div>
      </main>
    </div>
  );
}
