import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Flag,
  CheckCircle2,
  Cloud,
  CloudOff,
  Loader2,
  LayoutGrid,
  X,
  Clock,
  AlertTriangle,
  Send,
} from 'lucide-react';
import type {
  SchoolProfile,
  Student,
  Exam,
  ExamItem,
  ExamAttempt,
  StudentAnswer,
} from '../../types/cbt';
import { QUESTION_TYPE_LABELS } from '../../types/cbt';
import { DEFAULT_SCHOOL_LOGO } from '../../lib/assets';
import { sanitizeUrl } from '../../lib/crypto';
import {
  saveStudentAnswer,
  submitAndGradeAttempt,
} from '../../services/dbService';
import { useToast } from '../../components/Toast';

interface ExamRunnerPageProps {
  school: SchoolProfile;
  student: Student;
  exam: Exam;
  attempt: ExamAttempt;
  items: ExamItem[];
  initialAnswers: Record<string, StudentAnswer>;
  onFinished: () => Promise<void>;
}

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

const QUEUE_KEY_PREFIX = 'cbt_unsynced_';

export function ExamRunnerPage({
  school,
  student,
  exam,
  attempt,
  items,
  initialAnswers,
  onFinished,
}: ExamRunnerPageProps) {
  const { notify, confirm } = useToast();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, { value: string; doubtful: boolean }>>({});
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedFlag] = useState(false);
  const autoSubmitted = useRef(false);
  const warned5Min = useRef(false);
  const warned1Min = useRef(false);

  // Sort items according to attempt's questionOrder if shuffled
  const orderedItems = React.useMemo(() => {
    if (!attempt.questionOrder || attempt.questionOrder.length === 0) return items;
    const map = new Map(items.map((i) => [i.questionId, i]));
    const ordered: ExamItem[] = [];
    attempt.questionOrder.forEach((qid) => {
      const it = map.get(qid);
      if (it) ordered.push(it);
    });
    return ordered.length === items.length ? ordered : items;
  }, [items, attempt.questionOrder]);

  const queueKey = `${QUEUE_KEY_PREFIX}${attempt.id}`;

  // Initialize answers from server start_attempt payload + merge local unsynced queue
  useEffect(() => {
    const merged: Record<string, { value: string; doubtful: boolean }> = {};
    Object.entries(initialAnswers || {}).forEach(([qid, ans]) => {
      merged[qid] = { value: ans.value || '', doubtful: Boolean(ans.doubtful) };
    });
    try {
      const rawQueue = localStorage.getItem(queueKey);
      if (rawQueue) {
        const pending = JSON.parse(rawQueue) as Record<
          string,
          { value: string; doubtful: boolean }
        >;
        Object.entries(pending).forEach(([qid, data]) => {
          merged[qid] = data;
        });
      }
    } catch {
      // ignore local cache parse error
    }
    setAnswers(merged);
  }, [attempt.id, initialAnswers, queueKey]);

  // Server-anchored countdown timer
  const [remainingSec, setRemainingSec] = useState(() =>
    Math.max(0, Math.floor((new Date(attempt.endsAt).getTime() - Date.now()) / 1000))
  );

  const persistToServer = useCallback(
    async (
      questionId: string,
      value: string,
      doubtful: boolean,
      currentMap: Record<string, { value: string; doubtful: boolean }>
    ) => {
      setSaveStatus('saving');
      const answeredCount = Object.values(currentMap).filter((a) => a.value.trim().length > 0).length;

      // Retry with exponential backoff (max 3 attempts)
      const delays = [0, 800, 2000];
      for (let i = 0; i < delays.length; i++) {
        try {
          if (delays[i] > 0) await new Promise((r) => setTimeout(r, delays[i]));
          await saveStudentAnswer(attempt.id, questionId, value, doubtful, answeredCount);
          // Clear from offline queue
          try {
            const raw = localStorage.getItem(queueKey);
            if (raw) {
              const q = JSON.parse(raw) as Record<string, unknown>;
              delete q[questionId];
              if (Object.keys(q).length === 0) localStorage.removeItem(queueKey);
              else localStorage.setItem(queueKey, JSON.stringify(q));
            }
          } catch {
            // ignore
          }
          setSaveStatus('saved');
          return;
        } catch {
          // keep trying
        }
      }

      // Store in temporary local unsynced queue for reconnection sync
      try {
        const raw = localStorage.getItem(queueKey);
        const q = raw ? JSON.parse(raw) : {};
        q[questionId] = { value, doubtful };
        localStorage.setItem(queueKey, JSON.stringify(q));
      } catch {
        // ignore
      }
      setSaveStatus('error');
    },
    [attempt.id, queueKey]
  );

  // Sync unsynced local queue when browser regains internet connection
  useEffect(() => {
    const syncQueue = async () => {
      try {
        const raw = localStorage.getItem(queueKey);
        if (!raw) return;
        const pending = JSON.parse(raw) as Record<string, { value: string; doubtful: boolean }>;
        for (const [qid, payload] of Object.entries(pending)) {
          await persistToServer(qid, payload.value, payload.doubtful, { ...answers, ...pending });
        }
      } catch {
        // retry on next online event
      }
    };
    window.addEventListener('online', syncQueue);
    return () => window.removeEventListener('online', syncQueue);
  }, [queueKey, persistToServer, answers]);

  const handleFinish = useCallback(
    async (reason: 'selesai' | 'waktu_habis' = 'selesai') => {
      if (autoSubmitted.current || submittedRef) return;
      if (reason === 'selesai') {
        const answeredCount = Object.values(answers).filter((a) => a.value.trim().length > 0).length;
        const unanswered = orderedItems.length - answeredCount;
        const ok = await confirm({
          title: 'Kumpulkan Jawaban Ujian?',
          message:
            unanswered > 0
              ? `Masih ada ${unanswered} soal belum dijawab. Yakin ingin mengakhiri dan mengumpulkan ujian sekarang?`
              : 'Semua soal telah dijawab. Yakin ingin mengumpulkan jawaban sekarang?',
          confirmLabel: 'Ya, Kumpulkan',
        });
        if (!ok) return;
      }

      autoSubmitted.current = true;
      setSubmittedFlag(true);
      setSubmitting(true);
      try {
        await submitAndGradeAttempt(attempt.id, reason);
        try {
          localStorage.removeItem(queueKey);
        } catch {
          // ignore
        }
        notify(
          reason === 'waktu_habis'
            ? 'Waktu ujian telah habis. Jawaban otomatis tersimpan dan dikumpulkan.'
            : 'Jawaban ujian berhasil dikumpulkan!',
          'success'
        );
        await onFinished();
      } catch {
        autoSubmitted.current = false;
        setSubmittedFlag(false);
        notify('Gagal mengumpulkan ujian. Periksa koneksi internet lalu coba lagi.', 'error');
      } finally {
        setSubmitting(false);
      }
    },
    [answers, attempt.id, confirm, notify, onFinished, orderedItems.length, queueKey, submittedRef]
  );

  useEffect(() => {
    const id = setInterval(() => {
      const sec = Math.max(0, Math.floor((new Date(attempt.endsAt).getTime() - Date.now()) / 1000));
      setRemainingSec(sec);
      if (sec <= 300 && sec > 60 && !warned5Min.current) {
        warned5Min.current = true;
        notify('Perhatian: Sisa waktu ujian tinggal 5 menit!', 'info');
      }
      if (sec <= 60 && sec > 0 && !warned1Min.current) {
        warned1Min.current = true;
        notify('Peringatan: Sisa waktu ujian tinggal 1 menit! Segera periksa jawabanmu.', 'error');
      }
      if (sec === 0 && !autoSubmitted.current) {
        handleFinish('waktu_habis');
      }
    }, 1000);
    return () => clearInterval(id);
  }, [attempt.endsAt, handleFinish, notify]);

  const currentItem = orderedItems[currentIndex];
  const currentAns = currentItem ? answers[currentItem.questionId] || { value: '', doubtful: false } : { value: '', doubtful: false };
  const answeredCount = orderedItems.filter((it) => (answers[it.questionId]?.value || '').trim().length > 0).length;
  const progressPct = orderedItems.length > 0 ? Math.round((answeredCount / orderedItems.length) * 100) : 0;

  const updateAnswer = (value: string, doubtful = currentAns.doubtful) => {
    if (!currentItem) return;
    const nextMap = {
      ...answers,
      [currentItem.questionId]: { value, doubtful },
    };
    setAnswers(nextMap);
    persistToServer(currentItem.questionId, value, doubtful, nextMap);
  };

  const toggleDoubtful = () => {
    if (!currentItem) return;
    const nextDoubt = !currentAns.doubtful;
    updateAnswer(currentAns.value, nextDoubt);
  };

  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  const logoSrc = sanitizeUrl(school.logoUrl) || DEFAULT_SCHOOL_LOGO;

  const renderNumberGrid = () => (
    <div className="grid grid-cols-5 gap-2">
      {orderedItems.map((it, idx) => {
        const a = answers[it.questionId];
        const hasVal = (a?.value || '').trim().length > 0;
        const isDoubt = Boolean(a?.doubtful);
        const isActive = idx === currentIndex;
        let cls = 'bg-slate-100 text-slate-700 border-slate-300'; // belum dijawab (abu-abu)
        if (isActive) {
          cls = 'bg-blue-700 text-white border-blue-800 ring-2 ring-blue-300'; // sedang dibuka (biru)
        } else if (isDoubt) {
          cls = 'bg-amber-400 text-slate-900 border-amber-500'; // ragu-ragu (kuning)
        } else if (hasVal) {
          cls = 'bg-emerald-600 text-white border-emerald-700'; // sudah dijawab (hijau)
        }
        return (
          <button
            key={it.questionId}
            onClick={() => {
              setCurrentIndex(idx);
              setDrawerOpen(false);
            }}
            className={`h-11 rounded-lg border font-mono tabular-nums text-sm font-semibold transition-transform active:scale-95 cursor-pointer ${cls}`}
          >
            {idx + 1}
          </button>
        );
      })}
    </div>
  );

  // Matching helper
  let matchingSelection: Record<string, string> = {};
  if (currentItem?.type === 'menjodohkan' && currentAns.value) {
    try {
      matchingSelection = JSON.parse(currentAns.value);
    } catch {
      matchingSelection = {};
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Exam Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg border border-slate-200 bg-white p-0.5 shrink-0">
            <img src={logoSrc} alt={school.name} referrerPolicy="no-referrer" className="w-full h-full object-contain" />
          </div>
          <div className="min-w-0">
            <div className="font-display font-bold text-sm text-slate-900 truncate">
              {exam.title}
            </div>
            <div className="text-xs text-slate-500 truncate">
              {student.fullName} · Kelas {student.className} · {exam.subjectName}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Save indicator */}
          <div className="hidden sm:flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
            {saveStatus === 'saving' && (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-700" />
                <span>Menyimpan...</span>
              </>
            )}
            {saveStatus === 'saved' && (
              <>
                <Cloud className="w-3.5 h-3.5 text-emerald-700" />
                <span className="text-emerald-800">Tersimpan</span>
              </>
            )}
            {saveStatus === 'error' && (
              <>
                <CloudOff className="w-3.5 h-3.5 text-amber-700" />
                <span className="text-amber-800">Tersimpan Lokal</span>
              </>
            )}
            {saveStatus === 'idle' && (
              <>
                <Cloud className="w-3.5 h-3.5 text-slate-500" />
                <span>Auto-Simpan</span>
              </>
            )}
          </div>

          {/* Server Countdown Timer */}
          <div
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-mono tabular-nums text-sm sm:text-base font-bold border ${
              remainingSec <= 60
                ? 'bg-red-50 text-red-700 border-red-300'
                : remainingSec <= 300
                  ? 'bg-amber-50 text-amber-800 border-amber-300'
                  : 'bg-blue-50 text-blue-800 border-blue-200'
            }`}
          >
            <Clock className="w-4 h-4 shrink-0" />
            <span>
              {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
            </span>
          </div>

          {/* Mobile Nav Toggle */}
          <button
            onClick={() => setDrawerOpen(true)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
          >
            <LayoutGrid className="w-4 h-4" />
            <span>Soal</span>
          </button>
        </div>
      </header>

      {/* Low-time warning banner */}
      {remainingSec <= 300 && remainingSec > 0 && (
        <div
          className={`px-4 py-2 text-xs sm:text-sm font-medium flex items-center justify-center gap-2 ${
            remainingSec <= 60
              ? 'bg-red-700 text-white'
              : 'bg-amber-100 text-amber-900 border-b border-amber-200'
          }`}
        >
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            {remainingSec <= 60
              ? 'Waktu tinggal kurang dari 1 menit! Jawaban akan otomatis dikumpulkan saat waktu habis.'
              : 'Waktu tinggal kurang dari 5 menit. Silakan periksa kembali jawabanmu.'}
          </span>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Question Card */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-5 sm:p-8 space-y-6">
          {currentItem ? (
            <>
              <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono tabular-nums text-base sm:text-lg font-bold text-blue-700">
                    Soal Nomor {currentIndex + 1}
                  </span>
                  <span className="text-xs text-slate-500">
                    dari {orderedItems.length} · {QUESTION_TYPE_LABELS[currentItem.type]}
                  </span>
                </div>
                <span className="text-xs font-mono text-slate-500">
                  Bobot {currentItem.weight}
                </span>
              </div>

              {currentItem.imageUrl && sanitizeUrl(currentItem.imageUrl) && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <img
                    src={sanitizeUrl(currentItem.imageUrl)}
                    alt="Gambar soal"
                    referrerPolicy="no-referrer"
                    className="max-h-72 mx-auto object-contain rounded-lg"
                  />
                </div>
              )}

              <div className="text-base sm:text-lg text-slate-900 leading-relaxed font-normal">
                {currentItem.prompt}
              </div>

              {/* Answer Input by Question Type */}
              {(currentItem.type === 'pg' || currentItem.type === 'benar_salah') && (
                <div className="space-y-3">
                  {(currentItem.options || []).map((opt) => {
                    const selected = currentAns.value === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => updateAnswer(opt.key)}
                        className={`w-full text-left p-4 rounded-xl border-2 transition-colors flex items-center gap-3.5 cursor-pointer min-h-[56px] ${
                          selected
                            ? 'border-blue-700 bg-blue-50 text-blue-950'
                            : 'border-slate-200 bg-white hover:border-blue-300 hover:bg-slate-50 text-slate-800'
                        }`}
                      >
                        <span
                          className={`w-9 h-9 rounded-lg flex items-center justify-center font-mono font-bold text-sm shrink-0 ${
                            selected
                              ? 'bg-blue-700 text-white'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {opt.key === 'Benar' ? 'B' : opt.key === 'Salah' ? 'S' : opt.key}
                        </span>
                        <span className="text-base leading-snug">{opt.text}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {currentItem.type === 'pg_kompleks' && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-500">Pilih lebih dari satu jawaban yang benar:</p>
                  {(currentItem.options || []).map((opt) => {
                    const arr = currentAns.value ? currentAns.value.split(',').filter(Boolean) : [];
                    const checked = arr.includes(opt.key);
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => {
                          const next = checked ? arr.filter((x) => x !== opt.key) : [...arr, opt.key];
                          updateAnswer(next.join(','));
                        }}
                        className={`w-full text-left p-4 rounded-xl border-2 transition-colors flex items-center gap-3.5 cursor-pointer min-h-[56px] ${
                          checked
                            ? 'border-blue-700 bg-blue-50 text-blue-950'
                            : 'border-slate-200 bg-white hover:border-blue-300 text-slate-800'
                        }`}
                      >
                        <span
                          className={`w-9 h-9 rounded-lg flex items-center justify-center font-mono font-bold text-sm shrink-0 ${
                            checked ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {opt.key}
                        </span>
                        <span className="text-base">{opt.text}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {currentItem.type === 'menjodohkan' && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-500">Pasangkan setiap pernyataan di kiri dengan jawaban di kanan:</p>
                  {(currentItem.matchingLeft || []).map((left) => (
                    <div
                      key={left.id}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <span className="text-sm font-medium text-slate-900">{left.text}</span>
                      <select
                        value={matchingSelection[left.id] || ''}
                        onChange={(e) => {
                          const next = { ...matchingSelection, [left.id]: e.target.value };
                          updateAnswer(JSON.stringify(next));
                        }}
                        className="px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 min-w-[200px]"
                      >
                        <option value="">-- Pilih Pasangan --</option>
                        {(currentItem.matchingRight || []).map((r) => (
                          <option key={r.id} value={r.id}>{r.text}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              )}

              {currentItem.type === 'isian' && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Tuliskan jawaban singkatmu di bawah:
                  </label>
                  <input
                    value={currentAns.value}
                    onChange={(e) => updateAnswer(e.target.value)}
                    placeholder="Ketik jawaban singkat..."
                    className="w-full px-4 py-3.5 text-base border-2 border-slate-300 rounded-xl focus:border-blue-700 focus:outline-none"
                  />
                </div>
              )}

              {currentItem.type === 'uraian' && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Tuliskan jawaban lengkapmu di kotak berikut:
                  </label>
                  <textarea
                    rows={5}
                    value={currentAns.value}
                    onChange={(e) => updateAnswer(e.target.value)}
                    placeholder="Ketik penjelasan jawabanmu di sini..."
                    className="w-full px-4 py-3 text-base border-2 border-slate-300 rounded-xl focus:border-blue-700 focus:outline-none leading-relaxed"
                  />
                </div>
              )}

              {/* Navigation Buttons */}
              <div className="pt-6 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                  disabled={currentIndex === 0}
                  className="inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-xl cursor-pointer min-h-[44px]"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Sebelumnya
                </button>

                <button
                  type="button"
                  onClick={toggleDoubtful}
                  className={`inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold rounded-xl border cursor-pointer min-h-[44px] ${
                    currentAns.doubtful
                      ? 'bg-amber-400 text-slate-900 border-amber-500'
                      : 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                  }`}
                >
                  <Flag className="w-4 h-4" />
                  {currentAns.doubtful ? 'Batal Ragu' : 'Ragu-ragu'}
                </button>

                {currentIndex < orderedItems.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentIndex((i) => Math.min(orderedItems.length - 1, i + 1))}
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-xl cursor-pointer min-h-[44px]"
                  >
                    Selanjutnya
                    <ChevronRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleFinish('selesai')}
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-xl cursor-pointer min-h-[44px]"
                  >
                    <Send className="w-4 h-4" />
                    {submitting ? 'Mengumpulkan...' : 'Selesai Ujian'}
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="py-12 text-center text-slate-500">
              Tidak ada soal pada paket ujian ini.
            </div>
          )}
        </div>

        {/* Desktop Number Navigation Sidebar */}
        <aside className="hidden lg:block lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-6 space-y-5 sticky top-24">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-slate-600">
              <span>Progress Pengerjaan</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {answeredCount}/{orderedItems.length} ({progressPct}%)
              </span>
            </div>
            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-700 transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-slate-900 mb-3">Navigasi Nomor Soal</h2>
            {renderNumberGrid()}
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-2">
              <span className="w-3.5 h-3.5 rounded bg-slate-200 border border-slate-300" />
              <span>Belum dijawab</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3.5 h-3.5 rounded bg-emerald-600" />
              <span>Sudah dijawab</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3.5 h-3.5 rounded bg-amber-400" />
              <span>Ragu-ragu</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3.5 h-3.5 rounded bg-blue-700" />
              <span>Sedang dibuka</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleFinish('selesai')}
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold rounded-xl cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            {submitting ? 'Mengumpulkan...' : 'Selesai & Kumpulkan Ujian'}
          </button>
        </aside>
      </main>

      {/* Mobile Navigation Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setDrawerOpen(false)} />
          <div className="relative w-80 max-w-[90vw] bg-white h-full p-5 flex flex-col gap-5 overflow-y-auto z-10">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-base text-slate-900">Navigasi Soal</h2>
              <button onClick={() => setDrawerOpen(false)} className="p-1.5 text-slate-500 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-xs text-slate-600">
              Terjawab: <strong className="font-mono">{answeredCount}/{orderedItems.length}</strong> ({progressPct}%)
            </div>
            {renderNumberGrid()}
            <button
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                handleFinish('selesai');
              }}
              disabled={submitting}
              className="mt-auto w-full inline-flex items-center justify-center gap-2 py-3 px-4 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold rounded-xl cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              Selesai Ujian
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
