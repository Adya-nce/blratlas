import React, {useEffect, useState} from 'react';
import {
  Bookmark,
  Check,
  Download,
  FileText,
  LogOut,
  Mail,
  MapPin,
  Send,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import {
  COMMON_TECH_SKILLS,
  SECTOR_FILTERS,
} from '../data/bengaluruEcosystem';
import {
  isBeOrBeyondEducation,
  type ApplicationStatus,
  type BookmarkedStartup,
  type CandidateApplication,
  type EducationLevel,
  type EmailDispatchRecord,
  type SectorFilter,
  type UserProfile,
} from '../types/startup';

interface AccountInboxModalProps {
  isOpen: boolean;
  initialTab: 'profile' | 'bookmarks' | 'applications' | 'emails';
  user: UserProfile | null;
  authToken: string | null;
  emails: EmailDispatchRecord[];
  bookmarks: BookmarkedStartup[];
  onClose: () => void;
  onUserUpdated: (user: UserProfile) => void;
  onRemoveBookmark: (placeId: string) => void;
  onSelectBookmarkedStartup: (bookmark: BookmarkedStartup) => void;
  onSignOut: () => void;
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

const APPLICATION_STATUSES: ApplicationStatus[] = [
  'Submitted',
  'Viewed by Startup',
  'Shortlisted',
  'Interview Scheduled',
  'Offer Received',
  'Closed',
];

export const AccountInboxModal: React.FC<AccountInboxModalProps> = ({
  isOpen,
  initialTab,
  user,
  authToken,
  emails: propEmails,
  bookmarks,
  onClose,
  onUserUpdated,
  onRemoveBookmark,
  onSelectBookmarkedStartup,
  onSignOut,
}) => {
  const [tab, setTab] = useState<'profile' | 'bookmarks' | 'applications' | 'emails'>(
    initialTab
  );
  const [applications, setApplications] = useState<CandidateApplication[]>([]);
  const [trackerFilter, setTrackerFilter] = useState<'all' | 'Internship' | 'Full-Time'>('all');
  const [updatingAppId, setUpdatingAppId] = useState<string | null>(null);
  const [emails, setEmails] = useState<EmailDispatchRecord[]>(propEmails);

  // Editable Profile State
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [dob, setDob] = useState(user?.dob || '');
  const [age, setAge] = useState(user?.age != null ? String(user.age) : '');
  const [educationLevel, setEducationLevel] = useState<EducationLevel | ''>(
    user?.educationLevel || ''
  );
  const [preferredDomains, setPreferredDomains] = useState<SectorFilter[]>(
    user?.preferredDomains || []
  );
  const [skills, setSkills] = useState<string[]>(user?.skills || []);
  const [cvFileName, setCvFileName] = useState(user?.cvFileName || '');
  const [cvText, setCvText] = useState(user?.cvText || '');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab, isOpen]);

  useEffect(() => {
    if (!user) return;
    setFullName(user.fullName || '');
    setPhone(user.phone || '');
    setDob(user.dob || '');
    setAge(user.age != null ? String(user.age) : '');
    setEducationLevel(user.educationLevel || '');
    setPreferredDomains(user.preferredDomains || []);
    setSkills(user.skills || []);
    setCvFileName(user.cvFileName || '');
    setCvText(user.cvText || '');
  }, [user]);

  useEffect(() => {
    if (!isOpen || !user) return;
    fetch(`/api/applications?email=${encodeURIComponent(user.email)}`)
      .then((r) => r.json())
      .then((d: {applications?: CandidateApplication[]}) => {
        if (d.applications) setApplications(d.applications);
      })
      .catch(() => {});

    if (authToken) {
      fetch('/api/emails', {
        headers: {Authorization: `Bearer ${authToken}`},
      })
        .then((r) => r.json())
        .then((d: {emails?: EmailDispatchRecord[]}) => {
          if (d.emails) setEmails(d.emails);
        })
        .catch(() => {});
    }
  }, [isOpen, user, authToken]);

  if (!isOpen || !user) return null;

  const showDomains = isBeOrBeyondEducation(educationLevel);

  const handleCvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCvFileName(file.name);
    if (file.type.startsWith('text/') || /\.(txt|md|json|csv)$/i.test(file.name)) {
      const text = await file.text();
      setCvText(text.slice(0, 15000));
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setSaving(true);
    setSaveMessage(null);
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim(),
          dob,
          age: age ? Number(age) : null,
          educationLevel,
          preferredDomains: showDomains ? preferredDomains : [],
          skills,
          cvFileName: cvFileName || undefined,
          cvText: cvText.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {user?: UserProfile; error?: string};
      if (res.ok && data.user) {
        onUserUpdated(data.user);
        setSaveMessage('Candidate profile, skills & CV saved.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (
    appId: string,
    nextStatus: ApplicationStatus
  ) => {
    setUpdatingAppId(appId);
    try {
      const res = await fetch(
        `/api/applications/${encodeURIComponent(appId)}/status`,
        {
          method: 'PATCH',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            status: nextStatus,
            note: `Status updated to ${nextStatus}`,
          }),
        }
      );
      const data = (await res.json()) as {application?: CandidateApplication};
      if (res.ok && data.application) {
        setApplications((prev) =>
          prev.map((a) => (a.id === appId ? data.application! : a))
        );
      }
    } finally {
      setUpdatingAppId(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Candidate profile and confirmation inbox"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {user.fullName || user.email}
            </h2>
            <p className="text-xs text-slate-500 font-mono">
              {user.email} · {user.phone}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="border-b border-slate-200 px-6 py-2.5 bg-slate-50">
          <div className="grid grid-cols-4 gap-1 rounded-lg bg-slate-200/70 p-1">
            <button
              type="button"
              onClick={() => setTab('profile')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold cursor-pointer ${
                tab === 'profile'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <User className="h-3.5 w-3.5" />
              <span>Profile & CV</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('bookmarks')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold tabular-nums cursor-pointer ${
                tab === 'bookmarks'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" />
              <span>Bookmarks ({bookmarks.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('applications')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold tabular-nums cursor-pointer ${
                tab === 'applications'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Send className="h-3.5 w-3.5" />
              <span>Tracker ({applications.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('emails')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold tabular-nums cursor-pointer ${
                tab === 'emails'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Mail className="h-3.5 w-3.5" />
              <span>Inbox ({emails.length})</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto atlas-scroll p-6">
          {/* TAB 1: PROFILE & CV */}
          {tab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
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
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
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
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    Age
                  </label>
                  <input
                    type="number"
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 tabular-nums focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    Education Level
                  </label>
                  <select
                    value={educationLevel}
                    onChange={(e) =>
                      setEducationLevel(e.target.value as EducationLevel | '')
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                  >
                    <option value="">Select…</option>
                    {EDUCATION_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {showDomains && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                  <div className="text-xs font-semibold text-slate-900">
                    Preferred Startup Domains ({educationLevel})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {STARTUP_DOMAINS.map((d) => {
                      const active = preferredDomains.includes(d.id);
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() =>
                            setPreferredDomains((prev) =>
                              prev.includes(d.id)
                                ? prev.filter((x) => x !== d.id)
                                : [...prev, d.id]
                            )
                          }
                          className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                            active
                              ? 'border-teal-600 bg-teal-600 text-white'
                              : 'border-slate-300 bg-white text-slate-700'
                          }`}
                        >
                          {active && <Check className="h-3 w-3" />}
                          <span>{d.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                <div className="text-xs font-semibold text-slate-900">
                  Skills for Startup Matching
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {COMMON_TECH_SKILLS.map((skill) => {
                    const active = skills.includes(skill);
                    return (
                      <button
                        key={skill}
                        type="button"
                        onClick={() =>
                          setSkills((prev) =>
                            prev.includes(skill)
                              ? prev.filter((s) => s !== skill)
                              : [...prev, skill]
                          )
                        }
                        className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                          active
                            ? 'border-teal-600 bg-teal-600 text-white'
                            : 'border-slate-300 bg-white text-slate-700'
                        }`}
                      >
                        {active && <Check className="h-3 w-3" />}
                        <span>{skill}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                    <FileText className="h-4 w-4 text-teal-600" />
                    <span>Uploaded Base CV</span>
                  </div>
                  <label className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
                    <Upload className="h-3.5 w-3.5 text-teal-600" />
                    <span>{cvFileName ? 'Replace File' : 'Upload File'}</span>
                    <input
                      type="file"
                      accept=".pdf,.txt,.md,.doc,.docx"
                      onChange={(e) => void handleCvUpload(e)}
                      className="hidden"
                    />
                  </label>
                </div>
                {cvFileName && (
                  <div className="text-xs text-emerald-700 font-medium">
                    File: {cvFileName}
                  </div>
                )}
                <textarea
                  rows={4}
                  value={cvText}
                  onChange={(e) => setCvText(e.target.value)}
                  placeholder="Resume / CV highlights used for AI JD tailoring…"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>

              {saveMessage && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                  {saveMessage}
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Saving…' : 'Save Profile Changes'}
                </button>
              </div>
            </form>
          )}

          {/* TAB 1.5: BOOKMARKED STARTUPS (ATTEND / APPLY LATER) */}
          {tab === 'bookmarks' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>
                  Startups you bookmarked to attend, visit, or apply for later.
                </span>
                <span className="font-mono text-[11px] tabular-nums">
                  {bookmarks.length} saved
                </span>
              </div>
              {bookmarks.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-600">
                  No bookmarked startups yet. Click &ldquo;Attend / Save Later&rdquo; on any
                  startup card, map pin, or detail view to keep it here without applying now.
                </div>
              ) : (
                bookmarks.map((bm) => (
                  <div
                    key={bm.placeId}
                    className="rounded-xl border border-slate-200 p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          {bm.startupName}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-600 tabular-nums">
                          {bm.primaryType}
                          {bm.stage ? ` · ${bm.stage}` : ''}
                          {bm.teamSize ? ` · ${bm.teamSize}` : ''}
                          {bm.vacancies != null ? ` · ${bm.vacancies} vacancies` : ''}
                        </div>
                      </div>
                      <span className="text-[11px] font-semibold text-amber-800">
                        {bm.intent}
                      </span>
                    </div>

                    <div className="flex items-start gap-1.5 text-xs text-slate-500">
                      <MapPin className="h-3.5 w-3.5 mt-0.5 shrink-0 text-slate-400" />
                      <span>{bm.formattedAddress}</span>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className="font-mono text-[11px] text-slate-400">
                        Saved {new Date(bm.bookmarkedAt).toLocaleDateString()}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectBookmarkedStartup(bm)}
                          className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                        >
                          View on Map
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveBookmark(bm.placeId)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-rose-700 hover:border-rose-200 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 2: INTERNSHIP & APPLICATION TRACKER */}
          {tab === 'applications' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                  {(
                    [
                      {id: 'all', label: 'All Applications'},
                      {id: 'Internship', label: 'Internships'},
                      {id: 'Full-Time', label: 'Fresher & Full-Time'},
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTrackerFilter(opt.id)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                        trackerFilter === opt.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                  {applications.length} tracked
                </span>
              </div>

              {applications.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-600">
                  You have not submitted any startup or internship applications
                  yet. Click any startup on the map to inspect fresher-first
                  openings and apply.
                </div>
              ) : (
                applications
                  .filter((app) => {
                    if (trackerFilter === 'all') return true;
                    const kind =
                      app.applicationType ||
                      (/intern/i.test(app.roleTitle) ? 'Internship' : 'Full-Time');
                    if (trackerFilter === 'Internship') {
                      return kind === 'Internship';
                    }
                    return kind !== 'Internship';
                  })
                  .map((app) => {
                    const currentStatus = app.status || 'Submitted';
                    const appType =
                      app.applicationType ||
                      (/intern/i.test(app.roleTitle) ? 'Internship' : 'Full-Time');
                    return (
                      <div
                        key={app.id}
                        className="rounded-xl border border-slate-200 p-4 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="text-sm font-bold text-slate-900">
                              {app.startupName}
                            </div>
                            <div className="text-xs font-medium text-teal-700 mt-0.5">
                              {app.roleTitle} ·{' '}
                              <span className="text-slate-600 font-normal">
                                {appType}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <label className="sr-only" htmlFor={`status-${app.id}`}>
                              Application status
                            </label>
                            <select
                              id={`status-${app.id}`}
                              disabled={updatingAppId === app.id}
                              value={currentStatus}
                              onChange={(e) =>
                                void handleStatusChange(
                                  app.id,
                                  e.target.value as ApplicationStatus
                                )
                              }
                              className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-900 focus:border-teal-600 focus:outline-none cursor-pointer"
                            >
                              {APPLICATION_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="text-xs text-slate-600 tabular-nums">
                          Status: <strong className="text-emerald-700">{currentStatus}</strong>
                          <span aria-hidden="true"> · </span>
                          <span>CV: {app.cvUsedLabel || 'Profile & Fit Note'}</span>
                          <span aria-hidden="true"> · </span>
                          <span>Ref {app.id}</span>
                        </div>

                        {app.statusHistory && app.statusHistory.length > 0 && (
                          <div className="border-t border-slate-100 pt-2 space-y-1">
                            {app.statusHistory.slice(-3).map((entry, idx) => (
                              <div
                                key={idx}
                                className="flex items-center justify-between gap-2 text-[11px] text-slate-500 tabular-nums"
                              >
                                <span>
                                  {entry.status}
                                  {entry.note ? ` — ${entry.note}` : ''}
                                </span>
                                <span className="font-mono shrink-0">
                                  {new Date(entry.updatedAt).toLocaleDateString()}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
              )}
            </div>
          )}

          {/* TAB 3: CONFIRMATION & OTP EMAIL INBOX */}
          {tab === 'emails' && (
            <div className="space-y-3">
              {emails.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-600">
                  No dispatched verification or confirmation emails yet.
                </div>
              ) : (
                emails.map((mail) => (
                  <div
                    key={mail.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-slate-900">
                          {mail.subject}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          To: {mail.to} ·{' '}
                          {new Date(mail.sentAt).toLocaleString()} ·{' '}
                          {mail.deliveryMode === 'smtp'
                            ? 'Delivered via SMTP'
                            : 'Confirmation Receipt'}
                        </div>
                      </div>
                      <a
                        href={`/api/emails/${encodeURIComponent(mail.id)}/eml`}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 shrink-0"
                      >
                        <Download className="h-3 w-3" />
                        <span>.eml</span>
                      </a>
                    </div>
                    <pre className="whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-3 font-mono text-[11px] leading-relaxed text-slate-700">
                      {mail.bodyText}
                    </pre>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
