import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Award,
  Briefcase,
  ExternalLink,
  FolderKanban,
  Globe,
  GraduationCap,
  LogOut,
  User as UserIcon,
} from 'lucide-react';
import {
  ADMIN_PRIMARY_EMAIL,
  auth,
  signOutAdmin,
} from '../../lib/firebase';
import {
  bootstrapAdminRecord,
  seedDefaultPortfolioIfEmpty,
} from '../../data/portfolioService';
import type { LivePortfolioState } from '../../hooks/usePortfolioData';
import { AdminAuthGate } from './AdminAuthGate';
import {
  ProfileEditor,
  WorldSettingsEditor,
} from './ProfileAndWorldEditors';
import {
  CertificationsEditor,
  ProjectsEditor,
} from './ProjectsAndCertsEditors';
import {
  ExperienceEditor,
  SkillsEducationEditor,
} from './SkillsExperienceEditors';
import { ToastContainer, type ToastItem } from './Toast';

type AdminTab =
  | 'profile'
  | 'projects'
  | 'certifications'
  | 'skills'
  | 'experience'
  | 'world';

const NAV_ITEMS: { id: AdminTab; label: string; icon: typeof UserIcon }[] = [
  { id: 'profile', label: 'Profile & 3D Avatar', icon: UserIcon },
  { id: 'projects', label: 'Projects & Live Demos', icon: FolderKanban },
  { id: 'certifications', label: 'Certifications', icon: Award },
  { id: 'skills', label: 'Skills & Education', icon: GraduationCap },
  { id: 'experience', label: 'Experience', icon: Briefcase },
  { id: 'world', label: '3D World Settings', icon: Globe },
];

interface AdminDashboardProps {
  portfolio: LivePortfolioState;
  onNavigatePortfolio: () => void;
}

export function AdminDashboard({
  portfolio,
  onNavigatePortfolio,
}: AdminDashboardProps) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>('projects');
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const seededThisSessionRef = useRef(false);

  const pushToast = useCallback(
    (kind: 'success' | 'error' | 'info', title: string, detail?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, kind, title, detail }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    [],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const isAuthorizedAdmin = Boolean(
    user &&
      user.email?.toLowerCase() === ADMIN_PRIMARY_EMAIL &&
      user.emailVerified,
  );

  const { refreshFromFirestore } = portfolio;

  // Auto-bootstrap admin document & seed initial Phase 1 portfolio records once on first admin login
  useEffect(() => {
    if (!authReady || !isAuthorizedAdmin || seededThisSessionRef.current) return;
    seededThisSessionRef.current = true;

    void (async () => {
      try {
        await bootstrapAdminRecord();
        const res = await seedDefaultPortfolioIfEmpty(false);
        if (res.seeded) {
          await refreshFromFirestore();
          pushToast(
            'success',
            'Database initialized',
            'All Phase 1 projects, certificates, skills, experience, and profile records were seeded.',
          );
        }
      } catch (err) {
        pushToast(
          'error',
          'Auto-seed check encountered an issue',
          err instanceof Error ? err.message : 'Check Firestore rules and network.',
        );
      }
    })();
  }, [authReady, isAuthorizedAdmin, pushToast, refreshFromFirestore]);

  if (!authReady || !user || !isAuthorizedAdmin) {
    return (
      <AdminAuthGate
        user={user}
        authReady={authReady}
        isAuthorizedAdmin={isAuthorizedAdmin}
        onNavigatePortfolio={onNavigatePortfolio}
      />
    );
  }

  return (
    <div className="fixed inset-0 bg-[#F7F6F2] text-slate-900 flex flex-col overflow-hidden select-text">
      {/* Top Bar */}
      <header className="h-16 px-4 sm:px-6 bg-white border-b border-stone-200 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-teal-600 text-white flex items-center justify-center font-display font-bold text-sm shrink-0">
            AB
          </div>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-display font-bold text-slate-900 truncate">
              3D Portfolio Studio Admin
            </h1>
            <p className="text-[11px] font-mono text-slate-500 truncate">
              {user.email}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onNavigatePortfolio}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            <span>View Live 3D Portfolio</span>
          </button>

          <button
            type="button"
            onClick={() => void signOutAdmin()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-xs sm:text-sm font-medium text-slate-700 cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
        {/* Sidebar Navigation */}
        <aside className="md:w-64 bg-white border-b md:border-b-0 md:border-r border-stone-200 p-3 md:p-4 shrink-0 overflow-x-auto md:overflow-y-auto">
          <nav
            aria-label="Admin sections"
            className="flex md:flex-col gap-1"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer text-left ${
                    active
                      ? 'bg-teal-600 text-white shadow-sm'
                      : 'text-slate-700 hover:bg-stone-100'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="hidden md:block mt-6 pt-5 border-t border-stone-200 px-2 space-y-2 text-xs text-slate-500">
            <div className="flex items-center justify-between font-mono tabular-nums">
              <span>Projects</span>
              <span className="font-semibold text-slate-800">
                {portfolio.projects.length}
              </span>
            </div>
            <div className="flex items-center justify-between font-mono tabular-nums">
              <span>Certificates</span>
              <span className="font-semibold text-slate-800">
                {portfolio.certifications.length}
              </span>
            </div>
            <div className="flex items-center justify-between font-mono tabular-nums">
              <span>Skills</span>
              <span className="font-semibold text-slate-800">
                {portfolio.skills.length}
              </span>
            </div>
            <div className="flex items-center justify-between font-mono tabular-nums">
              <span>Roles</span>
              <span className="font-semibold text-slate-800">
                {portfolio.experience.length}
              </span>
            </div>
          </div>
        </aside>

        {/* Workspace Content */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-8">
          <div className="max-w-5xl mx-auto pb-16">
            {activeTab === 'profile' && (
              <ProfileEditor
                profile={portfolio.profile}
                onSynced={portfolio.refreshFromFirestore}
                onToast={pushToast}
              />
            )}
            {activeTab === 'projects' && (
              <ProjectsEditor
                projects={portfolio.projects}
                onSynced={portfolio.refreshFromFirestore}
                onToast={pushToast}
              />
            )}
            {activeTab === 'certifications' && (
              <CertificationsEditor
                certifications={portfolio.certifications}
                onSynced={portfolio.refreshFromFirestore}
                onToast={pushToast}
              />
            )}
            {activeTab === 'skills' && (
              <SkillsEducationEditor
                skills={portfolio.skills}
                education={portfolio.education}
                onSynced={portfolio.refreshFromFirestore}
                onToast={pushToast}
              />
            )}
            {activeTab === 'experience' && (
              <ExperienceEditor
                experience={portfolio.experience}
                onSynced={portfolio.refreshFromFirestore}
                onToast={pushToast}
              />
            )}
            {activeTab === 'world' && (
              <WorldSettingsEditor
                worldConfig={portfolio.worldConfig}
                onSynced={portfolio.refreshFromFirestore}
                onToast={pushToast}
              />
            )}
          </div>
        </main>
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
