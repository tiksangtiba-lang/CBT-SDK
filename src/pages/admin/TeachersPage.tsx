import React, { useState } from 'react';
import { Plus, Pencil, Trash2, X, Search } from 'lucide-react';
import type { Teacher, Subject, ClassRoom, AppSession } from '../../types/cbt';
import { saveTeacher, removeTeacher } from '../../services/dbService';
import { useToast } from '../../components/Toast';

interface TeachersPageProps {
  session: AppSession;
  teachers: Teacher[];
  subjects: Subject[];
  classes: ClassRoom[];
  onRefresh: () => Promise<void>;
}

export function TeachersPage({ session, teachers, subjects, classes, onRefresh }: TeachersPageProps) {
  const { notify, confirm } = useToast();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Teacher | null>(null);

  const [fullName, setFullName] = useState('');
  const [nip, setNip] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'guru' | 'admin'>('guru');
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);
  const [selectedClasses, setSelectedClasses] = useState<string[]>([]);
  const [active, setActive] = useState(true);
  const [plainPassword, setPlainPassword] = useState('guru123');
  const [saving, setSaving] = useState(false);

  const filtered = teachers.filter(
    (t) =>
      t.fullName.toLowerCase().includes(search.toLowerCase()) ||
      t.email.toLowerCase().includes(search.toLowerCase()) ||
      (t.nip || '').toLowerCase().includes(search.toLowerCase())
  );

  const openAdd = () => {
    setEditing(null);
    setFullName('');
    setNip('');
    setEmail('');
    setRole('guru');
    setSelectedSubjects([]);
    setSelectedClasses([]);
    setActive(true);
    setPlainPassword('guru123');
    setModalOpen(true);
  };

  const openEdit = (t: Teacher) => {
    setEditing(t);
    setFullName(t.fullName);
    setNip(t.nip || '');
    setEmail(t.email);
    setRole(t.role);
    setSelectedSubjects(t.subjectNames || []);
    setSelectedClasses(t.classNames || []);
    setActive(t.active);
    setPlainPassword('');
    setModalOpen(true);
  };

  const toggleItem = (arr: string[], setArr: (v: string[]) => void, val: string) => {
    setArr(arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val]);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) {
      notify('Nama lengkap dan email wajib diisi.', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveTeacher({
        id: editing?.id,
        fullName: fullName.trim(),
        nip: nip.trim(),
        email: email.trim().toLowerCase(),
        role,
        subjectNames: selectedSubjects,
        classNames: selectedClasses,
        active,
        plainPassword: plainPassword.trim() || undefined,
      });
      notify(editing ? 'Akun guru berhasil diperbarui.' : 'Akun guru baru berhasil ditambahkan.', 'success');
      setModalOpen(false);
      await onRefresh();
    } catch {
      notify('Gagal menyimpan akun guru.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (t: Teacher) => {
    const ok = await confirm({
      title: 'Hapus Akun Guru',
      message: `Hapus akses "${t.fullName}" (${t.email}) dari sistem CBT?`,
      confirmLabel: 'Hapus',
      danger: true,
    });
    if (!ok) return;
    try {
      await removeTeacher(t);
      notify('Akun guru berhasil dihapus.', 'success');
      await onRefresh();
    } catch {
      notify('Gagal menghapus akun guru.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Manajemen Akun Guru</h1>
          <p className="text-sm text-slate-600 mt-1">
            Guru dapat masuk menggunakan email dan password yang didaftarkan di bawah (tersimpan aman ter-hash di Google Spreadsheet).
          </p>
        </div>
        <button
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Tambah Akun Guru
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama guru, email, atau NIP..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none"
          />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="py-3 px-4">Nama Guru</th>
                <th className="py-3 px-4">Email Login</th>
                <th className="py-3 px-4">Peran</th>
                <th className="py-3 px-4">Mapel Ampuan</th>
                <th className="py-3 px-4">Kelas</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length > 0 ? (
                filtered.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{t.fullName}</div>
                      {t.nip && <div className="text-xs text-slate-500 font-mono">NIP {t.nip}</div>}
                    </td>
                    <td className="py-3 px-4 text-slate-700">{t.email}</td>
                    <td className="py-3 px-4 text-slate-700 capitalize">{t.role}</td>
                    <td className="py-3 px-4 text-slate-600">{(t.subjectNames || []).join(', ') || '-'}</td>
                    <td className="py-3 px-4 text-slate-600">{(t.classNames || []).join(', ') || '-'}</td>
                    <td className="py-3 px-4">
                      <span className={`text-xs font-medium ${t.active ? 'text-emerald-700' : 'text-red-700'}`}>
                        {t.active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => openEdit(t)} className="p-1.5 text-blue-700 hover:bg-blue-50 rounded-md cursor-pointer" aria-label="Edit">
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleDelete(t)} className="p-1.5 text-red-700 hover:bg-red-50 rounded-md cursor-pointer" aria-label="Hapus">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-sm text-slate-500">
                    Belum ada data guru terdaftar.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-slate-900">
                {editing ? 'Edit Akun Guru' : 'Tambah Akun Guru'}
              </h2>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nama Lengkap &amp; Gelar *</label>
                <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">NIP (Opsional)</label>
                  <input value={nip} onChange={(e) => setNip(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Hak Akses</label>
                  <select value={role} onChange={(e) => setRole(e.target.value as 'guru' | 'admin')} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-600 focus:outline-none">
                    <option value="guru">Guru</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email Login *</label>
                  <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="guru@sekolah.sch.id" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {editing ? 'Password Baru (opsional)' : 'Password Awal'}
                  </label>
                  <input type="text" value={plainPassword} onChange={(e) => setPlainPassword(e.target.value)} placeholder={editing ? 'Kosongkan jika tetap' : 'guru123'} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Mata Pelajaran Diampu</label>
                <div className="flex flex-wrap gap-2">
                  {subjects.map((s) => {
                    const activeItem = selectedSubjects.includes(s.name);
                    return (
                      <button
                        type="button"
                        key={s.id}
                        onClick={() => toggleItem(selectedSubjects, setSelectedSubjects, s.name)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                          activeItem
                            ? 'bg-blue-700 text-white border-blue-700'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        {s.name}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Kelas Binaan / Ampuan</label>
                <div className="flex flex-wrap gap-2">
                  {classes.map((c) => {
                    const activeItem = selectedClasses.includes(c.name);
                    return (
                      <button
                        type="button"
                        key={c.id}
                        onClick={() => toggleItem(selectedClasses, setSelectedClasses, c.name)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                          activeItem
                            ? 'bg-blue-700 text-white border-blue-700'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        {c.name}
                      </button>
                    );
                  })}
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="rounded border-slate-300 text-blue-700" />
                Akun aktif
              </label>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer">
                  Batal
                </button>
                <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer">
                  {saving ? 'Menyimpan...' : 'Simpan Akun'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
