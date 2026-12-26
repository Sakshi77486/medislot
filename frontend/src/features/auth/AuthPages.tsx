import React, { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Lock,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '@/src/app/providers/AuthProvider';
import { authApi } from '@/src/api/auth.api';
import { doctorsApi } from '@/src/api/doctors.api';
import { IS_DEMO_MODE } from '@/src/api/client';
import { INDIAN_STATES, ROLE_HOME_ROUTES, ROLE_LABELS } from '@/src/lib/constants';
import type { UserRole } from '@/src/types';
import { Button } from '@/src/components/ui/Button';
import { useQuery } from '@tanstack/react-query';

function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#F7F9F7] flex flex-col justify-center py-10 px-4 sm:px-6">
      <div className="max-w-md w-full mx-auto">
        <div className="text-center mb-6">
          <Link
            to="/"
            className="text-2xl font-bold text-[#123B32] font-display tracking-tight"
          >
            MediSlot
          </Link>
          <h1 className="text-xl font-semibold text-[#17231F] mt-4">{title}</h1>
          <p className="text-sm text-[#66736D] mt-1">{subtitle}</p>
        </div>
        <div className="bg-white border border-[#E5EBE7] rounded-xl p-6 sm:p-8 shadow-xs">
          {children}
        </div>
      </div>
    </div>
  );
}

function PasswordStrengthMeter({ password }: { password: string }) {
  if (!password) return null;
  let score = 0;
  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  const label =
    score <= 1 ? 'Weak' : score === 2 ? 'Fair' : score === 3 ? 'Strong' : 'Very strong';
  const barColor =
    score <= 1
      ? 'bg-[#DC4545]'
      : score === 2
      ? 'bg-[#E6A23C]'
      : 'bg-[#45A88D]';

  return (
    <div className="mt-2">
      <div className="grid grid-cols-4 gap-1.5">
        {[1, 2, 3, 4].map((step) => (
          <div
            key={step}
            className={`h-1.5 rounded-full ${
              step <= score ? barColor : 'bg-[#E5EBE7]'
            }`}
          />
        ))}
      </div>
      <p className="text-[11px] text-[#66736D] mt-1">Password strength: {label}</p>
    </div>
  );
}

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { login, demoLogin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [demoLoadingRole, setDemoLoadingRole] = useState<UserRole | null>(null);

  const returnTo = (location.state as { from?: string } | null)?.from;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const redirectForRole = (role: UserRole, email: string) => {
    if (
      role === 'PATIENT' &&
      !localStorage.getItem(
        `medislot_patient_onboarding:${email.toLowerCase()}`
      )
    ) {
      navigate('/patient/doctor-selection', { replace: true });
      return;
    }
    if (returnTo && returnTo.startsWith('/')) {
      navigate(returnTo, { replace: true });
      return;
    }
    navigate(ROLE_HOME_ROUTES[role], { replace: true });
  };

  const onSubmit = async (values: LoginFormValues) => {
    setAuthError(null);
    try {
      const session = await login(values);
      redirectForRole(session.user.role, values.email);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in.');
    }
  };

  const handleDemoSignIn = async (role: UserRole) => {
    setAuthError(null);
    setDemoLoadingRole(role);
    try {
      const session = await demoLogin(role);
      redirectForRole(session.user.role, session.user.email);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Demo sign-in failed.');
    } finally {
      setDemoLoadingRole(null);
    }
  };

  const demoRoles: { role: UserRole; hint: string }[] = [
    { role: 'SUPER_ADMIN', hint: 'Platform Admin · Siddharth Rao' },
    { role: 'CLINIC_OWNER', hint: '2 Clinics · Rajeshwari Nair' },
    { role: 'DOCTOR', hint: 'Cardiology · Dr. Anita Sharma' },
    { role: 'RECEPTIONIST', hint: 'Front Desk · Meenakshi D.' },
    { role: 'PATIENT', hint: 'Patient · Aarav Krishnan' },
  ];

  return (
    <AuthShell
      title="Sign in to MediSlot"
      subtitle="Cookie-based session authentication with role-isolated portals."
    >
      {authError && (
        <div
          role="alert"
          className="mb-4 p-3 rounded-lg border border-[#DC4545]/30 bg-[#DC4545]/5 flex items-start gap-2.5 text-xs text-[#A82424]"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{authError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label htmlFor="login-email" className="block text-xs font-medium text-[#17231F] mb-1">
            Email Address
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            {...register('email')}
            placeholder="name@clinic.in"
            className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#123B32]"
          />
          {errors.email && (
            <p className="text-xs text-[#DC4545] mt-1">{errors.email.message}</p>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor="login-password" className="text-xs font-medium text-[#17231F]">
              Password
            </label>
            <Link
              to="/forgot-password"
              className="text-xs font-medium text-[#1D5B4A] hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              {...register('password')}
              className="w-full min-h-[40px] pl-3 pr-10 text-sm border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#123B32]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#66736D] hover:text-[#17231F] p-1"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password && (
            <p className="text-xs text-[#DC4545] mt-1">{errors.password.message}</p>
          )}
        </div>

        <Button type="submit" className="w-full" isLoading={isSubmitting}>
          Sign In
        </Button>
      </form>

      {IS_DEMO_MODE && (
        <div className="mt-6 pt-5 border-t border-[#E5EBE7]">
          <p className="text-xs font-semibold text-[#17231F] mb-1">
            Demo Portal Preview Sign-In
          </p>
          <p className="text-[11px] text-[#66736D] mb-3">
            Select a role below to launch an isolated in-memory demo session without storing credentials.
          </p>
          <div className="space-y-2">
            {demoRoles.map((item) => (
              <button
                key={item.role}
                type="button"
                disabled={demoLoadingRole !== null}
                onClick={() => handleDemoSignIn(item.role)}
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-[#E5EBE7] bg-[#F7F9F7] hover:border-[#45A88D] text-left transition-colors cursor-pointer"
              >
                <div>
                  <span className="block text-xs font-semibold text-[#123B32]">
                    {ROLE_LABELS[item.role]}
                  </span>
                  <span className="block text-[11px] text-[#66736D]">{item.hint}</span>
                </div>
                <span className="text-xs font-medium text-[#1D5B4A]">
                  {demoLoadingRole === item.role ? 'Opening...' : 'Enter'}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <p className="text-xs text-center text-[#66736D] mt-6">
        New to MediSlot?{' '}
        <Link to="/register" className="font-semibold text-[#123B32] hover:underline">
          Create a Patient or Clinic Owner account
        </Link>
      </p>
    </AuthShell>
  );
}

const registerSchema = z
  .object({
    accountType: z.enum(['PATIENT', 'CLINIC_OWNER']),
    fullName: z.string().min(2, 'Full name is required'),
    email: z.string().email('Valid email is required'),
    phone: z.string().min(10, 'Valid phone number is required'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Include at least one uppercase letter')
      .regex(/\d/, 'Include at least one number'),
    clinicName: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    procedureName: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.accountType === 'PATIENT' && (!data.procedureName || data.procedureName.trim().length < 2)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['procedureName'],
        message: 'Operation or procedure is required',
      });
    }
    if (data.accountType === 'CLINIC_OWNER') {
      if (!data.clinicName || data.clinicName.trim().length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['clinicName'],
          message: 'Clinic name is required for clinic owner registration',
        });
      }
      if (!data.city || data.city.trim().length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['city'],
          message: 'City is required',
        });
      }
    }
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

export function PatientDoctorSelectionPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const emailKey = user?.email.toLowerCase() ?? '';
  const [preferredDoctorId, setPreferredDoctorId] = useState(() =>
    emailKey
      ? localStorage.getItem(`medislot_patient_preferred_doctor:${emailKey}`) ?? ''
      : ''
  );
  const [onboardingError, setOnboardingError] = useState<string | null>(null);
  const doctorsQ = useQuery({
    queryKey: ['patient-onboarding-doctors'],
    queryFn: () => doctorsApi.listPublic(),
  });

  const completeOnboarding = async () => {
    if (!user || !preferredDoctorId) return;
    setOnboardingError(null);
    try {
      await authApi.savePatientOnboarding({ preferredDoctorId });
      localStorage.setItem(`medislot_patient_onboarding:${emailKey}`, 'complete');
      localStorage.removeItem(`medislot_patient_preferred_doctor:${emailKey}`);
      navigate('/patient/dashboard', { replace: true });
    } catch (error) {
      setOnboardingError(
        error instanceof Error ? error.message : 'Unable to save your doctor preference.'
      );
    }
  };

  return (
    <AuthShell
      title="Choose your preferred doctor"
      subtitle="This is your first visit. Select a doctor to continue to your dashboard."
    >
      {onboardingError && (
        <p role="alert" className="text-xs text-[#A82424] mb-3">
          {onboardingError}
        </p>
      )}
      <div className="max-h-96 overflow-y-auto space-y-2">
        {(doctorsQ.data ?? []).map((doctor) => (
          <button
            key={doctor.id}
            type="button"
            onClick={() => setPreferredDoctorId(doctor.id)}
            className={`w-full p-3 rounded-lg border text-left ${
              preferredDoctorId === doctor.id
                ? 'border-[#123B32] bg-[#F7F9F7]'
                : 'border-[#E5EBE7] bg-white'
            }`}
          >
            <span className="block text-sm font-semibold text-[#17231F]">{doctor.fullName}</span>
            <span className="block text-xs text-[#66736D]">
              {doctor.specialization} · {doctor.affiliations[0]?.clinicName}
            </span>
          </button>
        ))}
      </div>
      <Button
        className="w-full mt-4"
        disabled={!preferredDoctorId}
        onClick={completeOnboarding}
      >
        Continue to Dashboard
      </Button>
    </AuthShell>
  );
}

export function RegisterPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [patientOnboarding, setPatientOnboarding] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState('');
  const [registeredProcedure, setRegisteredProcedure] = useState('');
  const [preferredDoctorId, setPreferredDoctorId] = useState('');

  const doctorsQ = useQuery({
    queryKey: ['registration-doctors'],
    queryFn: () => doctorsApi.listPublic(),
  });

  const {
    register,
    watch,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      accountType: 'PATIENT',
      state: 'Karnataka',
    },
  });

  const accountType = watch('accountType');
  const passwordValue = watch('password') || '';

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      const payload =
        values.accountType === 'CLINIC_OWNER'
          ? {
              accountType: 'CLINIC_OWNER' as const,
              fullName: values.fullName,
              email: values.email,
              phone: values.phone,
              password: values.password,
              clinicName: values.clinicName || '',
              city: values.city || 'Bengaluru',
              state: values.state || 'Karnataka',
            }
          : {
              accountType: 'PATIENT' as const,
              fullName: values.fullName,
              email: values.email,
              phone: values.phone,
              password: values.password,
              procedureName: values.procedureName || '',
            };
      const res = await authApi.register(payload);
      setSuccessMsg(res.message);
      setRegisteredEmail(values.email);
      setRegisteredProcedure(values.procedureName || '');
      if (values.accountType === 'PATIENT') setPatientOnboarding(true);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Registration failed.');
    }
  };

  return (
    <AuthShell
      title="Create your MediSlot account"
      subtitle="Register as a Patient or Clinic Owner. Doctor & staff accounts are invited by clinics."
    >
      {successMsg ? (
        patientOnboarding ? (
          <div className="space-y-4">
            <div className="text-center">
              <CheckCircle2 className="h-10 w-10 text-[#1D5B4A] mx-auto" />
              <h2 className="text-base font-semibold text-[#17231F] mt-2">Choose your preferred doctor</h2>
              <p className="text-sm text-[#66736D] mt-1">
                Procedure: {registeredProcedure}
              </p>
            </div>
            <div className="max-h-72 overflow-y-auto space-y-2">
              {(doctorsQ.data ?? []).map((doctor) => (
                <button
                  key={doctor.id}
                  type="button"
                  onClick={() => setPreferredDoctorId(doctor.id)}
                  className={`w-full p-3 rounded-lg border text-left ${
                    preferredDoctorId === doctor.id
                      ? 'border-[#123B32] bg-[#F7F9F7]'
                      : 'border-[#E5EBE7] bg-white'
                  }`}
                >
                  <span className="block text-sm font-semibold text-[#17231F]">{doctor.fullName}</span>
                  <span className="block text-xs text-[#66736D]">{doctor.specialization}</span>
                </button>
              ))}
            </div>
            <Button
              className="w-full"
              disabled={!preferredDoctorId}
              onClick={() => {
                localStorage.setItem(
                  `medislot_patient_preferred_doctor:${registeredEmail.toLowerCase()}`,
                  preferredDoctorId
                );
                window.location.assign('/login');
              }}
            >
              Continue to Sign In
            </Button>
          </div>
        ) : (
          <div className="text-center space-y-4 py-4">
            <CheckCircle2 className="h-10 w-10 text-[#1D5B4A] mx-auto" />
            <h2 className="text-base font-semibold text-[#17231F]">Registration Submitted</h2>
            <p className="text-sm text-[#66736D]">{successMsg}</p>
            <Link
              to="/verify-email"
              className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#123B32] text-white text-sm font-medium hover:bg-[#1D5B4A]"
            >
              Continue to Email Verification
            </Link>
          </div>
        )
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {serverError && (
            <div className="p-3 rounded-lg border border-[#DC4545]/30 bg-[#DC4545]/5 text-xs text-[#A82424]">
              {serverError}
            </div>
          )}

          {/* Account Type Segmented Selector */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg">
            <button
              type="button"
              onClick={() => setValue('accountType', 'PATIENT')}
              className={`py-2 text-xs font-medium rounded-md cursor-pointer ${
                accountType === 'PATIENT'
                  ? 'bg-white text-[#123B32] shadow-xs border border-[#E5EBE7]'
                  : 'text-[#66736D]'
              }`}
            >
              Patient Account
            </button>
            <button
              type="button"
              onClick={() => setValue('accountType', 'CLINIC_OWNER')}
              className={`py-2 text-xs font-medium rounded-md cursor-pointer ${
                accountType === 'CLINIC_OWNER'
                  ? 'bg-white text-[#123B32] shadow-xs border border-[#E5EBE7]'
                  : 'text-[#66736D]'
              }`}
            >
              Clinic Owner
            </button>
          </div>

          {accountType === 'PATIENT' && (
            <div>
              <label htmlFor="reg-procedure" className="block text-xs font-medium text-[#17231F] mb-1">
                Operation / Procedure
              </label>
              <input
                id="reg-procedure"
                {...register('procedureName')}
                placeholder="Example: Knee replacement"
                className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
              />
              {errors.procedureName && (
                <p className="text-xs text-[#DC4545] mt-1">{errors.procedureName.message}</p>
              )}
            </div>
          )}

          <div>
            <label htmlFor="reg-name" className="block text-xs font-medium text-[#17231F] mb-1">
              Full Name
            </label>
            <input
              id="reg-name"
              {...register('fullName')}
              className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
            />
            {errors.fullName && (
              <p className="text-xs text-[#DC4545] mt-1">{errors.fullName.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="reg-email" className="block text-xs font-medium text-[#17231F] mb-1">
                Email
              </label>
              <input
                id="reg-email"
                type="email"
                {...register('email')}
                className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
              />
              {errors.email && (
                <p className="text-xs text-[#DC4545] mt-1">{errors.email.message}</p>
              )}
            </div>
            <div>
              <label htmlFor="reg-phone" className="block text-xs font-medium text-[#17231F] mb-1">
                Phone
              </label>
              <input
                id="reg-phone"
                type="tel"
                {...register('phone')}
                placeholder="+91 98..."
                className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
              />
              {errors.phone && (
                <p className="text-xs text-[#DC4545] mt-1">{errors.phone.message}</p>
              )}
            </div>
          </div>

          {accountType === 'CLINIC_OWNER' && (
            <div className="p-4 bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg space-y-3">
              <div>
                <label htmlFor="reg-clinic" className="block text-xs font-medium text-[#17231F] mb-1">
                  Clinic Name
                </label>
                <input
                  id="reg-clinic"
                  {...register('clinicName')}
                  className="w-full min-h-[40px] px-3 text-sm bg-white border border-[#E5EBE7] rounded-lg"
                />
                {errors.clinicName && (
                  <p className="text-xs text-[#DC4545] mt-1">{errors.clinicName.message}</p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-city" className="block text-xs font-medium text-[#17231F] mb-1">
                    City
                  </label>
                  <input
                    id="reg-city"
                    {...register('city')}
                    className="w-full min-h-[40px] px-3 text-sm bg-white border border-[#E5EBE7] rounded-lg"
                  />
                  {errors.city && (
                    <p className="text-xs text-[#DC4545] mt-1">{errors.city.message}</p>
                  )}
                </div>
                <div>
                  <label htmlFor="reg-state" className="block text-xs font-medium text-[#17231F] mb-1">
                    State
                  </label>
                  <select
                    id="reg-state"
                    {...register('state')}
                    className="w-full min-h-[40px] px-3 text-sm bg-white border border-[#E5EBE7] rounded-lg"
                  >
                    {INDIAN_STATES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          <div>
            <label htmlFor="reg-pass" className="block text-xs font-medium text-[#17231F] mb-1">
              Password
            </label>
            <div className="relative">
              <input
                id="reg-pass"
                type={showPassword ? 'text' : 'password'}
                {...register('password')}
                className="w-full min-h-[40px] pl-3 pr-10 text-sm border border-[#E5EBE7] rounded-lg"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#66736D] p-1"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <PasswordStrengthMeter password={passwordValue} />
            {errors.password && (
              <p className="text-xs text-[#DC4545] mt-1">{errors.password.message}</p>
            )}
          </div>

          <Button type="submit" className="w-full" isLoading={isSubmitting}>
            Create Account
          </Button>

          <p className="text-xs text-center text-[#66736D]">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-[#123B32] hover:underline">
              Sign in
            </Link>
          </p>
        </form>
      )}
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await authApi.requestPasswordReset(email);
      setMessage(res.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Forgot Password"
      subtitle="Enter your registered email address to receive a password reset link."
    >
      {message ? (
        <div className="space-y-4 text-center py-2">
          <CheckCircle2 className="h-8 w-8 text-[#1D5B4A] mx-auto" />
          <p className="text-sm text-[#66736D]">{message}</p>
          <Link to="/reset-password" className="text-xs font-semibold text-[#123B32] hover:underline">
            Proceed to Reset Password screen
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="fp-email" className="block text-xs font-medium text-[#17231F] mb-1">
              Email Address
            </label>
            <input
              id="fp-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
            />
          </div>
          <Button type="submit" className="w-full" isLoading={loading}>
            Send Reset Instructions
          </Button>
          <p className="text-xs text-center text-[#66736D]">
            <Link to="/login" className="text-[#123B32] font-medium hover:underline">
              Return to Sign In
            </Link>
          </p>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    await authApi.resetPassword(searchParams.get('token') ?? 'demo-token', password);
    setDone(true);
  };

  return (
    <AuthShell
      title="Reset Password"
      subtitle="Choose a strong new password for your MediSlot account."
    >
      {done ? (
        <div className="text-center space-y-4">
          <CheckCircle2 className="h-9 w-9 text-[#1D5B4A] mx-auto" />
          <p className="text-sm text-[#66736D]">Your password has been updated.</p>
          <Link
            to="/login"
            className="inline-flex px-4 py-2 rounded-lg bg-[#123B32] text-white text-sm font-medium"
          >
            Sign In
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <p className="text-xs text-[#DC4545]">{error}</p>}
          <div>
            <label htmlFor="rp-pass" className="block text-xs font-medium text-[#17231F] mb-1">
              New Password
            </label>
            <input
              id="rp-pass"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
            />
            <PasswordStrengthMeter password={password} />
          </div>
          <div>
            <label htmlFor="rp-confirm" className="block text-xs font-medium text-[#17231F] mb-1">
              Confirm Password
            </label>
            <input
              id="rp-confirm"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
            />
          </div>
          <Button type="submit" className="w-full">
            Update Password
          </Button>
        </form>
      )}
    </AuthShell>
  );
}

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const [verified, setVerified] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleVerify = async () => {
    setLoading(true);
    try {
      await authApi.verifyEmail(searchParams.get('token') ?? 'demo-verify-token');
      setVerified(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Verify Email Address"
      subtitle="Confirm your email address to activate portal access."
    >
      <div className="text-center space-y-4 py-2">
        {verified ? (
          <>
            <CheckCircle2 className="h-10 w-10 text-[#1D5B4A] mx-auto" />
            <p className="text-sm text-[#66736D]">
              Email address verified. You can now sign in to your MediSlot workspace.
            </p>
            <Link
              to="/login"
              className="inline-flex px-4 py-2 rounded-lg bg-[#123B32] text-white text-sm font-medium"
            >
              Continue to Sign In
            </Link>
          </>
        ) : (
          <>
            <Lock className="h-9 w-9 text-[#1D5B4A] mx-auto" />
            <p className="text-sm text-[#66736D]">
              Click below to confirm email verification for your account.
            </p>
            <Button onClick={handleVerify} isLoading={loading} className="w-full">
              Confirm Email Verification
            </Button>
          </>
        )}
      </div>
    </AuthShell>
  );
}

export function AccessDeniedPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  return (
    <AuthShell
      title="Access Denied"
      subtitle="Your current role does not have permission to view this portal."
    >
      <div className="text-center space-y-4">
        <ShieldAlert className="h-10 w-10 text-[#DC4545] mx-auto" />
        <p className="text-sm text-[#66736D]">
          Clinic isolation and role-based access control prevent cross-portal access.
        </p>
        <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
          {user ? (
            <Button onClick={() => navigate(ROLE_HOME_ROUTES[user.role])}>
              Go to My Portal
            </Button>
          ) : (
            <Button onClick={() => navigate('/login')}>Sign In</Button>
          )}
          <Button variant="secondary" onClick={() => navigate('/')}>
            Public Home
          </Button>
        </div>
      </div>
    </AuthShell>
  );
}

export function SessionExpiredPage() {
  const navigate = useNavigate();
  return (
    <AuthShell
      title="Session Expired"
      subtitle="Your authentication session timed out for security."
    >
      <div className="text-center space-y-4">
        <Clock className="h-10 w-10 text-[#E6A23C] mx-auto" />
        <p className="text-sm text-[#66736D]">
          Please sign in again to resume working in your MediSlot portal.
        </p>
        <Button className="w-full" onClick={() => navigate('/login')}>
          Sign In Again
        </Button>
      </div>
    </AuthShell>
  );
}
