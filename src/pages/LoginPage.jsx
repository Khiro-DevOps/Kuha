import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ShieldCheck, Lock, Mail, ArrowRight, Eye, EyeOff, MonitorSmartphone } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { isValidStudentEmail, STUDENT_EMAIL_DOMAIN } from '../config/constants.js';
import { isSupabaseConfigured } from '../services/supabaseClient.js';
import { SoftButton, SoftCard } from '../components/soft/SoftUI.jsx';

export default function LoginPage() {
  const { isAuthenticated, homeRoute, login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [emailTouched, setEmailTouched] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to={homeRoute} replace />;
  }

  const emailInvalid = email.trim().length > 0 && !isValidStudentEmail(email);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setEmailTouched(true);

    if (!isValidStudentEmail(email)) {
      setError(`Please sign in with a valid ${STUDENT_EMAIL_DOMAIN} email address.`);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await login(email, password);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      navigate(res.redirectTo, { replace: true });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <div className="soft-card-sm mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl text-slate-900">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Registrar Express
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Document Appointment &amp; QR Kiosk System
          </p>
        </div>

        <SoftCard className="p-7">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-xs font-bold text-slate-600"
              >
                University Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onBlur={() => setEmailTouched(true)}
                  onChange={(e) => setEmail(e.target.value)}
                  className={`soft-input w-full py-2.5 pr-3.5 pl-10 text-sm text-slate-800 ${
                    emailTouched && emailInvalid ? 'border-rose-400' : ''
                  }`}
                  placeholder="name@uspf.edu.ph"
                />
              </div>
              {emailTouched && emailInvalid && (
                <p className="mt-1 text-[11px] font-semibold text-rose-600">
                  Must be a valid {STUDENT_EMAIL_DOMAIN} email address.
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-xs font-bold text-slate-600"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="soft-input w-full py-2.5 pr-10 pl-10 text-sm text-slate-800"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                {error}
              </div>
            )}

            <SoftButton
              type="submit"
              variant="primary"
              disabled={isSubmitting}
              className="w-full py-3"
            >
              <span>{isSubmitting ? 'Signing In…' : 'Sign In'}</span>
              <ArrowRight className="h-4 w-4" />
            </SoftButton>
          </form>
        </SoftCard>

        {/* Public Kiosk Quick-Access (No Sign-In Required) */}
        <Link
          to="/kiosk"
          className="soft-card-sm mt-4 flex items-center justify-between gap-3 p-4 transition hover:border-slate-400"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-800">
              <MonitorSmartphone className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-extrabold text-slate-900">
                Open Express Kiosk Terminal
              </p>
              <p className="text-[11px] text-slate-500">
                Public Station 1 &amp; 2 · No sign-in required
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-500" />
        </Link>

        <p className="mt-5 text-center text-[11px] text-slate-400">
          {isSupabaseConfigured
            ? 'Supabase Connected · Role Auto-Detection Active'
            : 'Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env to connect'}
        </p>
      </div>
    </div>
  );
}
