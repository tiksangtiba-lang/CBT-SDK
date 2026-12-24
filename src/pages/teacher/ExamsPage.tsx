import React, { useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Eye,
  X,
  KeyRound,
  RefreshCw,
  CheckSquare,
  Square,
} from 'lucide-react';
import type {
  Exam,
  ExamSecret,
  ExamStatus,
  AssessmentType,
  Subject,
  ClassRoom,
  Question,
  SchoolProfile,
  AppSession,
  Semester,
} from '../../types/cbt';
import { EXAM_STATUS_LABELS, QUESTION_TYPE_LABELS } from '../../types/cbt';
import {
  saveExamWithSnapshot,
  removeExam,
  listExamItems,
} from '../../services/dbService';
import { generateTokenCode } from '../../lib/crypto';
import { formatExamDate, formatExamTime, toDateInputValue } from '../../utils/dateFormat';
import { useToast } from '../../components/Toast';

interface ExamsPageProps {
  session: AppSession;
  school: SchoolProfile;
  exams: Exam[];
  examSecrets: Record<string, ExamSecret>;
  subjects: Subject[];
  classes: ClassRoom[];
  questions: Question[];
  onRefresh: () => Promise<void>;
}

const ASSESSMENT_TYPES: AssessmentType[] = [
  'Sumatif Harian',
  'Sumatif Tengah Semester',
  'Sumatif Akhir Semester',
  'Sumatif Akhir Tahun',
  'Penilaian Lainnya',
];

export function ExamsPage({
  session,
  school,
  exams,
  examSecrets,
  subjects,
  classes,
  questions,
  onRefresh,
}: ExamsPageProps) {
  const { notify, confirm } = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Exam | null>(null);
  const [previewExam, setPreviewExam] = useState<{ exam: Exam; count: number; token: string } | null>(null);
  const [saving, setSaving] = useState(false);

  // Form
  const [title, setTitle] = useState('');
  const [assessmentType, setAssessmentType] = useState<AssessmentType>('Sumatif Tengah Semester');
  const [subjectId, setSubjectId] = useState('');
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>([]);
  const [semester, setSemester] = useState<Semester>(school.semester);
  const [examDate, setExamDate] = useState(new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState('08:00');
  const [endTime, setEndTime] = useState('10:00');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [kkm, setKkm] = useState(75);
  const [tokenCode, setTokenCode] = useState(generateTokenCode(6));
  const [tokenRequired, setTokenRequired] = useState(true);
  const [instructions, setInstructions] = useState(
    'Berdoalah sebelum mengerjakan. Bacalah setiap soal dengan teliti dan periksa kembali jawaban sebelum selesai.'
  );
  const [status, setStatus] = useState<ExamStatus>('aktif');
  const [shuffleQuestions, setShuffleQuestions] = useState(false);
  const [shuffleOptions, setShuffleOptions] = useState(false);
  const [showScoreImmediately, setShowScoreImmediately] = useState(true);
  const [showExplanation, setShowExplanation] = useState(false);
  const [maxAttempts, setMaxAttempts] = useState(1);
  const [selectedQIds, setSelectedQIds] = useState<string[]>([]);
  const [showAllSubjectsInPicker, setShowAllSubjectsInPicker] = useState(false);

  const publishedQuestionsForSubject = questions.filter(
    (q) =>
      q.status === 'published' &&
      (showAllSubjectsInPicker || !subjectId || q.subjectId === subjectId)
  );

  const openAdd = () => {
    setEditing(null);
    const defaultSbj = subjects[0]?.id || '';
    setTitle('');
    setAssessmentType('Sumatif Tengah Semester');
    setSubjectId(defaultSbj);
    setSelectedClassIds(classes[0] ? [classes[0].id] : []);
    setSemester(school.semester);
    setExamDate(new Date().toISOString().slice(0, 10));
    setStartTime('08:00');
    setEndTime('10:00');
    setDurationMinutes(60);
    setKkm(75);
    setTokenCode(generateTokenCode(6));
    setTokenRequired(true);
    setInstructions(
      'Berdoalah sebelum mengerjakan. Bacalah setiap soal dengan teliti dan periksa kembali jawaban sebelum selesai.'
    );
    setStatus('terjadwal');
    setShuffleQuestions(false);
    setShuffleOptions(false);
    setShowScoreImmediately(true);
    setShowExplanation(false);
    setMaxAttempts(1);
    setSelectedQIds([]);
    setModalOpen(true);
  };

  const openEdit = async (ex: Exam) => {
    setEditing(ex);
    setTitle(ex.title);
    setAssessmentType(ex.assessmentType);
    setSubjectId(ex.subjectId);
    setSelectedClassIds(ex.classIds || []);
    setSemester(ex.semester);
    setExamDate(toDateInputValue(ex.examDate));
    setStartTime(formatExamTime(ex.startTime, '08:00'));
    setEndTime(formatExamTime(ex.endTime, '10:00'));
    setDurationMinutes(ex.durationMinutes);
    setKkm(ex.kkm);
    setTokenCode(examSecrets[ex.id]?.tokenCode || generateTokenCode(6));
    setTokenRequired(Boolean(ex.tokenRequired));
    setInstructions(ex.instructions || '');
    setStatus(ex.status);
    setShuffleQuestions(Boolean(ex.shuffleQuestions));
    setShuffleOptions(Boolean(ex.shuffleOptions));
    setShowScoreImmediately(Boolean(ex.showScoreImmediately));
    setShowExplanation(Boolean(ex.showExplanation));
    setMaxAttempts(ex.maxAttempts || 1);
    try {
      const items = await listExamItems(ex.id);
      setSelectedQIds(items.map((i) => i.questionId));
    } catch {
      setSelectedQIds([]);
    }
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !subjectId || selectedClassIds.length === 0) {
      notify('Nama ujian, mata pelajaran, dan minimal 1 kelas wajib dipilih.', 'error');
      return;
    }
    const chosenQuestions = questions.filter((q) => selectedQIds.includes(q.id));
    if (status === 'aktif' && chosenQuestions.length === 0) {
      notify('Pilih minimal 1 soal sebelum mengaktifkan paket ujian.', 'error');
      return;
    }
    const sbj = subjects.find((s) => s.id === subjectId);
    if (!sbj) return;

    setSaving(true);
    try {
      await saveExamWithSnapshot(
        {
          id: editing?.id,
          createdByUid: editing?.createdByUid,
          createdByName: editing?.createdByName || session.displayName,
          title: title.trim(),
          assessmentType,
          subjectId: sbj.id,
          subjectName: sbj.name,
          classIds: selectedClassIds,
          classNames: classes
            .filter((c) => selectedClassIds.includes(c.id))
            .map((c) => c.name),
          semester,
          academicYear: school.academicYear,
          examDate,
          startTime,
          endTime,
          durationMinutes: Number(durationMinutes) || 60,
          questionCount: chosenQuestions.length,
          kkm: Number(kkm) || 75,
          instructions: instructions.trim(),
          status,
          shuffleQuestions,
          shuffleOptions,
          showScoreImmediately,
          showExplanation,
          maxAttempts: Number(maxAttempts) || 1,
          tokenRequired,
        },
        tokenCode.trim().toUpperCase(),
        chosenQuestions.map((q) => q.id)
      );
      notify('Paket ujian dan snapshot soal berhasil disimpan.', 'success');
      setModalOpen(false);
      await onRefresh();
    } catch {
      notify('Gagal menyimpan paket ujian.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (ex: Exam) => {
    const ok = await confirm({
      title: 'Hapus Paket Ujian',
      message: `Hapus paket ujian "${ex.title}" beserta snapshot soalnya?`,
      confirmLabel: 'Hapus',
      danger: true,
    });
    if (!ok) return;
    try {
      await removeExam(ex.id);
      notify('Paket ujian berhasil dihapus.', 'success');
      await onRefresh();
    } catch {
      notify('Gagal menghapus paket ujian.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Paket Ujian</h1>
          <p className="text-sm text-slate-600 mt-1">
            Saat ujian disimpan, soal dikunci sebagai snapshot agar aman bila bank soal berubah.
          </p>
        </div>
        <button
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Buat Paket Ujian
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {exams.length > 0 ? (
          exams.map((ex) => {
            const token = examSecrets[ex.id]?.tokenCode || '-';
            return (
              <div key={ex.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-display font-semibold text-base text-slate-900 leading-snug">
                      {ex.title}
                    </h2>
                    <span
                      className={`text-xs font-semibold shrink-0 ${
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
                  <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                    <span>{ex.assessmentType}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-blue-700">{ex.subjectName}</span>
                    <span aria-hidden="true">·</span>
                    <span>Kelas {(ex.classNames || []).join(', ') || '-'}</span>
                  </div>
                  <div className="text-xs text-slate-600 font-mono tabular-nums flex flex-wrap gap-3 pt-1">
                    <span>Tanggal: {formatExamDate(ex.examDate)}</span>
                    <span>{formatExamTime(ex.startTime)}–{formatExamTime(ex.endTime, '10:00')}</span>
                    <span>{ex.durationMinutes} mnt</span>
                    <span className={ex.questionCount === 0 ? 'text-amber-700 font-semibold' : ''}>
                      {ex.questionCount} soal
                    </span>
                    <span>KKM {ex.kkm}</span>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs text-slate-700">
                    <KeyRound className="w-3.5 h-3.5 text-amber-700" />
                    <span>Token:</span>
                    <span className="font-mono font-semibold text-slate-900 tracking-wider">
                      {ex.tokenRequired ? token : 'Tanpa Token'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setPreviewExam({ exam: ex, count: ex.questionCount, token })}
                      className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                      title="Preview paket ujian"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => openEdit(ex)}
                      className="p-2 text-blue-700 hover:bg-blue-50 rounded-lg cursor-pointer"
                      title="Edit paket ujian"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(ex)}
                      className="p-2 text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                      title="Hapus paket ujian"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-500">
            Belum ada paket ujian. Klik &quot;Buat Paket Ujian&quot; untuk memulai.
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-3xl w-full max-h-[92vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
              <h2 className="font-display text-base font-semibold text-slate-900">
                {editing ? 'Edit Paket Ujian' : 'Buat Paket Ujian Baru'}
              </h2>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nama Ujian *</label>
                  <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Contoh: Sumatif Tengah Semester Matematika Kelas 5" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Jenis Penilaian</label>
                  <select value={assessmentType} onChange={(e) => setAssessmentType(e.target.value as AssessmentType)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                    {ASSESSMENT_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Mata Pelajaran *</label>
                  <select required value={subjectId} onChange={(e) => { setSubjectId(e.target.value); setSelectedQIds([]); }} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Kelas Peserta *</label>
                <div className="flex flex-wrap gap-2">
                  {classes.map((c) => {
                    const active = selectedClassIds.includes(c.id);
                    return (
                      <button
                        type="button"
                        key={c.id}
                        onClick={() =>
                          setSelectedClassIds((prev) =>
                            prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id]
                          )
                        }
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                          active
                            ? 'bg-blue-700 text-white border-blue-700'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        Kelas {c.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal</label>
                  <input type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} className="w-full px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Mulai</label>
                  <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="w-full px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Berakhir</label>
                  <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className="w-full px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Durasi (mnt)</label>
                  <input type="number" min={5} max={300} value={durationMinutes} onChange={(e) => setDurationMinutes(Number(e.target.value))} className="w-full px-2.5 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">KKM</label>
                  <input type="number" min={0} max={100} value={kkm} onChange={(e) => setKkm(Number(e.target.value))} className="w-full px-2.5 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Token Ujian</label>
                  <div className="flex gap-1.5">
                    <input value={tokenCode} onChange={(e) => setTokenCode(e.target.value.toUpperCase())} className="flex-1 px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-lg" />
                    <button type="button" onClick={() => setTokenCode(generateTokenCode(6))} className="p-2 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer" title="Acak token">
                      <RefreshCw className="w-4 h-4 text-slate-600" />
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Kesempatan Ujian</label>
                  <input type="number" min={1} max={5} value={maxAttempts} onChange={(e) => setMaxAttempts(Number(e.target.value))} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status Ujian</label>
                  <select value={status} onChange={(e) => setStatus(e.target.value as ExamStatus)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                    <option value="draft">Draft</option>
                    <option value="terjadwal">Terjadwal</option>
                    <option value="aktif">Aktif (Dibuka)</option>
                    <option value="selesai">Selesai</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs text-slate-700">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={tokenRequired} onChange={(e) => setTokenRequired(e.target.checked)} />
                  Wajibkan token
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={shuffleQuestions} onChange={(e) => setShuffleQuestions(e.target.checked)} />
                  Acak urutan soal
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={shuffleOptions} onChange={(e) => setShuffleOptions(e.target.checked)} />
                  Acak pilihan jawaban
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={showScoreImmediately} onChange={(e) => setShowScoreImmediately(e.target.checked)} />
                  Tampilkan nilai langsung
                </label>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tata Tertib / Instruksi</label>
                <textarea rows={2} value={instructions} onChange={(e) => setInstructions(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              </div>

              {/* Pick questions from bank */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold text-slate-800">
                      Pilih Soal dari Bank Soal ({selectedQIds.length} dipilih)
                    </span>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showAllSubjectsInPicker}
                        onChange={(e) => setShowAllSubjectsInPicker(e.target.checked)}
                      />
                      Tampilkan semua mapel
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedQIds(
                        selectedQIds.length === publishedQuestionsForSubject.length &&
                          publishedQuestionsForSubject.length > 0
                          ? []
                          : publishedQuestionsForSubject.map((q) => q.id)
                      )
                    }
                    className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                  >
                    {selectedQIds.length === publishedQuestionsForSubject.length &&
                    publishedQuestionsForSubject.length > 0
                      ? 'Batal Pilih Semua'
                      : 'Pilih Semua'}
                  </button>
                </div>
                <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
                  {publishedQuestionsForSubject.length > 0 ? (
                    publishedQuestionsForSubject.map((q) => {
                      const checked = selectedQIds.includes(q.id);
                      return (
                        <button
                          type="button"
                          key={q.id}
                          onClick={() =>
                            setSelectedQIds((prev) =>
                              prev.includes(q.id) ? prev.filter((x) => x !== q.id) : [...prev, q.id]
                            )
                          }
                          className={`w-full px-4 py-2.5 flex items-start gap-3 text-left transition-colors cursor-pointer ${
                            checked ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                          }`}
                        >
                          {checked ? (
                            <CheckSquare className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="text-xs text-slate-800 line-clamp-1">{q.prompt}</div>
                            <div className="text-[11px] text-slate-500">
                              {q.subjectName} · Kelas {q.classLevel} · {QUESTION_TYPE_LABELS[q.type]} · Bobot {q.weight}
                            </div>
                          </div>
                        </button>
                      );
                    })
                  ) : (
                    <div className="p-6 text-center text-xs text-slate-500 space-y-2">
                      <div>Belum ada soal terpublikasi untuk mata pelajaran ini.</div>
                      {questions.some((q) => q.status === 'published') && (
                        <button
                          type="button"
                          onClick={() => setShowAllSubjectsInPicker(true)}
                          className="text-blue-700 font-medium hover:underline cursor-pointer"
                        >
                          Tampilkan soal dari semua mata pelajaran
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer">
                  Batal
                </button>
                <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer">
                  {saving ? 'Menyimpan...' : 'Simpan Paket Ujian'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {previewExam && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-semibold text-base text-slate-900">Ringkasan Paket Ujian</h2>
              <button onClick={() => setPreviewExam(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2 text-sm text-slate-700">
              <div className="font-semibold text-slate-900">{previewExam.exam.title}</div>
              <div>Mata Pelajaran: {previewExam.exam.subjectName}</div>
              <div>Jenis: {previewExam.exam.assessmentType}</div>
              <div>Kelas: {(previewExam.exam.classNames || []).join(', ')}</div>
              <div>Durasi: {previewExam.exam.durationMinutes} menit · KKM: {previewExam.exam.kkm}</div>
              <div>Jumlah Soal Snapshot: {previewExam.count}</div>
              <div>Token: <span className="font-mono font-semibold">{previewExam.exam.tokenRequired ? previewExam.token : 'Tidak wajib'}</span></div>
              <div className="pt-2 text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200">
                {previewExam.exam.instructions}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
