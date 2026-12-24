import React, { useMemo, useState } from 'react';
import {
  Users,
  GraduationCap,
  School,
  BookOpen,
  FileText,
  ClipboardList,
  Activity,
  CheckCircle2,
  Database,
  ArrowRight,
  CalendarClock,
  Loader2,
  Plus,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import type {
  ClassRoom,
  Subject,
  Teacher,
  Student,
  Question,
  Exam,
  ExamAttempt,
  ExamResult,
  AppSession,
} from '../../types/cbt';
import { EXAM_STATUS_LABELS, ATTEMPT_STATUS_LABELS } from '../../types/cbt';
import type { NavKey } from '../../layouts/DashboardLayout';

interface AdminDashboardProps {
  session: AppSession;
  students: Student[];
  teachers: Teacher[];
  classes: ClassRoom[];
  subjects: Subject[];
  questions: Question[];
  exams: Exam[];
  attempts: ExamAttempt[];
  results: ExamResult[];
  demoSeeded: boolean;
  onSeedDemo: () => Promise<void>;
  onNavigate: (key: NavKey) => void;
}

export function AdminDashboard({
  session,
  students,
  teachers,
  classes,
  subjects,
  questions,
  exams,
  attempts,
  results,
  demoSeeded,
  onSeedDemo,
  onNavigate,
}: AdminDashboardProps) {
  const [seeding, setSeeding] = useState(false);

  const activeExams = exams.filter((e) => e.status === 'aktif');
  const ongoingAttempts = attempts.filter((a) => a.status === 'berlangsung');
  const completedAttempts = attempts.filter(
    (a) => a.status === 'selesai' || a.status === 'waktu_habis'
  );
  const upcomingExams = exams.filter((e) => e.status === 'terjadwal').slice(0, 4);

  const stats = [
    { label: 'Total Siswa', value: students.length, icon: Users, tone: 'text-blue-700 bg-blue-50' },
    { label: 'Total Guru', value: teachers.length, icon: GraduationCap, tone: 'text-sky-700 bg-sky-50' },
    { label: 'Jumlah Kelas', value: classes.length, icon: School, tone: 'text-indigo-700 bg-indigo-50' },
    { label: 'Mata Pelajaran', value: subjects.length, icon: BookOpen, tone: 'text-slate-700 bg-slate-100' },
    { label: 'Bank Soal', value: questions.length, icon: FileText, tone: 'text-blue-700 bg-blue-50' },
    { label: 'Ujian Aktif', value: activeExams.length, icon: ClipboardList, tone: 'text-emerald-700 bg-emerald-50' },
    { label: 'Sedang Mengerjakan', value: ongoingAttempts.length, icon: Activity, tone: 'text-amber-700 bg-amber-50' },
    { label: 'Telah Selesai', value: completedAttempts.length, icon: CheckCircle2, tone: 'text-emerald-700 bg-emerald-50' },
  ];

  // Score chart per subject
  const scoreChartData = useMemo(() => {
    const grouped: Record<string, { subject: string; total: number; count: number }> = {};
    results.forEach((r) => {
      const key = r.subjectName || 'Lainnya';
      if (!grouped[key]) grouped[key] = { subject: key, total: 0, count: 0 };
      grouped[key].total += r.finalScore;
      grouped[key].count += 1;
    });
    return Object.values(grouped).map((g) => ({
      name: g.subject.length > 14 ? `${g.subject.slice(0, 12)}…` : g.subject,
      rataRata: Number((g.total / g.count).toFixed(1)),
    }));
  }, [results]);

  // Attendance distribution chart
  const attendanceData = useMemo(() => {
    const activeCount = ongoingAttempts.length;
    const doneCount = completedAttempts.length;
    const notStarted = Math.max(0, students.length - activeCount - doneCount);
    return [
      { name: 'Selesai', value: doneCount, color: '#15803D' },
      { name: 'Mengerjakan', value: activeCount, color: '#D97706' },
      { name: 'Belum Mulai', value: notStarted, color: '#CBD5E1' },
    ].filter((d) => d.value > 0);
  }, [ongoingAttempts.length, completedAttempts.length, students.length]);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onSeedDemo();
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Selamat Datang, {session.displayName}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Ringkasan pelaksanaan penilaian sumatif dan aktivitas peserta hari ini.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {session.role === 'admin' && !demoSeeded && students.length === 0 && (
            <button
              onClick={handleSeed}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              {seeding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
              Muat Data Demo Sekolah
            </button>
          )}
          <button
            onClick={() => onNavigate('exams')}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Buat Paket Ujian
          </button>
        </div>
      </div>

      {/* Empty state prompt for demo data */}
      {session.role === 'admin' && students.length === 0 && questions.length === 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-blue-950">
              Database sekolah belum memiliki data contoh
            </h2>
            <p className="text-xs text-blue-900 max-w-2xl leading-relaxed">
              Klik tombol <strong>Muat Data Demo Sekolah</strong> untuk menambahkan 1 profil
              sekolah, 6 kelas (1A–6A), 6 mata pelajaran, 3 akun guru, 30 siswa, 30 soal lengkap
              6 jenis, dan 3 paket ujian siap diuji.
            </p>
          </div>
          <button
            onClick={handleSeed}
            disabled={seeding}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors shrink-0 cursor-pointer"
          >
            {seeding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
            Muat Sekarang
          </button>
        </div>
      )}

      {/* 8 KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map((st) => {
          const Icon = st.icon;
          return (
            <div
              key={st.label}
              className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-xs font-medium text-slate-500 truncate">{st.label}</div>
                <div className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-slate-900 mt-1">
                  {st.value}
                </div>
              </div>
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${st.tone}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Rata-Rata Hasil Ujian per Mata Pelajaran
              </h2>
              <p className="text-xs text-slate-500">Berdasarkan {results.length} hasil nilai tersimpan</p>
            </div>
          </div>
          {scoreChartData.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={scoreChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#475569' }} />
                  <Tooltip
                    formatter={(val) => [`${val}`, 'Rata-rata']}
                    contentStyle={{
                      borderRadius: 8,
                      borderColor: '#E2E8F0',
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="rataRata" fill="#1D4ED8" radius={[6, 6, 0, 0]} maxBarSize={56} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-center text-sm text-slate-500 bg-slate-50 rounded-lg border border-dashed border-slate-200">
              Belum ada nilai ujian untuk ditampilkan pada grafik.
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Kehadiran Peserta Ujian
            </h2>
            <p className="text-xs text-slate-500">Status partisipasi dari total siswa terdaftar</p>
          </div>
          {attendanceData.length > 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center">
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={attendanceData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={80}
                      paddingAngle={2}
                    >
                      {attendanceData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-slate-700 mt-2">
                {attendanceData.map((d) => (
                  <div key={d.name} className="flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-sm inline-block"
                      style={{ backgroundColor: d.color }}
                    />
                    <span>{d.name}:</span>
                    <span className="font-mono tabular-nums font-semibold">{d.value}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-500 bg-slate-50 rounded-lg border border-dashed border-slate-200 p-6">
              Belum ada data kehadiran siswa.
            </div>
          )}
        </div>
      </div>

      {/* Lists row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Exams */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Daftar Ujian Terbaru
            </h2>
            <button
              onClick={() => onNavigate('exams')}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 cursor-pointer"
            >
              Kelola semua <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {exams.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {exams.slice(0, 5).map((ex) => (
                <div key={ex.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 truncate">{ex.title}</div>
                    <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                      <span>{ex.subjectName}</span>
                      <span aria-hidden="true">·</span>
                      <span>Kelas {(ex.classNames || []).join(', ') || '-'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{ex.questionCount} soal</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{ex.durationMinutes} menit</span>
                    </div>
                  </div>
                  <span
                    className={`text-xs font-medium shrink-0 ${
                      ex.status === 'aktif'
                        ? 'text-emerald-700'
                        : ex.status === 'terjadwal'
                          ? 'text-amber-700'
                          : 'text-slate-600'
                    }`}
                  >
                    {EXAM_STATUS_LABELS[ex.status]}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-10 text-center text-sm text-slate-500">
              Belum ada paket ujian yang dibuat.
            </div>
          )}
        </div>

        {/* Upcoming & Recent Activity */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <CalendarClock className="w-4 h-4 text-blue-700" />
              <h2 className="font-display text-base font-semibold text-slate-900">
                Jadwal Ujian Mendatang
              </h2>
            </div>
            {upcomingExams.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {upcomingExams.map((ex) => (
                  <div key={ex.id} className="py-2.5">
                    <div className="text-sm font-medium text-slate-900">{ex.title}</div>
                    <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                      {ex.examDate || '-'} · {ex.startTime || '08:00'}–{ex.endTime || '10:00'} WIB
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500 py-3">Belum ada ujian terjadwal.</p>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="font-display text-base font-semibold text-slate-900 mb-3">
              Aktivitas Peserta Terbaru
            </h2>
            {attempts.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {attempts.slice(0, 4).map((att) => (
                  <div key={att.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate">
                        {att.studentName}
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        Kelas {att.className || '-'} · {att.answeredCount ?? 0}/{att.totalQuestions} terjawab
                      </div>
                    </div>
                    <span
                      className={`text-xs font-medium shrink-0 ${
                        att.status === 'selesai'
                          ? 'text-emerald-700'
                          : att.status === 'berlangsung'
                            ? 'text-blue-700'
                            : 'text-amber-700'
                      }`}
                    >
                      {ATTEMPT_STATUS_LABELS[att.status]}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500 py-3">Belum ada aktivitas pengerjaan.</p>
            )}
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h2 className="font-display text-sm font-semibold text-slate-900 mb-3">Akses Cepat</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Kelola Data Siswa', nav: 'students' as NavKey, show: session.role === 'admin' },
            { label: 'Tambah Bank Soal', nav: 'questions' as NavKey, show: true },
            { label: 'Monitoring Ujian', nav: 'monitoring' as NavKey, show: true },
            { label: 'Lihat & Unduh Nilai', nav: 'results' as NavKey, show: true },
          ]
            .filter((x) => x.show)
            .map((a) => (
              <button
                key={a.label}
                onClick={() => onNavigate(a.nav)}
                className="flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-800 bg-slate-50 hover:bg-blue-50 hover:text-blue-800 border border-slate-200 hover:border-blue-200 rounded-lg transition-colors cursor-pointer"
              >
                <span className="truncate">{a.label}</span>
                <ArrowRight className="w-4 h-4 shrink-0 ml-2" />
              </button>
            ))}
        </div>
      </div>
    </div>
  );
}
