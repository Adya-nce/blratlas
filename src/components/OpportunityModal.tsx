import React, {useState} from 'react';
import {X} from 'lucide-react';
import type {StartupOpportunityProfile, StartupPlace} from '../types/startup';

interface OpportunityModalProps {
  isOpen: boolean;
  startups: StartupPlace[];
  initialStartup: StartupPlace | null;
  initialTab: 'role' | 'collab';
  onClose: () => void;
  onSaved: (profile: StartupOpportunityProfile) => void;
}

export const OpportunityModal: React.FC<OpportunityModalProps> = ({
  isOpen,
  startups,
  initialStartup,
  initialTab,
  onClose,
  onSaved,
}) => {
  const [selectedPlaceId, setSelectedPlaceId] = useState<string>(
    initialStartup?.id || startups[0]?.id || ''
  );
  const [mode, setMode] = useState<'role' | 'collab'>(initialTab);
  const [stage, setStage] = useState('Seed / Series A');
  const [teamSize, setTeamSize] = useState('25–60');
  const [hiringManagerName, setHiringManagerName] = useState(
    'Engineering Hiring Lead'
  );
  const [hiringEmail, setHiringEmail] = useState('');
  const [googleFormUrl, setGoogleFormUrl] = useState('');

  // Role fields
  const [roleTitle, setRoleTitle] = useState('');
  const [department, setDepartment] = useState('Engineering');
  const [experience, setExperience] = useState('2–5 yrs');
  const [workMode, setWorkMode] = useState('Bengaluru Hybrid');
  const [salary, setSalary] = useState('₹24L – ₹40L / yr + ESOPs');
  const [slotsOpen, setSlotsOpen] = useState('2');
  const [projectDomain, setProjectDomain] = useState('');
  const [requirementsText, setRequirementsText] = useState(
    '2+ years production TypeScript/Python experience\nStrong system design & API ownership\nBengaluru hybrid availability'
  );
  const [skillsText, setSkillsText] = useState('TypeScript, React, Node.js');

  // Collab fields
  const [collabType, setCollabType] = useState('B2B Pilot & Design Partner');
  const [collabTitle, setCollabTitle] = useState('');
  const [collabDesc, setCollabDesc] = useState('');
  const [contactChannel, setContactChannel] = useState(
    'Founders / Partnerships'
  );

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const targetStartup =
    startups.find((s) => s.id === selectedPlaceId) ||
    initialStartup ||
    startups[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetStartup) {
      setError('Select a discovered Bengaluru startup on the map first.');
      return;
    }

    if (mode === 'role' && !roleTitle.trim()) {
      setError('Please enter a role title.');
      return;
    }
    if (mode === 'collab' && !collabTitle.trim()) {
      setError('Please enter a collaboration headline.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    const parsedRequirements = requirementsText
      .split(/\n|;/)
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      const payload = {
        placeId: targetStartup.id,
        startupName: targetStartup.displayName,
        stage,
        teamSize,
        hiringStatus:
          mode === 'role'
            ? ('Actively Hiring' as const)
            : ('Open to Collaborations' as const),
        hiringManagerName: hiringManagerName.trim(),
        hiringEmail: hiringEmail.trim(),
        projectsDomainSummary: projectDomain.trim(),
        googleFormUrl: googleFormUrl.trim() || undefined,
        ...(mode === 'role'
          ? {
              role: {
                title: roleTitle.trim(),
                department,
                experience,
                workMode,
                salary: salary.trim(),
                slotsOpen: Math.max(1, Number(slotsOpen) || 1),
                projectDomain:
                  projectDomain.trim() ||
                  'Core product & platform engineering in Bengaluru',
                requirements: parsedRequirements,
                skills: skillsText
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean),
                hiringEmail: hiringEmail.trim(),
                hiringManager: hiringManagerName.trim(),
              },
            }
          : {
              collaboration: {
                type: collabType,
                title: collabTitle.trim(),
                description:
                  collabDesc.trim() ||
                  'Looking to collaborate with Bengaluru builders and ecosystem partners.',
                contactChannel,
                contactEmail: hiringEmail.trim(),
              },
            }),
      };

      const res = await fetch('/api/opportunities', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        profile?: StartupOpportunityProfile;
        error?: string;
      };

      if (!res.ok || !data.profile) {
        throw new Error(data.error || 'Failed to publish opportunity.');
      }

      onSaved({...data.profile, isCommunitySubmitted: true});
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="opportunity-modal-title"
    >
      <div className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 shrink-0">
          <div>
            <h2
              id="opportunity-modal-title"
              className="text-base font-bold text-slate-900"
            >
              Post Hiring Role or Collaboration
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Include requirements, open slots, hiring email, salary, project domain & optional Google Form
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-6 space-y-4 overflow-y-auto atlas-scroll"
        >
          <div>
            <label
              htmlFor="startup-select"
              className="block text-xs font-semibold text-slate-800 mb-1"
            >
              Bengaluru Startup
            </label>
            <select
              id="startup-select"
              value={targetStartup?.id || ''}
              onChange={(e) => setSelectedPlaceId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
            >
              {startups.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.displayName} — {s.formattedAddress}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setMode('role')}
              className={`rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                mode === 'role'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              New Hire Role
            </button>
            <button
              type="button"
              onClick={() => setMode('collab')}
              className={`rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                mode === 'collab'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Collaboration Seek
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Hiring Person Name / Title
              </label>
              <input
                type="text"
                value={hiringManagerName}
                onChange={(e) => setHiringManagerName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Hiring Person Email ID
              </label>
              <input
                type="email"
                placeholder="talent@startup.in"
                value={hiringEmail}
                onChange={(e) => setHiringEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Startup Stage
              </label>
              <input
                type="text"
                value={stage}
                onChange={(e) => setStage(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Team Size
              </label>
              <input
                type="text"
                value={teamSize}
                onChange={(e) => setTeamSize(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          {mode === 'role' ? (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Role Title
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Founding AI Infrastructure Engineer"
                    value={roleTitle}
                    onChange={(e) => setRoleTitle(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Slots Open
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={slotsOpen}
                    onChange={(e) => setSlotsOpen(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Salary / CTC
                  </label>
                  <input
                    type="text"
                    value={salary}
                    onChange={(e) => setSalary(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Experience
                  </label>
                  <input
                    type="text"
                    value={experience}
                    onChange={(e) => setExperience(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Work Mode
                  </label>
                  <input
                    type="text"
                    value={workMode}
                    onChange={(e) => setWorkMode(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Projects & Domain Hiring For
                </label>
                <input
                  type="text"
                  placeholder="e.g., Real-time UPI settlement ledger & GenAI merchant copilot"
                  value={projectDomain}
                  onChange={(e) => setProjectDomain(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Requirements (one per line)
                </label>
                <textarea
                  rows={3}
                  value={requirementsText}
                  onChange={(e) => setRequirementsText(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Skills (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={skillsText}
                    onChange={(e) => setSkillsText(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Hirer Google Form URL (optional — embeds directly in app)
                </label>
                <input
                  type="url"
                  placeholder="https://docs.google.com/forms/d/e/.../viewform"
                  value={googleFormUrl}
                  onChange={(e) => setGoogleFormUrl(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Collaboration Type
                  </label>
                  <input
                    type="text"
                    value={collabType}
                    onChange={(e) => setCollabType(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Contact Desk
                  </label>
                  <input
                    type="text"
                    value={contactChannel}
                    onChange={(e) => setContactChannel(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Opportunity Headline
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Seeking D2C logistics partners for Bengaluru pilot"
                  value={collabTitle}
                  onChange={(e) => setCollabTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Details
                </label>
                <textarea
                  rows={3}
                  placeholder="Describe what you are offering or looking for in a collaborator…"
                  value={collabDesc}
                  onChange={(e) => setCollabDesc(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || startups.length === 0}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? 'Publishing…' : 'Publish Opportunity'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
