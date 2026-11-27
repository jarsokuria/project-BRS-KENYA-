import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  BarChart3,
  Bell,
  Building2,
  ClipboardCheck,
  FilePlus2,
  Home,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { AdminPortal, AdminSection } from './components/AdminPortal.tsx';
import { ApplicantPortal, ApplicantSection } from './components/ApplicantPortal.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import { OfficerPortal, OfficerSection } from './components/OfficerPortal.tsx';
import { apiFetch } from './lib/api.ts';
import { auth, googleAuthProvider } from './lib/firebase.ts';
import { UserProfile } from './types.ts';

type WorkspaceMode = 'applicant' | 'officer' | 'admin';

export default function App() {
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  const [viewMode, setViewMode] = useState<'landing' | 'portal'>('landing');
  const [workspace, setWorkspace] = useState<WorkspaceMode>('applicant');
  const [applicantSection, setApplicantSection] = useState<ApplicantSection>('overview');
  const [officerSection, setOfficerSection] = useState<OfficerSection>('applications');
  const [adminSection, setAdminSection] = useState<AdminSection>('monitoring');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const syncUserWithBackend = useCallback(async () => {
    try {
      const res = await apiFetch<{ user: UserProfile }>('/api/auth/me');
      setUserProfile(res.user);
      if (res.user.role === 'officer') {
        setWorkspace('officer');
      } else if (res.user.role === 'admin') {
        setWorkspace('admin');
      } else {
        setWorkspace('applicant');
      }
      setAuthError('');
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sync account with registry.');
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        await syncUserWithBackend();
      } else {
        setUserProfile(null);
        setViewMode('landing');
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, [syncUserWithBackend]);

  const handleSignIn = async () => {
    setAuthError('');
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleAuthProvider);
      await syncUserWithBackend();
      setViewMode('portal');
    } catch (err: unknown) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Sign-in was cancelled or blocked by your browser popup settings.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setUserProfile(null);
    setViewMode('landing');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center space-y-2">
          <div className="h-8 w-8 rounded-full border-2 border-emerald-700 border-t-transparent animate-spin mx-auto" />
          <p className="text-xs font-medium text-slate-600">Loading BizRegister Kenya...</p>
        </div>
      </div>
    );
  }

  if (viewMode === 'landing' || !userProfile) {
    return (
      <>
        {authError && (
          <div
            className="fixed bottom-4 right-4 z-50 max-w-md rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900 shadow-lg"
            role="alert"
          >
            <div className="flex items-start justify-between gap-3">
              <span>{authError}</span>
              <button
                type="button"
                onClick={() => setAuthError('')}
                className="font-semibold text-rose-700 hover:underline cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
        <LandingPage
          user={userProfile}
          authLoading={authBusy}
          onSignIn={handleSignIn}
          onOpenPortal={() => setViewMode('portal')}
        />
      </>
    );
  }

  const canAccessOfficer = userProfile.role === 'officer' || userProfile.role === 'admin';
  const canAccessAdmin = userProfile.role === 'admin';

  const breadcrumbLabel =
    workspace === 'applicant'
      ? 'Applicant Portal'
      : workspace === 'officer'
      ? 'Government Officer Desk'
      : 'System Administrator Console';

  const sidebarNav = (
    <div className="flex h-full flex-col justify-between bg-slate-900 text-slate-100 p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2 pt-1">
          <button
            type="button"
            onClick={() => setViewMode('landing')}
            className="text-base font-bold tracking-tight text-white hover:text-emerald-300 transition-colors cursor-pointer text-left"
          >
            BizRegister Kenya
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation"
            className="lg:hidden rounded p-1 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Role Workspace Switcher for Staff / Admin */}
        {(canAccessOfficer || canAccessAdmin) && (
          <div className="space-y-1.5 border-y border-slate-800 py-3">
            <p className="px-2 text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Workspace
            </p>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => {
                  setWorkspace('applicant');
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  workspace === 'applicant'
                    ? 'bg-emerald-700 text-white'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Building2 className="h-4 w-4 shrink-0" />
                <span>Applicant Portal</span>
              </button>
              {canAccessOfficer && (
                <button
                  type="button"
                  onClick={() => {
                    setWorkspace('officer');
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                    workspace === 'officer'
                      ? 'bg-emerald-700 text-white'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>Officer Desk</span>
                </button>
              )}
              {canAccessAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setWorkspace('admin');
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                    workspace === 'admin'
                      ? 'bg-emerald-700 text-white'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <Settings className="h-4 w-4 shrink-0" />
                  <span>Admin Console</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Contextual Navigation Links */}
        <nav className="space-y-1">
          <p className="px-2 text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-2">
            Navigation
          </p>

          {workspace === 'applicant' && (
            <>
              {[
                { id: 'overview', label: 'Applications & Status', Icon: Building2 },
                { id: 'reservations', label: 'Name Reservations', Icon: Search },
                { id: 'wizard', label: 'Register Business', Icon: FilePlus2 },
                { id: 'profile', label: 'Reusable Profile', Icon: UserCheck },
                { id: 'notifications', label: 'Notifications', Icon: Bell },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setApplicantSection(item.id as ApplicantSection);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                    applicantSection === item.id
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                  }`}
                >
                  <item.Icon className="h-4 w-4 shrink-0 text-slate-400" />
                  <span>{item.label}</span>
                </button>
              ))}
            </>
          )}

          {workspace === 'officer' && (
            <>
              {[
                { id: 'applications', label: 'Applications Queue', Icon: ClipboardCheck },
                { id: 'reservations', label: 'Name Reservations', Icon: Search },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setOfficerSection(item.id as OfficerSection);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                    officerSection === item.id
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                  }`}
                >
                  <item.Icon className="h-4 w-4 shrink-0 text-slate-400" />
                  <span>{item.label}</span>
                </button>
              ))}
            </>
          )}

          {workspace === 'admin' && (
            <>
              {[
                { id: 'monitoring', label: 'Monitoring & Reports', Icon: BarChart3 },
                { id: 'users', label: 'Users & Officers', Icon: Users },
                { id: 'configs', label: 'System Configs', Icon: Settings },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setAdminSection(item.id as AdminSection);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                    adminSection === item.id
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                  }`}
                >
                  <item.Icon className="h-4 w-4 shrink-0 text-slate-400" />
                  <span>{item.label}</span>
                </button>
              ))}
            </>
          )}
        </nav>
      </div>

      <div className="border-t border-slate-800 pt-4 space-y-3">
        <div className="px-2">
          <p className="text-xs font-semibold text-white truncate">
            {userProfile.fullName || userProfile.email}
          </p>
          <p className="text-[11px] text-slate-400 truncate">
            {userProfile.email} · {userProfile.role}
          </p>
        </div>

        <div className="flex flex-col gap-1">
          <button
            type="button"
            onClick={() => setViewMode('landing')}
            className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            <Home className="h-4 w-4" />
            <span>Public Portal Home</span>
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-rose-300 hover:bg-slate-800 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[260px] shrink-0 border-r border-slate-200 sticky top-0 h-screen">
        {sidebarNav}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[260px] h-full shadow-xl">{sidebarNav}</div>
          <div
            className="flex-1 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-500 truncate">
              <span className="font-semibold text-slate-900">BizRegister Kenya</span>
              <span aria-hidden="true">/</span>
              <span className="truncate">{breadcrumbLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline text-xs text-slate-500">
              {userProfile.fullName || userProfile.email} ·{' '}
              <span className="capitalize font-medium text-slate-700">{userProfile.role}</span>
            </span>
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-8 max-w-[1280px] w-full mx-auto">
          {workspace === 'applicant' && (
            <ApplicantPortal
              user={userProfile}
              activeSection={applicantSection}
              onChangeSection={setApplicantSection}
              onUserUpdated={setUserProfile}
            />
          )}
          {workspace === 'officer' && canAccessOfficer && (
            <OfficerPortal
              activeSection={officerSection}
              onChangeSection={setOfficerSection}
            />
          )}
          {workspace === 'admin' && canAccessAdmin && (
            <AdminPortal activeSection={adminSection} />
          )}
        </main>
      </div>
    </div>
  );
}
