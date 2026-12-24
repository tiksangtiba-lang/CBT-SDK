import React, { useEffect, useState, useCallback } from 'react';
import { Loader2 } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastProvider, useToast } from './components/Toast';
import { DashboardLayout, type NavKey } from './layouts/DashboardLayout';
import { LoginPage } from './pages/auth/LoginPage';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { StudentsPage } from './pages/admin/StudentsPage';
import { TeachersPage } from './pages/admin/TeachersPage';
import { MasterDataPage } from './pages/admin/MasterDataPage';
import { QuestionBankPage } from './pages/teacher/QuestionBankPage';
import { ExamsPage } from './pages/teacher/ExamsPage';
import { MonitoringPage } from './pages/teacher/MonitoringPage';
import { GradingAndResultsPage } from './pages/teacher/GradingAndResultsPage';
import { StudentPortalPage } from './pages/student/StudentPortalPage';
import { ExamRunnerPage } from './pages/student/ExamRunnerPage';
import {
  DEFAULT_SCHOOL,
  GasApiError,
  fetchPublicSchoolAndBootstrap,
  bootstrapFirstAdmin,
  loginWithPassword,
  loginStudent,
  clearSessionToken,
  fetchStaffDashboard,
  fetchStudentDashboard,
  startOrResumeAttempt,
  seedDemoDatabase,
} from './services/dbService';
import type {
  AppSession,
  SchoolProfile,
  ClassRoom,
  Subject,
  Teacher,
  Student,
  Question,
  QuestionKey,
  Exam,
  ExamSecret,
  ExamAttempt,
  ExamResult,
  Announcement,
  ExamItem,
  StudentAnswer,
} from './types/cbt';

function AppInner() {
  const { notify } = useToast();
  const [bootReady, setBootReady] = useState(false);
  const [gasConfigured, setGasConfigured] = useState(true);
  const [needsBootstrap, setNeedsBootstrap] = useState(false);
  const [connectionError, setConnectionError] = useState('');

  const [session, setSession] = useState<AppSession | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const [school, setSchool] = useState<SchoolProfile>(DEFAULT_SCHOOL);
  const [activeNav, setActiveNav] = useState<NavKey>('dashboard');

  // Data store (loaded from Google Spreadsheet via /api/sheets)
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [questionKeys, setQuestionKeys] = useState<Record<string, QuestionKey>>({});
  const [exams, setExams] = useState<Exam[]>([]);
  const [examSecrets, setExamSecrets] = useState<Record<string, ExamSecret>>({});
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [results, setResults] = useState<ExamResult[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [dataLoading, setDataLoading] = useState(false);

  // Student Preview / Active Exam runner
  const [previewStudent, setPreviewStudent] = useState<Student | null>(null);
  const [runningExam, setRunningExam] = useState<{
    exam: Exam;
    attempt: ExamAttempt;
    items: ExamItem[];
    initialAnswers: Record<string, StudentAnswer>;
    student: Student;
  } | null>(null);

  const checkConnection = useCallback(async () => {
    setConnectionError('');
    try {
      const info = await fetchPublicSchoolAndBootstrap();
      setSchool(info.school);
      setNeedsBootstrap(info.needsBootstrap);
      setGasConfigured(true);
    } catch (err) {
      if (err instanceof GasApiError && err.code === 'GAS_NOT_CONFIGURED') {
        setGasConfigured(false);
        setConnectionError('');
      } else {
        setGasConfigured(true);
        setConnectionError(
          err instanceof Error
            ? err.message
            : 'Gagal menghubungi server Google Spreadsheet. Periksa koneksi lalu coba lagi.'
        );
      }
    } finally {
      setBootReady(true);
    }
  }, []);

  useEffect(() => {
    checkConnection();
  }, [checkConnection]);

  const refreshStaffData = useCallback(async () => {
    setDataLoading(true);
    try {
      const data = await fetchStaffDashboard();
      setSchool(data.school);
      setClasses(data.classes);
      setSubjects(data.subjects);
      setTeachers(data.teachers);
      setStudents(data.students);
      setQuestions(data.questions);
      setQuestionKeys(data.questionKeys);
      setExams(data.exams);
      setExamSecrets(data.examSecrets);
      setAttempts(data.attempts);
      setResults(data.results);
      setAnnouncements(data.announcements);
      if (data.students.length > 0) {
        setPreviewStudent((prev) => prev || data.students.find((s) => s.className === '5A') || data.students[0]);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memuat data dari Google Spreadsheet.';
      notify(msg, 'error');
    } finally {
      setDataLoading(false);
    }
  }, [notify]);

  const refreshStudentData = useCallback(async () => {
    setDataLoading(true);
    try {
      const data = await fetchStudentDashboard();
      setSchool(data.school);
      setExams(data.exams);
      setAttempts(data.attempts);
      setResults(data.results);
      setAnnouncements(data.announcements);
      setSession((prev) =>
        prev && prev.role === 'siswa' ? { ...prev, student: data.student } : prev
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memuat daftar ujian siswa.';
      notify(msg, 'error');
    } finally {
      setDataLoading(false);
    }
  }, [notify]);

  const handleStaffLogin = async (role: 'admin' | 'guru', email: string, password: string) => {
    setAuthError('');
    setAuthLoading(true);
    try {
      const res = await loginWithPassword(role, email, password);
      const nextSession: AppSession = {
        uid: res.user.id,
        email: res.user.email,
        displayName: res.user.fullName,
        role: res.user.role,
        teacher: res.user,
      };
      setSession(nextSession);
      setActiveNav('dashboard');
      await refreshStaffData();
      notify(`Selamat datang, ${nextSession.displayName}!`, 'success');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Email atau password tidak sesuai.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleBootstrapAdmin = async (fullName: string, email: string, password: string) => {
    setAuthError('');
    setAuthLoading(true);
    try {
      const res = await bootstrapFirstAdmin(fullName, email, password);
      setNeedsBootstrap(false);
      const nextSession: AppSession = {
        uid: res.user.id,
        email: res.user.email,
        displayName: res.user.fullName,
        role: 'admin',
        teacher: res.user,
      };
      setSession(nextSession);
      setActiveNav('dashboard');
      await refreshStaffData();
      notify('Akun Administrator pertama berhasil dibuat!', 'success');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal membuat akun Admin pertama.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleStudentLogin = async (nis: string, password: string) => {
    setAuthError('');
    setAuthLoading(true);
    try {
      const res = await loginStudent(nis, password);
      const nextSession: AppSession = {
        uid: res.student.id,
        email: res.student.nis,
        displayName: res.student.fullName,
        role: 'siswa',
        student: res.student,
      };
      setSession(nextSession);
      await refreshStudentData();
      notify(`Selamat mengerjakan ujian, ${res.student.fullName}!`, 'success');
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'NIS atau password salah, atau akun siswa tidak aktif.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    clearSessionToken();
    setRunningExam(null);
    setSession(null);
    setActiveNav('dashboard');
    setClasses([]);
    setSubjects([]);
    setTeachers([]);
    setStudents([]);
    setQuestions([]);
    setQuestionKeys({});
    setExams([]);
    setExamSecrets({});
    setAttempts([]);
    setResults([]);
    setAnnouncements([]);
    setPreviewStudent(null);
    await checkConnection();
    notify('Anda telah keluar dari aplikasi.', 'info');
  };

  const handleSeedDemo = async () => {
    try {
      await seedDemoDatabase();
      notify('Data demo berhasil dimuat ke Google Spreadsheet!', 'success');
      await refreshStaffData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal memuat data demo.', 'error');
    }
  };

  const handleStartExam = async (exam: Exam, targetStudent: Student, tokenCode?: string) => {
    try {
      const res = await startOrResumeAttempt(exam.id, {
        studentId: session?.role === 'siswa' ? undefined : targetStudent.id,
        tokenCode,
      });
      if (!res.items || res.items.length === 0) {
        notify('Paket ujian ini belum memiliki soal.', 'error');
        return;
      }
      setRunningExam({
        exam: res.exam || exam,
        attempt: res.attempt,
        items: res.items,
        initialAnswers: res.answers || {},
        student: targetStudent,
      });
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal memulai sesi ujian.', 'error');
      throw err;
    }
  };

  if (!bootReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex items-center gap-3 text-slate-600 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-blue-700" />
          Memuat CBT SUMATIF SD...
        </div>
      </div>
    );
  }

  // Not logged in
  if (!session) {
    return (
      <LoginPage
        school={school}
        authLoading={authLoading}
        gasConfigured={gasConfigured}
        needsBootstrap={needsBootstrap}
        connectionError={connectionError}
        error={authError}
        onStaffLogin={handleStaffLogin}
        onBootstrapAdmin={handleBootstrapAdmin}
        onStudentLogin={handleStudentLogin}
        onRetryConnection={checkConnection}
      />
    );
  }

  // Active Exam Runner View
  if (runningExam) {
    return (
      <ExamRunnerPage
        school={school}
        student={runningExam.student}
        exam={runningExam.exam}
        attempt={runningExam.attempt}
        items={runningExam.items}
        initialAnswers={runningExam.initialAnswers}
        onFinished={async () => {
          setRunningExam(null);
          if (session.role === 'siswa') {
            await refreshStudentData();
          } else {
            await refreshStaffData();
          }
        }}
      />
    );
  }

  // Student Portal View (logged in directly as student)
  if (session.role === 'siswa' && session.student) {
    return (
      <StudentPortalPage
        school={school}
        student={session.student}
        exams={exams}
        attempts={attempts}
        results={results}
        announcements={announcements}
        onStartExam={(exam, tokenCode) => handleStartExam(exam, session.student!, tokenCode)}
        onLogout={handleLogout}
      />
    );
  }

  // Staff previewing Student Portal
  if (activeNav === 'student_preview') {
    const activeStudent = previewStudent || students[0];
    if (!activeStudent) {
      return (
        <DashboardLayout
          session={session}
          school={school}
          activeNav={activeNav}
          onNavigate={setActiveNav}
          onLogout={handleLogout}
        >
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Belum Ada Data Siswa untuk Diuji
            </h2>
            <p className="text-sm text-slate-600">
              Tambahkan siswa atau klik <strong>Muat Data Demo Sekolah</strong> di Dashboard terlebih dahulu.
            </p>
            <button
              onClick={() => setActiveNav('dashboard')}
              className="px-4 py-2 bg-blue-700 text-white text-sm font-medium rounded-lg cursor-pointer"
            >
              Kembali ke Dashboard
            </button>
          </div>
        </DashboardLayout>
      );
    }
    return (
      <StudentPortalPage
        school={school}
        student={activeStudent}
        allStudents={students}
        exams={exams}
        examSecrets={examSecrets}
        attempts={attempts}
        results={results}
        announcements={announcements}
        isStaffPreview
        onSelectPreviewStudent={(s) => setPreviewStudent(s)}
        onStartExam={(exam, tokenCode) => handleStartExam(exam, activeStudent, tokenCode)}
        onLogout={handleLogout}
        onBackToAdmin={() => setActiveNav('dashboard')}
      />
    );
  }

  const demoSeeded = students.length > 0 || questions.length > 0;

  // Admin / Guru Dashboard Shell
  return (
    <DashboardLayout
      session={session}
      school={school}
      activeNav={activeNav}
      onNavigate={setActiveNav}
      onLogout={handleLogout}
    >
      {dataLoading && students.length === 0 && exams.length === 0 ? (
        <div className="py-20 flex items-center justify-center gap-3 text-slate-600 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-blue-700" />
          Mengambil data dari Google Spreadsheet...
        </div>
      ) : (
        <>
          {activeNav === 'dashboard' && (
            <AdminDashboard
              session={session}
              students={students}
              teachers={teachers}
              classes={classes}
              subjects={subjects}
              questions={questions}
              exams={exams}
              attempts={attempts}
              results={results}
              demoSeeded={demoSeeded}
              onSeedDemo={handleSeedDemo}
              onNavigate={setActiveNav}
            />
          )}
          {activeNav === 'students' && session.role === 'admin' && (
            <StudentsPage
              session={session}
              school={school}
              students={students}
              classes={classes}
              onRefresh={refreshStaffData}
            />
          )}
          {activeNav === 'teachers' && session.role === 'admin' && (
            <TeachersPage
              session={session}
              teachers={teachers}
              subjects={subjects}
              classes={classes}
              onRefresh={refreshStaffData}
            />
          )}
          {activeNav === 'questions' && (
            <QuestionBankPage
              session={session}
              school={school}
              questions={questions}
              questionKeys={questionKeys}
              subjects={subjects}
              onRefresh={refreshStaffData}
            />
          )}
          {activeNav === 'exams' && (
            <ExamsPage
              session={session}
              school={school}
              exams={exams}
              examSecrets={examSecrets}
              subjects={subjects}
              classes={classes}
              questions={questions}
              onRefresh={refreshStaffData}
            />
          )}
          {activeNav === 'monitoring' && (
            <MonitoringPage
              session={session}
              exams={exams}
              classes={classes}
              students={students}
            />
          )}
          {activeNav === 'results' && (
            <GradingAndResultsPage
              session={session}
              school={school}
              exams={exams}
              results={results}
              attempts={attempts}
              classes={classes}
              subjects={subjects}
              onRefresh={refreshStaffData}
            />
          )}
          {activeNav === 'master' && session.role === 'admin' && (
            <MasterDataPage
              session={session}
              school={school}
              classes={classes}
              subjects={subjects}
              announcements={announcements}
              onRefresh={refreshStaffData}
            />
          )}
        </>
      )}
    </DashboardLayout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AppInner />
      </ToastProvider>
    </ErrorBoundary>
  );
}
