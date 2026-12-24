import React, { useState, useEffect } from 'react';
import {
  Building2,
  School,
  BookOpen,
  Megaphone,
  History,
  HelpCircle,
  Plus,
  Trash2,
  Save,
} from 'lucide-react';
import type {
  SchoolProfile,
  ClassRoom,
  Subject,
  Announcement,
  AuditLog,
  AppSession,
  Semester,
} from '../../types/cbt';
import {
  saveSchoolProfile,
  saveClassRoom,
  removeClassRoom,
  saveSubject,
  removeSubject,
  saveAnnouncement,
  removeAnnouncement,
  listAuditLogs,
} from '../../services/dbService';
import { DEFAULT_SCHOOL_LOGO } from '../../lib/assets';
import { sanitizeUrl } from '../../lib/crypto';
import { useToast } from '../../components/Toast';

type SubTab = 'sekolah' | 'kelas' | 'mapel' | 'pengumuman' | 'audit' | 'panduan';

interface MasterDataPageProps {
  session: AppSession;
  school: SchoolProfile;
  classes: ClassRoom[];
  subjects: Subject[];
  announcements: Announcement[];
  onRefresh: () => Promise<void>;
}

export function MasterDataPage({
  session,
  school,
  classes,
  subjects,
  announcements,
  onRefresh,
}: MasterDataPageProps) {
  const { notify, confirm } = useToast();
  const [tab, setTab] = useState<SubTab>('sekolah');
  const [logs, setLogs] = useState<AuditLog[]>([]);

  // School form
  const [form, setForm] = useState<SchoolProfile>(school);
  const [savingSchool, setSavingSchool] = useState(false);

  // Class form
  const [clsName, setClsName] = useState('');
  const [clsGrade, setClsGrade] = useState(1);
  const [clsTeacher, setClsTeacher] = useState('');

  // Subject form
  const [sbjCode, setSbjCode] = useState('');
  const [sbjName, setSbjName] = useState('');
  const [sbjDesc, setSbjDesc] = useState('');

  // Announcement form
  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');
  const [annTarget, setAnnTarget] = useState<'semua' | 'guru' | 'siswa'>('semua');

  useEffect(() => {
    setForm(school);
  }, [school]);

  useEffect(() => {
    if (tab === 'audit') {
      listAuditLogs().then(setLogs).catch(() => {});
    }
  }, [tab]);

  const handleSaveSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSchool(true);
    try {
      await saveSchoolProfile(form);
      notify('Profil sekolah dan pengaturan akademik berhasil disimpan.', 'success');
      await onRefresh();
    } catch {
      notify('Gagal menyimpan profil sekolah.', 'error');
    } finally {
      setSavingSchool(false);
    }
  };

  const handleAddClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clsName.trim()) return;
    try {
      await saveClassRoom({
        name: clsName.trim(),
        gradeLevel: clsGrade,
        homeroomTeacher: clsTeacher.trim(),
        academicYear: school.academicYear,
        capacity: 30,
      });
      setClsName('');
      setClsTeacher('');
      notify('Kelas berhasil ditambahkan.', 'success');
      await onRefresh();
    } catch {
      notify('Gagal menambahkan kelas.', 'error');
    }
  };

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sbjCode.trim() || !sbjName.trim()) return;
    try {
      await saveSubject({ code: sbjCode.trim(), name: sbjName.trim(), description: sbjDesc.trim() });
      setSbjCode('');
      setSbjName('');
      setSbjDesc('');
      notify('Mata pelajaran berhasil ditambahkan.', 'success');
      await onRefresh();
    } catch {
      notify('Gagal menambahkan mata pelajaran.', 'error');
    }
  };

  const handleAddAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annContent.trim()) return;
    try {
      await saveAnnouncement({
        title: annTitle.trim(),
        content: annContent.trim(),
        targetRole: annTarget,
        createdByName: session.displayName,
      });
      setAnnTitle('');
      setAnnContent('');
      notify('Pengumuman ujian berhasil diterbitkan.', 'success');
      await onRefresh();
    } catch {
      notify('Gagal menerbitkan pengumuman.', 'error');
    }
  };

  const tabs: Array<{ key: SubTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { key: 'sekolah', label: 'Profil Sekolah', icon: Building2 },
    { key: 'kelas', label: 'Kelas', icon: School },
    { key: 'mapel', label: 'Mata Pelajaran', icon: BookOpen },
    { key: 'pengumuman', label: 'Pengumuman', icon: Megaphone },
    { key: 'audit', label: 'Log Audit', icon: History },
    { key: 'panduan', label: 'Panduan & Backup', icon: HelpCircle },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">Pengaturan &amp; Data Master</h1>
        <p className="text-sm text-slate-600 mt-1">
          Atur identitas sekolah, tahun ajaran, semester, kelas, mata pelajaran, dan pengumuman.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 p-1 bg-slate-200/70 rounded-xl w-fit">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                active ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'sekolah' && (
        <form onSubmit={handleSaveSchool} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 max-w-3xl">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-xl border border-slate-200 bg-white p-1 shrink-0 overflow-hidden">
              <img
                src={sanitizeUrl(form.logoUrl) || DEFAULT_SCHOOL_LOGO}
                alt="Logo sekolah"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="flex-1 min-w-0">
              <label className="block text-xs font-medium text-slate-700 mb-1">URL Logo Sekolah (HTTPS atau aset lokal)</label>
              <input
                value={form.logoUrl || ''}
                onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                placeholder="/src/assets/images/..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nama Sekolah *</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">NPSN</label>
              <input value={form.npsn || ''} onChange={(e) => setForm({ ...form, npsn: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nama Kepala Sekolah</label>
              <input value={form.principalName || ''} onChange={(e) => setForm({ ...form, principalName: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Kota / Kabupaten</label>
              <input value={form.city || ''} onChange={(e) => setForm({ ...form, city: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Alamat Lengkap</label>
            <input value={form.address || ''} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tahun Ajaran Aktif</label>
              <input required value={form.academicYear} onChange={(e) => setForm({ ...form, academicYear: e.target.value })} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Semester Aktif</label>
              <select value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value as Semester })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-600 focus:outline-none">
                <option value="Ganjil">Ganjil</option>
                <option value="Genap">Genap</option>
              </select>
            </div>
          </div>

          <label className="flex items-start gap-2.5 p-3.5 rounded-lg bg-amber-50 border border-amber-200 cursor-pointer">
            <input
              type="checkbox"
              checked={form.maintenanceMode}
              onChange={(e) => setForm({ ...form, maintenanceMode: e.target.checked })}
              className="mt-0.5 rounded border-amber-400 text-amber-700"
            />
            <span className="text-xs text-amber-900 leading-relaxed">
              <strong>Mode Pemeliharaan</strong> — Tampilkan peringatan pemeliharaan bagi siswa baru.
              Ujian yang sedang berlangsung tetap dapat dilanjutkan tanpa terputus.
            </span>
          </label>

          <button type="submit" disabled={savingSchool} className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg cursor-pointer">
            <Save className="w-4 h-4" />
            {savingSchool ? 'Menyimpan...' : 'Simpan Pengaturan Sekolah'}
          </button>
        </form>
      )}

      {tab === 'kelas' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleAddClass} className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4 h-fit">
            <h2 className="font-display text-base font-semibold text-slate-900">Tambah Kelas / Rombel</h2>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nama Kelas (mis: 1B, 5A)</label>
              <input required value={clsName} onChange={(e) => setClsName(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tingkat Kelas (1–6)</label>
              <select value={clsGrade} onChange={(e) => setClsGrade(Number(e.target.value))} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                {[1, 2, 3, 4, 5, 6].map((g) => (
                  <option key={g} value={g}>Kelas {g}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Wali Kelas (Opsional)</label>
              <input value={clsTeacher} onChange={(e) => setClsTeacher(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none" />
            </div>
            <button type="submit" className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg cursor-pointer">
              <Plus className="w-4 h-4" /> Tambah Kelas
            </button>
          </form>

          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3 px-4">Kelas</th>
                  <th className="py-3 px-4">Tingkat</th>
                  <th className="py-3 px-4">Wali Kelas</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {classes.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3 px-4 font-semibold text-slate-900">{c.name}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-600">Kelas {c.gradeLevel}</td>
                    <td className="py-3 px-4 text-slate-600">{c.homeroomTeacher || '-'}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={async () => {
                          if (await confirm({ title: 'Hapus Kelas', message: `Hapus kelas ${c.name}?`, danger: true, confirmLabel: 'Hapus' })) {
                            await removeClassRoom(c.id);
                            notify('Kelas dihapus.', 'success');
                            await onRefresh();
                          }
                        }}
                        className="p-1.5 text-red-700 hover:bg-red-50 rounded-md cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'mapel' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleAddSubject} className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4 h-fit">
            <h2 className="font-display text-base font-semibold text-slate-900">Tambah Mata Pelajaran</h2>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Kode Mapel (mis: MTK)</label>
              <input required value={sbjCode} onChange={(e) => setSbjCode(e.target.value)} className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nama Mata Pelajaran</label>
              <input required value={sbjName} onChange={(e) => setSbjName(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Deskripsi Ringkas</label>
              <input value={sbjDesc} onChange={(e) => setSbjDesc(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <button type="submit" className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg cursor-pointer">
              <Plus className="w-4 h-4" /> Tambah Mapel
            </button>
          </form>

          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3 px-4">Kode</th>
                  <th className="py-3 px-4">Mata Pelajaran</th>
                  <th className="py-3 px-4">Deskripsi</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subjects.map((s) => (
                  <tr key={s.id}>
                    <td className="py-3 px-4 font-mono text-slate-800">{s.code}</td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{s.name}</td>
                    <td className="py-3 px-4 text-slate-600">{s.description || '-'}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={async () => {
                          if (await confirm({ title: 'Hapus Mapel', message: `Hapus ${s.name}?`, danger: true, confirmLabel: 'Hapus' })) {
                            await removeSubject(s.id);
                            notify('Mata pelajaran dihapus.', 'success');
                            await onRefresh();
                          }
                        }}
                        className="p-1.5 text-red-700 hover:bg-red-50 rounded-md cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'pengumuman' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleAddAnnouncement} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4 h-fit">
            <h2 className="font-display text-base font-semibold text-slate-900">Terbitkan Pengumuman Ujian</h2>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Judul</label>
              <input required value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Sasaran</label>
              <select value={annTarget} onChange={(e) => setAnnTarget(e.target.value as 'semua' | 'guru' | 'siswa')} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                <option value="semua">Semua Pengguna</option>
                <option value="siswa">Siswa</option>
                <option value="guru">Guru</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Isi Pengumuman</label>
              <textarea required rows={4} value={annContent} onChange={(e) => setAnnContent(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <button type="submit" className="w-full py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg cursor-pointer">
              Terbitkan Pengumuman
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {announcements.map((a) => (
              <div key={a.id} className="bg-white border border-slate-200 rounded-xl p-5 flex items-start justify-between gap-4">
                <div>
                  <h3 className="font-semibold text-slate-900 text-sm">{a.title}</h3>
                  <p className="text-xs text-slate-500 mt-0.5 capitalize">
                    Sasaran: {a.targetRole} · {a.createdByName || 'Admin'}
                  </p>
                  <p className="text-sm text-slate-700 mt-2 leading-relaxed">{a.content}</p>
                </div>
                <button
                  onClick={async () => {
                    await removeAnnouncement(a.id);
                    notify('Pengumuman dihapus.', 'success');
                    await onRefresh();
                  }}
                  className="p-1.5 text-red-700 hover:bg-red-50 rounded-md cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3 px-4">Waktu</th>
                  <th className="py-3 px-4">Pelaku</th>
                  <th className="py-3 px-4">Aksi</th>
                  <th className="py-3 px-4">Objek</th>
                  <th className="py-3 px-4">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.length > 0 ? (
                  logs.map((l) => (
                    <tr key={l.id}>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                        {l.createdAt ? new Date(l.createdAt).toLocaleString('id-ID') : '-'}
                      </td>
                      <td className="py-2.5 px-4">
                        <span className="font-medium text-slate-900">{l.actorName}</span>{' '}
                        <span className="text-xs text-slate-500 capitalize">({l.actorRole})</span>
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs text-blue-700">{l.action}</td>
                      <td className="py-2.5 px-4 text-slate-800">{l.target}</td>
                      <td className="py-2.5 px-4 text-xs text-slate-500">{l.details || '-'}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                      Belum ada riwayat aktivitas tercatat.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'panduan' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h2 className="font-display text-base font-semibold text-slate-900">Alur Penggunaan CBT</h2>
            <ol className="text-sm text-slate-700 space-y-2 list-decimal list-inside leading-relaxed">
              <li>Admin memastikan Kelas, Mata Pelajaran, Guru, dan Data Siswa sudah terisi (manual atau impor Excel).</li>
              <li>Guru menyusun soal di Bank Soal (tersedia 6 tipe soal) dan mempublikasikannya.</li>
              <li>Guru/Admin membuat Paket Ujian, memilih soal, mengatur durasi, KKM, dan token ujian.</li>
              <li>Ujian diubah ke status <strong>Aktif</strong> agar snapshot soal terkunci dan muncul di portal siswa.</li>
              <li>Pantau jalannya ujian secara berkala (auto-refresh 10 detik) di menu <strong>Monitoring Ujian</strong>.</li>
              <li>Koreksi jawaban uraian (jika ada), publikasikan hasil, lalu ekspor laporan Excel atau PDF.</li>
            </ol>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h2 className="font-display text-base font-semibold text-slate-900">Prosedur Backup &amp; Keamanan</h2>
            <ul className="text-sm text-slate-700 space-y-2 list-disc list-inside leading-relaxed">
              <li>Seluruh data tersimpan di <strong>Google Spreadsheet</strong> milik sekolah melalui Google Apps Script Web App.</li>
              <li>Lakukan duplikasi Spreadsheet (<em>File → Make a copy</em>) serta ekspor nilai Excel secara berkala setelah ujian.</li>
              <li>Password admin, guru, dan siswa disimpan dalam bentuk hash SHA-256 ter-salt (bukan plaintext).</li>
              <li>Kunci jawaban (<code className="font-mono text-xs bg-slate-100 px-1 rounded">question_keys</code>) dan token ujian (<code className="font-mono text-xs bg-slate-100 px-1 rounded">exam_secrets</code>) tidak pernah dikirim ke browser siswa.</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
