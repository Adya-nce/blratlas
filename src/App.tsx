import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {APIProvider} from '@vis.gl/react-google-maps';
import {
  ClipboardCheck,
  Handshake,
  LayoutDashboard,
  List,
  Mail,
  Map as MapIcon,
  Plus,
  User,
} from 'lucide-react';
import {AccountInboxModal} from './components/AccountInboxModal';
import {AuthOnboardingModal} from './components/AuthOnboardingModal';
import {CoFounderBoard} from './components/CoFounderBoard';
import {DiscoveryRail} from './components/DiscoveryRail';
import {EcosystemDashboard} from './components/EcosystemDashboard';
import {MapWorkspace} from './components/MapWorkspace';
import {OpportunityModal} from './components/OpportunityModal';
import {StartupDetailPanel} from './components/StartupDetailPanel';
import {
  BENGALURU_HUBS,
  SECTOR_FILTERS,
  computeSkillMatch,
  haversineDistanceMeters,
  inferStartupSector,
  resolveOpportunityProfile,
} from './data/bengaluruEcosystem';
import {useGeolocationTracker} from './hooks/useGeolocationTracker';
import {useStartupPlaces} from './hooks/useStartupPlaces';
import type {
  BookmarkedStartup,
  EmailDispatchRecord,
  HubId,
  IntentFilter,
  LatLngLiteral,
  RouteSummary,
  SectorFilter,
  StartupOpportunityProfile,
  StartupPlace,
  TravelModeOption,
  UserProfile,
} from './types/startup';

const STATIC_API_KEY =
  (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) ||
  (process.env.GOOGLE_MAPS_API_KEY as string | undefined) ||
  '';

const TOKEN_STORAGE_KEY = 'blratlas_auth_token';
const BOOKMARKS_STORAGE_KEY = 'blratlas_bookmarks_v1';
const TOP_NAV_HUBS = BENGALURU_HUBS.slice(0, 5);

function bookmarkToStartupPlace(b: BookmarkedStartup): StartupPlace {
  return {
    id: b.placeId,
    displayName: b.startupName,
    formattedAddress: b.formattedAddress,
    primaryType: b.primaryType || 'Startup Office',
    types: ['point_of_interest'],
    location: b.location,
    googleMapsURI: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${b.startupName} Bengaluru`
    )}`,
    photos: [],
    reviews: [],
    attributions: [],
    placeInstance: null as unknown as google.maps.places.Place,
    detailsLoaded: true,
  };
}

function readLocalBookmarks(): Record<string, BookmarkedStartup> {
  try {
    const raw = window.localStorage.getItem(BOOKMARKS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return {};
    const map: Record<string, BookmarkedStartup> = {};
    for (const item of parsed) {
      if (
        item &&
        typeof item === 'object' &&
        typeof (item as BookmarkedStartup).placeId === 'string'
      ) {
        const b = item as BookmarkedStartup;
        map[b.placeId] = b;
      }
    }
    return map;
  } catch {
    return {};
  }
}

function writeLocalBookmarks(bookmarksById: Record<string, BookmarkedStartup>): void {
  try {
    window.localStorage.setItem(
      BOOKMARKS_STORAGE_KEY,
      JSON.stringify(Object.values(bookmarksById))
    );
  } catch {
    // ignore storage errors
  }
}

interface ExplorerWorkspaceProps {
  currentUser: UserProfile | null;
  emailCount: number;
  initialSectorFilter: SectorFilter;
  preferredDomains: SectorFilter[];
  usePreferredDomainsFilter: boolean;
  onTogglePreferredDomainsFilter: () => void;
  onOpenModalForStartup: (
    startup: StartupPlace | null,
    tab: 'role' | 'collab',
    currentStartups: StartupPlace[]
  ) => void;
  onOpenAccountModal: (
    tab: 'profile' | 'bookmarks' | 'applications' | 'emails'
  ) => void;
  onEmailDispatched: (email: EmailDispatchRecord) => void;
  storedOpportunities: Record<string, StartupOpportunityProfile>;
  onStartupsUpdated: (items: StartupPlace[]) => void;
  bookmarksById: Record<string, BookmarkedStartup>;
  onToggleBookmark: (startup: StartupPlace) => void;
  focusedBookmarkRequest: {bookmark: BookmarkedStartup; nonce: number} | null;
}

const ExplorerWorkspace: React.FC<ExplorerWorkspaceProps> = ({
  currentUser,
  emailCount,
  initialSectorFilter,
  preferredDomains,
  usePreferredDomainsFilter,
  onTogglePreferredDomainsFilter,
  onOpenModalForStartup,
  onOpenAccountModal,
  onEmailDispatched,
  storedOpportunities,
  onStartupsUpdated,
  bookmarksById,
  onToggleBookmark,
  focusedBookmarkRequest,
}) => {
  const {
    startups,
    isSearching,
    searchError,
    searchStartups,
    enrichStartupDetails,
    upsertStartupFromPlace,
    placesReady,
  } = useStartupPlaces();

  const {
    locationState,
    startLiveTracking,
    stopTracking,
    setSimulatedLocation,
  } = useGeolocationTracker();

  const [activeHubId, setActiveHubId] = useState<HubId>('all');
  const [sectorFilter, setSectorFilter] =
    useState<SectorFilter>(initialSectorFilter);
  const [intentFilter, setIntentFilter] = useState<IntentFilter>('all');
  const [sortByNearest, setSortByNearest] = useState(false);
  const [onlyOpenNow, setOnlyOpenNow] = useState(false);
  const [onlyVerified, setOnlyVerified] = useState(false);
  const [onlyFresherFirst, setOnlyFresherFirst] = useState(false);
  const [onlyFastResponders, setOnlyFastResponders] = useState(false);
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const [selectedSkills, setSelectedSkills] = useState<string[]>(
    () => currentUser?.skills || []
  );
  const [radiusKm, setRadiusKm] = useState<number | null>(null);
  const [selectedAnchorId, setSelectedAnchorId] = useState<string>('');
  const [customSearchQuery, setCustomSearchQuery] = useState<string | null>(
    null
  );

  const [selectedStartupId, setSelectedStartupId] = useState<string | null>(
    null
  );
  const [pinnedBookmarkStartup, setPinnedBookmarkStartup] =
    useState<StartupPlace | null>(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [workspaceView, setWorkspaceView] = useState<
    'map' | 'dashboard' | 'cofounders'
  >('map');
  const [mobileView, setMobileView] = useState<'map' | 'list'>('map');

  const savedIds = useMemo(() => {
    const record: Record<string, boolean> = {};
    for (const id of Object.keys(bookmarksById)) {
      record[id] = true;
    }
    return record;
  }, [bookmarksById]);

  const bookmarkedCount = useMemo(
    () => Object.keys(bookmarksById).length,
    [bookmarksById]
  );

  const [centerTarget, setCenterTarget] = useState<{
    center: LatLngLiteral;
    zoom?: number;
    nonce: number;
  } | null>(null);

  // Navigation / Routes API state
  const [isRoutingActive, setIsRoutingActive] = useState(false);
  const [travelMode, setTravelMode] = useState<TravelModeOption>('DRIVING');
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [isRouteLoading, setIsRouteLoading] = useState(false);

  // Sync sector filter & candidate skills when onboarding/profile updates
  useEffect(() => {
    setSectorFilter(initialSectorFilter);
  }, [initialSectorFilter]);

  useEffect(() => {
    if (currentUser?.skills && currentUser.skills.length > 0) {
      setSelectedSkills(currentUser.skills);
    }
  }, [currentUser?.skills]);

  // Sync startups list up for modal selector
  useEffect(() => {
    onStartupsUpdated(startups);
  }, [startups, onStartupsUpdated]);

  // Initial & Hub/Sector Google Places search
  useEffect(() => {
    if (!placesReady) return;
    if (customSearchQuery) return;

    const hub =
      BENGALURU_HUBS.find((h) => h.id === activeHubId) || BENGALURU_HUBS[0];
    const sectorObj =
      SECTOR_FILTERS.find((s) => s.id === sectorFilter) || SECTOR_FILTERS[0];

    const textQuery =
      sectorFilter === 'all'
        ? hub.searchQuery
        : `${sectorObj.querySuffix} in ${hub.id === 'all' ? 'Bengaluru' : `${hub.shortLabel} Bengaluru`}`;

    void searchStartups({
      textQuery,
      center: hub.center,
      radiusMeters: hub.id === 'all' ? 16000 : 5500,
      maxResultCount: 18,
      isOpenNow: onlyOpenNow,
    });
  }, [
    placesReady,
    activeHubId,
    sectorFilter,
    customSearchQuery,
    onlyOpenNow,
    searchStartups,
  ]);

  // Resolve opportunity profiles & compute live distance from user's GPS
  const opportunitiesByPlaceId = useMemo(() => {
    const record: Record<string, StartupOpportunityProfile> = {};
    for (const s of startups) {
      record[s.id] = resolveOpportunityProfile(s, storedOpportunities);
    }
    if (onlyBookmarked) {
      for (const b of Object.values(bookmarksById)) {
        if (!record[b.placeId]) {
          record[b.placeId] = resolveOpportunityProfile(
            bookmarkToStartupPlace(b),
            storedOpportunities
          );
        }
      }
    }
    if (pinnedBookmarkStartup && !record[pinnedBookmarkStartup.id]) {
      record[pinnedBookmarkStartup.id] = resolveOpportunityProfile(
        pinnedBookmarkStartup,
        storedOpportunities
      );
    }
    return record;
  }, [
    startups,
    storedOpportunities,
    onlyBookmarked,
    bookmarksById,
    pinnedBookmarkStartup,
  ]);

  const enrichedStartups = useMemo(() => {
    const baseList: StartupPlace[] = [...startups];
    if (onlyBookmarked) {
      const present = new Set(baseList.map((s) => s.id));
      for (const b of Object.values(bookmarksById)) {
        if (!present.has(b.placeId)) {
          baseList.push(bookmarkToStartupPlace(b));
        }
      }
    }

    const withDist = baseList.map((s) => ({
      ...s,
      distanceMeters: locationState.coords
        ? haversineDistanceMeters(locationState.coords, s.location)
        : undefined,
    }));

    const filtered = withDist.filter((s) => {
      if (onlyBookmarked) {
        return Boolean(savedIds[s.id]);
      }

      if (
        usePreferredDomainsFilter &&
        preferredDomains.length > 0 &&
        sectorFilter === 'all' &&
        !customSearchQuery
      ) {
        const inferred = inferStartupSector(s);
        if (!preferredDomains.includes(inferred) && startups.length > 8) {
          return false;
        }
      }

      if (sectorFilter !== 'all' && !customSearchQuery) {
        const inferred = inferStartupSector(s);
        if (inferred !== sectorFilter && startups.length > 10) {
          return true;
        }
      }

      const profile = opportunitiesByPlaceId[s.id];

      if (intentFilter === 'hiring' && (profile?.roles.length ?? 0) === 0) {
        return false;
      }
      if (
        intentFilter === 'collab' &&
        (profile?.collaborations.length ?? 0) === 0
      ) {
        return false;
      }

      if (
        onlyVerified &&
        profile?.verificationStatus === 'Unverified Listing'
      ) {
        return false;
      }

      if (onlyFresherFirst) {
        const hasFresherRole = profile?.roles.some(
          (r) =>
            r.isFresherFriendly ||
            r.roleType === 'Internship' ||
            r.roleType === 'Fresher / New Grad'
        );
        if (!hasFresherRole) return false;
      }

      if (
        onlyFastResponders &&
        profile?.responseTransparency.responseTier !== 'Fast Responder'
      ) {
        return false;
      }

      if (selectedSkills.length > 0) {
        const allSkills = profile
          ? profile.roles.flatMap((r) => r.skills)
          : [];
        const match = computeSkillMatch(allSkills, selectedSkills);
        if (match.matchCount === 0) return false;
      }

      if (radiusKm != null && locationState.coords) {
        if ((s.distanceMeters ?? Infinity) > radiusKm * 1000) {
          return false;
        }
      }

      return true;
    });

    if (sortByNearest && locationState.coords) {
      return [...filtered].sort(
        (a, b) => (a.distanceMeters ?? Infinity) - (b.distanceMeters ?? Infinity)
      );
    }

    if (selectedSkills.length > 0) {
      return [...filtered].sort((a, b) => {
        const aSkills =
          opportunitiesByPlaceId[a.id]?.roles.flatMap((r) => r.skills) || [];
        const bSkills =
          opportunitiesByPlaceId[b.id]?.roles.flatMap((r) => r.skills) || [];
        const aScore = computeSkillMatch(aSkills, selectedSkills).matchCount;
        const bScore = computeSkillMatch(bSkills, selectedSkills).matchCount;
        return bScore - aScore;
      });
    }

    return filtered;
  }, [
    startups,
    locationState.coords,
    onlyBookmarked,
    bookmarksById,
    savedIds,
    usePreferredDomainsFilter,
    preferredDomains,
    sectorFilter,
    customSearchQuery,
    intentFilter,
    onlyVerified,
    onlyFresherFirst,
    onlyFastResponders,
    selectedSkills,
    radiusKm,
    opportunitiesByPlaceId,
    sortByNearest,
  ]);

  const selectedStartup = useMemo(() => {
    if (!selectedStartupId) return null;
    return (
      enrichedStartups.find((s) => s.id === selectedStartupId) ||
      startups.find((s) => s.id === selectedStartupId) ||
      (pinnedBookmarkStartup?.id === selectedStartupId
        ? pinnedBookmarkStartup
        : null)
    );
  }, [
    enrichedStartups,
    startups,
    selectedStartupId,
    pinnedBookmarkStartup,
  ]);

  const handleHubClick = useCallback((hubId: HubId) => {
    const hub = BENGALURU_HUBS.find((h) => h.id === hubId) || BENGALURU_HUBS[0];
    setActiveHubId(hubId);
    setCustomSearchQuery(null);
    setCenterTarget({
      center: hub.center,
      zoom: hub.zoom,
      nonce: Date.now(),
    });
  }, []);

  const handleSectorChange = useCallback((sector: SectorFilter) => {
    setSectorFilter(sector);
    setCustomSearchQuery(null);
  }, []);

  const handleSearchQuerySubmit = useCallback(
    (query: string) => {
      const hub =
        BENGALURU_HUBS.find((h) => h.id === activeHubId) || BENGALURU_HUBS[0];
      const fullQuery =
        query.toLowerCase().includes('bengaluru') ||
        query.toLowerCase().includes('bangalore')
          ? query
          : `${query} Bengaluru`;
      setCustomSearchQuery(fullQuery);
      void searchStartups({
        textQuery: fullQuery,
        center: hub.center,
        radiusMeters: 16000,
        maxResultCount: 18,
        isOpenNow: onlyOpenNow,
      });
    },
    [activeHubId, onlyOpenNow, searchStartups]
  );

  const handleSelectStartup = useCallback(
    async (startup: StartupPlace) => {
      setSelectedStartupId(startup.id);
      setPinnedBookmarkStartup(startup);
      setIsRoutingActive(false);
      setRouteSummary(null);
      setRouteError(null);
      setCenterTarget({
        center: startup.location,
        nonce: Date.now(),
      });

      if (!startup.detailsLoaded) {
        setIsLoadingDetails(true);
        await enrichStartupDetails(startup);
        setIsLoadingDetails(false);
      }
    },
    [enrichStartupDetails]
  );

  // Jump directly to a bookmarked startup when clicked inside AccountInboxModal
  useEffect(() => {
    if (!focusedBookmarkRequest) return;
    const {bookmark} = focusedBookmarkRequest;
    const existing = startups.find((s) => s.id === bookmark.placeId);
    const target = existing || bookmarkToStartupPlace(bookmark);
    setWorkspaceView('map');
    setMobileView('map');
    setSelectedStartupId(target.id);
    setPinnedBookmarkStartup(target);
    setIsRoutingActive(false);
    setRouteSummary(null);
    setRouteError(null);
    setCenterTarget({
      center: target.location,
      zoom: 15,
      nonce: focusedBookmarkRequest.nonce,
    });
    if (!target.detailsLoaded && placesReady) {
      setIsLoadingDetails(true);
      void enrichStartupDetails(target).finally(() =>
        setIsLoadingDetails(false)
      );
    }
  }, [focusedBookmarkRequest, startups, placesReady, enrichStartupDetails]);

  const handleAutocompletePlacePick = useCallback(
    async (place: google.maps.places.Place) => {
      setIsLoadingDetails(true);
      const converted = await upsertStartupFromPlace(place);
      setIsLoadingDetails(false);
      if (converted) {
        setSelectedStartupId(converted.id);
        setIsRoutingActive(false);
        setRouteSummary(null);
        setRouteError(null);
        setCenterTarget({
          center: converted.location,
          zoom: 16,
          nonce: Date.now(),
        });
      }
    },
    [upsertStartupFromPlace]
  );

  const handleSearchArea = useCallback(
    (bounds: google.maps.LatLngBounds) => {
      const sectorObj =
        SECTOR_FILTERS.find((s) => s.id === sectorFilter) || SECTOR_FILTERS[0];
      const query = customSearchQuery || `${sectorObj.querySuffix} Bengaluru`;
      void searchStartups({
        textQuery: query,
        bounds,
        maxResultCount: 18,
        isOpenNow: onlyOpenNow,
      });
    },
    [sectorFilter, customSearchQuery, onlyOpenNow, searchStartups]
  );

  const handleToggleSaveById = useCallback(
    (id: string) => {
      const found =
        startups.find((s) => s.id === id) ||
        (pinnedBookmarkStartup?.id === id ? pinnedBookmarkStartup : null) ||
        (bookmarksById[id] ? bookmarkToStartupPlace(bookmarksById[id]) : null);
      if (found) {
        onToggleBookmark(found);
      }
    },
    [startups, pinnedBookmarkStartup, bookmarksById, onToggleBookmark]
  );

  const handleToggleSkill = useCallback((skill: string) => {
    setSelectedSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  }, []);

  const handleSelectAnchorLocation = useCallback(
    (anchorId: string, coords: LatLngLiteral, label: string) => {
      setSelectedAnchorId(anchorId);
      setSimulatedLocation(coords, label);
      setSortByNearest(true);
      setCenterTarget({center: coords, zoom: 14, nonce: Date.now()});
    },
    [setSimulatedLocation]
  );

  const handleStartNavigation = useCallback((mode: TravelModeOption) => {
    setTravelMode(mode);
    setIsRoutingActive(true);
  }, []);

  const handleStopNavigation = useCallback(() => {
    setIsRoutingActive(false);
    setRouteSummary(null);
    setRouteError(null);
  }, []);

  const handleRouteComputed = useCallback(
    (summary: RouteSummary | null, error: string | null) => {
      setRouteSummary(summary);
      setRouteError(error);
    },
    []
  );

  const routeOrigin = useMemo(() => {
    if (!isRoutingActive || !selectedStartup) return null;
    if (locationState.coords) return locationState.coords;
    return BENGALURU_HUBS[6].center;
  }, [isRoutingActive, selectedStartup, locationState.coords]);

  const routeDestination = useMemo(() => {
    if (!isRoutingActive || !selectedStartup) return null;
    return selectedStartup.location;
  }, [isRoutingActive, selectedStartup]);

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* 3-Zone Top Bar Contract */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-5">
        <div className="flex items-center gap-3 shrink-0">
          <a
            href="/"
            className="text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            BlrAtlas
          </a>

          <div
            role="tablist"
            aria-label="Workspace view"
            className="inline-flex items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-100 p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={workspaceView === 'map'}
              onClick={() => setWorkspaceView('map')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                workspaceView === 'map'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              <span>Map</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={workspaceView === 'dashboard'}
              onClick={() => setWorkspaceView('dashboard')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                workspaceView === 'dashboard'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              <span>Dashboard</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={workspaceView === 'cofounders'}
              onClick={() => setWorkspaceView('cofounders')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                workspaceView === 'cofounders'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Handshake className="h-3.5 w-3.5" />
              <span>Co-Founders</span>
            </button>
          </div>
        </div>

        <nav
          aria-label="Bengaluru startup corridors"
          className="hidden lg:flex items-center gap-4 text-sm font-medium text-slate-600"
        >
          {TOP_NAV_HUBS.map((hub) => {
            const isActive = activeHubId === hub.id;
            return (
              <button
                key={hub.id}
                type="button"
                onClick={() => {
                  handleHubClick(hub.id);
                  setWorkspaceView('map');
                }}
                className={`relative py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-slate-900 font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {hub.shortLabel}
                {isActive && (
                  <span className="absolute inset-x-0 -bottom-[15px] h-0.5 bg-teal-600" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {preferredDomains.length > 0 && (
            <button
              type="button"
              onClick={onTogglePreferredDomainsFilter}
              className={`hidden xl:inline-flex items-center rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                usePreferredDomainsFilter
                  ? 'border-teal-600 bg-teal-50 text-teal-800'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {usePreferredDomainsFilter ? 'My Domains' : 'All Startups'}
            </button>
          )}

          {currentUser && (
            <>
              <button
                type="button"
                onClick={() => onOpenAccountModal('applications')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Open Internship & Application Tracker"
              >
                <ClipboardCheck className="h-3.5 w-3.5 text-teal-600" />
                <span className="hidden sm:inline">Tracker</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenAccountModal('emails')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
                title="View Confirmation & OTP Email Inbox"
              >
                <Mail className="h-3.5 w-3.5 text-teal-600" />
                <span className="hidden sm:inline">Inbox</span>
                {emailCount > 0 && (
                  <span className="font-mono text-[11px] font-semibold text-teal-700">
                    ({emailCount})
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => onOpenAccountModal('profile')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer max-w-[140px]"
              >
                <User className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                <span className="truncate">
                  {currentUser.fullName || currentUser.email}
                </span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() =>
              onOpenModalForStartup(selectedStartup, 'role', startups)
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Post Opportunity</span>
          </button>
        </div>
      </header>

      {/* Main Split Workspace, Ecosystem Dashboard, or Co-Founder Board */}
      {workspaceView === 'cofounders' ? (
        <div className="flex flex-1 min-h-0 overflow-hidden">
          <CoFounderBoard
            currentUser={currentUser}
            candidateSkills={selectedSkills}
            onEmailDispatched={onEmailDispatched}
            onBackToMap={() => setWorkspaceView('map')}
          />
        </div>
      ) : workspaceView === 'dashboard' ? (
        <div className="flex flex-1 min-h-0 overflow-hidden">
          <EcosystemDashboard
            startups={enrichedStartups}
            opportunitiesByPlaceId={opportunitiesByPlaceId}
            activeHubId={activeHubId}
            onlyOpenNow={onlyOpenNow}
            selectedSkills={selectedSkills}
            onToggleOpenNow={() => setOnlyOpenNow((v) => !v)}
            onFocusHub={(hubId) => {
              handleHubClick(hubId);
              setWorkspaceView('map');
            }}
            onSelectStartup={(s) => {
              void handleSelectStartup(s);
              setWorkspaceView('map');
              setMobileView('map');
            }}
            onSelectSector={(sector) => {
              handleSectorChange(sector);
              setWorkspaceView('map');
            }}
            onOpenCoFounders={() => setWorkspaceView('cofounders')}
            onOpenTracker={() => onOpenAccountModal('applications')}
            onBackToMap={() => setWorkspaceView('map')}
          />
        </div>
      ) : (
        <div className="relative flex flex-1 min-h-0 overflow-hidden">
          {/* Left Discovery Rail */}
          <div
            className={`${
              mobileView === 'list' ? 'flex w-full' : 'hidden'
            } lg:flex h-full shrink-0`}
          >
            <DiscoveryRail
              startups={enrichedStartups}
              opportunitiesByPlaceId={opportunitiesByPlaceId}
              selectedId={selectedStartupId}
              savedIds={savedIds}
              sectorFilter={sectorFilter}
              intentFilter={intentFilter}
              sortByNearest={sortByNearest}
              onlyOpenNow={onlyOpenNow}
              onlyVerified={onlyVerified}
              onlyFresherFirst={onlyFresherFirst}
              onlyFastResponders={onlyFastResponders}
              onlyBookmarked={onlyBookmarked}
              bookmarkedCount={bookmarkedCount}
              selectedSkills={selectedSkills}
              radiusKm={radiusKm}
              selectedAnchorId={selectedAnchorId}
              isSearching={isSearching}
              searchError={searchError}
              liveLocation={locationState}
              onSelectStartup={(s) => {
                void handleSelectStartup(s);
                setMobileView('map');
              }}
              onHoverStartup={setHoveredId}
              onSectorChange={handleSectorChange}
              onIntentChange={setIntentFilter}
              onToggleSortByNearest={() => setSortByNearest((v) => !v)}
              onToggleOpenNow={() => setOnlyOpenNow((v) => !v)}
              onToggleVerified={() => setOnlyVerified((v) => !v)}
              onToggleFresherFirst={() => setOnlyFresherFirst((v) => !v)}
              onToggleFastResponders={() => setOnlyFastResponders((v) => !v)}
              onToggleBookmarked={() => setOnlyBookmarked((v) => !v)}
              onToggleBookmark={onToggleBookmark}
              onToggleSkill={handleToggleSkill}
              onRadiusKmChange={setRadiusKm}
              onSelectAnchorLocation={handleSelectAnchorLocation}
              onSearchQuerySubmit={handleSearchQuerySubmit}
              onAutocompletePlacePick={(p) => {
                void handleAutocompletePlacePick(p);
                setMobileView('map');
              }}
              onStartLiveTracking={() => {
                setSelectedAnchorId('');
                startLiveTracking();
              }}
              onStopLiveTracking={() => {
                setSelectedAnchorId('');
                setRadiusKm(null);
                stopTracking();
              }}
            />
          </div>

          {/* Center/Right Interactive Google Map */}
          <main
            className={`${
              mobileView === 'map' ? 'flex' : 'hidden'
            } lg:flex relative flex-1 h-full min-w-0`}
          >
            <MapWorkspace
              startups={enrichedStartups}
              opportunitiesByPlaceId={opportunitiesByPlaceId}
              savedIds={savedIds}
              activeHubId={activeHubId}
              preferredDomains={preferredDomains}
              sectorFilter={sectorFilter}
              selectedStartup={selectedStartup}
              hoveredId={hoveredId}
              centerTarget={centerTarget}
              liveLocation={locationState}
              radiusKm={radiusKm}
              routeOrigin={routeOrigin}
              routeDestination={routeDestination}
              travelMode={travelMode}
              isSearching={isSearching}
              onSelectStartup={(s) => void handleSelectStartup(s)}
              onToggleSaveStartup={onToggleBookmark}
              onHoverStartup={setHoveredId}
              onSelectHub={handleHubClick}
              onSearchArea={handleSearchArea}
              onCenterLiveLocation={() => {
                if (locationState.coords) {
                  setCenterTarget({
                    center: locationState.coords,
                    zoom: 15,
                    nonce: Date.now(),
                  });
                }
              }}
              onRouteComputed={handleRouteComputed}
              onRouteLoadingChange={setIsRouteLoading}
            />
          </main>

          {/* Right Startup Detail, Hiring, AI CV & Navigation Inspector */}
          {selectedStartup && (
            <div className="absolute inset-0 z-30 lg:static lg:z-auto flex h-full">
              <StartupDetailPanel
                startup={selectedStartup}
                opportunityProfile={
                  opportunitiesByPlaceId[selectedStartup.id] ||
                  resolveOpportunityProfile(selectedStartup, storedOpportunities)
                }
                currentUser={currentUser}
                selectedSkills={selectedSkills}
                liveLocation={locationState}
                isSaved={Boolean(savedIds[selectedStartup.id])}
                isLoadingDetails={isLoadingDetails}
                routeSummary={routeSummary}
                routeError={routeError}
                isRouteLoading={isRouteLoading}
                isRoutingActive={isRoutingActive}
                travelMode={travelMode}
                onClose={() => {
                  setSelectedStartupId(null);
                  setPinnedBookmarkStartup(null);
                  handleStopNavigation();
                }}
                onToggleSave={handleToggleSaveById}
                onStartNavigation={handleStartNavigation}
                onStopNavigation={handleStopNavigation}
                onOpenOpportunityModal={(s, tab) =>
                  onOpenModalForStartup(s, tab, startups)
                }
                onEmailDispatched={onEmailDispatched}
                onOpenEmailInbox={() => onOpenAccountModal('emails')}
                onOpenTracker={() => onOpenAccountModal('applications')}
                onOpenBookmarks={() => onOpenAccountModal('bookmarks')}
              />
            </div>
          )}

          {/* Mobile Map/List Toggle */}
          {!selectedStartup && (
            <div className="lg:hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 rounded-full border border-slate-200 bg-white p-1 shadow-lg">
              <button
                type="button"
                onClick={() => setMobileView('map')}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer ${
                  mobileView === 'map'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700'
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" />
                <span>Map</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileView('list')}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer ${
                  mobileView === 'list'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span>List ({enrichedStartups.length})</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default function App() {
  const [apiKey, setApiKey] = useState<string>(STATIC_API_KEY);
  const [configLoaded, setConfigLoaded] = useState<boolean>(
    Boolean(STATIC_API_KEY)
  );
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  // Auth & Candidate Onboarding State
  const [authToken, setAuthToken] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(TOKEN_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [dispatchedEmails, setDispatchedEmails] = useState<
    EmailDispatchRecord[]
  >([]);
  const [usePreferredDomainsFilter, setUsePreferredDomainsFilter] =
    useState(false);
  const [accountModal, setAccountModal] = useState<{
    isOpen: boolean;
    tab: 'profile' | 'bookmarks' | 'applications' | 'emails';
  }>({isOpen: false, tab: 'profile'});
  const [bookmarksById, setBookmarksById] = useState<
    Record<string, BookmarkedStartup>
  >(() => readLocalBookmarks());
  const [focusedBookmarkRequest, setFocusedBookmarkRequest] = useState<{
    bookmark: BookmarkedStartup;
    nonce: number;
  } | null>(null);

  const [storedOpportunities, setStoredOpportunities] = useState<
    Record<string, StartupOpportunityProfile>
  >({});
  const [knownStartups, setKnownStartups] = useState<StartupPlace[]>([]);
  const [modalState, setModalState] = useState<{
    isOpen: boolean;
    startup: StartupPlace | null;
    tab: 'role' | 'collab';
  }>({
    isOpen: false,
    startup: null,
    tab: 'role',
  });

  // Listen for Tier-1 / Tier-2 Google Maps Platform quota events
  useEffect(() => {
    const handler = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  // Verify stored auth session on boot
  useEffect(() => {
    if (!authToken) {
      setAuthChecked(true);
      return;
    }
    fetch('/api/auth/me', {
      headers: {Authorization: `Bearer ${authToken}`},
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: {user?: UserProfile} | null) => {
        if (data?.user) {
          setCurrentUser(data.user);
          setUsePreferredDomainsFilter(
            data.user.browseMode === 'filtered' &&
              data.user.preferredDomains.length > 0
          );
          if (data.user.bookmarks && data.user.bookmarks.length > 0) {
            setBookmarksById((prev) => {
              const merged = {...prev};
              for (const b of data.user?.bookmarks || []) {
                merged[b.placeId] = b;
              }
              writeLocalBookmarks(merged);
              return merged;
            });
          }
        } else {
          setAuthToken(null);
          try {
            window.localStorage.removeItem(TOKEN_STORAGE_KEY);
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {})
      .finally(() => setAuthChecked(true));
  }, [authToken]);

  // Fetch user's dispatched emails when authenticated
  useEffect(() => {
    if (!authToken || !currentUser) return;
    fetch('/api/emails', {
      headers: {Authorization: `Bearer ${authToken}`},
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: {emails?: EmailDispatchRecord[]} | null) => {
        if (data?.emails) {
          setDispatchedEmails(data.emails);
        }
      })
      .catch(() => {});
  }, [authToken, currentUser]);

  // Load runtime Maps API key fallback from Express if not statically baked
  useEffect(() => {
    if (STATIC_API_KEY) return;
    fetch('/api/config')
      .then((res) => res.json())
      .then((data: {mapsApiKey?: string}) => {
        if (data.mapsApiKey) {
          setApiKey(data.mapsApiKey);
        }
      })
      .catch(() => {})
      .finally(() => setConfigLoaded(true));
  }, []);

  // Load persisted hiring & collaboration opportunities
  useEffect(() => {
    fetch('/api/opportunities')
      .then((res) => res.json())
      .then((data: {profiles?: Record<string, StartupOpportunityProfile>}) => {
        if (data.profiles) {
          setStoredOpportunities(data.profiles);
        }
      })
      .catch(() => {});
  }, []);

  const handleAuthenticated = useCallback(
    (token: string, user: UserProfile) => {
      setAuthToken(token);
      setCurrentUser(user);
      if (user.bookmarks && user.bookmarks.length > 0) {
        setBookmarksById((prev) => {
          const merged = {...prev};
          for (const b of user.bookmarks || []) {
            merged[b.placeId] = b;
          }
          writeLocalBookmarks(merged);
          return merged;
        });
      }
      try {
        window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
      } catch {
        // ignore
      }
    },
    []
  );

  const handleOnboardingComplete = useCallback((user: UserProfile) => {
    setCurrentUser(user);
    setUsePreferredDomainsFilter(
      user.browseMode === 'filtered' && user.preferredDomains.length > 0
    );
  }, []);

  const handleSignOut = useCallback(() => {
    if (authToken) {
      void fetch('/api/auth/signout', {
        method: 'POST',
        headers: {Authorization: `Bearer ${authToken}`},
      });
    }
    setAuthToken(null);
    setCurrentUser(null);
    setDispatchedEmails([]);
    setAccountModal((prev) => ({...prev, isOpen: false}));
    try {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, [authToken]);

  const handleEmailDispatched = useCallback((email: EmailDispatchRecord) => {
    setDispatchedEmails((prev) => [
      email,
      ...prev.filter((m) => m.id !== email.id),
    ]);
  }, []);

  const handleOpenModalForStartup = useCallback(
    (
      startup: StartupPlace | null,
      tab: 'role' | 'collab',
      currentStartups: StartupPlace[]
    ) => {
      setKnownStartups(currentStartups);
      setModalState({isOpen: true, startup, tab});
    },
    []
  );

  const handleOpportunitySaved = useCallback(
    (profile: StartupOpportunityProfile) => {
      setStoredOpportunities((prev) => ({
        ...prev,
        [profile.placeId]: profile,
      }));
    },
    []
  );

  const handleRemoveBookmark = useCallback(
    (placeId: string) => {
      setBookmarksById((prev) => {
        if (!prev[placeId]) return prev;
        const next = {...prev};
        delete next[placeId];
        writeLocalBookmarks(next);
        return next;
      });
      setCurrentUser((prev) =>
        prev
          ? {
              ...prev,
              bookmarks: (prev.bookmarks || []).filter(
                (b) => b.placeId !== placeId
              ),
            }
          : prev
      );
      if (authToken) {
        void fetch(`/api/auth/bookmarks/${encodeURIComponent(placeId)}`, {
          method: 'DELETE',
          headers: {Authorization: `Bearer ${authToken}`},
        }).catch(() => {});
      }
    },
    [authToken]
  );

  const handleToggleBookmark = useCallback(
    (startup: StartupPlace) => {
      if (bookmarksById[startup.id]) {
        handleRemoveBookmark(startup.id);
        return;
      }

      const profile = resolveOpportunityProfile(startup, storedOpportunities);
      const vacancies = profile.roles.reduce(
        (sum, r) => sum + (r.slotsOpen || 1),
        0
      );
      const bookmark: BookmarkedStartup = {
        placeId: startup.id,
        startupName: startup.displayName,
        formattedAddress: startup.formattedAddress,
        primaryType: startup.primaryType || 'Startup Office',
        location: startup.location,
        stage: profile.stage,
        teamSize: profile.teamSize,
        vacancies,
        hiringEmail: profile.hiringEmail,
        intent: 'Attend / Visit Event',
        bookmarkedAt: new Date().toISOString(),
      };

      setBookmarksById((prev) => {
        const next = {...prev, [startup.id]: bookmark};
        writeLocalBookmarks(next);
        return next;
      });
      setCurrentUser((prev) =>
        prev
          ? {
              ...prev,
              bookmarks: [
                bookmark,
                ...(prev.bookmarks || []).filter(
                  (b) => b.placeId !== startup.id
                ),
              ],
            }
          : prev
      );

      if (authToken) {
        void fetch('/api/auth/bookmarks', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify(bookmark),
        }).catch(() => {});
      }
    },
    [bookmarksById, storedOpportunities, authToken, handleRemoveBookmark]
  );

  const bookmarksList = useMemo(
    () =>
      Object.values(bookmarksById).sort(
        (a, b) =>
          new Date(b.bookmarkedAt).getTime() -
          new Date(a.bookmarkedAt).getTime()
      ),
    [bookmarksById]
  );

  const handleSelectBookmarkedStartup = useCallback(
    (bookmark: BookmarkedStartup) => {
      setAccountModal((prev) => ({...prev, isOpen: false}));
      setFocusedBookmarkRequest({bookmark, nonce: Date.now()});
    },
    []
  );

  const needsAuthOrOnboarding =
    authChecked &&
    (!currentUser || !currentUser.verified || !currentUser.onboardingCompleted);

  const initialSectorFilter: SectorFilter =
    currentUser?.browseMode === 'filtered' &&
    currentUser.preferredDomains.length === 1
      ? currentUser.preferredDomains[0]
      : 'all';

  return (
    <div className="flex h-screen w-screen flex-col bg-slate-50 overflow-hidden">
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {!configLoaded || !authChecked ? (
        <div className="flex flex-1 items-center justify-center text-sm text-slate-600">
          Initializing Bengaluru Startup Atlas…
        </div>
      ) : !apiKey ? (
        <div className="flex flex-1 items-center justify-center p-6">
          <div className="max-w-md rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm">
            <h1 className="text-lg font-bold text-slate-900">
              Google Maps API Key Required
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Configure <code className="font-mono">VITE_GOOGLE_MAPS_API_KEY</code>{' '}
              or <code className="font-mono">GOOGLE_MAPS_API_KEY</code> in your
              environment to load the interactive Bengaluru map, Google Places
              discovery, and turn-by-turn Routes API.
            </p>
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-0">
          <APIProvider
            apiKey={apiKey}
            language="en"
            region="IN"
            libraries={['places', 'marker', 'routes', 'geometry']}
          >
            <ExplorerWorkspace
              currentUser={currentUser}
              emailCount={dispatchedEmails.length}
              initialSectorFilter={initialSectorFilter}
              preferredDomains={currentUser?.preferredDomains || []}
              usePreferredDomainsFilter={usePreferredDomainsFilter}
              onTogglePreferredDomainsFilter={() =>
                setUsePreferredDomainsFilter((v) => !v)
              }
              storedOpportunities={storedOpportunities}
              onOpenModalForStartup={handleOpenModalForStartup}
              onOpenAccountModal={(tab) =>
                setAccountModal({isOpen: true, tab})
              }
              onEmailDispatched={handleEmailDispatched}
              onStartupsUpdated={setKnownStartups}
              bookmarksById={bookmarksById}
              onToggleBookmark={handleToggleBookmark}
              focusedBookmarkRequest={focusedBookmarkRequest}
            />
          </APIProvider>
        </div>
      )}

      {needsAuthOrOnboarding && (
        <AuthOnboardingModal
          initialUser={currentUser}
          authToken={authToken}
          onAuthenticated={handleAuthenticated}
          onOnboardingComplete={handleOnboardingComplete}
          onEmailDispatched={handleEmailDispatched}
        />
      )}

      <AccountInboxModal
        isOpen={accountModal.isOpen}
        initialTab={accountModal.tab}
        user={currentUser}
        authToken={authToken}
        emails={dispatchedEmails}
        bookmarks={bookmarksList}
        onClose={() => setAccountModal((prev) => ({...prev, isOpen: false}))}
        onUserUpdated={(u) => setCurrentUser(u)}
        onRemoveBookmark={handleRemoveBookmark}
        onSelectBookmarkedStartup={handleSelectBookmarkedStartup}
        onSignOut={handleSignOut}
      />

      <OpportunityModal
        isOpen={modalState.isOpen}
        startups={knownStartups}
        initialStartup={modalState.startup}
        initialTab={modalState.tab}
        onClose={() =>
          setModalState((prev) => ({...prev, isOpen: false}))
        }
        onSaved={handleOpportunitySaved}
      />
    </div>
  );
}
