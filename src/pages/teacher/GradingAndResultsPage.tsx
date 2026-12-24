import React, { useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  FileDown,
  Printer,
  CheckCircle2,
  ClipboardCheck,
  BarChart3,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import type {
  Exam,
  ExamResult,
  ExamAttempt,
  ExamItem,
  StudentAnswer,
  ClassRoom,
  Subject,
  SchoolProfile,
  AppSession,
} from '../../types/cbt';
import {
  getEssayGradingData,
  saveManualEssayScore,
  togglePublishResult,
} from '../../services/dbService';
import { exportResultsExcel, exportResultsPdf } from '../../utils/exportUtils';
import { useToast } from '../../components/Toast';

interface GradingAndResultsPageProps {
  session: AppSession;
  school: SchoolProfile;
  exams: Exam[];
  results: ExamResult[];
  attempts: ExamAttempt[];
  classes: ClassRoom[];
  subjects: Subject[];
  onRefresh: () => Promise<void>;
}

export function GradingAndResultsPage({
  session,
  school,
  exams,
  results,
  attempts,
  classes,
  subjects,
  onRefresh,
}: GradingAndResultsPageProps) {
  const { notify } = useToast();
  const [tab, setTab] = useState<'hasil' | 'koreksi'>('hasil');
  const [examFilter, setExamFilter] = useState('all');
  const [classFilter, setClassFilter] = useState('all');
  const [subjectFilter, setSubjectFilter] = useState('all');

  // Essay grading state
  const [gradingTarget, setGradingTarget] = useState<{
    attempt: ExamAttempt;
    exam: Exam;
    items: ExamItem[];
    answers: Record<string, StudentAnswer>;
  } | null>(null);
  const [manualDrafts, setManualDrafts] = useState<Record<string, { score: number; feedback: string }>>({});
  const [loadingEssay, setLoadingEssay] = useState(false);

  const filteredResults = useMemo(() => {
    return results.filter((r) => {
      const mExam = examFilter === 'all' || r.examId === examFilter;
      const mClass = classFilter === 'all' || r.classId === classFilter;
      const mSbj = subjectFilter === 'all' || r.subjectId === subjectFilter;
      return mExam && mClass && mSbj;
    });
  }, [results, examFilter, classFilter, subjectFilter]);

  const stats = useMemo(() => {
    if (filteredResults.length === 0) {
      return { max: 0, min: 0, avg: 0, passed: 0, failed: 0, passRate: 0 };
    }
    const scores = filteredResults.map((r) => r.finalScore);
    const max = Math.max(...scores);
    const min = Math.min(...scores);
    const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
    const passed = filteredResults.filter((r) => r.isPassed && !r.essayPending).length;
    const failed = filteredResults.filter((r) => !r.isPassed && !r.essayPending).length;
    const passRate = (passed / filteredResults.length) * 100;
    return {
      max: Number(max.toFixed(1)),
      min: Number(min.toFixed(1)),
      avg: Number(avg.toFixed(1)),
      passed,
      failed,
      passRate: Number(passRate.toFixed(1)),
    };
  }, [filteredResults]);

  const distributionData = useMemo(() => {
    const buckets = [
      { range: '0–49', count: 0 },
      { range: '50–64', count: 0 },
      { range: '65–74', count: 0 },
      { range: '75–84', count: 0 },
      { range: '85–100', count: 0 },
    ];
    filteredResults.forEach((r) => {
      if (r.finalScore < 50) buckets[0].count++;
      else if (r.finalScore < 65) buckets[1].count++;
      else if (r.finalScore < 75) buckets[2].count++;
      else if (r.finalScore < 85) buckets[3].count++;
      else buckets[4].count++;
    });
    return buckets;
  }, [filteredResults]);

  const essayPendingResults = results.filter((r) => r.essayPending || exams.find((e) => e.id === r.examId)?.hasEssay);

  const openEssayGrading = async (res: ExamResult) => {
    const att = attempts.find((a) => a.id === res.attemptId);
    const ex = exams.find((e) => e.id === res.examId);
    if (!att || !ex) {
      notify('Data sesi ujian atau paket ujian tidak ditemukan.', 'error');
      return;
    }
    setLoadingEssay(true);
    try {
      const { items, answers } = await getEssayGradingData(ex.id, att.id);
      const drafts: Record<string, { score: number; feedback: string }> = {};
      items
        .filter((i) => i.type === 'uraian')
        .forEach((i) => {
          drafts[i.questionId] = {
            score: answers[i.questionId]?.manualScore ?? 0,
            feedback: answers[i.questionId]?.manualFeedback ?? '',
          };
        });
      setManualDrafts(drafts);
      setGradingTarget({ attempt: att, exam: ex, items, answers });
    } catch {
      notify('Gagal memuat jawaban uraian siswa.', 'error');
    } finally {
      setLoadingEssay(false);
    }
  };

  const handleSaveEssayGrade = async (questionId: string, maxWeight: number) => {
    if (!gradingTarget) return;
    const draft = manualDrafts[questionId];
    const safeScore = Math.max(0, Math.min(maxWeight, Number(draft?.score || 0)));
    try {
      await saveManualEssayScore(
        gradingTarget.attempt.id,
        questionId,
        safeScore,
        draft?.feedback || ''
      );
      notify('Nilai uraian berhasil disimpan dan nilai akhir diperbarui.', 'success');
      await onRefresh();
    } catch {
      notify('Gagal menyimpan nilai uraian.', 'error');
    }
  };

  const handlePdf = () => {
    const selectedExam = exams.find((e) => e.id === examFilter);
    const classLabel =
      classFilter === 'all'
        ? 'Semua Kelas'
        : `Kelas ${classes.find((c) => c.id === classFilter)?.name || '-'}`;
    exportResultsPdf(school, selectedExam, filteredResults, classLabel, session.displayName);
    notify('Laporan PDF berhasil diunduh.', 'success');
  };

  return (
    <div className="space-y-6 print-container">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Hasil Ujian, Koreksi Esai &amp; Analisis Nilai
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Rumus Nilai Akhir = (Total Skor Diperoleh ÷ Total Skor Maksimal) × 100
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => exportResultsExcel(filteredResults)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
            Ekspor Excel
          </button>
          <button
            onClick={handlePdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg cursor-pointer"
          >
            <FileDown className="w-4 h-4 text-red-700" />
            Laporan PDF
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Cetak
          </button>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="flex gap-1 p-1 bg-slate-200/70 rounded-xl w-fit no-print">
        <button
          onClick={() => setTab('hasil')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg cursor-pointer ${
            tab === 'hasil' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          Rekap &amp; Analisis Nilai
        </button>
        <button
          onClick={() => setTab('koreksi')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg cursor-pointer ${
            tab === 'koreksi' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ClipboardCheck className="w-4 h-4" />
          Koreksi Jawaban Uraian
        </button>
      </div>

      {tab === 'hasil' ? (
        <>
          {/* Filters */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 no-print">
            <select value={examFilter} onChange={(e) => setExamFilter(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
              <option value="all">Semua Paket Ujian</option>
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id}>{ex.title}</option>
              ))}
            </select>
            <select value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
              <option value="all">Semua Mata Pelajaran</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
              <option value="all">Semua Kelas</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>Kelas {c.name}</option>
              ))}
            </select>
          </div>

          {/* Summary KPI strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Nilai Tertinggi', val: stats.max, tone: 'text-emerald-700' },
              { label: 'Nilai Terendah', val: stats.min, tone: 'text-red-700' },
              { label: 'Rata-Rata', val: stats.avg, tone: 'text-blue-700' },
              { label: 'Siswa Tuntas', val: stats.passed, tone: 'text-emerald-700' },
              { label: 'Belum Tuntas', val: stats.failed, tone: 'text-amber-700' },
              { label: 'Ketuntasan', val: `${stats.passRate}%`, tone: 'text-slate-900' },
            ].map((k) => (
              <div key={k.label} className="bg-white border border-slate-200 rounded-xl p-4">
                <div className="text-xs text-slate-500">{k.label}</div>
                <div className={`font-mono tabular-nums text-2xl font-semibold mt-1 ${k.tone}`}>
                  {k.val}
                </div>
              </div>
            ))}
          </div>

          {/* Distribution chart */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="font-display text-base font-semibold text-slate-900 mb-3">
              Distribusi Nilai Siswa
            </h2>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={distributionData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="range" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Jumlah Siswa" fill="#1D4ED8" radius={[6, 6, 0, 0]} maxBarSize={56} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Results Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="py-3 px-4">Siswa</th>
                    <th className="py-3 px-4">Kelas</th>
                    <th className="py-3 px-4">Ujian</th>
                    <th className="py-3 px-4 text-right">B / S / K</th>
                    <th className="py-3 px-4 text-right">Nilai Akhir</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right no-print">Publikasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredResults.length > 0 ? (
                    filteredResults.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">{r.studentName}</div>
                          <div className="text-xs text-slate-500 font-mono">{r.studentNis || '-'}</div>
                        </td>
                        <td className="py-3 px-4 text-slate-700">{r.className || '-'}</td>
                        <td className="py-3 px-4">
                          <div className="text-slate-800 text-xs font-medium">{r.examTitle || '-'}</div>
                          <div className="text-[11px] text-slate-500">{r.subjectName || '-'}</div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-600">
                          {r.correctCount ?? 0} / {r.wrongCount ?? 0} / {r.unansweredCount ?? 0}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900">
                          {r.finalScore.toFixed(1)}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`text-xs font-semibold ${
                              r.essayPending
                                ? 'text-amber-700'
                                : r.isPassed
                                  ? 'text-emerald-700'
                                  : 'text-red-700'
                            }`}
                          >
                            {r.essayPending
                              ? 'Menunggu Esai'
                              : r.isPassed
                                ? 'Tuntas'
                                : 'Belum Tuntas'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right no-print">
                          <button
                            onClick={async () => {
                              await togglePublishResult(r.id, !r.published);
                              notify(
                                r.published ? 'Nilai disembunyikan dari siswa.' : 'Nilai dipublikasikan ke siswa.',
                                'success'
                              );
                              await onRefresh();
                            }}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                              r.published
                                ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                                : 'text-slate-600 bg-slate-100 hover:bg-slate-200'
                            }`}
                          >
                            {r.published ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                            {r.published ? 'Tampil' : 'Tertutup'}
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-sm text-slate-500">
                        Belum ada hasil ujian untuk filter yang dipilih.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden h-fit">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
              Daftar Peserta Ujian dengan Soal Uraian
            </div>
            <div className="divide-y divide-slate-100">
              {essayPendingResults.length > 0 ? (
                essayPendingResults.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => openEssayGrading(r)}
                    className={`w-full px-4 py-3.5 text-left hover:bg-blue-50/60 transition-colors cursor-pointer ${
                      gradingTarget?.attempt.id === r.attemptId ? 'bg-blue-50' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-sm text-slate-900">{r.studentName}</span>
                      <span className={`text-xs font-semibold ${r.essayPending ? 'text-amber-700' : 'text-emerald-700'}`}>
                        {r.essayPending ? 'Perlu Dinilai' : 'Final'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5 truncate">
                      Kelas {r.className} · {r.examTitle}
                    </div>
                  </button>
                ))
              ) : (
                <div className="p-8 text-center text-xs text-slate-500">
                  Tidak ada jawaban uraian yang perlu dikoreksi.
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
            {loadingEssay ? (
              <div className="py-12 text-center text-sm text-slate-500">Memuat jawaban siswa...</div>
            ) : gradingTarget ? (
              <div className="space-y-5">
                <div className="border-b border-slate-200 pb-3">
                  <h3 className="font-display font-semibold text-base text-slate-900">
                    {gradingTarget.attempt.studentName} · Kelas {gradingTarget.attempt.className}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">{gradingTarget.exam.title}</p>
                </div>
                {gradingTarget.items
                  .filter((i) => i.type === 'uraian')
                  .map((item, idx) => {
                    const ans = gradingTarget.answers[item.questionId];
                    const draft = manualDrafts[item.questionId] || { score: 0, feedback: '' };
                    return (
                      <div key={item.questionId} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                        <div className="text-xs font-semibold text-blue-700">
                          Uraian #{idx + 1} · Bobot Maksimal {item.weight}
                        </div>
                        <p className="text-sm text-slate-900">{item.prompt}</p>
                        <div className="p-3 rounded-lg bg-white border border-slate-200 text-sm text-slate-800 whitespace-pre-wrap">
                          {ans?.value || '(Siswa tidak menjawab)'}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                          <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1">
                              Skor (0–{item.weight})
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={item.weight}
                              value={draft.score}
                              onChange={(e) =>
                                setManualDrafts({
                                  ...manualDrafts,
                                  [item.questionId]: { ...draft, score: Number(e.target.value) },
                                })
                              }
                              className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block text-xs font-medium text-slate-700 mb-1">
                              Catatan Guru (Opsional)
                            </label>
                            <input
                              value={draft.feedback}
                              onChange={(e) =>
                                setManualDrafts({
                                  ...manualDrafts,
                                  [item.questionId]: { ...draft, feedback: e.target.value },
                                })
                              }
                              placeholder="Umpan balik singkat..."
                              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                            />
                          </div>
                          <button
                            onClick={() => handleSaveEssayGrade(item.questionId, item.weight)}
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            Simpan
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            ) : (
              <div className="py-16 text-center text-sm text-slate-500">
                Pilih salah satu peserta di sebelah kiri untuk menilai jawaban uraian.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
