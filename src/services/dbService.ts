import type {
  SchoolProfile,
  ClassRoom,
  Subject,
  Teacher,
  Student,
  Question,
  QuestionKey,
  Exam,
  ExamSecret,
  ExamItem,
  ExamAttempt,
  StudentAnswer,
  ExamResult,
  Announcement,
  AuditLog,
  UserRole,
} from '../types/cbt';

export const DEFAULT_SCHOOL: SchoolProfile = {
  name: 'SDK Sang Timur Batu',
  tagline: 'Sistem Penilaian Digital Sekolah Dasar',
  npsn: '20539422',
  address: 'Jl. Panglima Sudirman No. 59 A, Ngaglik, Kota Batu',
  city: 'Kota Batu',
  principalName: 'Caecilia Winarni S.Pd., M.M.',
  logoUrl: '',
  academicYear: '2026/2027',
  semester: 'Genap',
  maintenanceMode: false,
  updatedAt: new Date().toISOString(),
};

/**
 * Token sesi disimpan HANYA di memori JS (bukan localStorage/sessionStorage)
 * agar tidak rentan pencurian lewat XSS.
 */
let inMemoryToken: string | null = null;

export function setSessionToken(token: string | null) {
  inMemoryToken = token;
}

export function getSessionToken(): string | null {
  return inMemoryToken;
}

export function clearSessionToken() {
  inMemoryToken = null;
}

export class GasApiError extends Error {
  code?: string;
  status?: number;
  constructor(message: string, code?: string, status?: number) {
    super(message);
    this.name = 'GasApiError';
    this.code = code;
    this.status = status;
  }
}

interface GasEnvelope<T> {
  ok: boolean;
  code?: string;
  error?: string;
  data?: T;
}

async function gasCall<T>(
  action: string,
  payload: Record<string, unknown> = {},
  includeToken = true
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (includeToken && inMemoryToken) {
    headers.Authorization = `Bearer ${inMemoryToken}`;
  }

  let res: Response;
  try {
    res = await fetch('/api/sheets', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        action,
        payload,
      }),
    });
  } catch {
    throw new GasApiError(
      'Tidak dapat terhubung ke server aplikasi. Periksa koneksi internet Anda.',
      'NETWORK_ERROR',
      0
    );
  }

  let body: GasEnvelope<T>;
  try {
    body = (await res.json()) as GasEnvelope<T>;
  } catch {
    throw new GasApiError(
      'Respon server tidak valid. Pastikan server API berjalan normal.',
      'INVALID_RESPONSE',
      res.status
    );
  }

  if (!res.ok || !body.ok) {
    throw new GasApiError(
      body.error || 'Terjadi kesalahan saat memproses permintaan ke Google Spreadsheet.',
      body.code,
      res.status
    );
  }

  return body.data as T;
}

function normalizeClasses(rows: ClassRoom[] | undefined): ClassRoom[] {
  return (rows || []).map((c) => ({
    ...c,
    id: String(c.id),
    name: String(c.name),
    gradeLevel: Number(c.gradeLevel || 1),
    capacity: c.capacity !== undefined && c.capacity !== ('' as unknown) ? Number(c.capacity) : 30,
  }));
}

function normalizeSubjects(rows: Subject[] | undefined): Subject[] {
  return (rows || []).map((s) => ({
    ...s,
    id: String(s.id),
    code: String(s.code),
    name: String(s.name),
  }));
}

// ---------- Health & Public ----------

export async function pingSheets(): Promise<{
  status: string;
  serverTime: string;
  spreadsheetName: string;
}> {
  return gasCall('ping', {}, false);
}

export async function fetchPublicSchoolAndBootstrap(): Promise<{
  school: SchoolProfile;
  needsBootstrap: boolean;
}> {
  const data = await gasCall<{ school: SchoolProfile; needsBootstrap: boolean }>(
    'get_public_school',
    {},
    false
  );
  return {
    school: data?.school || DEFAULT_SCHOOL,
    needsBootstrap: Boolean(data?.needsBootstrap),
  };
}

// ---------- Authentication ----------

export async function bootstrapFirstAdmin(
  fullName: string,
  email: string,
  password: string
): Promise<{ token: string; user: Teacher }> {
  const res = await gasCall<{ token: string; user: Teacher }>(
    'bootstrap_admin',
    { fullName, email, password },
    false
  );
  setSessionToken(res.token);
  return res;
}

export async function loginWithPassword(
  role: 'admin' | 'guru',
  email: string,
  password: string
): Promise<{ token: string; user: Teacher }> {
  const action = role === 'admin' ? 'login_admin' : 'login_teacher';
  const res = await gasCall<{ token: string; user: Teacher }>(
    action,
    { email, password },
    false
  );
  setSessionToken(res.token);
  return res;
}

export async function loginStudent(
  nis: string,
  password: string
): Promise<{ token: string; student: Student }> {
  const res = await gasCall<{ token: string; student: Student }>(
    'login_student',
    { nis, password },
    false
  );
  setSessionToken(res.token);
  return res;
}

// ---------- Dashboards ----------

export interface StaffDashboardData {
  school: SchoolProfile;
  classes: ClassRoom[];
  subjects: Subject[];
  teachers: Teacher[];
  students: Student[];
  questions: Question[];
  questionKeys: Record<string, QuestionKey>;
  exams: Exam[];
  examSecrets: Record<string, ExamSecret>;
  attempts: ExamAttempt[];
  results: ExamResult[];
  announcements: Announcement[];
}

export async function fetchStaffDashboard(): Promise<StaffDashboardData> {
  const data = await gasCall<StaffDashboardData>('staff_dashboard', {});
  return {
    school: data.school || DEFAULT_SCHOOL,
    classes: normalizeClasses(data.classes),
    subjects: normalizeSubjects(data.subjects),
    teachers: data.teachers || [],
    students: data.students || [],
    questions: data.questions || [],
    questionKeys: data.questionKeys || {},
    exams: data.exams || [],
    examSecrets: data.examSecrets || {},
    attempts: data.attempts || [],
    results: data.results || [],
    announcements: data.announcements || [],
  };
}

export interface StudentDashboardData {
  school: SchoolProfile;
  student: Student;
  exams: Exam[];
  attempts: ExamAttempt[];
  results: ExamResult[];
  announcements: Announcement[];
}

export async function fetchStudentDashboard(
  studentId?: string
): Promise<StudentDashboardData> {
  const data = await gasCall<StudentDashboardData>('student_dashboard', {
    ...(studentId ? { studentId } : {}),
  });
  return {
    school: data.school || DEFAULT_SCHOOL,
    student: data.student,
    exams: data.exams || [],
    attempts: data.attempts || [],
    results: data.results || [],
    announcements: data.announcements || [],
  };
}

// ---------- School, Classes, Subjects ----------

export async function saveSchoolProfile(profile: SchoolProfile): Promise<void> {
  await gasCall('save_school', { ...profile });
}

export async function saveClassRoom(cls: Partial<ClassRoom> & { name: string; gradeLevel: number }): Promise<string> {
  const res = await gasCall<{ id: string }>('save_class', { ...cls });
  return res.id;
}

export async function removeClassRoom(id: string): Promise<void> {
  await gasCall('delete_class', { id });
}

export async function saveSubject(sbj: Partial<Subject> & { code: string; name: string }): Promise<string> {
  const res = await gasCall<{ id: string }>('save_subject', { ...sbj });
  return res.id;
}

export async function removeSubject(id: string): Promise<void> {
  await gasCall('delete_subject', { id });
}

// ---------- Teachers ----------

export async function saveTeacher(
  teacher: Partial<Teacher> & {
    fullName: string;
    email: string;
    role: 'guru' | 'admin';
    active: boolean;
    plainPassword?: string;
  }
): Promise<string> {
  const res = await gasCall<{ id: string }>('save_teacher', { ...teacher });
  return res.id;
}

export async function removeTeacher(teacher: Teacher): Promise<void> {
  await gasCall('delete_teacher', { id: teacher.id });
}

// ---------- Students ----------

export async function createOrUpdateStudent(input: {
  id?: string;
  nis: string;
  nisn?: string;
  fullName: string;
  classId: string;
  className: string;
  absen: number;
  gender?: 'L' | 'P' | '';
  academicYear: string;
  active: boolean;
  plainPassword?: string;
}): Promise<string> {
  const res = await gasCall<{ id: string }>('save_student', { ...input });
  return res.id;
}

export async function resetStudentPassword(
  student: Student,
  newPassword: string
): Promise<void> {
  await gasCall('reset_student_password', {
    studentId: student.id,
    newPassword,
  });
}

export async function removeStudent(studentId: string): Promise<void> {
  await gasCall('delete_student', { id: studentId });
}

// ---------- Question Bank ----------

export async function saveQuestionWithKey(
  q: Omit<Question, 'id' | 'createdByUid'> & { id?: string; createdByUid?: string },
  key: Omit<QuestionKey, 'questionId' | 'updatedByUid'>
): Promise<string> {
  const res = await gasCall<{ id: string }>('save_question', {
    ...q,
    key,
  });
  return res.id;
}

export async function removeQuestion(id: string): Promise<void> {
  await gasCall('delete_question', { id });
}

// ---------- Exams ----------

export async function saveExamWithSnapshot(
  exam: Omit<Exam, 'id' | 'createdByUid'> & { id?: string; createdByUid?: string },
  tokenCode: string,
  selectedQuestionIds: string[]
): Promise<string> {
  const res = await gasCall<{ id: string }>('save_exam', {
    ...exam,
    tokenCode,
    selectedQuestionIds,
  });
  return res.id;
}

export async function removeExam(id: string): Promise<void> {
  await gasCall('delete_exam', { id });
}

export async function listExamItems(examId: string): Promise<ExamItem[]> {
  return gasCall<ExamItem[]>('list_exam_items', { examId });
}

// ---------- Attempts & Exam Runner ----------

export async function listExamAttempts(examId?: string): Promise<ExamAttempt[]> {
  return gasCall<ExamAttempt[]>('list_attempts', {
    examId: examId || 'all',
  });
}

export async function startOrResumeAttempt(
  examId: string,
  options?: { studentId?: string; tokenCode?: string }
): Promise<{
  attempt: ExamAttempt;
  items: ExamItem[];
  answers: Record<string, StudentAnswer>;
  exam: Exam;
}> {
  return gasCall('start_attempt', {
    examId,
    ...(options?.studentId ? { studentId: options.studentId } : {}),
    ...(options?.tokenCode ? { tokenCode: options.tokenCode } : {}),
  });
}

export async function saveStudentAnswer(
  attemptId: string,
  questionId: string,
  value: string,
  doubtful: boolean,
  answeredCount: number
): Promise<void> {
  await gasCall('save_answer', {
    attemptId,
    questionId,
    value,
    doubtful,
    answeredCount,
  });
}

export async function submitAndGradeAttempt(
  attemptId: string,
  reason: 'selesai' | 'waktu_habis' = 'selesai'
): Promise<{ result?: ExamResult; alreadySubmitted?: boolean }> {
  return gasCall('submit_attempt', { attemptId, reason });
}

export async function addExtraTimeToAttempt(
  attempt: ExamAttempt,
  minutes: number
): Promise<void> {
  await gasCall('add_extra_time', { attemptId: attempt.id, minutes });
}

export async function resetExamAttempt(attempt: ExamAttempt): Promise<void> {
  await gasCall('reset_attempt', { attemptId: attempt.id });
}

// ---------- Essay Grading & Results ----------

export async function getEssayGradingData(
  examId: string,
  attemptId: string
): Promise<{ items: ExamItem[]; answers: Record<string, StudentAnswer> }> {
  return gasCall('get_essay_grading_data', { examId, attemptId });
}

export async function saveManualEssayScore(
  attemptId: string,
  questionId: string,
  manualScore: number,
  manualFeedback: string
): Promise<{ result: ExamResult | null }> {
  return gasCall('grade_essay', {
    attemptId,
    questionId,
    manualScore,
    manualFeedback,
  });
}

export async function togglePublishResult(
  resultId: string,
  published: boolean
): Promise<void> {
  await gasCall('toggle_publish_result', { resultId, published });
}

// ---------- Announcements & Audit ----------

export async function saveAnnouncement(ann: Partial<Announcement> & {
  title: string;
  content: string;
  targetRole: 'semua' | 'guru' | 'siswa';
}): Promise<string> {
  const res = await gasCall<{ id: string }>('save_announcement', { ...ann });
  return res.id;
}

export async function removeAnnouncement(id: string): Promise<void> {
  await gasCall('delete_announcement', { id });
}

export async function listAuditLogs(): Promise<AuditLog[]> {
  return gasCall<AuditLog[]>('list_audit_logs', {});
}

export async function seedDemoDatabase(): Promise<void> {
  await gasCall('seed_demo', {});
}

export async function writeAuditLog(
  _actorName: string,
  _actorRole: UserRole,
  _action: string,
  _target: string,
  _details?: string
): Promise<void> {
  // Dicatat otomatis oleh backend Google Apps Script untuk menjaga integritas log.
}
