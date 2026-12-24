import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Student, Question, ExamResult, SchoolProfile, Exam } from '../types/cbt';

// --- Students Excel ---
export function downloadStudentTemplate() {
  const rows = [
    {
      NIS: '2026031',
      NISN: '0123456201',
      'Nama Lengkap': 'Contoh Siswa Pertama',
      Kelas: '5A',
      'No Absen': 1,
      'Jenis Kelamin (L/P)': 'L',
      'Tahun Ajaran': '2026/2027',
      'Password Awal': 'siswa123',
    },
  ];
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template Siswa');
  XLSX.writeFile(wb, 'Template_Import_Siswa_CBT_SD.xlsx');
}

export function exportStudentsExcel(students: Student[]) {
  const rows = students.map((s) => ({
    NIS: s.nis,
    NISN: s.nisn || '-',
    'Nama Lengkap': s.fullName,
    Kelas: s.className,
    'No Absen': s.absen,
    'Jenis Kelamin': s.gender || '-',
    'Tahun Ajaran': s.academicYear,
    Status: s.active ? 'Aktif' : 'Nonaktif',
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data Siswa');
  XLSX.writeFile(wb, `Data_Siswa_CBT_SD_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export interface ImportedStudentRow {
  nis: string;
  nisn: string;
  fullName: string;
  className: string;
  absen: number;
  gender: 'L' | 'P' | '';
  academicYear: string;
  plainPassword: string;
}

export async function parseStudentsExcel(file: File): Promise<ImportedStudentRow[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws);
  return json
    .map((r) => ({
      nis: String(r['NIS'] ?? r['nis'] ?? '').trim(),
      nisn: String(r['NISN'] ?? r['nisn'] ?? '').trim(),
      fullName: String(r['Nama Lengkap'] ?? r['nama'] ?? r['Nama'] ?? '').trim(),
      className: String(r['Kelas'] ?? r['kelas'] ?? '').trim(),
      absen: Number(r['No Absen'] ?? r['absen'] ?? 1) || 1,
      gender: (['L', 'P'].includes(String(r['Jenis Kelamin (L/P)'] ?? r['Jenis Kelamin'] ?? '').toUpperCase())
        ? String(r['Jenis Kelamin (L/P)'] ?? r['Jenis Kelamin']).toUpperCase()
        : '') as 'L' | 'P' | '',
      academicYear: String(r['Tahun Ajaran'] ?? '2026/2027').trim(),
      plainPassword: String(r['Password Awal'] ?? r['password'] ?? 'siswa123').trim() || 'siswa123',
    }))
    .filter((r) => r.nis && r.fullName && r.className);
}

// --- Questions Excel ---
export function downloadQuestionTemplate() {
  const rows = [
    {
      'Mata Pelajaran': 'Matematika',
      Kelas: 5,
      Semester: 'Ganjil',
      'Tahun Ajaran': '2026/2027',
      'Materi/Bab': 'Pecahan',
      'Jenis Soal': 'pg',
      Pertanyaan: 'Hasil dari 2/5 + 1/5 adalah ...',
      'Opsi A': '1/5',
      'Opsi B': '2/5',
      'Opsi C': '3/5',
      'Opsi D': '4/5',
      'Kunci Jawaban': 'C',
      Bobot: 10,
      'Tingkat Kesulitan': 'Mudah',
      Pembahasan: 'Penyebut sudah sama, pembilang dijumlahkan: 2+1 = 3.',
    },
  ];
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template Soal');
  XLSX.writeFile(wb, 'Template_Import_Bank_Soal_CBT_SD.xlsx');
}

export interface ImportedQuestionRow {
  subjectName: string;
  classLevel: number;
  semester: 'Ganjil' | 'Genap';
  academicYear: string;
  chapter: string;
  type: Question['type'];
  prompt: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  answerKey: string;
  weight: number;
  difficulty: Question['difficulty'];
  explanation: string;
}

export async function parseQuestionsExcel(file: File): Promise<ImportedQuestionRow[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws);
  const validTypes = ['pg', 'pg_kompleks', 'benar_salah', 'menjodohkan', 'isian', 'uraian'];
  return json
    .map((r) => {
      const rawType = String(r['Jenis Soal'] ?? 'pg').trim().toLowerCase();
      const rawDiff = String(r['Tingkat Kesulitan'] ?? 'Sedang').trim();
      return {
        subjectName: String(r['Mata Pelajaran'] ?? 'Matematika').trim(),
        classLevel: Math.min(6, Math.max(1, Number(r['Kelas'] ?? 5) || 5)),
        semester: (String(r['Semester'] ?? 'Ganjil').trim() === 'Genap' ? 'Genap' : 'Ganjil') as 'Ganjil' | 'Genap',
        academicYear: String(r['Tahun Ajaran'] ?? '2026/2027').trim(),
        chapter: String(r['Materi/Bab'] ?? '').trim(),
        type: (validTypes.includes(rawType) ? rawType : 'pg') as Question['type'],
        prompt: String(r['Pertanyaan'] ?? '').trim(),
        optionA: String(r['Opsi A'] ?? '').trim(),
        optionB: String(r['Opsi B'] ?? '').trim(),
        optionC: String(r['Opsi C'] ?? '').trim(),
        optionD: String(r['Opsi D'] ?? '').trim(),
        answerKey: String(r['Kunci Jawaban'] ?? '').trim(),
        weight: Number(r['Bobot'] ?? 10) || 10,
        difficulty: (['Mudah', 'Sedang', 'Sulit'].includes(rawDiff) ? rawDiff : 'Sedang') as Question['difficulty'],
        explanation: String(r['Pembahasan'] ?? '').trim(),
      };
    })
    .filter((r) => r.prompt.length > 0);
}

// --- Results Excel & PDF ---
export function exportResultsExcel(results: ExamResult[], fileName = 'Rekap_Nilai_CBT_SD') {
  const rows = results.map((r, idx) => ({
    No: idx + 1,
    NIS: r.studentNis || '-',
    'Nama Siswa': r.studentName,
    Kelas: r.className || '-',
    Ujian: r.examTitle || '-',
    'Mata Pelajaran': r.subjectName || '-',
    Benar: r.correctCount ?? '-',
    Salah: r.wrongCount ?? '-',
    'Tidak Dijawab': r.unansweredCount ?? '-',
    'Skor Perolehan': r.rawScore ?? 0,
    'Skor Maksimal': r.maxScore,
    'Nilai Akhir': r.finalScore,
    KKM: r.kkm ?? 75,
    Status: r.essayPending ? 'Menunggu Koreksi Esai' : r.isPassed ? 'Tuntas' : 'Belum Tuntas',
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Hasil Ujian');
  XLSX.writeFile(wb, `${fileName}_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportResultsPdf(
  school: SchoolProfile,
  exam: Exam | undefined,
  results: ExamResult[],
  classFilterLabel: string,
  teacherName: string
) {
  const docPdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Header
  docPdf.setFillColor(29, 78, 216);
  docPdf.rect(0, 0, 210, 4, 'F');

  docPdf.setFont('helvetica', 'bold');
  docPdf.setFontSize(15);
  docPdf.setTextColor(15, 23, 42);
  docPdf.text(school.name.toUpperCase(), 14, 18);

  docPdf.setFont('helvetica', 'normal');
  docPdf.setFontSize(9);
  docPdf.setTextColor(71, 85, 105);
  docPdf.text(school.tagline || 'Sistem Penilaian Digital Sekolah Dasar', 14, 23);
  docPdf.text(`${school.address || ''} ${school.city || ''} · NPSN: ${school.npsn || '-'}`, 14, 28);

  docPdf.setDrawColor(203, 213, 225);
  docPdf.line(14, 32, 196, 32);

  // Report title
  docPdf.setFont('helvetica', 'bold');
  docPdf.setFontSize(12);
  docPdf.setTextColor(15, 23, 42);
  docPdf.text('LAPORAN HASIL PENILAIAN SUMATIF', 14, 41);

  docPdf.setFont('helvetica', 'normal');
  docPdf.setFontSize(9.5);
  docPdf.setTextColor(51, 65, 85);
  docPdf.text(`Ujian: ${exam ? exam.title : 'Semua Ujian'}`, 14, 48);
  docPdf.text(`Kelas: ${classFilterLabel}`, 14, 53);
  docPdf.text(`Tahun Ajaran / Semester: ${school.academicYear} · ${school.semester}`, 115, 48);
  docPdf.text(`Tanggal Cetak: ${new Date().toLocaleDateString('id-ID')}`, 115, 53);
  docPdf.text(`Guru / Pengawas: ${teacherName}`, 14, 58);

  // Summary box
  const scores = results.map((r) => r.finalScore);
  const avg = scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : '0';
  const max = scores.length ? Math.max(...scores).toFixed(1) : '0';
  const min = scores.length ? Math.min(...scores).toFixed(1) : '0';
  const passed = results.filter((r) => r.isPassed && !r.essayPending).length;

  docPdf.setFillColor(248, 250, 252);
  docPdf.rect(14, 63, 182, 13, 'F');
  docPdf.setFont('helvetica', 'bold');
  docPdf.setFontSize(9);
  docPdf.text(
    `Peserta: ${results.length}   ·   Rata-rata: ${avg}   ·   Tertinggi: ${max}   ·   Terendah: ${min}   ·   Tuntas: ${passed} siswa`,
    18,
    71
  );

  // Table
  autoTable(docPdf, {
    startY: 82,
    head: [['No', 'NIS', 'Nama Siswa', 'Kelas', 'Benar', 'Salah', 'Nilai Akhir', 'Status']],
    body: results.map((r, i) => [
      i + 1,
      r.studentNis || '-',
      r.studentName,
      r.className || '-',
      r.correctCount ?? '-',
      r.wrongCount ?? '-',
      r.finalScore.toFixed(1),
      r.essayPending ? 'Menunggu Esai' : r.isPassed ? 'Tuntas' : 'Belum Tuntas',
    ]),
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [29, 78, 216], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  const finalY = (docPdf as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 140;
  docPdf.setFont('helvetica', 'normal');
  docPdf.setFontSize(9);
  docPdf.text(`Mengetahui,`, 140, finalY + 14);
  docPdf.text(`Kepala ${school.name}`, 140, finalY + 19);
  docPdf.setFont('helvetica', 'bold');
  docPdf.text(school.principalName || '.........................', 140, finalY + 36);

  docPdf.save(`Laporan_Nilai_CBT_SD_${new Date().toISOString().slice(0, 10)}.pdf`);
}
