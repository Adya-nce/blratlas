import React, {useState} from 'react';
import {
  ArrowRight,
  Check,
  Compass,
  FileText,
  GraduationCap,
  KeyRound,
  Lock,
  Mail,
  Phone,
  RefreshCw,
  Upload,
  UserCheck,
} from 'lucide-react';
import {
  COMMON_TECH_SKILLS,
  SECTOR_FILTERS,
} from '../data/bengaluruEcosystem';
import {
  isBeOrBeyondEducation,
  type EducationLevel,
  type EmailDispatchRecord,
  type SectorFilter,
  type UserProfile,
} from '../types/startup';

interface AuthOnboardingModalProps {
  initialUser: UserProfile | null;
  authToken: string | null;
  onAuthenticated: (token: string, user: UserProfile) => void;
  onOnboardingComplete: (user: UserProfile) => void;
  onEmailDispatched: (email: EmailDispatchRecord) => void;
}

const EDUCATION_OPTIONS: EducationLevel[] = [
  'High School (10th / 12th)',
  'Diploma',
  'B.E. / B.Tech',
  'B.Sc / BCA / BBA',
  'M.E. / M.Tech / M.S.',
  'MBA',
  'Ph.D. / Post-Doc',
];

const STARTUP_DOMAINS = SECTOR_FILTERS.filter((s) => s.id !== 'all');

function calcAgeFromDob(dob: string): number | null {
  if (!dob) return null;
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age -= 1;
  }
  return age >= 0 && age <= 110 ? age : null;
}

export const AuthOnboardingModal: React.FC<AuthOnboardingModalProps> = ({
  initialUser,
  authToken,
  onAuthenticated,
  onOnboardingComplete,
  onEmailDispatched,
}) => {
  const initialStep: 'auth' | 'otp' | 'profile' =
    initialUser && initialUser.verified
      ? 'profile'
      : 'auth';

  const [step, setStep] = useState<'auth' | 'otp' | 'profile'>(initialStep);
  const [authMode, setAuthMode] = useState<'signup' | 'signin'>('signup');

  // Step 1: Credentials
  const [email, setEmail] = useState(initialUser?.email || '');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState(initialUser?.phone || '+91 ');

  // Step 2: OTP
  const [otpInput, setOtpInput] = useState('');
  const [otpEmailPreview, setOtpEmailPreview] =
    useState<EmailDispatchRecord | null>(null);

  // Step 3: Profile, Education, Domain & CV
  const [fullName, setFullName] = useState(initialUser?.fullName || '');
  const [dob, setDob] = useState(initialUser?.dob || '');
  const [age, setAge] = useState<string>(
    initialUser?.age != null ? String(initialUser.age) : ''
  );
  const [educationLevel, setEducationLevel] = useState<EducationLevel | ''>(
    initialUser?.educationLevel || ''
  );
  const [preferredDomains, setPreferredDomains] = useState<SectorFilter[]>(
    initialUser?.preferredDomains || []
  );
  const [skills, setSkills] = useState<string[]>(initialUser?.skills || []);
  const [browseMode, setBrowseMode] = useState<'filtered' | 'explore_all'>(
    initialUser?.browseMode || 'explore_all'
  );
  const [cvFileName, setCvFileName] = useState(initialUser?.cvFileName || '');
  const [cvMimeType, setCvMimeType] = useState(initialUser?.cvMimeType || '');
  const [cvText, setCvText] = useState(initialUser?.cvText || '');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const showDomainSelection = isBeOrBeyondEducation(educationLevel);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const endpoint =
        authMode === 'signup' ? '/api/auth/signup' : '/api/auth/signin';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          email: email.trim(),
          password,
          phone: phone.trim(),
        }),
      });
      const data = (await res.json()) as {
        requiresOtp?: boolean;
        email?: string;
        phone?: string;
        otpEmail?: EmailDispatchRecord;
        token?: string;
        user?: UserProfile;
        error?: string;
      };

      if (!res.ok) {
        throw new Error(data.error || 'Authentication failed.');
      }

      if (data.requiresOtp) {
        if (data.otpEmail) {
          setOtpEmailPreview(data.otpEmail);
          onEmailDispatched(data.otpEmail);
        }
        if (data.email) setEmail(data.email);
        if (data.phone) setPhone(data.phone);
        setStep('otp');
        return;
      }

      if (data.token && data.user) {
        onAuthenticated(data.token, data.user);
        if (data.user.onboardingCompleted) {
          onOnboardingComplete(data.user);
        } else {
          setFullName(data.user.fullName || '');
          setDob(data.user.dob || '');
          setAge(data.user.age != null ? String(data.user.age) : '');
          setEducationLevel(data.user.educationLevel || '');
          setPreferredDomains(data.user.preferredDomains || []);
          setCvFileName(data.user.cvFileName || '');
          setCvText(data.user.cvText || '');
          setStep('profile');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          email: email.trim(),
          otp: otpInput.trim(),
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        user?: UserProfile;
        error?: string;
      };
      if (!res.ok || !data.token || !data.user) {
        throw new Error(data.error || 'Invalid OTP code.');
      }

      onAuthenticated(data.token, data.user);
      if (data.user.onboardingCompleted) {
        onOnboardingComplete(data.user);
      } else {
        setStep('profile');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/resend-otp', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({email: email.trim()}),
      });
      const data = (await res.json()) as {
        otpEmail?: EmailDispatchRecord;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'Could not resend OTP.');
      if (data.otpEmail) {
        setOtpEmailPreview(data.otpEmail);
        onEmailDispatched(data.otpEmail);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resend OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleCvFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCvFileName(file.name);
    setCvMimeType(file.type || 'application/octet-stream');

    if (
      file.type.startsWith('text/') ||
      /\.(txt|md|json|csv|rtf)$/i.test(file.name)
    ) {
      const text = await file.text();
      setCvText(text.slice(0, 15000));
    } else {
      // For PDF/DOCX, read raw text slices if printable or store helpful prompt summary
      try {
        const buffer = await file.arrayBuffer();
        const decoded = new TextDecoder('utf-8', {fatal: false}).decode(buffer);
        const printable = decoded
          .replace(/[^\x20-\x7E\n\r\t]/g, ' ')
          .replace(/\s{3,}/g, ' ')
          .trim();
        if (printable.length > 80 && !printable.startsWith('%PDF')) {
          setCvText(printable.slice(0, 8000));
        } else if (!cvText) {
          setCvText(
            `Uploaded CV document: ${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB).`
          );
        }
      } catch {
        // ignore binary read fallback
      }
    }
  };

  const toggleDomain = (domainId: SectorFilter) => {
    setPreferredDomains((prev) =>
      prev.includes(domainId)
        ? prev.filter((d) => d !== domainId)
        : [...prev, domainId]
    );
  };

  const toggleSkill = (skill: string) => {
    setSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  };

  const handleProfileSave = async (
    chosenBrowseMode: 'filtered' | 'explore_all'
  ) => {
    setError(null);
    if (!fullName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!dob) {
      setError('Please enter your date of birth.');
      return;
    }
    if (!educationLevel) {
      setError('Please select your education level.');
      return;
    }

    const activeToken = authToken;
    if (!activeToken) {
      setError('Session expired. Please sign in again.');
      setStep('auth');
      return;
    }

    setLoading(true);
    try {
      const parsedAge = age ? Number(age) : calcAgeFromDob(dob);
      const effectiveDomains =
        showDomainSelection && chosenBrowseMode === 'filtered'
          ? preferredDomains
          : showDomainSelection
            ? preferredDomains
            : [];

      const res = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${activeToken}`,
        },
        body: JSON.stringify({
          fullName: fullName.trim(),
          dob,
          age: Number.isFinite(parsedAge) ? parsedAge : null,
          phone: phone.trim(),
          educationLevel,
          preferredDomains: effectiveDomains,
          skills,
          browseMode: chosenBrowseMode,
          onboardingCompleted: true,
          cvFileName: cvFileName || undefined,
          cvMimeType: cvMimeType || undefined,
          cvText: cvText.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {user?: UserProfile; error?: string};
      if (!res.ok || !data.user) {
        throw new Error(data.error || 'Could not save your profile.');
      }
      onOnboardingComplete(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Profile save error.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/92 backdrop-blur-md p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-white shadow-2xl overflow-hidden my-auto">
        {/* Top Progress Header */}
        <div className="bg-slate-950 px-6 py-5 text-white border-b border-slate-800">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-teal-400">
                BlrAtlas · Bengaluru Startup Constellation
              </div>
              <h1 className="mt-1 text-xl font-bold tracking-tight">
                {step === 'auth'
                  ? authMode === 'signup'
                    ? 'Create your candidate account'
                    : 'Sign in to BlrAtlas'
                  : step === 'otp'
                    ? 'Verify with 6-digit OTP'
                    : 'Complete your profile & CV'}
              </h1>
            </div>

            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400 tabular-nums">
              <span
                className={
                  step === 'auth' ? 'text-teal-400 font-semibold' : 'text-slate-400'
                }
              >
                01. Account
              </span>
              <span aria-hidden="true">/</span>
              <span
                className={
                  step === 'otp' ? 'text-teal-400 font-semibold' : 'text-slate-400'
                }
              >
                02. OTP
              </span>
              <span aria-hidden="true">/</span>
              <span
                className={
                  step === 'profile'
                    ? 'text-teal-400 font-semibold'
                    : 'text-slate-400'
                }
              >
                03. Profile & CV
              </span>
            </div>
          </div>
        </div>

        <div className="p-6 max-h-[80vh] overflow-y-auto atlas-scroll">
          {/* STEP 1: SIGN UP / SIGN IN */}
          {step === 'auth' && (
            <form onSubmit={handleAuthSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signup');
                    setError(null);
                  }}
                  className={`rounded-md py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    authMode === 'signup'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sign Up (New Account)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signin');
                    setError(null);
                  }}
                  className={`rounded-md py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    authMode === 'signin'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sign In
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Email ID
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@domain.com"
                    className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              {authMode === 'signup' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    Phone Number
                  </label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {error && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <span>
                  {loading
                    ? 'Processing…'
                    : authMode === 'signup'
                      ? 'Continue & Send Verification OTP'
                      : 'Sign In'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          )}

          {/* STEP 2: OTP VERIFICATION */}
          {step === 'otp' && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700 space-y-1">
                <div>
                  A 6-digit verification OTP has been sent to{' '}
                  <strong className="font-mono text-slate-900">{email}</strong>
                  {phone ? (
                    <>
                      {' '}
                      for phone <strong className="font-mono">{phone}</strong>
                    </>
                  ) : null}
                  .
                </div>
                {otpEmailPreview && (
                  <div className="mt-2 rounded-md border border-teal-200 bg-teal-50/90 p-2.5 text-teal-950">
                    <div className="flex items-center justify-between gap-2 font-semibold">
                      <span>Dispatched OTP Email ({otpEmailPreview.deliveryMode === 'smtp' ? 'SMTP Sent' : 'Verification Inbox'})</span>
                      {otpEmailPreview.otpCode && (
                        <button
                          type="button"
                          onClick={() =>
                            setOtpInput(otpEmailPreview.otpCode || '')
                          }
                          className="rounded bg-teal-700 px-2 py-0.5 text-[11px] text-white hover:bg-teal-800 cursor-pointer"
                        >
                          Autofill {otpEmailPreview.otpCode}
                        </button>
                      )}
                    </div>
                    <pre className="mt-1.5 whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-teal-900">
                      {otpEmailPreview.bodyText}
                    </pre>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Enter 6-Digit OTP
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={otpInput}
                    onChange={(e) =>
                      setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    placeholder="123456"
                    className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2.5 font-mono text-base tracking-[0.25em] text-slate-900 focus:border-teal-600 focus:outline-none tabular-nums"
                  />
                </div>
              </div>

              {error && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  {error}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleResendOtp()}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Resend OTP</span>
                </button>

                <button
                  type="submit"
                  disabled={loading || otpInput.length < 6}
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <UserCheck className="h-4 w-4" />
                  <span>{loading ? 'Verifying…' : 'Verify OTP & Continue'}</span>
                </button>
              </div>
            </form>
          )}

          {/* STEP 3: BASIC DETAILS, EDUCATION, DOMAIN PICKER & CV UPLOAD */}
          {step === 'profile' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Aadya Hegde"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    required
                    value={dob}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDob(val);
                      const computed = calcAgeFromDob(val);
                      if (computed != null) setAge(String(computed));
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    Age
                  </label>
                  <input
                    type="number"
                    min={15}
                    max={90}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="22"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    Education Level
                  </label>
                  <div className="relative">
                    <GraduationCap className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                    <select
                      value={educationLevel}
                      onChange={(e) =>
                        setEducationLevel(e.target.value as EducationLevel | '')
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-2 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                    >
                      <option value="">Select qualification…</option>
                      {EDUCATION_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Conditional Startup Domain Selector for B.E. / B.Tech or Beyond */}
              {showDomainSelection && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      Choose Your Startup Domain ({educationLevel})
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Since your qualification is B.E. or beyond, select the
                      startup fields you want to focus on—or explore all
                      available Bengaluru startups first before applying.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {STARTUP_DOMAINS.map((domain) => {
                      const active = preferredDomains.includes(domain.id);
                      return (
                        <button
                          key={domain.id}
                          type="button"
                          onClick={() => toggleDomain(domain.id)}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'border-teal-600 bg-teal-600 text-white'
                              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {active && <Check className="h-3.5 w-3.5" />}
                          <span>{domain.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Skills for Startup & Co-Founder Matching */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    Your Technical &amp; Product Skills (Optional)
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Select skills to automatically match startups and co-founder
                    opportunities seeking Python, SQL, ML, React, and more.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {COMMON_TECH_SKILLS.map((skill) => {
                    const active = skills.includes(skill);
                    return (
                      <button
                        key={skill}
                        type="button"
                        onClick={() => toggleSkill(skill)}
                        className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                          active
                            ? 'border-teal-600 bg-teal-600 text-white'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {active && <Check className="h-3 w-3" />}
                        <span>{skill}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Initial CV Upload */}
              <div className="rounded-xl border border-slate-200 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                      <FileText className="h-4 w-4 text-teal-600" />
                      <span>Upload Your CV (Optional at Start)</span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Upload an existing CV now or paste key highlights—you can
                      also generate a custom JD-tailored CV while exploring any
                      startup.
                    </p>
                  </div>

                  <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer shrink-0">
                    <Upload className="h-3.5 w-3.5 text-teal-600" />
                    <span>{cvFileName ? 'Replace CV' : 'Upload CV'}</span>
                    <input
                      type="file"
                      accept=".pdf,.txt,.md,.doc,.docx"
                      onChange={(e) => void handleCvFileUpload(e)}
                      className="hidden"
                    />
                  </label>
                </div>

                {cvFileName && (
                  <div className="text-xs font-medium text-emerald-700">
                    Uploaded: {cvFileName}
                  </div>
                )}

                <textarea
                  rows={3}
                  value={cvText}
                  onChange={(e) => setCvText(e.target.value)}
                  placeholder="Optional: Paste your resume summary, skills, projects, or GitHub/internship highlights so AI CV tailoring builds on your background…"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>

              {error && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  {error}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setBrowseMode('explore_all');
                    void handleProfileSave('explore_all');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                >
                  <Compass className="h-3.5 w-3.5 text-slate-600" />
                  <span>Browse All Startups First</span>
                </button>

                {showDomainSelection && preferredDomains.length > 0 && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setBrowseMode('filtered');
                      void handleProfileSave('filtered');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-700 cursor-pointer"
                  >
                    <span>
                      Explore {preferredDomains.length} Selected{' '}
                      {preferredDomains.length === 1 ? 'Domain' : 'Domains'}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}

                {(!showDomainSelection || preferredDomains.length === 0) && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void handleProfileSave(browseMode)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-700 cursor-pointer"
                  >
                    <span>{loading ? 'Saving…' : 'Enter Startup Map'}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
