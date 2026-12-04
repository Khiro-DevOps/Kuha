import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  GraduationCap,
  MonitorSmartphone,
  ShieldCheck,
  Lock,
  Mail,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { isValidStudentEmail, ROLES, STUDENT_EMAIL_DOMAIN } from '../config/constants.js';
import { isSupabaseConfigured } from '../services/supabaseClient.js';
import { SoftButton, SoftCard } from '../components/soft/SoftUI.jsx';

const ROLE_META = [
  {
    role: ROLES.STUDENT,
    label: 'Student',
    sub: 'PWA Ticket Wallet',
    icon: GraduationCap,
  },
  {
    role: ROLES.KIOSK,
    label: 'Kiosk',
    sub: 'Station 1 & 2',
    icon: MonitorSmartphone,
  },
  {
    role: ROLES.REGISTRAR,
    label: 'Registrar',
    sub: 'Ops Dashboard',
    icon: ShieldCheck,
  },
];

export default function LoginPage() {
  const { isAuthenticated, homeRoute, login } = useAuth();
  const navigate = useNavigate();

  const [selectedRole, setSelectedRole] = useState(ROLES.STUDENT);
  const [email, setEmail] = useState('');
  const [emailTouched, setEmailTouched] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const studentEmailInvalid =
    selectedRole === ROLES.STUDENT &&
    email.trim().length > 0 &&
    !isValidStudentEmail(email);

  if (isAuthenticated) {
    return <Navigate to={homeRoute} replace />;
  }

  const handleRoleSelect = (role) => {
    setSelectedRole(role);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setEmailTouched(true);

    if (selectedRole === ROLES.STUDENT && !isValidStudentEmail(email)) {
      setError(`Student accounts must use a valid ${STUDENT_EMAIL_DOMAIN} email address.`);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await login(email, password, selectedRole);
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
          <div className="mb-5">
            <p className="mb-2.5 text-xs font-bold tracking-wider uppercase text-slate-500">
              Select Role
            </p>
            <div className="grid grid-cols-3 gap-2.5">
              {ROLE_META.map(({ role, label, sub, icon: Icon }) => {
                const active = selectedRole === role;
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => handleRoleSelect(role)}
                    className={`flex flex-col items-center rounded-xl px-2 py-3 text-center transition-all cursor-pointer ${
                      active
                        ? 'border border-slate-900 bg-slate-900 text-white'
                        : 'soft-btn text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon
                      className={`mb-1.5 h-5 w-5 ${
                        active ? 'text-white' : 'text-slate-500'
                      }`}
                    />
                    <span className="text-xs font-extrabold">{label}</span>
                    <span
                      className={`mt-0.5 text-[10px] ${
                        active ? 'text-slate-300' : 'text-slate-400'
                      }`}
                    >
                      {sub}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-xs font-bold text-slate-600"
              >
                University Email / Terminal ID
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
                    emailTouched && studentEmailInvalid ? 'border-rose-400' : ''
                  }`}
                  placeholder={
                    selectedRole === ROLES.STUDENT
                      ? 'juan.delacruz@uspf.edu.ph'
                      : 'staff@uspf.edu.ph'
                  }
                />
              </div>
              {emailTouched && studentEmailInvalid && (
                <p className="mt-1 text-[11px] font-semibold text-rose-600">
                  Must be a valid {STUDENT_EMAIL_DOMAIN} student email.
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
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="soft-input w-full py-2.5 pr-3.5 pl-10 text-sm text-slate-800"
                  placeholder="••••••••"
                />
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
              <span>
                {isSubmitting
                  ? 'Signing In…'
                  : `Sign In as ${ROLE_META.find((r) => r.role === selectedRole)?.label}`}
              </span>
              <ArrowRight className="h-4 w-4" />
            </SoftButton>
          </form>
        </SoftCard>

        <p className="mt-5 text-center text-[11px] text-slate-400">
          {isSupabaseConfigured
            ? 'Supabase Connected · Live Realtime Sync Active'
            : 'Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env to connect'}
        </p>
      </div>
    </div>
  );
}
