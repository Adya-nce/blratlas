import React, {useEffect, useMemo, useState} from 'react';
import {
  ArrowLeft,
  Check,
  Handshake,
  Lock,
  Mail,
  MapPin,
  Plus,
  Search,
  Send,
  Users,
  X,
} from 'lucide-react';
import {
  COMMON_TECH_SKILLS,
  SECTOR_FILTERS,
  computeSkillMatch,
} from '../data/bengaluruEcosystem';
import type {
  CoFounderPost,
  EmailDispatchRecord,
  SectorFilter,
  UserProfile,
} from '../types/startup';

interface CoFounderBoardProps {
  currentUser: UserProfile | null;
  candidateSkills: string[];
  onEmailDispatched: (email: EmailDispatchRecord) => void;
  onBackToMap: () => void;
}

const DOMAIN_OPTIONS = SECTOR_FILTERS.filter((s) => s.id !== 'all');

export const CoFounderBoard: React.FC<CoFounderBoardProps> = ({
  currentUser,
  candidateSkills,
  onEmailDispatched,
  onBackToMap,
}) => {
  const [posts, setPosts] = useState<CoFounderPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Filters
  const [searchText, setSearchText] = useState('');
  const [domainFilter, setDomainFilter] = useState<SectorFilter>('all');
  const [onlySkillMatches, setOnlySkillMatches] = useState(false);

  // Create Teaser Modal/Form state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [founderName, setFounderName] = useState(currentUser?.fullName || '');
  const [founderEmail, setFounderEmail] = useState(currentUser?.email || '');
  const [founderBackground, setFounderBackground] = useState(
    currentUser?.educationLevel ? `${currentUser.educationLevel} · Bengaluru` : ''
  );
  const [ideaHeadline, setIdeaHeadline] = useState('');
  const [domain, setDomain] = useState<SectorFilter>('ai');
  const [ideaTeaser, setIdeaTeaser] = useState('');
  const [partnerRoleSought, setPartnerRoleSought] = useState(
    'Technical Co-Founder / Full-Stack Partner'
  );
  const [skillsSought, setSkillsSought] = useState<string[]>(['Python', 'React']);
  const [sharedGoal, setSharedGoal] = useState(
    'Validate MVP with 10 Bengaluru early adopters before raising pre-seed'
  );
  const [commitment, setCommitment] = useState<CoFounderPost['commitment']>(
    'Full-Time Co-Founder'
  );
  const [area, setArea] = useState('Koramangala / HSR Layout');
  const [equityOrSplitNote, setEquityOrSplitNote] = useState(
    'Equal co-founder equity split (50/50)'
  );
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Express Interest / Contact Founder Drawer State
  const [contactTarget, setContactTarget] = useState<CoFounderPost | null>(null);
  const [senderName, setSenderName] = useState(currentUser?.fullName || '');
  const [senderEmail, setSenderEmail] = useState(currentUser?.email || '');
  const [introMessage, setIntroMessage] = useState('');
  const [sendingIntro, setSendingIntro] = useState(false);
  const [introError, setIntroError] = useState<string | null>(null);
  const [sentPostIds, setSentPostIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch('/api/cofounders')
      .then((res) => res.json())
      .then((data: {posts?: CoFounderPost[]; error?: string}) => {
        if (cancelled) return;
        if (data.posts) {
          setPosts(data.posts);
        } else if (data.error) {
          setLoadError(data.error);
        }
      })
      .catch(() => {
        if (!cancelled) setLoadError('Unable to load co-founder board right now.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    setFounderName((prev) => prev || currentUser.fullName || '');
    setFounderEmail((prev) => prev || currentUser.email || '');
    setSenderName((prev) => prev || currentUser.fullName || '');
    setSenderEmail((prev) => prev || currentUser.email || '');
  }, [currentUser]);

  const filteredPosts = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return posts.filter((post) => {
      if (domainFilter !== 'all' && post.domain !== domainFilter) return false;
      if (q) {
        const hay = `${post.ideaHeadline} ${post.ideaTeaser} ${post.partnerRoleSought} ${post.sharedGoal} ${post.area} ${post.skillsSought.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (onlySkillMatches && candidateSkills.length > 0) {
        const match = computeSkillMatch(post.skillsSought, candidateSkills);
        if (match.matchCount === 0) return false;
      }
      return true;
    });
  }, [posts, domainFilter, searchText, onlySkillMatches, candidateSkills]);

  const handleToggleSkillSought = (skill: string) => {
    setSkillsSought((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreating(true);
    try {
      const res = await fetch('/api/cofounders', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          founderName: founderName.trim(),
          founderEmail: founderEmail.trim(),
          founderBackground: founderBackground.trim(),
          ideaHeadline: ideaHeadline.trim(),
          domain,
          ideaTeaser: ideaTeaser.trim(),
          partnerRoleSought: partnerRoleSought.trim(),
          skillsSought,
          sharedGoal: sharedGoal.trim(),
          commitment,
          area: area.trim(),
          equityOrSplitNote: equityOrSplitNote.trim(),
        }),
      });
      const data = (await res.json()) as {post?: CoFounderPost; error?: string};
      if (!res.ok || !data.post) {
        throw new Error(data.error || 'Could not publish startup idea teaser.');
      }
      setPosts((prev) => [data.post!, ...prev]);
      setShowCreateModal(false);
      setIdeaHeadline('');
      setIdeaTeaser('');
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : 'Unable to post right now.'
      );
    } finally {
      setCreating(false);
    }
  };

  const handleSendIntro = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactTarget) return;
    setIntroError(null);
    setSendingIntro(true);
    try {
      const res = await fetch(
        `/api/cofounders/${encodeURIComponent(contactTarget.id)}/interest`,
        {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            senderName: senderName.trim(),
            senderEmail: senderEmail.trim(),
            senderSkills: candidateSkills,
            message: introMessage.trim(),
          }),
        }
      );
      const data = (await res.json()) as {
        post?: CoFounderPost;
        confirmationEmail?: EmailDispatchRecord;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to send introduction.');
      }
      if (data.post) {
        setPosts((prev) =>
          prev.map((p) => (p.id === data.post!.id ? data.post! : p))
        );
      }
      if (data.confirmationEmail) {
        onEmailDispatched(data.confirmationEmail);
      }
      setSentPostIds((prev) => ({...prev, [contactTarget.id]: true}));
      setContactTarget(null);
      setIntroMessage('');
    } catch (err) {
      setIntroError(err instanceof Error ? err.message : 'Could not send intro.');
    } finally {
      setSendingIntro(false);
    }
  };

  return (
    <div className="flex-1 h-full overflow-y-auto bg-slate-50 atlas-scroll">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="max-w-2xl">
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              Start a Venture &amp; Find a Co-Founder in Bengaluru
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Share your domain, problem direction, and shared startup goal without
              exposing proprietary blueprints—or partner with founders building
              something aligned with your skills.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onBackToMap}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Startup Map</span>
            </button>
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Post Idea &amp; Seek Partner</span>
            </button>
          </div>
        </div>

        {/* Filter & Skill Match Toolbar */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search domain, goal, skill (Python, SQL, React), or Bengaluru area…"
                className="w-full rounded-lg border border-slate-300 bg-slate-50/70 pl-9 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none"
              />
            </div>

            {candidateSkills.length > 0 && (
              <button
                type="button"
                onClick={() => setOnlySkillMatches((v) => !v)}
                aria-pressed={onlySkillMatches}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer whitespace-nowrap ${
                  onlySkillMatches
                    ? 'border-teal-600 bg-teal-50 text-teal-800'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Check className="h-3.5 w-3.5" />
                <span>
                  Match My Skills ({candidateSkills.slice(0, 3).join(', ')})
                </span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDomainFilter('all')}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                domainFilter === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              All Domains
            </button>
            {DOMAIN_OPTIONS.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setDomainFilter(d.id)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                  domainFilter === d.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        {loadError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
            {loadError}
          </div>
        )}

        {/* Co-Founder Pitches Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[0, 1, 2, 3].map((n) => (
              <div
                key={n}
                className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 animate-pulse"
              >
                <div className="h-4 w-1/3 rounded bg-slate-200" />
                <div className="h-5 w-3/4 rounded bg-slate-200" />
                <div className="h-12 w-full rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : filteredPosts.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
            <p className="text-sm font-semibold text-slate-900">
              No partner pitches matched your filters
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Be the first to post an idea teaser in this domain and invite aligned
              Bengaluru builders to reach out.
            </p>
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Post Your Idea Teaser</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredPosts.map((post) => {
              const domainLabel =
                SECTOR_FILTERS.find((s) => s.id === post.domain)?.label ||
                post.domain;
              const skillMatch = computeSkillMatch(
                post.skillsSought,
                candidateSkills
              );
              const alreadySent = Boolean(sentPostIds[post.id]);

              return (
                <article
                  key={post.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 space-y-4"
                >
                  <div className="space-y-3">
                    {/* Clean unboxed metadata header */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-teal-700">
                        {domainLabel}
                      </span>
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <span>{post.commitment}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {post.area}
                        </span>
                      </span>
                    </div>

                    <div>
                      <h2 className="text-base font-bold text-slate-900 leading-snug">
                        {post.ideaHeadline}
                      </h2>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                        {post.ideaTeaser}
                      </p>
                    </div>

                    <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-3 space-y-1.5 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-slate-500">Partner Sought</span>
                        <span className="font-semibold text-slate-900 text-right">
                          {post.partnerRoleSought}
                        </span>
                      </div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-slate-500">Shared Goal</span>
                        <span className="text-slate-800 text-right">
                          {post.sharedGoal}
                        </span>
                      </div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-slate-500">Terms</span>
                        <span className="text-slate-700 text-right">
                          {post.equityOrSplitNote}
                        </span>
                      </div>
                    </div>

                    {/* Skills + Match Indicator */}
                    <div className="text-xs">
                      <div className="font-mono text-[11px] text-slate-600">
                        Skills sought: {post.skillsSought.join(' · ') || 'Open'}
                      </div>
                      {skillMatch.matchCount > 0 && (
                        <div className="mt-1 text-[11px] font-semibold text-emerald-700 tabular-nums">
                          Matches {skillMatch.matchCount} of your skills:{' '}
                          {skillMatch.matchedSkills.join(', ')}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Footer Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate">
                        {post.founderName}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {post.founderBackground} ·{' '}
                        <span className="tabular-nums">
                          {post.interestCount} partner{' '}
                          {post.interestCount === 1 ? 'intro' : 'intros'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={`mailto:${post.founderEmail}?subject=${encodeURIComponent(
                          `Co-Founder Partner Inquiry: ${post.ideaHeadline}`
                        )}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        title={`Email ${post.founderEmail}`}
                      >
                        <Mail className="h-3.5 w-3.5 text-teal-600" />
                        <span>Email</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => {
                          setContactTarget(post);
                          setIntroError(null);
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                          alreadySent
                            ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                            : 'bg-slate-900 text-white hover:bg-slate-800'
                        }`}
                      >
                        {alreadySent ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>Intro Sent</span>
                          </>
                        ) : (
                          <>
                            <Handshake className="h-3.5 w-3.5" />
                            <span>Join as Partner</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal: Post Idea Teaser */}
      {showCreateModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Post startup idea teaser for co-founder match"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Post a Startup Idea Teaser &amp; Seek a Partner
                </h2>
                <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                  <Lock className="h-3 w-3 text-teal-600" />
                  <span>
                    Share only the high-level domain &amp; goal — keep secret IP
                    for private partner calls.
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                aria-label="Close"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleCreatePost}
              className="p-6 space-y-4 overflow-y-auto atlas-scroll"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    Your Name
                  </label>
                  <input
                    type="text"
                    required
                    value={founderName}
                    onChange={(e) => setFounderName(e.target.value)}
                    placeholder="Aadya Hegde"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    Contact Email (for interested partners)
                  </label>
                  <input
                    type="email"
                    required
                    value={founderEmail}
                    onChange={(e) => setFounderEmail(e.target.value)}
                    placeholder="you@domain.com"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    Domain / Sector
                  </label>
                  <select
                    value={domain}
                    onChange={(e) => setDomain(e.target.value as SectorFilter)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                  >
                    {DOMAIN_OPTIONS.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    Bengaluru Area / Campus
                  </label>
                  <input
                    type="text"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    placeholder="Indiranagar / IISc / Koramangala"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Idea Headline (Problem Direction)
                </label>
                <input
                  type="text"
                  required
                  value={ideaHeadline}
                  onChange={(e) => setIdeaHeadline(e.target.value)}
                  placeholder="e.g., AI-assisted cold-chain spoilage alerts for Karnataka agri-cooperatives"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  High-Level Idea Teaser (Keep secret sauce private)
                </label>
                <textarea
                  rows={3}
                  required
                  value={ideaTeaser}
                  onChange={(e) => setIdeaTeaser(e.target.value)}
                  placeholder="Give enough context on the problem & customer segment so partners with a similar goal can connect without exposing full IP…"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    Partner Role Sought
                  </label>
                  <input
                    type="text"
                    value={partnerRoleSought}
                    onChange={(e) => setPartnerRoleSought(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    Commitment Level
                  </label>
                  <select
                    value={commitment}
                    onChange={(e) =>
                      setCommitment(
                        e.target.value as CoFounderPost['commitment']
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                  >
                    <option value="Full-Time Co-Founder">
                      Full-Time Co-Founder
                    </option>
                    <option value="Weekend / Nights First">
                      Weekend / Nights First
                    </option>
                    <option value="Campus / Student Venture">
                      Campus / Student Venture
                    </option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                  Skills Sought in Partner
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {COMMON_TECH_SKILLS.map((skill) => {
                    const active = skillsSought.includes(skill);
                    return (
                      <button
                        key={skill}
                        type="button"
                        onClick={() => handleToggleSkillSought(skill)}
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                          active
                            ? 'border-teal-600 bg-teal-600 text-white'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {skill}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    Your Background
                  </label>
                  <input
                    type="text"
                    value={founderBackground}
                    onChange={(e) => setFounderBackground(e.target.value)}
                    placeholder="B.E. CS · Built 2 ML tools"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    Equity / Split Expectation
                  </label>
                  <input
                    type="text"
                    value={equityOrSplitNote}
                    onChange={(e) => setEquityOrSplitNote(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  90-Day Shared Goal
                </label>
                <input
                  type="text"
                  value={sharedGoal}
                  onChange={(e) => setSharedGoal(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>

              {createError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  {createError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
                >
                  <Users className="h-3.5 w-3.5" />
                  <span>{creating ? 'Publishing…' : 'Publish Idea Teaser'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Contact Founder / Join as Partner */}
      {contactTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Contact ${contactTarget.founderName}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Connect with {contactTarget.founderName}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                  {contactTarget.ideaHeadline}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setContactTarget(null)}
                aria-label="Close"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSendIntro} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    Your Name
                  </label>
                  <input
                    type="text"
                    required
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    Your Email
                  </label>
                  <input
                    type="email"
                    required
                    value={senderEmail}
                    onChange={(e) => setSenderEmail(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Why your goal &amp; skills align
                </label>
                <textarea
                  rows={4}
                  required
                  value={introMessage}
                  onChange={(e) => setIntroMessage(e.target.value)}
                  placeholder="Share why this problem resonates with you, what skills you bring (e.g., Python, ML, React, GTM), and when you're free to meet in Bengaluru…"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>

              {introError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  {introError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setContactTarget(null)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sendingIntro}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>
                    {sendingIntro ? 'Sending Intro…' : 'Send Partner Intro'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
