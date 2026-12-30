import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Building2,
  Code2,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { ApiError, loginAccount, registerAccount } from '../lib/api';
import type { User, UserRole } from '../types';
import FlutterSdkPanel from './FlutterSdkPanel';

interface AuthScreenProps {
  onAuthenticated: (user: User) => void;
}

export default function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('resident');
  const [roomNumber, setRoomNumber] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showFlutterModal, setShowFlutterModal] = useState(false);

  const handleModeSwitch = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setError(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please enter your email address and password.');
      return;
    }

    if (mode === 'register') {
      if (fullName.trim().length < 2) {
        setError('Please enter your full name (at least 2 characters).');
        return;
      }
      if (password.length < 8) {
        setError('Password must be at least 8 characters long.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const response =
        mode === 'login'
          ? await loginAccount({ email: trimmedEmail, password })
          : await registerAccount({
              fullName: fullName.trim(),
              email: trimmedEmail,
              password,
              role,
              roomNumber: role === 'resident' ? roomNumber.trim() : undefined,
            });
      onAuthenticated(response.user);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to reach the authentication server. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:grid lg:grid-cols-12">
      {/* Left / Top Architectural Showcase */}
      <div className="relative h-44 sm:h-56 lg:h-auto lg:col-span-5 bg-slate-900 overflow-hidden shrink-0">
        <img
          src="/src/assets/images/hostel_courtyard_architecture_1797530751918.jpg"
          alt="Meridian Court student residence courtyard"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-slate-950/30" />

        <div className="relative z-10 h-full flex flex-col justify-between p-5 sm:p-8 lg:p-10 text-white">
          <div className="flex items-center justify-between gap-4">
            <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap">
              Meridian Court
            </span>
            <button
              type="button"
              onClick={() => setShowFlutterModal(true)}
              className="lg:hidden min-h-[40px] px-3 py-1.5 rounded-lg bg-white/15 backdrop-blur-xs text-xs font-medium text-white hover:bg-white/25 transition flex items-center gap-1.5 whitespace-nowrap"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>Flutter API</span>
            </button>
          </div>

          <div className="max-w-md">
            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight leading-tight text-balance">
              Hostel monitoring and resident notices in one place.
            </h1>
            <p className="hidden lg:block mt-3 text-sm text-slate-200 leading-relaxed">
              Sign in or register an account to check live room occupancy, maintenance status, and official hostel announcements across Blocks A, B, and C.
            </p>
            <div className="hidden lg:flex flex-col gap-2.5 mt-6 pt-6 border-t border-white/15 text-xs text-slate-200">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-blue-300 shrink-0" />
                <span>Salted scrypt passwords and HMAC-SHA256 Bearer authentication</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Building2 className="w-4 h-4 text-blue-300 shrink-0" />
                <span>Live room occupancy, maintenance flags, and inspection history</span>
              </div>
              <div className="flex items-center gap-2.5">
                <UserCheck className="w-4 h-4 text-blue-300 shrink-0" />
                <span>Role-based access for Residents and Hostel Wardens</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right / Main Authentication Form */}
      <div className="flex-1 lg:col-span-7 flex flex-col justify-between p-5 sm:p-8 lg:p-12">
        <div className="hidden lg:flex items-center justify-end">
          <button
            type="button"
            onClick={() => setShowFlutterModal(true)}
            className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors flex items-center gap-2 whitespace-nowrap"
          >
            <Code2 className="w-4 h-4 text-blue-700" />
            <span>View Flutter API Client</span>
          </button>
        </div>

        <div className="w-full max-w-md mx-auto my-auto py-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
            {/* Segmented Mode Switcher */}
            <div
              className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl mb-6"
              role="tablist"
              aria-label="Authentication mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => handleModeSwitch('login')}
                className={`min-h-[44px] text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => handleModeSwitch('register')}
                className={`min-h-[44px] text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Create Account
              </button>
            </div>

            <div className="mb-6">
              <h2 className="font-display text-xl font-bold text-slate-900">
                {mode === 'login' ? 'Sign in to your account' : 'Register for hostel access'}
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                {mode === 'login'
                  ? 'Access room status and official notices with your credentials.'
                  : 'Create a resident or warden profile connected to the live API.'}
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {mode === 'register' && (
                <div>
                  <label htmlFor="full-name" className="block text-sm font-medium text-slate-700 mb-1.5">
                    Full Name
                  </label>
                  <input
                    id="full-name"
                    type="text"
                    required
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Ayesha Rahman"
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
                  />
                </div>
              )}

              <div>
                <label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Email Address
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@university.edu"
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
                />
              </div>

              {mode === 'register' && (
                <>
                  <div>
                    <span className="block text-sm font-medium text-slate-700 mb-1.5">
                      Account Role
                    </span>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setRole('resident')}
                        className={`min-h-[48px] px-3 py-2.5 rounded-xl border text-left transition-colors ${
                          role === 'resident'
                            ? 'border-blue-700 bg-blue-50/70 text-blue-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div className="text-sm font-semibold">Resident</div>
                        <div className="text-xs text-slate-500">View rooms & notices</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setRole('warden')}
                        className={`min-h-[48px] px-3 py-2.5 rounded-xl border text-left transition-colors ${
                          role === 'warden'
                            ? 'border-blue-700 bg-blue-50/70 text-blue-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div className="text-sm font-semibold">Warden</div>
                        <div className="text-xs text-slate-500">Manage rooms & post</div>
                      </button>
                    </div>
                  </div>

                  {role === 'resident' && (
                    <div>
                      <label htmlFor="room-number" className="block text-sm font-medium text-slate-700 mb-1.5">
                        Assigned Room <span className="text-slate-400 font-normal">(optional)</span>
                      </label>
                      <input
                        id="room-number"
                        type="text"
                        value={roomNumber}
                        onChange={(e) => setRoomNumber(e.target.value)}
                        placeholder="e.g. A-102"
                        className="w-full min-h-[44px] px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
                      />
                    </div>
                  )}
                </>
              )}

              <div>
                <label htmlFor="password" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter your password'}
                    className="w-full min-h-[44px] pl-3.5 pr-12 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-800"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] px-4 py-3 mt-2 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 text-white text-sm font-semibold transition active:scale-[0.99] flex items-center justify-center gap-2"
              >
                <Lock className="w-4 h-4" />
                <span>
                  {submitting
                    ? mode === 'login'
                      ? 'Signing in...'
                      : 'Creating account...'
                    : mode === 'login'
                    ? 'Sign In'
                    : 'Create Account'}
                </span>
              </button>
            </form>

            <div className="mt-5 pt-5 border-t border-slate-100 text-center text-xs text-slate-500">
              {mode === 'login' ? (
                <>
                  First time here?{' '}
                  <button
                    type="button"
                    onClick={() => handleModeSwitch('register')}
                    className="font-semibold text-blue-700 hover:underline py-1"
                  >
                    Create a Resident or Warden account
                  </button>
                </>
              ) : (
                <>
                  Already registered?{' '}
                  <button
                    type="button"
                    onClick={() => handleModeSwitch('login')}
                    className="font-semibold text-blue-700 hover:underline py-1"
                  >
                    Sign in instead
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        <footer className="text-center lg:text-left text-xs text-slate-400 pt-2">
          Meridian Court Residence · Protected by server-side scrypt & Bearer verification
        </footer>
      </div>

      {showFlutterModal && (
        <FlutterSdkPanel isModal onClose={() => setShowFlutterModal(false)} />
      )}
    </div>
  );
}
