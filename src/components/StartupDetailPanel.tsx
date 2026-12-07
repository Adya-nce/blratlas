import React, {useEffect, useRef, useState} from 'react';
import {
  Bookmark,
  Briefcase,
  Building2,
  Check,
  ChevronRight,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Globe,
  Handshake,
  Mail,
  MapPin,
  Navigation,
  Phone,
  Plus,
  Route as RouteIcon,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  computeSkillMatch,
  formatDistance,
} from '../data/bengaluruEcosystem';
import type {
  CandidateApplication,
  EmailDispatchRecord,
  GeneratedCvDocument,
  HiringRole,
  LiveLocationState,
  RouteSummary,
  StartupOpportunityProfile,
  StartupPlace,
  TravelModeOption,
  UserProfile,
} from '../types/startup';

interface StartupDetailPanelProps {
  startup: StartupPlace;
  opportunityProfile: StartupOpportunityProfile;
  currentUser: UserProfile | null;
  selectedSkills: string[];
  liveLocation: LiveLocationState;
  isSaved: boolean;
  isLoadingDetails: boolean;
  routeSummary: RouteSummary | null;
  routeError: string | null;
  isRouteLoading: boolean;
  isRoutingActive: boolean;
  travelMode: TravelModeOption;
  onClose: () => void;
  onToggleSave: (id: string) => void;
  onStartNavigation: (mode: TravelModeOption) => void;
  onStopNavigation: () => void;
  onOpenOpportunityModal: (
    startup: StartupPlace,
    initialTab: 'role' | 'collab'
  ) => void;
  onEmailDispatched: (email: EmailDispatchRecord) => void;
  onOpenEmailInbox: () => void;
  onOpenTracker: () => void;
  onOpenBookmarks: () => void;
}

const TRAVEL_MODES: Array<{id: TravelModeOption; label: string}> = [
  {id: 'DRIVING', label: 'Drive'},
  {id: 'TWO_WHEELER', label: '2-Wheeler'},
  {id: 'TRANSIT', label: 'Metro / Bus'},
  {id: 'WALKING', label: 'Walk'},
];

function toEmbedGoogleFormUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (
      parsed.hostname.includes('docs.google.com') &&
      parsed.pathname.includes('/forms/')
    ) {
      parsed.searchParams.set('embedded', 'true');
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export const StartupDetailPanel: React.FC<StartupDetailPanelProps> = ({
  startup,
  opportunityProfile,
  currentUser,
  selectedSkills,
  liveLocation,
  isSaved,
  isLoadingDetails,
  routeSummary,
  routeError,
  isRouteLoading,
  isRoutingActive,
  travelMode,
  onClose,
  onToggleSave,
  onStartNavigation,
  onStopNavigation,
  onOpenOpportunityModal,
  onEmailDispatched,
  onOpenEmailInbox,
  onOpenTracker,
  onOpenBookmarks,
}) => {
  const [activeTab, setActiveTab] = useState<'hiring' | 'apply' | 'places'>(
    'hiring'
  );
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [showHours, setShowHours] = useState(false);
  const [selectedRoleId, setSelectedRoleId] = useState<string>(
    opportunityProfile.roles[0]?.id || ''
  );
  const [collabSaved, setCollabSaved] = useState<Record<string, boolean>>({});

  // Candidate Application Form State (pre-filled from signed-in user)
  const [applicantName, setApplicantName] = useState(
    currentUser?.fullName || ''
  );
  const [applicantEmail, setApplicantEmail] = useState(
    currentUser?.email || ''
  );
  const [applicantPhone, setApplicantPhone] = useState(
    currentUser?.phone || ''
  );
  const [educationLevel, setEducationLevel] = useState(
    currentUser?.educationLevel || ''
  );
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [experienceYears, setExperienceYears] = useState('2–4 yrs');
  const [projectNote, setProjectNote] = useState('');
  const [isApplying, setIsApplying] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [submittedApp, setSubmittedApp] =
    useState<CandidateApplication | null>(null);
  const [confirmationEmail, setConfirmationEmail] =
    useState<EmailDispatchRecord | null>(null);

  // CV Choice & AI JD-Tailored CV Generator State
  const [cvSource, setCvSource] = useState<
    'uploaded' | 'generated' | 'custom_file'
  >(currentUser?.cvFileName ? 'uploaded' : 'generated');
  const [customCvFileName, setCustomCvFileName] = useState('');
  const [customCvText, setCustomCvText] = useState('');
  const [isGeneratingCv, setIsGeneratingCv] = useState(false);
  const [cvGenError, setCvGenError] = useState<string | null>(null);
  const [generatedCv, setGeneratedCv] = useState<GeneratedCvDocument | null>(
    null
  );
  const [editableCvText, setEditableCvText] = useState('');

  const formSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSelectedRoleId(opportunityProfile.roles[0]?.id || '');
    setSubmittedApp(null);
    setConfirmationEmail(null);
    setApplyError(null);
    setGeneratedCv(null);
    setEditableCvText('');
    setCvGenError(null);
    setActiveTab('hiring');
  }, [startup.id, opportunityProfile.roles]);

  useEffect(() => {
    if (!currentUser) return;
    setApplicantName((prev) => prev || currentUser.fullName || '');
    setApplicantEmail((prev) => prev || currentUser.email || '');
    setApplicantPhone((prev) => prev || currentUser.phone || '');
    setEducationLevel((prev) => prev || currentUser.educationLevel || '');
  }, [currentUser]);

  const primaryPhoto = startup.photos[0];
  const totalVacancies = opportunityProfile.roles.reduce(
    (sum, r) => sum + (r.slotsOpen || 1),
    0
  );

  const selectedRole: HiringRole | undefined =
    opportunityProfile.roles.find((r) => r.id === selectedRoleId) ||
    opportunityProfile.roles[0];

  const embedFormUrl = opportunityProfile.googleFormUrl
    ? toEmbedGoogleFormUrl(opportunityProfile.googleFormUrl)
    : null;

  const handleCopyEmail = async (email: string) => {
    try {
      await navigator.clipboard.writeText(email);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleApplyForRole = (role: HiringRole) => {
    setSelectedRoleId(role.id);
    setActiveTab('apply');
    window.setTimeout(() => {
      formSectionRef.current?.scrollIntoView({behavior: 'smooth'});
    }, 80);
  };

  const handleGenerateTailoredCv = async (roleOverride?: HiringRole) => {
    const targetRole = roleOverride || selectedRole;
    if (!targetRole) return;
    if (roleOverride) {
      setSelectedRoleId(roleOverride.id);
    }
    setActiveTab('apply');
    setIsGeneratingCv(true);
    setCvGenError(null);

    try {
      const res = await fetch('/api/cv/generate', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          candidate: {
            fullName: applicantName || currentUser?.fullName,
            email: applicantEmail || currentUser?.email,
            phone: applicantPhone || currentUser?.phone,
            age: currentUser?.age,
            educationLevel: educationLevel || currentUser?.educationLevel,
            preferredDomains: currentUser?.preferredDomains || [],
            uploadedCvText: currentUser?.cvText || customCvText || '',
            uploadedCvFileName:
              currentUser?.cvFileName || customCvFileName || '',
          },
          startup: {
            placeId: startup.id,
            startupName: startup.displayName,
            formattedAddress: startup.formattedAddress,
            stage: opportunityProfile.stage,
          },
          role: {
            id: targetRole.id,
            title: targetRole.title,
            department: targetRole.department,
            experience: targetRole.experience,
            salary: targetRole.salary,
            projectDomain: targetRole.projectDomain,
            requirements: targetRole.requirements,
            skills: targetRole.skills,
          },
        }),
      });

      const data = (await res.json()) as {
        cv?: GeneratedCvDocument;
        error?: string;
      };
      if (!res.ok || !data.cv) {
        throw new Error(data.error || 'Could not generate tailored CV.');
      }

      setGeneratedCv(data.cv);
      setEditableCvText(data.cv.fullText);
      setCvSource('generated');
    } catch (err) {
      setCvGenError(
        err instanceof Error ? err.message : 'Unable to generate tailored CV.'
      );
    } finally {
      setIsGeneratingCv(false);
    }
  };

  const handleCustomCvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCustomCvFileName(file.name);
    setCvSource('custom_file');
    if (
      file.type.startsWith('text/') ||
      /\.(txt|md|json|csv)$/i.test(file.name)
    ) {
      const text = await file.text();
      setCustomCvText(text.slice(0, 15000));
    }
  };

  const handleDownloadGeneratedCv = () => {
    if (!editableCvText) return;
    const blob = new Blob([editableCvText], {type: 'text/plain;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${startup.displayName.replace(/[^a-z0-9]+/gi, '_')}_${(
      selectedRole?.title || 'CV'
    ).replace(/[^a-z0-9]+/gi, '_')}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleApplicationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applicantName.trim() || !applicantEmail.trim()) {
      setApplyError('Please enter your full name and email address.');
      return;
    }

    setIsApplying(true);
    setApplyError(null);

    let cvUsedLabel = 'Profile & Fit Note';
    let cvContent = '';
    if (cvSource === 'generated' && editableCvText.trim()) {
      cvUsedLabel = `AI Tailored CV (${generatedCv?.id || selectedRole?.title || 'JD'})`;
      cvContent = editableCvText.trim();
    } else if (cvSource === 'custom_file' && customCvFileName) {
      cvUsedLabel = `Uploaded CV (${customCvFileName})`;
      cvContent = customCvText;
    } else if (currentUser?.cvFileName || currentUser?.cvText) {
      cvUsedLabel = currentUser.cvFileName
        ? `Profile CV (${currentUser.cvFileName})`
        : 'Profile CV Summary';
      cvContent = currentUser.cvText || '';
    }

    try {
      const res = await fetch('/api/applications', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          placeId: startup.id,
          startupName: startup.displayName,
          roleId: selectedRole?.id || 'general',
          roleTitle: selectedRole?.title || 'Open Ecosystem Role',
          applicationType: selectedRole?.roleType,
          applicantName: applicantName.trim(),
          applicantEmail: applicantEmail.trim(),
          applicantPhone: applicantPhone.trim(),
          educationLevel: educationLevel.trim(),
          portfolioUrl: portfolioUrl.trim(),
          experienceYears,
          projectNote: projectNote.trim(),
          cvUsedLabel,
          cvContent,
          hiringEmail:
            selectedRole?.hiringEmail || opportunityProfile.hiringEmail,
          hiringManagerName:
            selectedRole?.hiringManager || opportunityProfile.hiringManagerName,
        }),
      });

      const data = (await res.json()) as {
        application?: CandidateApplication;
        confirmationEmail?: EmailDispatchRecord;
        error?: string;
      };
      if (!res.ok || !data.application) {
        throw new Error(data.error || 'Could not submit application.');
      }

      setSubmittedApp(data.application);
      if (data.confirmationEmail) {
        setConfirmationEmail(data.confirmationEmail);
        onEmailDispatched(data.confirmationEmail);
      }
      setProjectNote('');
    } catch (err) {
      setApplyError(err instanceof Error ? err.message : 'Submission error.');
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <aside
      aria-label={`${startup.displayName} details`}
      className="flex h-full w-full lg:w-[475px] shrink-0 flex-col border-l border-slate-200 bg-white overflow-hidden"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
        <div className="min-w-0">
          <div className="text-xs font-medium text-teal-700 truncate">
            {startup.primaryType}
          </div>
          <h2 className="text-base font-bold text-slate-900 truncate">
            {startup.displayName}
          </h2>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onToggleSave(startup.id)}
            aria-label={isSaved ? 'Remove bookmark' : 'Bookmark startup to attend later'}
            title={
              isSaved
                ? 'Bookmarked to attend / apply later'
                : 'Bookmark to attend or visit without applying now'
            }
            className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
              isSaved
                ? 'border-amber-400 bg-amber-50 text-amber-700'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-amber-500 text-amber-600' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close startup details"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Inspector Body */}
      <div className="flex-1 overflow-y-auto atlas-scroll">
        {/* Media Hero with Mandatory Author Attribution or Celestial Fallback */}
        <div className="relative h-36 w-full bg-slate-950 overflow-hidden">
          {primaryPhoto ? (
            <>
              <img
                src={primaryPhoto.uri}
                alt={startup.displayName}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
              <div className="absolute bottom-2.5 right-3 text-[11px] text-white/90">
                Photo:{' '}
                {primaryPhoto.authorUri ? (
                  <a
                    href={primaryPhoto.authorUri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline hover:text-white"
                  >
                    {primaryPhoto.authorName}
                  </a>
                ) : (
                  <span>{primaryPhoto.authorName}</span>
                )}
              </div>
            </>
          ) : (
            <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-slate-950 via-slate-900 to-teal-950 p-5 text-white">
              <div className="flex items-center justify-between">
                <Building2 className="h-5 w-5 text-sky-300" />
                <span className="font-mono text-xs text-sky-200 tabular-nums">
                  {startup.location.lat.toFixed(4)},{' '}
                  {startup.location.lng.toFixed(4)}
                </span>
              </div>
              <div>
                <div className="text-xs text-teal-300">
                  {opportunityProfile.stage}
                </div>
                <div className="mt-0.5 text-lg font-semibold leading-tight">
                  {startup.displayName}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Summary & Direct Hiring Contact Block */}
        <div className="border-b border-slate-200 px-5 py-4 space-y-3">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600 tabular-nums">
            {startup.rating != null && (
              <span className="inline-flex items-center gap-1 font-medium text-slate-900">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                <span>{startup.rating.toFixed(1)}</span>
                {startup.userRatingCount != null && (
                  <span className="text-slate-500 font-normal">
                    ({startup.userRatingCount.toLocaleString()})
                  </span>
                )}
              </span>
            )}
            {startup.rating != null && <span aria-hidden="true">·</span>}
            <span>{opportunityProfile.stage}</span>
            <span aria-hidden="true">·</span>
            <span>{opportunityProfile.teamSize}</span>
            {opportunityProfile.foundedYear && (
              <>
                <span aria-hidden="true">·</span>
                <span>Est. {opportunityProfile.foundedYear}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-emerald-700">
              {totalVacancies}{' '}
              {totalVacancies === 1 ? 'vacancy' : 'vacancies'} open
            </span>
            {startup.distanceMeters != null && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono font-medium text-teal-700">
                  {formatDistance(startup.distanceMeters)} away
                </span>
              </>
            )}
          </div>

          {/* Startup Verification & Response Transparency Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-lg border border-slate-200 bg-white p-3 text-xs">
            <div>
              <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                <ShieldCheck
                  className={`h-3.5 w-3.5 shrink-0 ${
                    opportunityProfile.verificationStatus === 'Unverified Listing'
                      ? 'text-amber-600'
                      : 'text-emerald-600'
                  }`}
                />
                <span>{opportunityProfile.verificationStatus}</span>
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500 leading-snug">
                {opportunityProfile.verificationSource}
              </div>
            </div>

            <div className="sm:border-l sm:border-slate-200 sm:pl-3">
              <div className="flex items-center justify-between gap-2 font-semibold tabular-nums">
                <span className="text-slate-900">Response Transparency</span>
                <span
                  className={
                    opportunityProfile.responseTransparency.responseTier ===
                    'Fast Responder'
                      ? 'text-sky-700'
                      : opportunityProfile.responseTransparency.responseTier ===
                          'Consistent'
                        ? 'text-emerald-700'
                        : 'text-amber-700'
                  }
                >
                  {opportunityProfile.responseTransparency.responseRatePercent}%
                </span>
              </div>
              <div className="mt-0.5 text-[11px] text-slate-600 tabular-nums leading-snug">
                {opportunityProfile.responseTransparency.responseTier} ·{' '}
                {opportunityProfile.responseTransparency.medianReplyTime}
              </div>
            </div>
          </div>

          <p className="flex items-start gap-2 text-xs leading-relaxed text-slate-600">
            <MapPin className="h-3.5 w-3.5 mt-0.5 shrink-0 text-slate-400" />
            <span>{startup.formattedAddress}</span>
          </p>

          {/* Hiring Person Email + Projects Domain Snapshot */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/90 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-slate-500">
                  Hiring Contact · {opportunityProfile.hiringManagerName}
                </div>
                <a
                  href={`mailto:${opportunityProfile.hiringEmail}?subject=${encodeURIComponent(
                    `Application / Collaboration inquiry — ${startup.displayName}`
                  )}`}
                  className="mt-0.5 inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-teal-700 hover:underline truncate"
                >
                  <Mail className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {opportunityProfile.hiringEmail}
                  </span>
                </a>
              </div>
              <button
                type="button"
                onClick={() =>
                  void handleCopyEmail(opportunityProfile.hiringEmail)
                }
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 shrink-0 cursor-pointer"
              >
                {copiedEmail ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-600" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>

            <div className="border-t border-slate-200/80 pt-2">
              <div className="text-[11px] font-semibold text-slate-700">
                Projects & Domain Hiring For
              </div>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                {opportunityProfile.projectsDomainSummary}
              </p>
            </div>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() =>
                isRoutingActive
                  ? onStopNavigation()
                  : onStartNavigation(travelMode)
              }
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isRoutingActive
                  ? 'bg-slate-900 text-white hover:bg-slate-800'
                  : 'bg-teal-600 text-white hover:bg-teal-700'
              }`}
            >
              <Navigation className="h-3.5 w-3.5" />
              <span>{isRoutingActive ? 'Clear Route' : 'Navigate Here'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('apply');
                window.setTimeout(() => {
                  formSectionRef.current?.scrollIntoView({behavior: 'smooth'});
                }, 60);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Apply / Build CV</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSave(startup.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isSaved
                  ? 'border-amber-400 bg-amber-50 text-amber-900 hover:bg-amber-100'
                  : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
              }`}
            >
              <Bookmark
                className={`h-3.5 w-3.5 ${isSaved ? 'fill-amber-500 text-amber-600' : 'text-slate-500'}`}
              />
              <span>{isSaved ? 'Bookmarked to Attend' : 'Attend / Save Later'}</span>
            </button>

            {startup.websiteURI && (
              <a
                href={startup.websiteURI}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Globe className="h-3.5 w-3.5 text-slate-500" />
                <span>Website</span>
              </a>
            )}

            {startup.googleMapsURI && (
              <a
                href={startup.googleMapsURI}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
                <span>Maps</span>
              </a>
            )}
          </div>

          {isSaved && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs text-amber-900">
              <span>
                Bookmarked to attend or visit — apply whenever you&apos;re ready.
              </span>
              <button
                type="button"
                onClick={onOpenBookmarks}
                className="font-semibold text-amber-950 underline hover:no-underline whitespace-nowrap cursor-pointer"
              >
                View Bookmarks
              </button>
            </div>
          )}
        </div>

        {/* Turn-by-Turn Navigation Module */}
        {(isRoutingActive || isRouteLoading || routeSummary || routeError) && (
          <div className="border-b border-slate-200 bg-slate-50/80 px-5 py-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                <RouteIcon className="h-4 w-4 text-teal-600" />
                <span>
                  Directions from{' '}
                  {liveLocation.coords
                    ? liveLocation.sourceLabel
                    : 'MG Road Hub'}
                </span>
              </div>
              <button
                type="button"
                onClick={onStopNavigation}
                className="text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Hide
              </button>
            </div>

            <div className="mt-2.5 grid grid-cols-4 gap-1 rounded-lg bg-slate-200/70 p-1">
              {TRAVEL_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onStartNavigation(m.id)}
                  className={`rounded-md px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    travelMode === m.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {isRouteLoading && (
              <div className="mt-3 text-xs text-slate-600">
                Computing live Bengaluru route…
              </div>
            )}

            {routeError && (
              <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                {routeError}
              </div>
            )}

            {routeSummary && !isRouteLoading && (
              <div className="mt-3">
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {Math.max(
                      1,
                      Math.round(routeSummary.durationMillis / 60000)
                    )}{' '}
                    min
                  </span>
                  <span className="font-mono text-xs text-slate-600 tabular-nums">
                    {formatDistance(routeSummary.distanceMeters)}
                  </span>
                </div>

                {routeSummary.steps.length > 0 && (
                  <ol className="mt-3 space-y-2 border-t border-slate-200 pt-2.5">
                    {routeSummary.steps.map((step, idx) => (
                      <li
                        key={idx}
                        className="flex items-start justify-between gap-3 text-xs"
                      >
                        <span className="text-slate-700 leading-snug">
                          <span className="font-mono text-[11px] text-slate-400 mr-1.5 tabular-nums">
                            {idx + 1}.
                          </span>
                          {step.instruction}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500 shrink-0 tabular-nums">
                          {step.distanceText}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            )}
          </div>
        )}

        {/* Section Segmented Switch */}
        <div className="border-b border-slate-200 px-5 py-2.5 bg-white sticky top-0 z-10">
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('hiring')}
              className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'hiring'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Vacancies & JDs
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('apply')}
              className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'apply'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              CV & Apply
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('places')}
              className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'places'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Place Info
            </button>
          </div>
        </div>

        {/* TAB 1: Open Roles (Vacancies, Salary, Project Domain, Requirements, AI CV trigger) */}
        {activeTab === 'hiring' && (
          <div className="divide-y divide-slate-200">
            <div className="px-5 py-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 tabular-nums">
                    <Briefcase className="h-4 w-4 text-teal-600" />
                    <span>
                      Open Vacancies ({totalVacancies} total{' '}
                      {totalVacancies === 1 ? 'vacancy' : 'vacancies'})
                    </span>
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {opportunityProfile.isCommunitySubmitted
                      ? 'Verified hirer submission'
                      : 'Bengaluru ecosystem hiring JD · Generate tailored CV or apply directly'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenOpportunityModal(startup, 'role')}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5 text-teal-600" />
                  <span>Add Role</span>
                </button>
              </div>

              <div className="mt-4 divide-y divide-slate-200">
                {opportunityProfile.roles.map((role) => {
                  const roleMatch = computeSkillMatch(
                    role.skills,
                    selectedSkills
                  );
                  const isFresher =
                    role.isFresherFriendly ||
                    role.roleType === 'Internship' ||
                    role.roleType === 'Fresher / New Grad';
                  return (
                    <div key={role.id} className="py-4 first:pt-0 last:pb-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-slate-900">
                            {role.title}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600">
                            <span>{role.department}</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {role.experience}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{role.workMode}</span>
                            {isFresher && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-semibold text-teal-700">
                                  {role.roleType || 'Fresher-Friendly'}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleGenerateTailoredCv(role)}
                            className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 whitespace-nowrap cursor-pointer"
                            title="Generate an AI CV tailored to this role's JD"
                          >
                            <Sparkles className="h-3 w-3" />
                            <span>Build CV</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleApplyForRole(role)}
                            className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                          >
                            <span>Apply</span>
                          </button>
                        </div>
                      </div>

                      {roleMatch.matchCount > 0 && (
                        <div className="mt-2 text-xs font-semibold text-emerald-700 tabular-nums">
                          Matches {roleMatch.matchCount} of your skills:{' '}
                          <span className="font-mono">
                            {roleMatch.matchedSkills.join(', ')}
                          </span>
                        </div>
                      )}

                      {/* Key Hiring Specs Grid: Salary & Vacancies */}
                      <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-slate-50 border border-slate-200/80 p-2.5 text-xs">
                        <div>
                          <div className="text-[11px] text-slate-500">Salary</div>
                          <div className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                            {role.salary}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-slate-500">
                            Vacancies
                          </div>
                          <div className="inline-flex items-center gap-1 font-mono font-semibold text-emerald-700 tabular-nums mt-0.5">
                            <Users className="h-3.5 w-3.5" />
                            <span>
                              {role.slotsOpen}{' '}
                              {role.slotsOpen === 1 ? 'vacancy' : 'vacancies'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Project / Domain Hiring For */}
                      <div className="mt-2.5 text-xs">
                        <span className="font-semibold text-slate-800">
                          Project / Domain:{' '}
                        </span>
                        <span className="text-slate-600">
                          {role.projectDomain}
                        </span>
                      </div>

                      {/* Requirements */}
                      {role.requirements.length > 0 && (
                        <div className="mt-2.5">
                          <div className="text-xs font-semibold text-slate-800">
                            Job Requirements (JD)
                          </div>
                          <ul className="mt-1 space-y-1 text-xs text-slate-600 list-disc pl-4">
                            {role.requirements.map((req, rIdx) => (
                              <li key={rIdx} className="leading-snug">
                                {req}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Skills + Hirer Email */}
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
                        <span className="font-mono text-[11px] text-slate-500">
                          {role.skills.join(' · ')}
                        </span>
                        <a
                          href={`mailto:${role.hiringEmail}?subject=${encodeURIComponent(
                            `Role Application: ${role.title} at ${startup.displayName}`
                          )}`}
                          className="font-mono text-[11px] font-medium text-teal-700 hover:underline"
                        >
                          {role.hiringEmail}
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Collaboration Opportunities */}
            <div className="px-5 py-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                    <Handshake className="h-4 w-4 text-teal-600" />
                    <span>Collaboration Opportunities</span>
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Partnerships, pilots, API integrations & co-building
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenOpportunityModal(startup, 'collab')}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5 text-teal-600" />
                  <span>Add Collab</span>
                </button>
              </div>

              <div className="mt-4 divide-y divide-slate-100">
                {opportunityProfile.collaborations.map((collab) => {
                  const isSavedCollab = Boolean(collabSaved[collab.id]);
                  return (
                    <div key={collab.id} className="py-3.5 first:pt-0 last:pb-0">
                      <div className="text-xs font-medium text-teal-700">
                        {collab.type}
                      </div>
                      <div className="mt-0.5 text-sm font-semibold text-slate-900">
                        {collab.title}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        {collab.description}
                      </p>
                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-500">
                          Desk: {collab.contactChannel}
                          {collab.contactEmail
                            ? ` · ${collab.contactEmail}`
                            : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setCollabSaved((prev) => ({
                              ...prev,
                              [collab.id]: !prev[collab.id],
                            }))
                          }
                          className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            isSavedCollab
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'border border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                          }`}
                        >
                          {isSavedCollab ? 'Shortlisted' : 'Connect'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: AI JD-Tailored CV Builder, Google Form Embed & Direct Application */}
        {activeTab === 'apply' && (
          <div ref={formSectionRef} className="p-5 space-y-5">
            {/* Optional Hirer-Issued Google Form Embed */}
            {opportunityProfile.googleFormUrl && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                    <FileSpreadsheet className="h-4 w-4 text-teal-600" />
                    <span>Official Hirer Google Form</span>
                  </div>
                  <a
                    href={opportunityProfile.googleFormUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline"
                  >
                    <span>Open in new tab</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
                {embedFormUrl ? (
                  <iframe
                    src={embedFormUrl}
                    title={`Google Form for ${startup.displayName}`}
                    className="w-full h-[360px] rounded-md border border-slate-200 bg-white"
                  />
                ) : (
                  <p className="text-xs text-slate-600">
                    This hirer attached an external application link:{' '}
                    <a
                      href={opportunityProfile.googleFormUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-teal-700 underline"
                    >
                      {opportunityProfile.googleFormUrl}
                    </a>
                  </p>
                )}
              </div>
            )}

            {/* AI JD-Tailored CV Generator */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <Sparkles className="h-4 w-4 text-teal-600" />
                    <span>Generate New CV Tailored to Startup JD</span>
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    Tailors your CV using{' '}
                    <strong>{selectedRole?.title || 'this role'}</strong>{' '}
                    requirements & your profile details.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isGeneratingCv || !selectedRole}
                  onClick={() => void handleGenerateTailoredCv()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5 text-teal-400" />
                  <span>
                    {isGeneratingCv
                      ? 'Generating…'
                      : generatedCv
                        ? 'Regenerate CV'
                        : 'Generate JD CV'}
                  </span>
                </button>
              </div>

              {cvGenError && (
                <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  {cvGenError}
                </div>
              )}

              {generatedCv && (
                <div className="space-y-2.5 border-t border-slate-200 pt-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-emerald-700">
                      Ready: {generatedCv.headline}
                    </span>
                    <button
                      type="button"
                      onClick={handleDownloadGeneratedCv}
                      className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      <Download className="h-3 w-3" />
                      <span>Download .txt</span>
                    </button>
                  </div>

                  {generatedCv.matchedSkills.length > 0 && (
                    <div className="text-[11px] font-mono text-slate-600">
                      Matched Skills: {generatedCv.matchedSkills.join(' · ')}
                    </div>
                  )}

                  <textarea
                    rows={7}
                    value={editableCvText}
                    onChange={(e) => setEditableCvText(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-[11px] leading-relaxed text-slate-800 focus:border-teal-600 focus:outline-none"
                  />
                </div>
              )}
            </div>

            {/* Direct Inline Application Form & Confirmation Email */}
            <div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Apply to {startup.displayName}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Dispatched to {opportunityProfile.hiringManagerName} (
                  <span className="font-mono">
                    {opportunityProfile.hiringEmail}
                  </span>
                  ) with automatic email confirmation sent to you.
                </p>
              </div>

              {submittedApp ? (
                <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
                    <Check className="h-4 w-4 text-emerald-700" />
                    <span>Response Sent to {submittedApp.startupName}</span>
                  </div>
                  <p className="text-xs text-emerald-900 leading-relaxed">
                    Your application (Ref:{' '}
                    <span className="font-mono font-semibold">
                      {submittedApp.id}
                    </span>
                    ) for <strong>{submittedApp.roleTitle}</strong> has been
                    delivered with{' '}
                    <strong>{submittedApp.cvUsedLabel || 'your profile'}</strong>
                    .
                  </p>

                  {confirmationEmail && (
                    <div className="rounded-lg border border-emerald-200 bg-white p-3 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2 font-semibold text-slate-900">
                        <span className="inline-flex items-center gap-1.5">
                          <Mail className="h-3.5 w-3.5 text-emerald-700" />
                          <span>Confirmation Email Sent</span>
                        </span>
                        <span className="font-mono text-[11px] text-emerald-700">
                          To: {confirmationEmail.to}
                        </span>
                      </div>
                      <div className="text-[11px] font-medium text-slate-800">
                        {confirmationEmail.subject}
                      </div>
                      <pre className="whitespace-pre-wrap rounded bg-slate-50 p-2 font-mono text-[11px] text-slate-700 max-h-40 overflow-y-auto">
                        {confirmationEmail.bodyText}
                      </pre>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={onOpenTracker}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                    >
                      <span>Open Internship Tracker</span>
                    </button>
                    <button
                      type="button"
                      onClick={onOpenEmailInbox}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      <span>Open Email Inbox</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSubmittedApp(null);
                        setConfirmationEmail(null);
                      }}
                      className="rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-emerald-900 hover:bg-emerald-100 cursor-pointer"
                    >
                      Apply to another role
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleApplicationSubmit}
                  className="mt-4 space-y-3"
                >
                  <div>
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      Target Role & Vacancies
                    </label>
                    <select
                      value={selectedRole?.id || ''}
                      onChange={(e) => setSelectedRoleId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                    >
                      {opportunityProfile.roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.title} ({r.slotsOpen}{' '}
                          {r.slotsOpen === 1 ? 'vacancy' : 'vacancies'} ·{' '}
                          {r.salary})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* CV Selection for this Application */}
                  <div className="rounded-lg border border-slate-200 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                        <FileText className="h-3.5 w-3.5 text-teal-600" />
                        <span>Attach CV for Application</span>
                      </span>
                      <label className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 hover:underline cursor-pointer">
                        <Upload className="h-3 w-3" />
                        <span>Upload file</span>
                        <input
                          type="file"
                          accept=".pdf,.txt,.md,.doc,.docx"
                          onChange={(e) => void handleCustomCvFile(e)}
                          className="hidden"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCvSource('uploaded')}
                        className={`rounded-md border px-2.5 py-1.5 text-left text-[11px] font-medium cursor-pointer ${
                          cvSource === 'uploaded'
                            ? 'border-teal-600 bg-teal-50 text-teal-900'
                            : 'border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        <div className="font-semibold">Profile Uploaded CV</div>
                        <div className="truncate text-[10px] text-slate-500">
                          {currentUser?.cvFileName ||
                            (currentUser?.cvText
                              ? 'Saved CV highlights'
                              : 'None uploaded yet')}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setCvSource('generated')}
                        className={`rounded-md border px-2.5 py-1.5 text-left text-[11px] font-medium cursor-pointer ${
                          cvSource === 'generated'
                            ? 'border-teal-600 bg-teal-50 text-teal-900'
                            : 'border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        <div className="font-semibold">AI JD-Tailored CV</div>
                        <div className="truncate text-[10px] text-slate-500">
                          {generatedCv
                            ? `Ready (${generatedCv.id})`
                            : 'Click Generate JD CV above'}
                        </div>
                      </button>
                    </div>

                    {customCvFileName && (
                      <div className="text-[11px] font-medium text-emerald-700">
                        Selected new upload: {customCvFileName}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Your Name
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Aarav Sharma"
                        value={applicantName}
                        onChange={(e) => setApplicantName(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Your Email (for confirmation)
                      </label>
                      <input
                        type="email"
                        required
                        placeholder="you@domain.com"
                        value={applicantEmail}
                        onChange={(e) => setApplicantEmail(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Phone Number
                      </label>
                      <input
                        type="tel"
                        placeholder="+91 98765 43210"
                        value={applicantPhone}
                        onChange={(e) => setApplicantPhone(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Education / Qualification
                      </label>
                      <input
                        type="text"
                        placeholder="B.E. / B.Tech"
                        value={educationLevel}
                        onChange={(e) => setEducationLevel(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Experience
                      </label>
                      <input
                        type="text"
                        value={experienceYears}
                        onChange={(e) => setExperienceYears(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        LinkedIn / GitHub URL
                      </label>
                      <input
                        type="url"
                        placeholder="https://github.com/..."
                        value={portfolioUrl}
                        onChange={(e) => setPortfolioUrl(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Relevant Projects & Fit Note
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Briefly describe projects you shipped matching their requirements…"
                      value={projectNote}
                      onChange={(e) => setProjectNote(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                    />
                  </div>

                  {applyError && (
                    <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                      {applyError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isApplying}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>
                      {isApplying
                        ? 'Sending Application & Confirmation Email…'
                        : 'Submit Application & Send Confirmation Email'}
                    </span>
                  </button>
                </form>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: Live Google Places Details & Reviews */}
        {activeTab === 'places' && (
          <div className="divide-y divide-slate-200 px-5">
            {isLoadingDetails && (
              <div className="py-4 text-xs text-slate-500">
                Loading live Google Places hours, phone, and reviews…
              </div>
            )}

            <div className="py-4 space-y-2.5 text-xs text-slate-700">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900">
                  Google Places Profile
                </span>
                {startup.isOpenNow != null && (
                  <span
                    className={`font-medium ${
                      startup.isOpenNow ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {startup.isOpenNow ? 'Open now' : 'Closed now'}
                  </span>
                )}
              </div>

              {startup.editorialSummary && (
                <p className="text-xs leading-relaxed text-slate-600">
                  {startup.editorialSummary}
                </p>
              )}

              {startup.nationalPhoneNumber && (
                <div className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <span className="font-mono tabular-nums">
                    {startup.nationalPhoneNumber}
                  </span>
                </div>
              )}

              {startup.weekdayDescriptions &&
                startup.weekdayDescriptions.length > 0 && (
                  <div>
                    <button
                      type="button"
                      onClick={() => setShowHours((v) => !v)}
                      className="flex items-center gap-1.5 text-xs font-medium text-slate-800 hover:text-teal-700 cursor-pointer"
                    >
                      <Clock className="h-3.5 w-3.5 text-slate-400" />
                      <span>Office Hours</span>
                      <ChevronRight
                        className={`h-3.5 w-3.5 transition-transform ${
                          showHours ? 'rotate-90' : ''
                        }`}
                      />
                    </button>
                    {showHours && (
                      <ul className="mt-2 space-y-1 pl-5 text-xs text-slate-600 tabular-nums">
                        {startup.weekdayDescriptions.map((line, i) => (
                          <li key={i}>{line}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
            </div>

            {startup.photos.length > 1 && (
              <div className="py-4">
                <div className="text-xs font-semibold text-slate-900 mb-2.5">
                  Campus & Office Photos
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {startup.photos.slice(1, 3).map((ph, idx) => (
                    <div
                      key={idx}
                      className="relative h-24 overflow-hidden rounded-lg bg-slate-100 border border-slate-200"
                    >
                      <img
                        src={ph.uri}
                        alt={`${startup.displayName} photo ${idx + 2}`}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-black/60 px-2 py-0.5 text-[10px] text-white truncate">
                        {ph.authorUri ? (
                          <a
                            href={ph.authorUri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline"
                          >
                            {ph.authorName}
                          </a>
                        ) : (
                          ph.authorName
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="py-4">
              <div className="text-xs font-semibold text-slate-900 mb-2.5">
                Google Places Reviews
              </div>
              {startup.reviews.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No public Google reviews available for this location yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {startup.reviews.map((rev, idx) => (
                    <div
                      key={idx}
                      className="border-b border-slate-100 pb-3 last:border-b-0 last:pb-0"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        {rev.authorUri ? (
                          <a
                            href={rev.authorUri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-medium text-slate-900 hover:underline"
                          >
                            {rev.authorName}
                          </a>
                        ) : (
                          <span className="font-medium text-slate-900">
                            {rev.authorName}
                          </span>
                        )}
                        <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                          {rev.rating != null ? `${rev.rating} ★` : ''}{' '}
                          {rev.relativePublishTime
                            ? `· ${rev.relativePublishTime}`
                            : ''}
                        </span>
                      </div>
                      {rev.text && (
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
                          {rev.text}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {startup.attributions.length > 0 && (
                <div className="mt-3 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                  Data attribution:{' '}
                  {startup.attributions.map((a, i) => (
                    <span key={i}>
                      {i > 0 ? ', ' : ''}
                      {a.providerURI ? (
                        <a
                          href={a.providerURI}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline"
                        >
                          {a.provider}
                        </a>
                      ) : (
                        a.provider
                      )}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
