import React, {useMemo} from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  Clock,
  Flame,
  Handshake,
  Layers,
  Mail,
  MapPin,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  BENGALURU_HUBS,
  SECTOR_FILTERS,
  assignStartupToHub,
  computeSkillMatch,
  inferStartupSector,
} from '../data/bengaluruEcosystem';
import type {
  HubId,
  SectorFilter,
  StartupOpportunityProfile,
  StartupPlace,
} from '../types/startup';

interface EcosystemDashboardProps {
  startups: StartupPlace[];
  opportunitiesByPlaceId: Record<string, StartupOpportunityProfile>;
  activeHubId: HubId;
  onlyOpenNow: boolean;
  selectedSkills: string[];
  onToggleOpenNow: () => void;
  onFocusHub: (hubId: HubId) => void;
  onSelectStartup: (startup: StartupPlace) => void;
  onSelectSector: (sector: SectorFilter) => void;
  onOpenCoFounders: () => void;
  onOpenTracker: () => void;
  onBackToMap: () => void;
}

const SPECIFIC_HUBS = BENGALURU_HUBS.filter((h) => h.id !== 'all');
const SPECIFIC_SECTORS = SECTOR_FILTERS.filter((s) => s.id !== 'all');

export const EcosystemDashboard: React.FC<EcosystemDashboardProps> = ({
  startups,
  opportunitiesByPlaceId,
  activeHubId,
  onlyOpenNow,
  selectedSkills,
  onToggleOpenNow,
  onFocusHub,
  onSelectStartup,
  onSelectSector,
  onOpenCoFounders,
  onOpenTracker,
  onBackToMap,
}) => {
  const summary = useMemo(() => {
    let totalVacancies = 0;
    let openOrOperationalCount = 0;
    let communityVerifiedCount = 0;

    const hubMetrics: Record<
      string,
      {count: number; vacancies: number; openCount: number}
    > = {};
    for (const h of SPECIFIC_HUBS) {
      hubMetrics[h.id] = {count: 0, vacancies: 0, openCount: 0};
    }

    const sectorMetrics: Record<string, {count: number; vacancies: number}> =
      {};
    for (const s of SPECIFIC_SECTORS) {
      sectorMetrics[s.id] = {count: 0, vacancies: 0};
    }

    const startupRows = startups.map((startup) => {
      const profile = opportunitiesByPlaceId[startup.id];
      const vacancies = profile
        ? profile.roles.reduce((sum, r) => sum + (r.slotsOpen || 1), 0)
        : 2;
      const topSalary = profile?.roles[0]?.salary || 'Competitive';
      const hiringEmail = profile?.hiringEmail || 'careers@startup.in';
      const hub = assignStartupToHub(startup);
      const sectorId = inferStartupSector(startup);
      const isAvailable =
        startup.isOpenNow === true ||
        (startup.isOpenNow == null && startup.businessStatus === 'OPERATIONAL');

      totalVacancies += vacancies;
      if (isAvailable) openOrOperationalCount += 1;
      if (profile?.isCommunitySubmitted) communityVerifiedCount += 1;

      if (hubMetrics[hub.id]) {
        hubMetrics[hub.id].count += 1;
        hubMetrics[hub.id].vacancies += vacancies;
        if (isAvailable) hubMetrics[hub.id].openCount += 1;
      }

      if (sectorMetrics[sectorId]) {
        sectorMetrics[sectorId].count += 1;
        sectorMetrics[sectorId].vacancies += vacancies;
      }

      const allRoleSkills = profile
        ? Array.from(new Set(profile.roles.flatMap((r) => r.skills)))
        : [];
      const skillMatch = computeSkillMatch(allRoleSkills, selectedSkills);

      return {
        startup,
        profile,
        hub,
        sectorId,
        sectorLabel:
          SECTOR_FILTERS.find((sec) => sec.id === sectorId)?.label ||
          startup.primaryType,
        vacancies,
        topSalary,
        hiringEmail,
        isAvailable,
        skillMatch,
        hiringStatus: profile?.hiringStatus || 'Actively Hiring',
      };
    });

    const activeHubCount = SPECIFIC_HUBS.filter(
      (h) => (hubMetrics[h.id]?.count || 0) > 0
    ).length;

    const maxHubStartups = Math.max(
      1,
      ...SPECIFIC_HUBS.map((h) => hubMetrics[h.id]?.count || 0)
    );

    const maxSectorStartups = Math.max(
      1,
      ...SPECIFIC_SECTORS.map((s) => sectorMetrics[s.id]?.count || 0)
    );

    return {
      totalVacancies,
      openOrOperationalCount,
      communityVerifiedCount,
      activeHubCount,
      hubMetrics,
      sectorMetrics,
      maxHubStartups,
      maxSectorStartups,
      startupRows,
    };
  }, [startups, opportunitiesByPlaceId]);

  return (
    <div className="flex-1 h-full overflow-y-auto bg-slate-50 atlas-scroll">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        {/* Dashboard Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              Bengaluru Startup Ecosystem Dashboard
            </h1>
            <p className="mt-1 text-xs text-slate-600">
              Hub density breakdown, active hiring vacancies, and live office
              availability across Bengaluru&apos;s tech corridors.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenTracker}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <span>Internship Tracker</span>
            </button>

            <button
              type="button"
              onClick={onOpenCoFounders}
              className="inline-flex items-center gap-1.5 rounded-lg border border-teal-600 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100 cursor-pointer"
            >
              <Handshake className="h-3.5 w-3.5" />
              <span>Find Co-Founder</span>
            </button>

            <button
              type="button"
              onClick={onToggleOpenNow}
              aria-pressed={onlyOpenNow}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                onlyOpenNow
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              <span>{onlyOpenNow ? 'Open Now Only' : 'Filter: Open Now'}</span>
            </button>

            <button
              type="button"
              onClick={onBackToMap}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Map &amp; Heatmap</span>
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <section
          aria-label="Ecosystem key metrics"
          className="grid grid-cols-2 lg:grid-cols-4 gap-4"
        >
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Startups Mapped</span>
              <Building2 className="h-4 w-4 text-teal-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
              {startups.length}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              Live Google Places discovery
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Open Vacancies</span>
              <Users className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
              {summary.totalVacancies}
            </div>
            <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
              {summary.communityVerifiedCount} hirer-submitted profiles
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Active Tech Hubs</span>
              <Flame className="h-4 w-4 text-amber-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
              {summary.activeHubCount} / {SPECIFIC_HUBS.length}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              Weighted in heatmap overlay
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Operational / Open</span>
              <Clock className="h-4 w-4 text-sky-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
              {summary.openOrOperationalCount}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              Active Bengaluru offices
            </div>
          </div>
        </section>

        {/* Hub Density & Sector Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Tech Hub Density Matrix */}
          <section className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Bengaluru Tech Hub Density Matrix
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select a hub to focus its startup cluster and thermal heatmap
                  on the map.
                </p>
              </div>
              <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SPECIFIC_HUBS.map((hub) => {
                const metrics = summary.hubMetrics[hub.id] || {
                  count: 0,
                  vacancies: 0,
                  openCount: 0,
                };
                const ratio = Math.round(
                  (metrics.count / summary.maxHubStartups) * 100
                );
                const isActive = activeHubId === hub.id;

                return (
                  <button
                    key={hub.id}
                    type="button"
                    onClick={() => onFocusHub(hub.id)}
                    className={`text-left rounded-lg border p-3.5 transition-colors cursor-pointer ${
                      isActive
                        ? 'border-teal-600 bg-teal-50/50'
                        : 'border-slate-200 bg-slate-50/50 hover:border-slate-300 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {hub.label}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-xs font-medium text-teal-700">
                        <span>Focus</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-1">
                      {hub.description}
                    </p>

                    <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-teal-600 transition-all"
                        style={{width: `${metrics.count > 0 ? Math.max(8, ratio) : 0}%`}}
                      />
                    </div>

                    <div className="mt-2.5 flex items-center justify-between text-xs text-slate-600 tabular-nums">
                      <span className="font-semibold text-slate-900">
                        {metrics.count}{' '}
                        {metrics.count === 1 ? 'startup' : 'startups'}
                      </span>
                      <span className="text-emerald-700 font-medium">
                        {metrics.vacancies} vacancies
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Sector Breakdown */}
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Sector Distribution
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Click any sector to filter startups on the map.
                </p>
              </div>
              <Layers className="h-4 w-4 text-slate-400 shrink-0" />
            </div>

            <div className="space-y-3">
              {SPECIFIC_SECTORS.map((sector) => {
                const metrics = summary.sectorMetrics[sector.id] || {
                  count: 0,
                  vacancies: 0,
                };
                const pct = Math.round(
                  (metrics.count / summary.maxSectorStartups) * 100
                );

                return (
                  <button
                    key={sector.id}
                    type="button"
                    onClick={() => onSelectSector(sector.id)}
                    className="block w-full text-left rounded-lg border border-slate-200 p-3 hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-900">
                        {sector.label}
                      </span>
                      <span className="font-mono text-slate-600 tabular-nums">
                        {metrics.count} · {metrics.vacancies} slots
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-amber-500 transition-all"
                        style={{
                          width: `${metrics.count > 0 ? Math.max(8, pct) : 0}%`,
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Startups, Vacancies & Availability Table */}
        <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Discovered Startups, Vacancies &amp; Availability
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Inspect requirements, hiring contact emails, or generate a
                JD-tailored CV directly.
              </p>
            </div>
            <span className="font-mono text-xs text-slate-600 tabular-nums">
              {summary.startupRows.length} listed
            </span>
          </div>

          {summary.startupRows.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-semibold text-slate-900">
                No startups currently loaded in this view
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Return to the map or toggle off the Open Now filter to scan all
                Bengaluru hubs.
              </p>
              <div className="mt-4 flex items-center justify-center gap-2">
                {onlyOpenNow && (
                  <button
                    type="button"
                    onClick={onToggleOpenNow}
                    className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Show All Hours
                  </button>
                )}
                <button
                  type="button"
                  onClick={onBackToMap}
                  className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
                >
                  Open Map Explorer
                </button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Startup &amp; Profile</th>
                    <th className="py-3 px-3">Hub &amp; Sector</th>
                    <th className="py-3 px-3">Vacancies &amp; Pay</th>
                    <th className="py-3 px-3">Response Rate</th>
                    <th className="py-3 px-3">Hiring Contact</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {summary.startupRows.map(
                    ({
                      startup,
                      profile,
                      hub,
                      sectorLabel,
                      vacancies,
                      topSalary,
                      hiringEmail,
                      skillMatch,
                    }) => {
                      const resp = profile?.responseTransparency;
                      const isVerified =
                        profile &&
                        profile.verificationStatus !== 'Unverified Listing';
                      return (
                        <tr
                          key={startup.id}
                          className="hover:bg-slate-50/80 transition-colors"
                        >
                          <td className="py-3 px-4 max-w-[270px]">
                            <div className="flex items-center gap-1.5 font-semibold text-slate-900 truncate">
                              {isVerified && (
                                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                              )}
                              <span className="truncate">
                                {startup.displayName}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 truncate mt-0.5 tabular-nums">
                              {profile?.stage || 'Startup'} ·{' '}
                              {profile?.teamSize || '15–45 team'}
                              {skillMatch.matchCount > 0
                                ? ` · ${skillMatch.matchedSkills.join(', ')}`
                                : ''}
                            </div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="font-medium text-slate-800">
                              {hub.shortLabel}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {sectorLabel}
                            </div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap tabular-nums">
                            <div className="font-semibold text-emerald-700">
                              {vacancies} {vacancies === 1 ? 'slot' : 'slots'}
                            </div>
                            <div className="font-mono text-[11px] text-slate-600">
                              {topSalary}
                            </div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap tabular-nums">
                            {resp ? (
                              <div>
                                <div
                                  className={`font-semibold ${
                                    resp.responseTier === 'Fast Responder'
                                      ? 'text-sky-700'
                                      : resp.responseTier === 'Consistent'
                                        ? 'text-emerald-700'
                                        : 'text-amber-700'
                                  }`}
                                >
                                  {resp.responseRatePercent}% · {resp.responseTier}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {resp.medianReplyTime}
                                </div>
                              </div>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap text-slate-600">
                            <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                              <Mail className="h-3 w-3 text-teal-600 shrink-0" />
                              {hiringEmail}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => onSelectStartup(startup)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-900 hover:text-white hover:border-slate-900 transition-colors cursor-pointer"
                            >
                              <span>Inspect &amp; Apply</span>
                              <ArrowUpRight className="h-3 w-3" />
                            </button>
                          </td>
                        </tr>
                      );
                    }
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
