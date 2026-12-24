import React, { useMemo, useRef, useState } from 'react';
import {
  Plus,
  Search,
  Copy,
  Pencil,
  Trash2,
  Eye,
  Upload,
  FileSpreadsheet,
  X,
  ImageIcon,
  PackagePlus,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import type {
  Question,
  QuestionKey,
  QuestionType,
  Subject,
  SchoolProfile,
  AppSession,
  Difficulty,
  Semester,
} from '../../types/cbt';
import { QUESTION_TYPE_LABELS } from '../../types/cbt';
import { saveQuestionWithKey, removeQuestion, saveSubject } from '../../services/dbService';
import { downloadQuestionTemplate, parseQuestionsExcel } from '../../utils/exportUtils';
import { sanitizeUrl } from '../../lib/crypto';
import { useToast } from '../../components/Toast';
import {
  INFORMATIKA_KELAS_1_PACK_META,
  INFORMATIKA_KELAS_1_QUESTIONS,
} from '../../data/informatikaKelas1Pack';

function QuestionThumbnail({
  src,
  alt,
  className = 'w-28 h-21',
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const safe = sanitizeUrl(src);
  if (!safe || failed) {
    return (
      <div
        className={`${className} rounded-lg border border-slate-200 bg-slate-100 flex flex-col items-center justify-center text-slate-400 shrink-0`}
        aria-label={alt}
      >
        <ImageIcon className="w-5 h-5" />
        <span className="text-[10px] mt-0.5">Gambar</span>
      </div>
    );
  }
  return (
    <img
      src={safe}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} object-cover rounded-lg border border-slate-200 bg-slate-50 shrink-0`}
    />
  );
}

interface QuestionBankPageProps {
  session: AppSession;
  school: SchoolProfile;
  questions: Question[];
  questionKeys: Record<string, QuestionKey>;
  subjects: Subject[];
  onRefresh: () => Promise<void>;
}

const DEFAULT_OPTIONS = [
  { key: 'A', text: '' },
  { key: 'B', text: '' },
  { key: 'C', text: '' },
  { key: 'D', text: '' },
];

export function QuestionBankPage({
  session,
  school,
  questions,
  questionKeys,
  subjects,
  onRefresh,
}: QuestionBankPageProps) {
  const { notify, confirm } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [gradeFilter, setGradeFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [previewQ, setPreviewQ] = useState<Question | null>(null);
  const [editing, setEditing] = useState<Question | null>(null);
  const [saving, setSaving] = useState(false);

  // Preset pack loader state
  const [packModalOpen, setPackModalOpen] = useState(false);
  const [loadingPack, setLoadingPack] = useState(false);
  const [packProgress, setPackProgress] = useState({ current: 0, total: 0 });

  // Form state
  const [subjectId, setSubjectId] = useState('');
  const [classLevel, setClassLevel] = useState(5);
  const [semester, setSemester] = useState<Semester>(school.semester);
  const [chapter, setChapter] = useState('');
  const [type, setType] = useState<QuestionType>('pg');
  const [prompt, setPrompt] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [options, setOptions] = useState(DEFAULT_OPTIONS);
  const [matchingLeft, setMatchingLeft] = useState([
    { id: 'l1', text: '' },
    { id: 'l2', text: '' },
    { id: 'l3', text: '' },
  ]);
  const [matchingRight, setMatchingRight] = useState([
    { id: 'r1', text: '' },
    { id: 'r2', text: '' },
    { id: 'r3', text: '' },
  ]);
  const [matchingMap, setMatchingMap] = useState<Record<string, string>>({
    l1: 'r1',
    l2: 'r2',
    l3: 'r3',
  });
  const [correctAnswer, setCorrectAnswer] = useState('A');
  const [correctAnswers, setCorrectAnswers] = useState<string[]>(['A']);
  const [weight, setWeight] = useState(10);
  const [difficulty, setDifficulty] = useState<Difficulty>('Sedang');
  const [explanation, setExplanation] = useState('');
  const [status, setStatus] = useState<'draft' | 'published'>('published');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return questions.filter((item) => {
      const mSbj = subjectFilter === 'all' || item.subjectId === subjectFilter;
      const mType = typeFilter === 'all' || item.type === typeFilter;
      const mGrade = gradeFilter === 'all' || String(item.classLevel) === gradeFilter;
      const mQ =
        !q ||
        item.prompt.toLowerCase().includes(q) ||
        (item.chapter || '').toLowerCase().includes(q) ||
        item.subjectName.toLowerCase().includes(q);
      return mSbj && mType && mGrade && mQ;
    });
  }, [questions, search, subjectFilter, typeFilter, gradeFilter]);

  const openAdd = () => {
    setEditing(null);
    setSubjectId(subjects[0]?.id || '');
    setClassLevel(5);
    setSemester(school.semester);
    setChapter('');
    setType('pg');
    setPrompt('');
    setImageUrl('');
    setOptions(DEFAULT_OPTIONS.map((o) => ({ ...o })));
    setMatchingLeft([
      { id: 'l1', text: '' },
      { id: 'l2', text: '' },
      { id: 'l3', text: '' },
    ]);
    setMatchingRight([
      { id: 'r1', text: '' },
      { id: 'r2', text: '' },
      { id: 'r3', text: '' },
    ]);
    setMatchingMap({ l1: 'r1', l2: 'r2', l3: 'r3' });
    setCorrectAnswer('A');
    setCorrectAnswers(['A']);
    setWeight(10);
    setDifficulty('Sedang');
    setExplanation('');
    setStatus('published');
    setModalOpen(true);
  };

  const openEdit = (q: Question, asDuplicate = false) => {
    const k = questionKeys[q.id];
    setEditing(asDuplicate ? null : q);
    setSubjectId(q.subjectId);
    setClassLevel(q.classLevel);
    setSemester(q.semester);
    setChapter(q.chapter || '');
    setType(q.type);
    setPrompt(asDuplicate ? `${q.prompt} (Salinan)` : q.prompt);
    setImageUrl(q.imageUrl || '');
    setOptions(q.options?.length ? q.options.map((o) => ({ ...o })) : DEFAULT_OPTIONS.map((o) => ({ ...o })));
    setMatchingLeft(
      q.matchingLeft?.length
        ? q.matchingLeft.map((m) => ({ ...m }))
        : [
            { id: 'l1', text: '' },
            { id: 'l2', text: '' },
            { id: 'l3', text: '' },
          ]
    );
    setMatchingRight(
      q.matchingRight?.length
        ? q.matchingRight.map((m) => ({ ...m }))
        : [
            { id: 'r1', text: '' },
            { id: 'r2', text: '' },
            { id: 'r3', text: '' },
          ]
    );
    setMatchingMap(k?.matchingMap ? { ...k.matchingMap } : { l1: 'r1', l2: 'r2', l3: 'r3' });
    setCorrectAnswer(k?.correctAnswer || (q.type === 'benar_salah' ? 'Benar' : 'A'));
    setCorrectAnswers(k?.correctAnswers?.length ? [...k.correctAnswers] : ['A']);
    setWeight(q.weight);
    setDifficulty(q.difficulty);
    setExplanation(k?.explanation || '');
    setStatus(q.status);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const sbj = subjects.find((s) => s.id === subjectId);
    if (!sbj || !prompt.trim()) {
      notify('Mata pelajaran dan pertanyaan wajib diisi.', 'error');
      return;
    }

    // Validate before publishing
    if (status === 'published') {
      if ((type === 'pg' || type === 'pg_kompleks') && options.some((o) => !o.text.trim())) {
        notify('Semua pilihan jawaban A–D harus diisi sebelum soal dipublikasikan.', 'error');
        return;
      }
      if (type === 'pg' && !['A', 'B', 'C', 'D'].includes(correctAnswer)) {
        notify('Pilih kunci jawaban A, B, C, atau D.', 'error');
        return;
      }
      if (type === 'pg_kompleks' && correctAnswers.length < 1) {
        notify('Pilih minimal satu kunci jawaban benar.', 'error');
        return;
      }
      if (type === 'isian' && !correctAnswer.trim()) {
        notify('Kunci jawaban isian singkat wajib diisi.', 'error');
        return;
      }
    }

    setSaving(true);
    try {
      const preparedOptions =
        type === 'pg' || type === 'pg_kompleks'
          ? options
          : type === 'benar_salah'
            ? [
                { key: 'Benar', text: 'Benar' },
                { key: 'Salah', text: 'Salah' },
              ]
            : [];

      await saveQuestionWithKey(
        {
          id: editing?.id,
          createdByUid: editing?.createdByUid,
          createdByName: editing?.createdByName || session.displayName,
          subjectId: sbj.id,
          subjectName: sbj.name,
          classLevel,
          semester,
          academicYear: school.academicYear,
          chapter: chapter.trim(),
          type,
          prompt: prompt.trim(),
          imageUrl: imageUrl.trim(),
          options: preparedOptions,
          matchingLeft: type === 'menjodohkan' ? matchingLeft.filter((x) => x.text.trim()) : [],
          matchingRight: type === 'menjodohkan' ? matchingRight.filter((x) => x.text.trim()) : [],
          weight: Number(weight) || 10,
          difficulty,
          status,
        },
        {
          correctAnswer:
            type === 'pg' || type === 'benar_salah' || type === 'isian' || type === 'uraian'
              ? correctAnswer.trim()
              : '',
          correctAnswers: type === 'pg_kompleks' ? correctAnswers : [],
          matchingMap: type === 'menjodohkan' ? matchingMap : {},
          explanation: explanation.trim(),
        }
      );
      notify(editing ? 'Soal berhasil diperbarui.' : 'Soal berhasil disimpan ke bank soal.', 'success');
      setModalOpen(false);
      await onRefresh();
    } catch {
      notify('Gagal menyimpan soal.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (q: Question) => {
    const ok = await confirm({
      title: 'Hapus Soal',
      message: 'Hapus soal ini dari bank soal? Ujian yang sudah dipublikasikan tidak akan terpengaruh karena menggunakan snapshot.',
      confirmLabel: 'Hapus Soal',
      danger: true,
    });
    if (!ok) return;
    try {
      await removeQuestion(q.id);
      notify('Soal berhasil dihapus.', 'success');
      await onRefresh();
    } catch {
      notify('Gagal menghapus soal.', 'error');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    try {
      const rows = await parseQuestionsExcel(file);
      if (rows.length === 0) {
        notify('Tidak ada soal valid pada file Excel.', 'error');
        return;
      }
      let imported = 0;
      for (const r of rows) {
        const sbj =
          subjects.find((s) => s.name.toLowerCase() === r.subjectName.toLowerCase()) || subjects[0];
        if (!sbj) continue;
        await saveQuestionWithKey(
          {
            subjectId: sbj.id,
            subjectName: sbj.name,
            classLevel: r.classLevel,
            semester: r.semester,
            academicYear: r.academicYear || school.academicYear,
            chapter: r.chapter,
            type: r.type,
            prompt: r.prompt,
            options:
              r.type === 'pg' || r.type === 'pg_kompleks'
                ? [
                    { key: 'A', text: r.optionA },
                    { key: 'B', text: r.optionB },
                    { key: 'C', text: r.optionC },
                    { key: 'D', text: r.optionD },
                  ]
                : r.type === 'benar_salah'
                  ? [
                      { key: 'Benar', text: 'Benar' },
                      { key: 'Salah', text: 'Salah' },
                    ]
                  : [],
            weight: r.weight,
            difficulty: r.difficulty,
            status: 'published',
          },
          {
            correctAnswer: r.type === 'pg_kompleks' ? '' : r.answerKey,
            correctAnswers:
              r.type === 'pg_kompleks'
                ? r.answerKey.split(',').map((x) => x.trim().toUpperCase()).filter(Boolean)
                : [],
            explanation: r.explanation,
          }
        );
        imported++;
      }
      notify(`Berhasil mengimpor ${imported} soal ke bank soal.`, 'success');
      await onRefresh();
    } catch {
      notify('Gagal mengimpor file soal Excel. Pastikan format sesuai template.', 'error');
    }
  };

  const existingQuestionKeys = useMemo(() => {
    return new Set(
      questions.map(
        (q) =>
          `${q.subjectName.trim().toLowerCase()}__${q.classLevel}__${q.prompt.trim().toLowerCase()}`
      )
    );
  }, [questions]);

  const packWithStatus = useMemo(() => {
    return INFORMATIKA_KELAS_1_QUESTIONS.map((item) => {
      const k = `${item.subjectName.trim().toLowerCase()}__${item.classLevel}__${item.prompt.trim().toLowerCase()}`;
      return { ...item, exists: existingQuestionKeys.has(k) };
    });
  }, [existingQuestionKeys]);

  const newPackCount = packWithStatus.filter((x) => !x.exists).length;

  const handleLoadInformatikaPack = async () => {
    const toInsert = packWithStatus.filter((x) => !x.exists);
    if (toInsert.length === 0) {
      notify('Semua 15 soal Informatika Kelas 1 sudah tersedia di Bank Soal.', 'info');
      setPackModalOpen(false);
      return;
    }

    setLoadingPack(true);
    setPackProgress({ current: 0, total: toInsert.length });
    let added = 0;
    let failed = 0;

    try {
      let targetSubject = subjects.find(
        (s) => s.name.trim().toLowerCase() === INFORMATIKA_KELAS_1_PACK_META.subjectName.toLowerCase()
      );

      if (!targetSubject) {
        if (session.role !== 'admin') {
          notify(
            'Mata pelajaran "Informatika" belum ada. Minta Administrator menambahkannya terlebih dahulu di Pengaturan & Info → Mata Pelajaran.',
            'error'
          );
          setLoadingPack(false);
          return;
        }
        const newSubjectId = await saveSubject({
          code: INFORMATIKA_KELAS_1_PACK_META.subjectCode,
          name: INFORMATIKA_KELAS_1_PACK_META.subjectName,
          description: 'Pengenalan teknologi, berpikir komputasional, dan analisis data sederhana SD',
          color: '#0369A1',
        });
        targetSubject = {
          id: newSubjectId,
          code: INFORMATIKA_KELAS_1_PACK_META.subjectCode,
          name: INFORMATIKA_KELAS_1_PACK_META.subjectName,
        };
      }

      for (let i = 0; i < toInsert.length; i++) {
        const item = toInsert[i];
        setPackProgress({ current: i + 1, total: toInsert.length });
        try {
          await saveQuestionWithKey(
            {
              subjectId: targetSubject.id,
              subjectName: targetSubject.name,
              classLevel: item.classLevel,
              semester: item.semester,
              academicYear: school.academicYear,
              chapter: item.chapter,
              type: item.type,
              prompt: item.prompt,
              imageUrl: item.imageUrl || '',
              options: item.options,
              matchingLeft: [],
              matchingRight: [],
              weight: item.weight,
              difficulty: item.difficulty,
              status: 'published',
              createdByName: session.displayName,
            },
            {
              correctAnswer: item.type === 'pg' ? item.correctAnswer || '' : '',
              correctAnswers: item.type === 'pg_kompleks' ? item.correctAnswers || [] : [],
              matchingMap: {},
              explanation: item.explanation,
            }
          );
          added++;
        } catch {
          failed++;
        }
      }

      const skipped = packWithStatus.length - toInsert.length;
      if (failed > 0) {
        notify(
          `Tersimpan ${added} soal, ${failed} gagal (silakan coba lagi), ${skipped} sudah ada.`,
          'info'
        );
      } else {
        notify(
          `Berhasil menambahkan ${added} soal Informatika Kelas 1${skipped > 0 ? ` (${skipped} sudah ada sebelumnya)` : ''}!`,
          'success'
        );
      }
      setPackModalOpen(false);
      await onRefresh();
    } catch (err) {
      notify(
        err instanceof Error
          ? err.message
          : 'Gagal menyiapkan mata pelajaran Informatika di Google Spreadsheet.',
        'error'
      );
    } finally {
      setLoadingPack(false);
      setPackProgress({ current: 0, total: 0 });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Bank Soal</h1>
          <p className="text-sm text-slate-600 mt-1">
            {questions.length} butir soal tersedia · Kunci jawaban disimpan terpisah &amp; aman dari akses siswa.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setPackModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <PackagePlus className="w-4 h-4" />
            Muat Paket Informatika Kls 1
          </button>
          <button
            onClick={downloadQuestionTemplate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
            Template Excel
          </button>
          <button
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <Upload className="w-4 h-4 text-blue-700" />
            Impor Soal
          </button>
          <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" onChange={handleImportFile} className="hidden" />
          <button
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Tambah Soal
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari isi soal atau materi..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none"
          />
        </div>
        <select value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
          <option value="all">Semua Mapel</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
          <option value="all">Semua Jenis Soal</option>
          {Object.entries(QUESTION_TYPE_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <select value={gradeFilter} onChange={(e) => setGradeFilter(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
          <option value="all">Semua Tingkat Kelas</option>
          {[1, 2, 3, 4, 5, 6].map((g) => (
            <option key={g} value={String(g)}>Kelas {g}</option>
          ))}
        </select>
      </div>

      {/* Question list */}
      <div className="space-y-3">
        {filtered.length > 0 ? (
          filtered.map((q, idx) => (
            <div key={q.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row gap-4 justify-between">
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-slate-700">#{idx + 1}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-blue-700">{q.subjectName}</span>
                  <span aria-hidden="true">·</span>
                  <span>Kelas {q.classLevel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{QUESTION_TYPE_LABELS[q.type]}</span>
                  <span aria-hidden="true">·</span>
                  <span>{q.difficulty}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">Bobot {q.weight}</span>
                  {q.chapter && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{q.chapter}</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className={q.status === 'published' ? 'text-emerald-700 font-medium' : 'text-amber-700 font-medium'}>
                    {q.status === 'published' ? 'Dipublikasikan' : 'Draft'}
                  </span>
                </div>

                <div className="flex items-start gap-4">
                  {q.imageUrl && sanitizeUrl(q.imageUrl) && (
                    <QuestionThumbnail
                      src={q.imageUrl}
                      alt={`Ilustrasi soal ${q.subjectName} kelas ${q.classLevel}`}
                      className="w-28 h-20"
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="text-sm text-slate-900 leading-relaxed line-clamp-3">{q.prompt}</p>
                    {q.imageUrl && (
                      <div className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>Dilengkapi foto pendukung</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end justify-end gap-1 shrink-0">
                <button onClick={() => setPreviewQ(q)} title="Preview soal" className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer">
                  <Eye className="w-4 h-4" />
                </button>
                <button onClick={() => openEdit(q, true)} title="Duplikasi soal" className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer">
                  <Copy className="w-4 h-4" />
                </button>
                <button onClick={() => openEdit(q, false)} title="Edit soal" className="p-2 text-blue-700 hover:bg-blue-50 rounded-lg cursor-pointer">
                  <Pencil className="w-4 h-4" />
                </button>
                <button onClick={() => handleDelete(q)} title="Hapus soal" className="p-2 text-red-700 hover:bg-red-50 rounded-lg cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-500">
            Tidak ada soal yang sesuai dengan filter.
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[92vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
              <h2 className="font-display text-base font-semibold text-slate-900">
                {editing ? 'Edit Soal' : 'Tambah Soal Baru'}
              </h2>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Mapel *</label>
                  <select required value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Kelas</label>
                  <select value={classLevel} onChange={(e) => setClassLevel(Number(e.target.value))} className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                    {[1, 2, 3, 4, 5, 6].map((g) => (
                      <option key={g} value={g}>Kelas {g}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Semester</label>
                  <select value={semester} onChange={(e) => setSemester(e.target.value as Semester)} className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                    <option value="Ganjil">Ganjil</option>
                    <option value="Genap">Genap</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Kesulitan</label>
                  <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)} className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                    <option value="Mudah">Mudah</option>
                    <option value="Sedang">Sedang</option>
                    <option value="Sulit">Sulit</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Jenis Soal</label>
                  <select value={type} onChange={(e) => setType(e.target.value as QuestionType)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                    {Object.entries(QUESTION_TYPE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Materi / Bab</label>
                  <input value={chapter} onChange={(e) => setChapter(e.target.value)} placeholder="Contoh: Pecahan" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Bobot Nilai</label>
                  <input type="number" min={1} max={100} value={weight} onChange={(e) => setWeight(Number(e.target.value))} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Pertanyaan *</label>
                <textarea required rows={3} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Tuliskan pertanyaan dengan bahasa yang jelas untuk siswa SD..." className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none" />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">URL Gambar Pendukung (Opsional)</label>
                <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://... atau /src/assets/images/..." className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              </div>

              {/* Dynamic options per type */}
              {(type === 'pg' || type === 'pg_kompleks') && (
                <div className="space-y-2.5 p-4 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="text-xs font-semibold text-slate-700">
                    Pilihan Jawaban &amp; Kunci ({type === 'pg' ? 'Pilih 1 kunci benar' : 'Centang semua jawaban benar'})
                  </div>
                  {options.map((opt, idx) => (
                    <div key={opt.key} className="flex items-center gap-2.5">
                      {type === 'pg' ? (
                        <input
                          type="radio"
                          name="pg-key"
                          checked={correctAnswer === opt.key}
                          onChange={() => setCorrectAnswer(opt.key)}
                          className="text-emerald-700"
                        />
                      ) : (
                        <input
                          type="checkbox"
                          checked={correctAnswers.includes(opt.key)}
                          onChange={() =>
                            setCorrectAnswers((prev) =>
                              prev.includes(opt.key) ? prev.filter((x) => x !== opt.key) : [...prev, opt.key]
                            )
                          }
                          className="rounded text-emerald-700"
                        />
                      )}
                      <span className="font-mono font-semibold text-xs w-5">{opt.key}.</span>
                      <input
                        value={opt.text}
                        onChange={(e) => {
                          const next = [...options];
                          next[idx] = { ...opt, text: e.target.value };
                          setOptions(next);
                        }}
                        placeholder={`Teks pilihan ${opt.key}`}
                        className="flex-1 px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                  ))}
                </div>
              )}

              {type === 'benar_salah' && (
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  <div className="text-xs font-semibold text-slate-700">Kunci Jawaban Benar / Salah</div>
                  <div className="flex gap-4">
                    {['Benar', 'Salah'].map((val) => (
                      <label key={val} className="flex items-center gap-2 text-sm cursor-pointer">
                        <input type="radio" name="bs-key" checked={correctAnswer === val} onChange={() => setCorrectAnswer(val)} />
                        <span>{val}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {type === 'menjodohkan' && (
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                  <div className="text-xs font-semibold text-slate-700">Pasangan Menjodohkan</div>
                  {matchingLeft.map((l, i) => (
                    <div key={l.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                      <input
                        value={l.text}
                        onChange={(e) => {
                          const next = [...matchingLeft];
                          next[i] = { ...l, text: e.target.value };
                          setMatchingLeft(next);
                        }}
                        placeholder={`Pernyataan ${i + 1}`}
                        className="sm:col-span-5 px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                      />
                      <select
                        value={matchingMap[l.id] || 'r1'}
                        onChange={(e) => setMatchingMap({ ...matchingMap, [l.id]: e.target.value })}
                        className="sm:col-span-2 px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                      >
                        {matchingRight.map((r, ri) => (
                          <option key={r.id} value={r.id}>Pasangan {ri + 1}</option>
                        ))}
                      </select>
                      <input
                        value={matchingRight[i]?.text || ''}
                        onChange={(e) => {
                          const next = [...matchingRight];
                          next[i] = { ...next[i], text: e.target.value };
                          setMatchingRight(next);
                        }}
                        placeholder={`Jawaban ${i + 1}`}
                        className="sm:col-span-5 px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                  ))}
                </div>
              )}

              {type === 'isian' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kunci Jawaban Isian Singkat (pisahkan alternatif dengan tanda <code className="font-mono">|</code>)
                  </label>
                  <input value={correctAnswer} onChange={(e) => setCorrectAnswer(e.target.value)} placeholder="Contoh: 2000|2.000" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
                </div>
              )}

              {type === 'uraian' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Pedoman Penskoran / Contoh Jawaban</label>
                  <textarea rows={2} value={correctAnswer} onChange={(e) => setCorrectAnswer(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Pembahasan (Opsional)</label>
                <textarea rows={2} value={explanation} onChange={(e) => setExplanation(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <select value={status} onChange={(e) => setStatus(e.target.value as 'draft' | 'published')} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                  <option value="published">Status: Dipublikasikan</option>
                  <option value="draft">Status: Draft</option>
                </select>
                <div className="flex gap-2 justify-end">
                  <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer">
                    Batal
                  </button>
                  <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer">
                    {saving ? 'Menyimpan...' : 'Simpan Soal'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {previewQ && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="text-xs text-slate-500">
                Preview Soal · {previewQ.subjectName} · {QUESTION_TYPE_LABELS[previewQ.type]}
              </div>
              <button onClick={() => setPreviewQ(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            {previewQ.imageUrl && sanitizeUrl(previewQ.imageUrl) && (
              <QuestionThumbnail
                src={previewQ.imageUrl}
                alt="Gambar pendukung soal"
                className="w-full h-60 object-contain"
              />
            )}
            <p className="text-base text-slate-900 leading-relaxed">{previewQ.prompt}</p>
            {previewQ.options && previewQ.options.length > 0 && (
              <div className="space-y-2">
                {previewQ.options.map((o) => (
                  <div key={o.key} className="p-3 rounded-lg border border-slate-200 text-sm text-slate-800 flex gap-2.5">
                    <span className="font-mono font-semibold text-blue-700">{o.key}.</span>
                    <span>{o.text}</span>
                  </div>
                ))}
              </div>
            )}
            {questionKeys[previewQ.id] && (
              <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 space-y-1">
                <div className="font-semibold">
                  Kunci Jawaban:{' '}
                  {previewQ.type === 'pg_kompleks'
                    ? (questionKeys[previewQ.id].correctAnswers || []).join(', ')
                    : previewQ.type === 'menjodohkan'
                      ? 'Sesuai pemetaan pasangan'
                      : questionKeys[previewQ.id].correctAnswer || '-'}
                </div>
                {questionKeys[previewQ.id].explanation && (
                  <div>Pembahasan: {questionKeys[previewQ.id].explanation}</div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Preset Pack Modal: Informatika Kelas 1 — Analisis Data */}
      {packModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  {INFORMATIKA_KELAS_1_PACK_META.title}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {INFORMATIKA_KELAS_1_PACK_META.pgCount} Pilihan Ganda ·{' '}
                  {INFORMATIKA_KELAS_1_PACK_META.pgKompleksCount} PG Kompleks ·{' '}
                  {INFORMATIKA_KELAS_1_PACK_META.imageCount} Foto Realistis · Semester{' '}
                  {INFORMATIKA_KELAS_1_PACK_META.semester} · Total Bobot{' '}
                  {INFORMATIKA_KELAS_1_PACK_META.totalWeight}
                </p>
              </div>
              <button
                onClick={() => !loadingPack && setPackModalOpen(false)}
                disabled={loadingPack}
                className="text-slate-400 hover:text-slate-700 cursor-pointer disabled:opacity-40"
                aria-label="Tutup modal paket soal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1 space-y-3">
              {!subjects.some(
                (s) =>
                  s.name.trim().toLowerCase() ===
                  INFORMATIKA_KELAS_1_PACK_META.subjectName.toLowerCase()
              ) && (
                <div className="p-3.5 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-900 leading-relaxed">
                  {session.role === 'admin' ? (
                    <>
                      Mata pelajaran <strong>Informatika</strong> belum ada di data master.
                      Sistem akan menambahkannya secara otomatis saat Anda menyimpan paket soal.
                    </>
                  ) : (
                    <>
                      Mata pelajaran <strong>Informatika</strong> belum terdaftar. Hubungi Admin
                      untuk menambahkannya terlebih dahulu sebelum memuat paket soal ini.
                    </>
                  )}
                </div>
              )}

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {packWithStatus.map((item, idx) => (
                  <div
                    key={idx}
                    className={`p-3.5 flex items-start gap-3.5 ${
                      item.exists ? 'bg-slate-50/70' : 'bg-white'
                    }`}
                  >
                    {item.imageUrl ? (
                      <QuestionThumbnail
                        src={item.imageUrl}
                        alt={`Foto soal nomor ${idx + 1}`}
                        className="w-20 h-15"
                      />
                    ) : (
                      <div className="w-20 h-15 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center font-mono tabular-nums text-xs font-semibold text-slate-400 shrink-0">
                        #{idx + 1}
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-semibold text-slate-700 tabular-nums">
                          #{idx + 1}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-blue-700">
                          {QUESTION_TYPE_LABELS[item.type]}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{item.difficulty}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">Bobot {item.weight}</span>
                        <span aria-hidden="true">·</span>
                        {item.exists ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Sudah ada
                          </span>
                        ) : (
                          <span className="text-slate-700 font-medium">Baru</span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm text-slate-800 leading-snug">
                        {item.prompt}
                      </p>
                      <div className="text-[11px] text-slate-500">
                        Kunci:{' '}
                        <span className="font-mono font-semibold text-emerald-700">
                          {item.type === 'pg_kompleks'
                            ? (item.correctAnswers || []).join(', ')
                            : item.correctAnswer}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
              <div className="text-xs text-slate-600 flex-1">
                {loadingPack ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 font-medium text-blue-700 tabular-nums">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Menyimpan soal ke Google Spreadsheet ({packProgress.current}/
                      {packProgress.total})...
                    </div>
                    <div className="w-full max-w-xs h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-700 transition-all duration-200"
                        style={{
                          width: `${
                            packProgress.total > 0
                              ? Math.round((packProgress.current / packProgress.total) * 100)
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                ) : (
                  <span className="tabular-nums">
                    {newPackCount > 0
                      ? `${newPackCount} soal baru siap disimpan · ${packWithStatus.length - newPackCount} duplikat akan dilewati.`
                      : 'Semua 15 soal sudah tersimpan di Bank Soal.'}
                  </span>
                )}
              </div>
              <div className="flex items-center justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setPackModalOpen(false)}
                  disabled={loadingPack}
                  className="px-4 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg cursor-pointer disabled:opacity-50"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={handleLoadInformatikaPack}
                  disabled={loadingPack || newPackCount === 0}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer disabled:opacity-50"
                >
                  {loadingPack ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <PackagePlus className="w-4 h-4" />
                  )}
                  {loadingPack ? 'Menyimpan...' : `Simpan ${newPackCount} Soal ke Bank Soal`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
