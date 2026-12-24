import React, { useMemo, useRef, useState } from 'react';
import {
  Plus,
  Search,
  Download,
  Upload,
  FileSpreadsheet,
  Pencil,
  Trash2,
  KeyRound,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import type { Student, ClassRoom, SchoolProfile, AppSession } from '../../types/cbt';
import {
  createOrUpdateStudent,
  removeStudent,
  resetStudentPassword,
} from '../../services/dbService';
import {
  downloadStudentTemplate,
  exportStudentsExcel,
  parseStudentsExcel,
} from '../../utils/exportUtils';
import { useToast } from '../../components/Toast';

interface StudentsPageProps {
  session: AppSession;
  school: SchoolProfile;
  students: Student[];
  classes: ClassRoom[];
  onRefresh: () => Promise<void>;
}

const PAGE_SIZE = 10;

export function StudentsPage({ session, school, students, classes, onRefresh }: StudentsPageProps) {
  const { notify, confirm } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [saving, setSaving] = useState(false);

  const [nis, setNis] = useState('');
  const [nisn, setNisn] = useState('');
  const [fullName, setFullName] = useState('');
  const [classId, setClassId] = useState('');
  const [absen, setAbsen] = useState(1);
  const [gender, setGender] = useState<'L' | 'P' | ''>('L');
  const [academicYear, setAcademicYear] = useState(school.academicYear);
  const [active, setActive] = useState(true);
  const [plainPassword, setPlainPassword] = useState('siswa123');

  const [resetModalStudent, setResetModalStudent] = useState<Student | null>(null);
  const [newPassword, setNewPassword] = useState('siswa123');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      const matchClass = classFilter === 'all' || s.classId === classFilter;
      const matchQ =
        !q ||
        s.fullName.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        (s.nisn || '').toLowerCase().includes(q);
      return matchClass && matchQ;
    });
  }, [students, search, classFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const openAdd = () => {
    setEditing(null);
    setNis('');
    setNisn('');
    setFullName('');
    setClassId(classes[0]?.id || '');
    setAbsen(1);
    setGender('L');
    setAcademicYear(school.academicYear);
    setActive(true);
    setPlainPassword('siswa123');
    setModalOpen(true);
  };

  const openEdit = (s: Student) => {
    setEditing(s);
    setNis(s.nis);
    setNisn(s.nisn || '');
    setFullName(s.fullName);
    setClassId(s.classId);
    setAbsen(s.absen);
    setGender(s.gender || '');
    setAcademicYear(s.academicYear);
    setActive(s.active);
    setPlainPassword('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nis.trim() || !fullName.trim() || !classId) {
      notify('NIS, nama lengkap, dan kelas wajib diisi.', 'error');
      return;
    }
    const dup = students.find(
      (s) => s.nis.trim().toLowerCase() === nis.trim().toLowerCase() && s.id !== editing?.id
    );
    if (dup) {
      notify(`NIS ${nis.trim()} sudah terdaftar atas nama ${dup.fullName}.`, 'error');
      return;
    }
    const cls = classes.find((c) => c.id === classId);
    if (!cls) {
      notify('Kelas tidak ditemukan.', 'error');
      return;
    }
    setSaving(true);
    try {
      await createOrUpdateStudent({
        id: editing?.id,
        nis: nis.trim(),
        nisn: nisn.trim(),
        fullName: fullName.trim(),
        classId: cls.id,
        className: cls.name,
        absen: Number(absen) || 1,
        gender,
        academicYear,
        active,
        plainPassword: plainPassword.trim() || undefined,
      });
      notify(editing ? 'Data siswa berhasil diperbarui.' : 'Siswa baru berhasil ditambahkan.', 'success');
      setModalOpen(false);
      await onRefresh();
    } catch {
      notify('Gagal menyimpan data siswa.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (s: Student) => {
    const ok = await confirm({
      title: 'Hapus Data Siswa',
      message: `Apakah Anda yakin ingin menghapus data siswa "${s.fullName}" (NIS ${s.nis})? Tindakan ini tidak dapat dibatalkan.`,
      confirmLabel: 'Hapus Siswa',
      danger: true,
    });
    if (!ok) return;
    try {
      await removeStudent(s.id);
      notify('Data siswa berhasil dihapus.', 'success');
      await onRefresh();
    } catch {
      notify('Gagal menghapus siswa.', 'error');
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetModalStudent || newPassword.trim().length < 4) {
      notify('Password baru minimal 4 karakter.', 'error');
      return;
    }
    try {
      await resetStudentPassword(resetModalStudent, newPassword.trim());
      notify(`Password siswa ${resetModalStudent.fullName} berhasil direset.`, 'success');
      setResetModalStudent(null);
      await onRefresh();
    } catch {
      notify('Gagal mereset password siswa.', 'error');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    try {
      const rows = await parseStudentsExcel(file);
      if (rows.length === 0) {
        notify('Tidak ada baris data siswa valid pada file Excel.', 'error');
        return;
      }
      const existingNis = new Set(students.map((s) => s.nis.trim().toLowerCase()));
      let imported = 0;
      let skipped = 0;
      for (const r of rows) {
        if (existingNis.has(r.nis.toLowerCase())) {
          skipped++;
          continue;
        }
        const cls = classes.find((c) => c.name.toLowerCase() === r.className.toLowerCase()) || classes[0];
        if (!cls) continue;
        await createOrUpdateStudent({
          nis: r.nis,
          nisn: r.nisn,
          fullName: r.fullName,
          classId: cls.id,
          className: cls.name,
          absen: r.absen,
          gender: r.gender,
          academicYear: r.academicYear || school.academicYear,
          active: true,
          plainPassword: r.plainPassword,
        });
        existingNis.add(r.nis.toLowerCase());
        imported++;
      }
      notify(`Impor selesai: ${imported} siswa ditambahkan, ${skipped} duplikat dilewati.`, 'success');
      await onRefresh();
    } catch {
      notify('Gagal membaca file Excel. Pastikan format sesuai template.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Manajemen Data Siswa</h1>
          <p className="text-sm text-slate-600 mt-1">
            Total {students.length} siswa terdaftar pada {classes.length} kelas aktif.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={downloadStudentTemplate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
            Template Excel
          </button>
          <button
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg cursor-pointer"
          >
            <Upload className="w-4 h-4 text-blue-700" />
            Impor Excel
          </button>
          <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" onChange={handleImportFile} className="hidden" />
          <button
            onClick={() => exportStudentsExcel(filtered)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg cursor-pointer"
          >
            <Download className="w-4 h-4 text-slate-600" />
            Ekspor
          </button>
          <button
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tambah Siswa
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari nama siswa, NIS, atau NISN..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
        <select
          value={classFilter}
          onChange={(e) => {
            setClassFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
        >
          <option value="all">Semua Kelas</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              Kelas {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="py-3 px-4">NIS</th>
                <th className="py-3 px-4">Nama Lengkap</th>
                <th className="py-3 px-4">Kelas</th>
                <th className="py-3 px-4 text-right">Absen</th>
                <th className="py-3 px-4">L/P</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paged.length > 0 ? (
                paged.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-800 whitespace-nowrap">
                      {s.nis}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{s.fullName}</div>
                      {s.nisn && (
                        <div className="text-xs text-slate-500 font-mono tabular-nums">
                          NISN {s.nisn}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-700">{s.className}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {s.absen}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{s.gender || '-'}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-xs font-medium ${
                          s.active ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {s.active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => {
                            setResetModalStudent(s);
                            setNewPassword('siswa123');
                          }}
                          title="Reset password siswa"
                          className="p-1.5 text-amber-700 hover:bg-amber-50 rounded-md cursor-pointer"
                        >
                          <KeyRound className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openEdit(s)}
                          title="Edit siswa"
                          className="p-1.5 text-blue-700 hover:bg-blue-50 rounded-md cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(s)}
                          title="Hapus siswa"
                          className="p-1.5 text-red-700 hover:bg-red-50 rounded-md cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-sm text-slate-500">
                    Tidak ada data siswa yang sesuai dengan pencarian.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <span className="font-mono tabular-nums">
            Menampilkan {paged.length} dari {filtered.length} siswa
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="p-1.5 border border-slate-300 rounded-md disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
              aria-label="Halaman sebelumnya"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-mono tabular-nums px-2">
              {page} / {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="p-1.5 border border-slate-300 rounded-md disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
              aria-label="Halaman berikutnya"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-slate-900">
                {editing ? 'Edit Data Siswa' : 'Tambah Siswa Baru'}
              </h2>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">NIS *</label>
                  <input
                    required
                    value={nis}
                    onChange={(e) => setNis(e.target.value)}
                    placeholder="2026001"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">NISN (Opsional)</label>
                  <input
                    value={nisn}
                    onChange={(e) => setNisn(e.target.value)}
                    placeholder="0123456789"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nama Lengkap *</label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nama lengkap siswa"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Kelas *</label>
                  <select
                    required
                    value={classId}
                    onChange={(e) => setClassId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">No. Absen</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={absen}
                    onChange={(e) => setAbsen(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">L / P</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as 'L' | 'P' | '')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  >
                    <option value="L">Laki-laki</option>
                    <option value="P">Perempuan</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tahun Ajaran</label>
                  <input
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {editing ? 'Password Baru (kosongkan jika tetap)' : 'Password Awal'}
                  </label>
                  <input
                    type="text"
                    value={plainPassword}
                    onChange={(e) => setPlainPassword(e.target.value)}
                    placeholder="siswa123"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                Akun siswa aktif (dapat mengikuti ujian)
              </label>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Siswa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetModalStudent && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6">
            <h2 className="font-display text-base font-semibold text-slate-900 mb-1">
              Reset Password Siswa
            </h2>
            <p className="text-xs text-slate-600 mb-4">
              {resetModalStudent.fullName} · NIS {resetModalStudent.nis}
            </p>
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Password Baru
                </label>
                <input
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetModalStudent(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
                >
                  Simpan Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
