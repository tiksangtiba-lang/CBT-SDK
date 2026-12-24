import React, { useMemo, useState } from 'react';
import {
  Clock,
  FileText,
  KeyRound,
  LogOut,
  Play,
  CheckCircle2,
  ArrowLeft,
  AlertTriangle,
  Megaphone,
  Award,
} from 'lucide-react';
import type {
  SchoolProfile,
  Student,
  Exam,
  ExamAttempt,
  ExamResult,
  Announcement,
  ExamSecret,
} from '../../types/cbt';
import { DEFAULT_SCHOOL_LOGO } from '../../lib/assets';
import { sanitizeUrl } from '../../lib/crypto';
import { formatExamDate, formatExamTime } from '../../utils/dateFormat';
import { useToast } from '../../components/Toast';

interface StudentPortalPageProps {
  school: SchoolProfile;
  student: Student;
  allStudents?: Student[]; // Provided when admin/guru uses Student Preview
  exams: Exam[];
  examSecrets?: Record<string, ExamSecret>;
  attempts: ExamAttempt[];
  results: ExamResult[];
  announcements: Announcement[];
  isStaffPreview?: boolean;
  onSelectPreviewStudent?: (s: Student) => void;
  onStartExam: (exam: Exam, tokenCode?: string) => Promise<void>;
  onLogout: () => void;
  onBackToAdmin?: () => void;
}

export function StudentPortalPage({
  school,
  student,
  allStudents = [],
  exams,
  examSecrets,
  attempts,
  results,
  announcements,
  isStaffPreview = false,
  onSelectPreviewStudent,
  onStartExam,
  onLogout,
  onBackToAdmin,
}: StudentPortalPageProps) {
  const { notify } = useToast();
  const [selectedExam, setSelectedExam] = useState<Exam | null>(null);
  const [tokenInput, setTokenInput] = useState('');
  const [starting, setStarting] = useState(false);

  const logoSrc = sanitizeUrl(school.logoUrl) || DEFAULT_SCHOOL_LOGO;

  const availableExams = useMemo(() => {
    return exams.filter(
      (ex) =>
        (ex.status === 'aktif' || ex.status === 'terjadwal') &&
        ex.classIds.includes(student.classId)
    );
  }, [exams, student.classId]);

  const studentAttempts = useMemo(
    () => attempts.filter((a) => a.studentId === student.id),
    [attempts, student.id]
  );

  const studentResults = useMemo(
    () => results.filter((r) => r.studentId === student.id && r.published),
    [results, student.id]
  );

  const relevantAnnouncements = announcements.filter(
    (a) => a.targetRole === 'semua' || a.targetRole === 'siswa'
  );

  const handleConfirmStart = async () => {
    if (!selectedExam) return;
    if (selectedExam.tokenRequired && !isStaffPreview && !tokenInput.trim()) {
      notify('Silakan masukkan token ujian dari pengawas ruang.', 'error');
      return;
    }
    setStarting(true);
    try {
      await onStartExam(selectedExam, tokenInput.trim().toUpperCase());
      setSelectedExam(null);
      setTokenInput('');
    } catch {
      // Pesan kesalahan sudah ditampilkan oleh handler utama
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Bar */}
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sticky top-0 z-20">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg border border-slate-200 bg-white p-0.5 shrink-0">
            <img src={logoSrc} alt={school.name} referrerPolicy="no-referrer" className="w-full h-full object-contain" />
          </div>
          <div className="min-w-0">
            <div className="font-display font-bold text-sm text-slate-900 truncate">
              CBT SUMATIF SD
            </div>
            <div className="text-xs text-slate-500 truncate">{school.name}</div>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {isStaffPreview && onBackToAdmin && (
            <button
              onClick={onBackToAdmin}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Kembali ke Dashboard
            </button>
          )}
          <button
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Staff Preview Student Switcher */}
        {isStaffPreview && allStudents.length > 0 && onSelectPreviewStudent && (
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-blue-900">
              <strong>Mode Pratinjau Portal Siswa:</strong> Anda dapat mencoba alur ujian sebagai siswa mana pun.
            </div>
            <select
              value={student.id}
              onChange={(e) => {
                const found = allStudents.find((s) => s.id === e.target.value);
                if (found) onSelectPreviewStudent(found);
              }}
              className="px-3 py-2 text-xs font-medium bg-white border border-blue-300 rounded-lg text-slate-900"
            >
              {allStudents.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} — Kelas {s.className} (NIS {s.nis})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Maintenance Warning */}
        {school.maintenanceMode && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-amber-700" />
            <div>
              <strong>Pemberitahuan Pemeliharaan:</strong> Sistem sedang dalam penyesuaian ringan.
              Ujian yang sedang berjalan tetap tersimpan aman dan dapat dilanjutkan.
            </div>
          </div>
        )}

        {/* Student Welcome Card */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-blue-700">Ruang Peserta Ujian</p>
            <h1 className="font-display text-2xl font-bold text-slate-900 mt-1">
              Halo, {student.fullName}
            </h1>
            <p className="text-sm text-slate-600 mt-1 font-mono tabular-nums">
              NIS {student.nis} · Kelas {student.className} · Absen {student.absen}
            </p>
          </div>
          <div className="text-left sm:text-right text-xs text-slate-500">
            <div>Tahun Ajaran {school.academicYear}</div>
            <div className="font-semibold text-slate-700 mt-0.5">Semester {school.semester}</div>
          </div>
        </div>

        {/* Announcements */}
        {relevantAnnouncements.length > 0 && (
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Megaphone className="w-4 h-4 text-blue-700" />
              Pengumuman Sekolah
            </div>
            {relevantAnnouncements.slice(0, 2).map((a) => (
              <div key={a.id} className="text-sm text-slate-700 pt-1">
                <strong className="text-slate-900">{a.title}:</strong> {a.content}
              </div>
            ))}
          </div>
        )}

        {/* Available Exams */}
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-slate-900">Daftar Ujian Tersedia</h2>
          {availableExams.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {availableExams.map((ex) => {
                const ongoing = studentAttempts.find(
                  (a) => a.examId === ex.id && a.status === 'berlangsung'
                );
                const finishedCount = studentAttempts.filter(
                  (a) => a.examId === ex.id && (a.status === 'selesai' || a.status === 'waktu_habis')
                ).length;
                const canStart =
                  ex.status === 'aktif' &&
                  ex.questionCount > 0 &&
                  (ongoing || finishedCount < (ex.maxAttempts || 1));

                return (
                  <div
                    key={ex.id}
                    className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="text-xs font-medium text-blue-700">
                        {ex.assessmentType} · {ex.subjectName}
                      </div>
                      <h3 className="font-display text-lg font-bold text-slate-900 leading-snug">
                        {ex.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 pt-1 font-mono tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <FileText className="w-3.5 h-3.5 text-slate-400" />
                          {ex.questionCount} Soal
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          {ex.durationMinutes} Menit
                        </span>
                        {ex.tokenRequired && (
                          <span className="inline-flex items-center gap-1 text-amber-700">
                            <KeyRound className="w-3.5 h-3.5" />
                            Wajib Token
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="pt-2">
                      {ongoing ? (
                        <button
                          onClick={() => onStartExam(ex)}
                          className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold rounded-xl cursor-pointer"
                        >
                          <Play className="w-4 h-4" />
                          Lanjutkan Ujian
                        </button>
                      ) : canStart ? (
                        <button
                          onClick={() => {
                            setSelectedExam(ex);
                            setTokenInput('');
                          }}
                          className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold rounded-xl cursor-pointer"
                        >
                          <Play className="w-4 h-4" />
                          Mulai Ujian
                        </button>
                      ) : ex.status === 'aktif' && ex.questionCount === 0 ? (
                        <div className="w-full py-2.5 px-4 bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium rounded-xl text-center">
                          Soal ujian belum ditambahkan oleh guru
                        </div>
                      ) : finishedCount >= (ex.maxAttempts || 1) ? (
                        <div className="w-full py-2.5 px-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium rounded-xl text-center inline-flex items-center justify-center gap-2">
                          <CheckCircle2 className="w-4 h-4" />
                          Ujian Sudah Selesai
                        </div>
                      ) : (
                        <div className="w-full py-2.5 px-4 bg-slate-100 text-slate-600 text-xs sm:text-sm font-medium rounded-xl text-center space-y-0.5">
                          <div>
                            Jadwal: {formatExamDate(ex.examDate)} · {formatExamTime(ex.startTime)} WIB
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {ex.questionCount === 0
                              ? 'Menunggu guru menambahkan soal & mengaktifkan ujian'
                              : 'Menunggu guru mengaktifkan ujian'}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              Belum ada ujian yang dijadwalkan untuk Kelas {student.className} saat ini.
            </div>
          )}
        </section>

        {/* Published Results */}
        {studentResults.length > 0 && (
          <section className="space-y-3">
            <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
              <Award className="w-5 h-5 text-blue-700" />
              Nilai yang Telah Dipublikasikan
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {studentResults.map((r) => (
                <div key={r.id} className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">{r.examTitle}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {r.subjectName} · Benar {r.correctCount ?? 0} · Salah {r.wrongCount ?? 0}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono tabular-nums text-2xl font-bold text-slate-900">
                      {r.finalScore.toFixed(1)}
                    </div>
                    <div className={`text-xs font-semibold ${r.isPassed ? 'text-emerald-700' : 'text-red-700'}`}>
                      {r.isPassed ? 'Tuntas' : 'Belum Tuntas'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Rules & Token Confirmation Modal */}
      {selectedExam && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 space-y-5">
            <div>
              <p className="text-xs font-medium text-blue-700">Tata Tertib &amp; Konfirmasi Ujian</p>
              <h2 className="font-display text-xl font-bold text-slate-900 mt-1">
                {selectedExam.title}
              </h2>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-700 space-y-2 leading-relaxed">
              <p>{selectedExam.instructions || 'Kerjakan soal dengan jujur, tenang, dan teliti.'}</p>
              <ul className="list-disc list-inside text-xs text-slate-600 space-y-1 pt-1">
                <li>Waktu pengerjaan: <strong>{selectedExam.durationMinutes} menit</strong> (berdasarkan server).</li>
                <li>Jawaban tersimpan otomatis setiap kali kamu memilih jawaban.</li>
                <li>Jika halaman ter-refresh, kamu dapat langsung melanjutkan sisa waktu.</li>
                <li>Ujian otomatis dikumpulkan saat waktu habis.</li>
              </ul>
            </div>

            {selectedExam.tokenRequired && (
              <div>
                <label className="block text-sm font-medium text-slate-800 mb-1.5">
                  Masukkan Token Ujian
                </label>
                <input
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value.toUpperCase())}
                  placeholder="Contoh: SUMATIF1"
                  className="w-full px-4 py-3 text-base font-mono uppercase tracking-widest border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-600 focus:outline-none text-center"
                />
                {isStaffPreview && examSecrets?.[selectedExam.id]?.tokenCode && (
                  <p className="text-xs text-slate-500 mt-1.5 text-center">
                    Hint pratinjau staf: token adalah{' '}
                    <span className="font-mono font-semibold text-blue-700">
                      {examSecrets[selectedExam.id].tokenCode}
                    </span>
                  </p>
                )}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                onClick={() => setSelectedExam(null)}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={handleConfirmStart}
                disabled={starting}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-xl cursor-pointer"
              >
                {starting ? 'Menyiapkan Soal...' : 'Mulai Kerjakan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
