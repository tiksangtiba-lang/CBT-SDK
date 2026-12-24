import React, { useState } from 'react';
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  FileText,
  ClipboardList,
  Activity,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  BookOpen,
  Megaphone,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type { AppSession, SchoolProfile } from '../types/cbt';
import { DEFAULT_SCHOOL_LOGO } from '../lib/assets';
import { sanitizeUrl } from '../lib/crypto';

export type NavKey =
  | 'dashboard'
  | 'students'
  | 'teachers'
  | 'questions'
  | 'exams'
  | 'monitoring'
  | 'results'
  | 'master'
  | 'student_preview';

interface NavItem {
  key: NavKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: Array<'admin' | 'guru'>;
}

const NAV_ITEMS: NavItem[] = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'guru'] },
  { key: 'students', label: 'Data Siswa', icon: Users, roles: ['admin'] },
  { key: 'teachers', label: 'Akun Guru', icon: GraduationCap, roles: ['admin'] },
  { key: 'questions', label: 'Bank Soal', icon: FileText, roles: ['admin', 'guru'] },
  { key: 'exams', label: 'Paket Ujian', icon: ClipboardList, roles: ['admin', 'guru'] },
  { key: 'monitoring', label: 'Monitoring Ujian', icon: Activity, roles: ['admin', 'guru'] },
  { key: 'results', label: 'Hasil & Analisis', icon: BarChart3, roles: ['admin', 'guru'] },
  { key: 'master', label: 'Pengaturan & Info', icon: Settings, roles: ['admin'] },
  { key: 'student_preview', label: 'Portal Ujian Siswa', icon: UserCheck, roles: ['admin', 'guru'] },
];

interface DashboardLayoutProps {
  session: AppSession;
  school: SchoolProfile;
  activeNav: NavKey;
  onNavigate: (key: NavKey) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

export function DashboardLayout({
  session,
  school,
  activeNav,
  onNavigate,
  onLogout,
  children,
}: DashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const visibleItems = NAV_ITEMS.filter((item) =>
    item.roles.includes(session.role === 'admin' ? 'admin' : 'guru')
  );
  const currentLabel = visibleItems.find((i) => i.key === activeNav)?.label || 'Dashboard';
  const logoSrc = sanitizeUrl(school.logoUrl) || DEFAULT_SCHOOL_LOGO;

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      {/* Brand Header */}
      <div className="px-5 py-5 border-b border-slate-200 flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg border border-slate-200 bg-white overflow-hidden shrink-0 flex items-center justify-center">
          <img
            src={logoSrc}
            alt={`Logo ${school.name}`}
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain"
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-display font-bold text-slate-900 text-sm truncate">
            CBT SUMATIF SD
          </div>
          <div className="text-xs text-slate-500 truncate">{school.name}</div>
        </div>
        <button
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
          aria-label="Tutup menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const active = activeNav === item.key;
          return (
            <button
              key={item.key}
              onClick={() => {
                onNavigate(item.key);
                setSidebarOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-500'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Academic Info & User Footer */}
      <div className="p-4 border-t border-slate-200 space-y-3">
        <div className="text-xs text-slate-500 px-1 space-y-0.5">
          <div className="flex items-center gap-1.5 font-medium text-slate-700">
            <BookOpen className="w-3.5 h-3.5 text-blue-700 shrink-0" />
            <span>TA {school.academicYear} · {school.semester}</span>
          </div>
          {school.maintenanceMode && (
            <div className="flex items-center gap-1.5 text-amber-700 font-medium pt-1">
              <Megaphone className="w-3.5 h-3.5 shrink-0" />
              <span>Mode Pemeliharaan Aktif</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2.5 px-2 py-2 bg-slate-50 rounded-lg border border-slate-200">
          <div className="w-8 h-8 rounded-full bg-blue-700 text-white flex items-center justify-center text-xs font-semibold shrink-0">
            {session.displayName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-slate-900 truncate">
              {session.displayName}
            </div>
            <div className="text-[11px] text-slate-500 flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-blue-700 shrink-0" />
              <span>{session.role === 'admin' ? 'Administrator' : 'Guru Pengampu'}</span>
            </div>
          </div>
        </div>

        <button
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Keluar Aplikasi
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-50">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
              aria-label="Buka navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm text-slate-500">
                <span className="hidden sm:inline truncate">{school.name}</span>
                <span className="hidden sm:inline" aria-hidden="true">/</span>
                <span className="font-semibold text-slate-900 truncate">{currentLabel}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => onNavigate('student_preview')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5" />
              Uji Coba Siswa
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
