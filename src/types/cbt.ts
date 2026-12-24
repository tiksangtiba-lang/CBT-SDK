export type UserRole = 'admin' | 'guru' | 'siswa';

export type QuestionType =
  | 'pg'
  | 'pg_kompleks'
  | 'benar_salah'
  | 'menjodohkan'
  | 'isian'
  | 'uraian';

export type Difficulty = 'Mudah' | 'Sedang' | 'Sulit';

export type AssessmentType =
  | 'Sumatif Harian'
  | 'Sumatif Tengah Semester'
  | 'Sumatif Akhir Semester'
  | 'Sumatif Akhir Tahun'
  | 'Penilaian Lainnya';

export type ExamStatus = 'draft' | 'terjadwal' | 'aktif' | 'selesai';

export type AttemptStatus = 'berlangsung' | 'selesai' | 'waktu_habis' | 'direset';

export type Semester = 'Ganjil' | 'Genap';

export interface SchoolProfile {
  name: string;
  tagline?: string;
  npsn?: string;
  address?: string;
  city?: string;
  principalName?: string;
  logoUrl?: string;
  academicYear: string;
  semester: Semester;
  maintenanceMode: boolean;
  updatedAt: string;
}

export interface ClassRoom {
  id: string;
  name: string;
  gradeLevel: number;
  homeroomTeacher?: string;
  academicYear: string;
  capacity?: number;
  updatedAt?: string;
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  description?: string;
  color?: string;
}

export interface Teacher {
  id: string;
  fullName: string;
  nip?: string;
  email: string;
  role: 'guru' | 'admin';
  subjectNames?: string[];
  classNames?: string[];
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Student {
  id: string;
  nis: string;
  nisn?: string;
  fullName: string;
  classId: string;
  className: string;
  absen: number;
  gender?: 'L' | 'P' | '';
  academicYear: string;
  active: boolean;
  passwordHash?: string;
  passwordSalt?: string;
  ownerUid?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface QuestionOption {
  key: string; // 'A', 'B', 'C', 'D'
  text: string;
}

export interface MatchingItem {
  id: string;
  text: string;
}

export interface Question {
  id: string;
  subjectId: string;
  subjectName: string;
  classLevel: number;
  semester: Semester;
  academicYear: string;
  chapter?: string;
  type: QuestionType;
  prompt: string;
  imageUrl?: string;
  options?: QuestionOption[];
  matchingLeft?: MatchingItem[];
  matchingRight?: MatchingItem[];
  weight: number;
  difficulty: Difficulty;
  status: 'draft' | 'published';
  createdByUid: string;
  createdByName?: string;
  updatedAt?: string;
}

export interface QuestionKey {
  questionId: string;
  correctAnswer?: string; // pg: 'A', benar_salah: 'Benar'/'Salah', isian: 'jakarta'
  correctAnswers?: string[]; // pg_kompleks: ['A','C']
  matchingMap?: Record<string, string>; // leftId -> rightId
  explanation?: string;
  updatedByUid: string;
  updatedAt?: string;
}

export interface Exam {
  id: string;
  title: string;
  assessmentType: AssessmentType;
  subjectId: string;
  subjectName: string;
  classIds: string[];
  classNames?: string[];
  semester: Semester;
  academicYear: string;
  examDate?: string;
  startTime?: string;
  endTime?: string;
  durationMinutes: number;
  questionCount: number;
  kkm: number;
  instructions?: string;
  status: ExamStatus;
  shuffleQuestions?: boolean;
  shuffleOptions?: boolean;
  showScoreImmediately?: boolean;
  showExplanation?: boolean;
  maxAttempts?: number;
  hasEssay?: boolean;
  tokenRequired?: boolean;
  createdByUid: string;
  createdByName?: string;
  updatedAt?: string;
}

export interface ExamSecret {
  examId: string;
  tokenCode: string;
  updatedAt?: string;
}

export interface ExamItem {
  id: string;
  questionId: string;
  orderIndex: number;
  type: QuestionType;
  prompt: string;
  imageUrl?: string;
  options?: QuestionOption[];
  matchingLeft?: MatchingItem[];
  matchingRight?: MatchingItem[];
  weight: number;
  difficulty?: string;
}

export interface ExamAttempt {
  id: string;
  examId: string;
  examTitle?: string;
  studentId: string;
  studentNis?: string;
  studentName: string;
  classId: string;
  className?: string;
  ownerUid: string;
  status: AttemptStatus;
  startedAt: string;
  endsAt: string;
  submittedAt?: string;
  extraMinutes?: number;
  answeredCount?: number;
  totalQuestions: number;
  lastActivityAt?: string;
  questionOrder?: string[];
}

export interface StudentAnswer {
  questionId: string;
  value: string; // serialized answer: 'A', 'A,C', 'Benar', JSON for matching, or text
  doubtful: boolean;
  manualScore?: number;
  manualFeedback?: string;
  gradedByUid?: string;
  updatedAt?: string;
}

export interface ExamResult {
  id: string;
  examId: string;
  examTitle?: string;
  attemptId: string;
  studentId: string;
  studentNis?: string;
  studentName: string;
  classId: string;
  className?: string;
  subjectId?: string;
  subjectName?: string;
  semester?: Semester;
  academicYear?: string;
  ownerUid: string;
  correctCount?: number;
  wrongCount?: number;
  unansweredCount?: number;
  rawScore?: number;
  maxScore: number;
  finalScore: number;
  kkm?: number;
  isPassed?: boolean;
  isFinal: boolean;
  published: boolean;
  essayPending?: boolean;
  gradedAt?: string;
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  targetRole: 'semua' | 'guru' | 'siswa';
  createdByName?: string;
  createdAt?: string;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  target: string;
  details?: string;
  createdAt?: string;
}

export interface AppSession {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  student?: Student;
  teacher?: Teacher;
}

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  pg: 'Pilihan Ganda',
  pg_kompleks: 'Pilihan Ganda Kompleks',
  benar_salah: 'Benar / Salah',
  menjodohkan: 'Menjodohkan',
  isian: 'Isian Singkat',
  uraian: 'Uraian / Esai',
};

export const EXAM_STATUS_LABELS: Record<ExamStatus, string> = {
  draft: 'Draft',
  terjadwal: 'Terjadwal',
  aktif: 'Aktif',
  selesai: 'Selesai',
};

export const ATTEMPT_STATUS_LABELS: Record<AttemptStatus, string> = {
  berlangsung: 'Sedang Mengerjakan',
  selesai: 'Sudah Selesai',
  waktu_habis: 'Waktu Habis',
  direset: 'Direset',
};
