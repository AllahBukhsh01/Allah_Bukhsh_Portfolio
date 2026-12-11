import { useState } from 'react';
import { type User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowLeft,
  KeyRound,
  Lock,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import {
  ADMIN_PRIMARY_EMAIL,
  signInWithEmailAdmin,
  signInWithGoogleAdmin,
  signOutAdmin,
} from '../../lib/firebase';

interface AdminAuthGateProps {
  user: User | null;
  authReady: boolean;
  isAuthorizedAdmin: boolean;
  onNavigatePortfolio: () => void;
}

export function AdminAuthGate({
  user,
  authReady,
  isAuthorizedAdmin,
  onNavigatePortfolio,
}: AdminAuthGateProps) {
  const [authTab, setAuthTab] = useState<'google' | 'password'>('google');
  const [email, setEmail] = useState(ADMIN_PRIMARY_EMAIL);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await signInWithGoogleAdmin();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Google sign-in failed.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setErrorMsg('Enter both email and password.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      await signInWithEmailAdmin(email, password);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('operation-not-allowed')) {
        setErrorMsg(
          'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method). Use Google Sign-In above for instant access.',
        );
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  if (!authReady) {
    return (
      <div className="fixed inset-0 bg-[#F7F6F2] flex items-center justify-center p-6">
        <div className="text-sm font-mono text-slate-600">
          Verifying administrator session...
        </div>
      </div>
    );
  }

  // Signed in, but not verified/allowlisted admin
  if (user && !isAuthorizedAdmin) {
    return (
      <div className="fixed inset-0 bg-[#F7F6F2] overflow-y-auto flex items-center justify-center p-6 select-text">
        <div className="w-full max-w-md rounded-2xl bg-white border border-stone-200 shadow-sm p-7 space-y-5">
          <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-display font-bold text-slate-900">
              Admin Access Required
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
              Signed in as{' '}
              <span className="font-mono font-semibold text-slate-900">
                {user.email || user.uid}
              </span>
              . Only verified portfolio administrator accounts ({ADMIN_PRIMARY_EMAIL}) can edit the 3D world.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void signOutAdmin()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              Sign Out & Switch Account
            </button>
            <button
              type="button"
              onClick={onNavigatePortfolio}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-slate-700 text-sm font-medium cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Back to 3D World
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-[#F7F6F2] overflow-y-auto flex items-center justify-center p-4 sm:p-6 select-text">
      <div className="w-full max-w-md space-y-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onNavigatePortfolio}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            View Live 3D Portfolio
          </button>
          <span className="text-xs font-mono text-slate-500">
            /admin
          </span>
        </div>

        <div className="rounded-2xl bg-white border border-stone-200 shadow-sm p-6 sm:p-8 space-y-6">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700 shrink-0">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl font-display font-bold text-slate-900">
                Portfolio Studio Admin
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Sign in to manage projects, certificates, skills, experience, and 3D world settings.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 p-1 rounded-xl bg-stone-100 border border-stone-200">
            <button
              type="button"
              onClick={() => {
                setAuthTab('google');
                setErrorMsg(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                authTab === 'google'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Google Sign-In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab('password');
                setErrorMsg(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                authTab === 'password'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Email & Password
            </button>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl border border-rose-200 bg-rose-50 text-xs text-rose-800 leading-relaxed">
              {errorMsg}
            </div>
          )}

          {authTab === 'google' ? (
            <div className="space-y-4">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleGoogleSignIn()}
                className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <Lock className="w-4 h-4" aria-hidden="true" />
                <span>{busy ? 'Opening Google Sign-In...' : 'Continue with Google'}</span>
              </button>
              <p className="text-xs text-slate-500 text-center">
                Authorized admin account:{' '}
                <span className="font-mono text-slate-700">{ADMIN_PRIMARY_EMAIL}</span>
              </p>
            </div>
          ) : (
            <form onSubmit={(e) => void handlePasswordSignIn(e)} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Admin Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter admin password"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <KeyRound className="w-4 h-4" aria-hidden="true" />
                <span>{busy ? 'Signing In...' : 'Sign In with Email'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
