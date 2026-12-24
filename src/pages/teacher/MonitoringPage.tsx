import React, { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search, RotateCcw, Clock } from 'lucide-react';
import type { Exam, ClassRoom, ExamAttempt, Student, AppSession } from '../../types/cbt';
import { ATTEMPT_STATUS_LABELS } from '../../types/cbt';
import {
  listExamAttempts,
  addExtraTimeToAttempt,
  resetExamAttempt,
} from '../../services/dbService';
import { useToast } from '../../components/Toast';

interface MonitoringPageProps {
  session: AppSession;
  exams: Exam[];
  classes: ClassRoom[];
  students: Student[];
}

function formatRemaining(endsAt: string, status: ExamAttempt['status'], nowMs: number): string {
  if (status !== 'berlangsung') return '-';
  const diffSec = Math.floor((new Date(endsAt).getTime() - nowMs) / 1000);
  if (diffSec <= 0) return '00:00';
  const m = Math.floor(diffSec / 60);
  const s = diffSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function MonitoringPage({ session, exams, classes, students }: MonitoringPageProps) {
  const { notify, confirm } = useToast();
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [examFilter, setExamFilter] = useState<string>('all');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [nowMs, setNowMs] = useState(Date.now());
  const [refreshTick, setRefreshTick] = useState(0);
  const [loadingList, setLoadingList] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (document.hidden && refreshTick === 0) return;
      setLoadingList(true);
      try {
        const list = await listExamAttempts(examFilter === 'all' ? undefined : examFilter);
        if (active) setAttempts(list);
      } catch {
        // biarkan data sebelumnya tetap tampil jika koneksi tersendat
      } finally {
        if (active) setLoadingList(false);
      }
    };
    load();
    const pollId = setInterval(() => {
      if (!document.hidden) load();
    }, 10000);
    return () => {
      active = false;
      clearInterval(pollId);
    };
  }, [examFilter, refreshTick]);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return attempts.filter((a) => {
      const mClass = classFilter === 'all' || a.classId === classFilter;
      const mQ =
        !q ||
        a.studentName.toLowerCase().includes(q) ||
        (a.studentNis || '').toLowerCase().includes(q);
      return mClass && mQ;
    });
  }, [attempts, classFilter, search]);

  const countByStatus = useMemo(() => {
    let active = 0;
    let done = 0;
    let timeout = 0;
    filtered.forEach((a) => {
      if (a.status === 'berlangsung') active++;
      else if (a.status === 'selesai') done++;
      else if (a.status === 'waktu_habis') timeout++;
    });
    return { active, done, timeout, notStarted: Math.max(0, students.length - active - done - timeout) };
  }, [filtered, students.length]);

  const handleAddTime = async (att: ExamAttempt, minutes: number) => {
    try {
      await addExtraTimeToAttempt(att, minutes);
      notify(`Berhasil menambah ${minutes} menit untuk ${att.studentName}.`, 'success');
      setRefreshTick((t) => t + 1);
    } catch {
      notify('Gagal menambah waktu ujian.', 'error');
    }
  };

  const handleReset = async (att: ExamAttempt) => {
    const ok = await confirm({
      title: 'Reset Sesi Ujian Siswa',
      message: `Reset ujian "${att.studentName}"? Siswa dapat memulai ulang sesi ujian dari awal. Tindakan ini tercatat pada log audit.`,
      confirmLabel: 'Reset Ujian',
      danger: true,
    });
    if (!ok) return;
    try {
      await resetExamAttempt(att);
      notify(`Sesi ujian ${att.studentName} berhasil direset.`, 'success');
      setRefreshTick((t) => t + 1);
    } catch {
      notify('Gagal mereset ujian.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Monitoring Ujian</h1>
          <p className="text-sm text-slate-600 mt-1">
            Pembaruan otomatis setiap 10 detik dari Google Spreadsheet · Pantau progress dan sisa waktu peserta.
          </p>
        </div>
        <button
          onClick={() => setRefreshTick((t) => t + 1)}
          disabled={loadingList}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg cursor-pointer self-start sm:self-auto disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 ${loadingList ? 'animate-spin' : ''}`} />
          Refresh Data
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Sedang Mengerjakan</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-blue-700 mt-1">
            {countByStatus.active}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Sudah Selesai</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-emerald-700 mt-1">
            {countByStatus.done}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Waktu Habis</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-red-700 mt-1">
            {countByStatus.timeout}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Belum Mulai</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-slate-700 mt-1">
            {countByStatus.notStarted}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama atau NIS siswa..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none"
          />
        </div>
        <select value={examFilter} onChange={(e) => setExamFilter(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
          <option value="all">Semua Paket Ujian</option>
          {exams.map((ex) => (
            <option key={ex.id} value={ex.id}>{ex.title}</option>
          ))}
        </select>
        <select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
          <option value="all">Semua Kelas</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>Kelas {c.name}</option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="py-3 px-4">Peserta</th>
                <th className="py-3 px-4">Kelas</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Sisa Waktu</th>
                <th className="py-3 px-4">Progress</th>
                <th className="py-3 px-4">Aktivitas Terakhir</th>
                <th className="py-3 px-4 text-right">Aksi Pengawas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length > 0 ? (
                filtered.map((att) => {
                  const pct = att.totalQuestions > 0 ? Math.round(((att.answeredCount || 0) / att.totalQuestions) * 100) : 0;
                  const inactiveMs = att.lastActivityAt ? nowMs - new Date(att.lastActivityAt).getTime() : 0;
                  const isIdle = att.status === 'berlangsung' && inactiveMs > 5 * 60 * 1000;
                  return (
                    <tr key={att.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{att.studentName}</div>
                        <div className="text-xs text-slate-500 font-mono">
                          {att.studentNis || '-'} · {att.examTitle || att.examId}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-700 font-medium">{att.className || '-'}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`text-xs font-semibold ${
                            att.status === 'selesai'
                              ? 'text-emerald-700'
                              : att.status === 'waktu_habis'
                                ? 'text-red-700'
                                : isIdle
                                  ? 'text-amber-700'
                                  : att.status === 'berlangsung'
                                    ? 'text-blue-700'
                                    : 'text-slate-500'
                          }`}
                        >
                          {isIdle ? 'Tidak Aktif' : ATTEMPT_STATUS_LABELS[att.status]}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-800">
                        {formatRemaining(att.endsAt, att.status, nowMs)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <div className="w-20 h-2 bg-slate-200 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-blue-700 transition-all"
                              style={{ width: `${Math.min(100, pct)}%` }}
                            />
                          </div>
                          <span className="text-xs font-mono tabular-nums text-slate-600">
                            {att.answeredCount || 0}/{att.totalQuestions} ({pct}%)
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs font-mono text-slate-500 whitespace-nowrap">
                        {att.lastActivityAt
                          ? new Date(att.lastActivityAt).toLocaleTimeString('id-ID')
                          : '-'}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          {att.status === 'berlangsung' && (
                            <button
                              onClick={() => handleAddTime(att, 10)}
                              title="Tambah waktu 10 menit"
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md cursor-pointer"
                            >
                              <Clock className="w-3.5 h-3.5" /> +10m
                            </button>
                          )}
                          <button
                            onClick={() => handleReset(att)}
                            title="Reset ujian siswa"
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-md cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> Reset
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-sm text-slate-500">
                    Belum ada peserta ujian untuk filter yang dipilih.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
