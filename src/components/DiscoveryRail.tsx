import React, {useCallback, useEffect, useRef, useState} from 'react';
import {useMapsLibrary} from '@vis.gl/react-google-maps';
import {
  ArrowUpDown,
  Bookmark,
  Clock,
  GraduationCap,
  LocateFixed,
  LocateOff,
  Mic,
  MicOff,
  Search,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import {
  BENGALURU_ANCHOR_LOCATIONS,
  COMMON_TECH_SKILLS,
  SECTOR_FILTERS,
  computeSkillMatch,
  formatDistance,
  inferStartupSector,
} from '../data/bengaluruEcosystem';
import {useAutocompleteSuggestions} from '../hooks/useAutocompleteSuggestions';
import type {
  IntentFilter,
  LatLngLiteral,
  LiveLocationState,
  SectorFilter,
  StartupOpportunityProfile,
  StartupPlace,
} from '../types/startup';
import {reportQuotaIfExhausted} from '../utils/quotaDefense';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

interface DiscoveryRailProps {
  startups: StartupPlace[];
  opportunitiesByPlaceId: Record<string, StartupOpportunityProfile>;
  selectedId: string | null;
  savedIds: Record<string, boolean>;
  sectorFilter: SectorFilter;
  intentFilter: IntentFilter;
  sortByNearest: boolean;
  onlyOpenNow: boolean;
  onlyVerified: boolean;
  onlyFresherFirst: boolean;
  onlyFastResponders: boolean;
  onlyBookmarked: boolean;
  bookmarkedCount: number;
  selectedSkills: string[];
  radiusKm: number | null;
  selectedAnchorId: string;
  isSearching: boolean;
  searchError: string | null;
  liveLocation: LiveLocationState;
  onSelectStartup: (startup: StartupPlace) => void;
  onHoverStartup: (id: string | null) => void;
  onSectorChange: (sector: SectorFilter) => void;
  onIntentChange: (intent: IntentFilter) => void;
  onToggleSortByNearest: () => void;
  onToggleOpenNow: () => void;
  onToggleVerified: () => void;
  onToggleFresherFirst: () => void;
  onToggleFastResponders: () => void;
  onToggleBookmarked: () => void;
  onToggleBookmark: (startup: StartupPlace) => void;
  onToggleSkill: (skill: string) => void;
  onRadiusKmChange: (radius: number | null) => void;
  onSelectAnchorLocation: (anchorId: string, coords: LatLngLiteral, label: string) => void;
  onSearchQuerySubmit: (query: string) => void;
  onAutocompletePlacePick: (place: google.maps.places.Place) => void;
  onStartLiveTracking: () => void;
  onStopLiveTracking: () => void;
  onSetSimulatedLocation?: (coords: LatLngLiteral, label: string) => void;
}

export const DiscoveryRail: React.FC<DiscoveryRailProps> = ({
  startups,
  opportunitiesByPlaceId,
  selectedId,
  savedIds,
  sectorFilter,
  intentFilter,
  sortByNearest,
  onlyOpenNow,
  onlyVerified,
  onlyFresherFirst,
  onlyFastResponders,
  onlyBookmarked,
  bookmarkedCount,
  selectedSkills,
  radiusKm,
  selectedAnchorId,
  isSearching,
  searchError,
  liveLocation,
  onSelectStartup,
  onHoverStartup,
  onSectorChange,
  onIntentChange,
  onToggleSortByNearest,
  onToggleOpenNow,
  onToggleVerified,
  onToggleFresherFirst,
  onToggleFastResponders,
  onToggleBookmarked,
  onToggleBookmark,
  onToggleSkill,
  onRadiusKmChange,
  onSelectAnchorLocation,
  onSearchQuerySubmit,
  onAutocompletePlacePick,
  onStartLiveTracking,
  onStopLiveTracking,
}) => {
  const placesLib = useMapsLibrary('places');
  const [queryText, setQueryText] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceFeedback, setVoiceFeedback] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const {suggestions, resetSession} = useAutocompleteSuggestions(queryText);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore cleanup error
      }
    };
  }, []);

  const handleVoiceSearchToggle = useCallback(() => {
    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore stop error
      }
      setIsListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceFeedback(
        'Voice search is not supported in this browser. Type your query above.'
      );
      return;
    }

    try {
      setVoiceFeedback(null);
      const recognition = new Ctor();
      recognition.lang = 'en-IN';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.continuous = false;

      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim() || '';
        setIsListening(false);
        if (transcript) {
          setQueryText(transcript);
          setShowDropdown(false);
          resetSession();
          setVoiceFeedback(`Heard "${transcript}"`);
          onSearchQuerySubmit(transcript);
        } else {
          setVoiceFeedback('No speech detected. Try again.');
        }
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setVoiceFeedback(
            'Microphone access denied. Allow mic permission in browser settings.'
          );
        } else if (event.error === 'no-speech') {
          setVoiceFeedback('No speech heard. Tap the mic and speak clearly.');
        } else if (event.error !== 'aborted') {
          setVoiceFeedback('Voice recognition paused. Please try again.');
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceFeedback('Could not start microphone voice search.');
    }
  }, [isListening, onSearchQuerySubmit, resetSession]);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = queryText.trim();
    if (!trimmed) return;
    setShowDropdown(false);
    resetSession();
    onSearchQuerySubmit(trimmed);
  };

  const handlePredictionClick = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;
      try {
        const place = suggestion.placePrediction.toPlace();
        setShowDropdown(false);
        setQueryText(suggestion.placePrediction.text.text || '');
        resetSession();
        onAutocompletePlacePick(place);
      } catch (err) {
        reportQuotaIfExhausted(err);
      }
    },
    [placesLib, onAutocompletePlacePick, resetSession]
  );

  const isTrackingActive =
    liveLocation.status === 'active' || liveLocation.status === 'simulated';

  return (
    <aside
      aria-label="Startup discovery sidebar"
      className="flex h-full w-full lg:w-[410px] xl:w-[430px] shrink-0 flex-col border-r border-slate-200 bg-white overflow-hidden"
    >
      {/* Search & Live Tracking Controls */}
      <div className="border-b border-slate-200 p-4 space-y-3">
        <form onSubmit={handleFormSubmit} className="relative">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={queryText}
              onFocus={() => setShowDropdown(true)}
              onChange={(e) => {
                setQueryText(e.target.value);
                setShowDropdown(true);
              }}
              placeholder="Search startups, AI labs, hubs in Bengaluru…"
              aria-label="Search startups in Bengaluru"
              className="w-full rounded-lg border border-slate-300 bg-slate-50/70 pl-9 pr-28 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
            {queryText && (
              <button
                type="button"
                onClick={() => {
                  setQueryText('');
                  setVoiceFeedback(null);
                  resetSession();
                }}
                aria-label="Clear search"
                className="absolute right-24 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={handleVoiceSearchToggle}
              aria-label={isListening ? 'Stop voice search' : 'Start voice search'}
              aria-pressed={isListening}
              title={
                isListening
                  ? 'Listening… click to stop'
                  : 'Voice search Bengaluru startups'
              }
              className={`absolute right-14 rounded-md p-1.5 transition-colors cursor-pointer ${
                isListening
                  ? 'bg-rose-600 text-white'
                  : 'text-slate-500 hover:bg-slate-200/70 hover:text-slate-900'
              }`}
            >
              {isListening ? (
                <MicOff className="h-3.5 w-3.5" />
              ) : (
                <Mic className="h-3.5 w-3.5" />
              )}
            </button>
            <button
              type="submit"
              className="absolute right-1.5 rounded-md bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Find
            </button>
          </div>

          {(isListening || voiceFeedback) && (
            <div
              className={`mt-1.5 text-[11px] px-2 py-1 rounded border ${
                isListening
                  ? 'border-rose-200 bg-rose-50 text-rose-800 font-medium'
                  : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              {isListening
                ? 'Listening… speak a Bengaluru startup, sector, or hub'
                : voiceFeedback}
            </div>
          )}

          {showDropdown && suggestions.length > 0 && (
            <ul
              role="listbox"
              className="absolute left-0 right-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
            >
              {suggestions.map((suggestion, idx) => {
                const pred = suggestion.placePrediction;
                if (!pred) return null;
                return (
                  <li key={pred.placeId || idx}>
                    <button
                      type="button"
                      onClick={() => void handlePredictionClick(suggestion)}
                      className="flex w-full flex-col items-start px-3.5 py-2 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <span className="text-xs font-semibold text-slate-900 line-clamp-1">
                        {pred.mainText?.text || pred.text.text}
                      </span>
                      {pred.secondaryText?.text && (
                        <span className="text-[11px] text-slate-500 line-clamp-1">
                          {pred.secondaryText.text}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </form>

        {/* Real-Time GPS Tracking Panel */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                <LocateFixed
                  className={`h-3.5 w-3.5 shrink-0 ${
                    isTrackingActive ? 'text-teal-600' : 'text-slate-500'
                  }`}
                />
                <span className="truncate">{liveLocation.sourceLabel}</span>
              </div>
              {liveLocation.coords ? (
                <div className="mt-0.5 font-mono text-[11px] text-slate-600 tabular-nums">
                  {liveLocation.coords.lat.toFixed(5)},{' '}
                  {liveLocation.coords.lng.toFixed(5)}
                  {liveLocation.accuracyMeters != null
                    ? ` (±${Math.round(liveLocation.accuracyMeters)}m)`
                    : ''}
                </div>
              ) : (
                <div className="mt-0.5 text-[11px] text-slate-500">
                  Opt in for live GPS distance & turn-by-turn routes
                </div>
              )}
            </div>

            {isTrackingActive ? (
              <button
                type="button"
                onClick={onStopLiveTracking}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LocateOff className="h-3.5 w-3.5" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onStartLiveTracking}
                disabled={liveLocation.status === 'requesting'}
                className="inline-flex items-center gap-1 rounded-md bg-teal-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LocateFixed className="h-3.5 w-3.5" />
                <span>
                  {liveLocation.status === 'requesting'
                    ? 'Locating…'
                    : 'Live GPS'}
                </span>
              </button>
            )}
          </div>

          {liveLocation.errorMessage && (
            <p className="mt-2 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-1.5">
              {liveLocation.errorMessage}
            </p>
          )}

          <div className="mt-2.5 space-y-2 border-t border-slate-200/80 pt-2">
            <div className="flex items-center gap-1.5">
              <label
                htmlFor="college-home-anchor"
                className="text-[11px] font-medium text-slate-600 shrink-0"
              >
                Near college / home:
              </label>
              <select
                id="college-home-anchor"
                value={selectedAnchorId}
                onChange={(e) => {
                  const id = e.target.value;
                  const found = BENGALURU_ANCHOR_LOCATIONS.find(
                    (a) => a.id === id
                  );
                  if (found) {
                    onSelectAnchorLocation(found.id, found.coords, found.label);
                  }
                }}
                className="min-w-0 flex-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-800 focus:border-teal-600 focus:outline-none"
              >
                <option value="">Choose college or home area…</option>
                <optgroup label="Bengaluru Colleges &amp; Campuses">
                  {BENGALURU_ANCHOR_LOCATIONS.filter(
                    (a) => a.category === 'college'
                  ).map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Home Neighborhoods">
                  {BENGALURU_ANCHOR_LOCATIONS.filter(
                    (a) => a.category === 'neighborhood'
                  ).map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.label}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            {liveLocation.coords && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500">Radius:</span>
                <div className="flex items-center gap-1">
                  {[
                    {km: null, label: 'Any'},
                    {km: 3, label: '≤ 3 km'},
                    {km: 6, label: '≤ 6 km'},
                    {km: 12, label: '≤ 12 km'},
                  ].map((r) => (
                    <button
                      key={String(r.km)}
                      type="button"
                      onClick={() => onRadiusKmChange(r.km)}
                      className={`rounded border px-2 py-0.5 text-[11px] font-medium tabular-nums cursor-pointer ${
                        radiusKm === r.km
                          ? 'border-teal-600 bg-teal-600 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sector Filter Buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {SECTOR_FILTERS.map((sec) => {
            const active = sectorFilter === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => onSectorChange(sec.id)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
                }`}
              >
                {sec.label}
              </button>
            );
          })}
        </div>

        {/* Skill Matching Strip */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span className="font-medium text-slate-700">Match skills</span>
            {selectedSkills.length > 0 && (
              <span className="font-mono text-teal-700 tabular-nums">
                {selectedSkills.length} active
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
            {COMMON_TECH_SKILLS.map((skill) => {
              const active = selectedSkills.includes(skill);
              return (
                <button
                  key={skill}
                  type="button"
                  onClick={() => onToggleSkill(skill)}
                  aria-pressed={active}
                  className={`rounded border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-teal-600 bg-teal-600 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {skill}
                </button>
              );
            })}
          </div>
        </div>

        {/* Intent, Verification, Fresher-First & Availability Row */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5">
            {(
              [
                {id: 'all', label: 'All'},
                {id: 'hiring', label: 'Hiring'},
                {id: 'collab', label: 'Collab'},
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onIntentChange(opt.id)}
                className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  intentFilter === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onToggleFresherFirst}
            aria-pressed={onlyFresherFirst}
            title="Show startups with fresher-friendly & 0–1 yr internship roles"
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              onlyFresherFirst
                ? 'border-teal-600 bg-teal-50 text-teal-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <GraduationCap className="h-3 w-3" />
            <span>Fresher-first</span>
          </button>

          <button
            type="button"
            onClick={onToggleVerified}
            aria-pressed={onlyVerified}
            title="Show only verified startups to avoid fake job postings"
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              onlyVerified
                ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <ShieldCheck className="h-3 w-3" />
            <span>Verified</span>
          </button>

          <button
            type="button"
            onClick={onToggleFastResponders}
            aria-pressed={onlyFastResponders}
            title="Filter to startups with >= 80% applicant response rate"
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              onlyFastResponders
                ? 'border-sky-600 bg-sky-50 text-sky-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <span>Fast replies</span>
          </button>

          <button
            type="button"
            onClick={onToggleOpenNow}
            aria-pressed={onlyOpenNow}
            title="Filter to startups currently open / available"
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              onlyOpenNow
                ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Clock className="h-3 w-3" />
            <span>Open now</span>
          </button>

          <button
            type="button"
            disabled={!liveLocation.coords}
            onClick={onToggleSortByNearest}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
              sortByNearest && liveLocation.coords
                ? 'border-teal-600 bg-teal-50 text-teal-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <ArrowUpDown className="h-3 w-3" />
            <span>Nearest</span>
          </button>

          <button
            type="button"
            onClick={onToggleBookmarked}
            aria-pressed={onlyBookmarked}
            title="Show startups bookmarked to attend or apply later"
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
              onlyBookmarked
                ? 'border-amber-500 bg-amber-50 text-amber-900'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Bookmark
              className={`h-3 w-3 ${onlyBookmarked ? 'fill-amber-500 text-amber-600' : ''}`}
            />
            <span>Bookmarked ({bookmarkedCount})</span>
          </button>
        </div>
      </div>

      {/* Results Header */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-600">
        <span className="font-medium tabular-nums">
          {isSearching
            ? 'Searching Google Places…'
            : `${startups.length} Bengaluru startups`}
        </span>
        <span className="text-[11px] text-slate-500">
          Click a star or card for specs & form
        </span>
      </div>

      {/* Results List */}
      <div className="flex-1 overflow-y-auto atlas-scroll divide-y divide-slate-200">
        {searchError && (
          <div className="m-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            {searchError}
          </div>
        )}

        {isSearching && startups.length === 0 && (
          <div className="divide-y divide-slate-200">
            {[0, 1, 2, 3, 4].map((n) => (
              <div key={n} className="p-4 space-y-2 animate-pulse">
                <div className="h-4 w-2/3 rounded bg-slate-200" />
                <div className="h-3 w-1/2 rounded bg-slate-100" />
                <div className="h-3 w-5/6 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        )}

        {!isSearching && startups.length === 0 && (
          <div className="p-8 text-center">
            <p className="text-sm font-semibold text-slate-900">
              No startups matched these filters
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Try switching sectors, panning the map, or searching a specific
              Bengaluru corridor like Koramangala or Indiranagar.
            </p>
            <button
              type="button"
              onClick={() => onSectorChange('all')}
              className="mt-4 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
            >
              Reset Sector Filters
            </button>
          </div>
        )}

        {startups.map((startup) => {
          const isSelected = selectedId === startup.id;
          const profile = opportunitiesByPlaceId[startup.id];
          const slotsOpen = profile
            ? profile.roles.reduce((sum, r) => sum + (r.slotsOpen || 1), 0)
            : 2;
          const topSalary = profile?.roles[0]?.salary || 'Competitive';
          const sectorLabel =
            SECTOR_FILTERS.find((s) => s.id === inferStartupSector(startup))
              ?.label || startup.primaryType;

          const allRoleSkills = profile
            ? Array.from(new Set(profile.roles.flatMap((r) => r.skills)))
            : [];
          const skillMatch = computeSkillMatch(allRoleSkills, selectedSkills);
          const fresherCount = profile
            ? profile.roles.filter(
                (r) =>
                  r.isFresherFriendly ||
                  r.roleType === 'Internship' ||
                  r.roleType === 'Fresher / New Grad'
              ).length
            : 0;
          const resp = profile?.responseTransparency;
          const isVerified =
            profile && profile.verificationStatus !== 'Unverified Listing';

          const isBookmarked = Boolean(savedIds[startup.id]);

          return (
            <div
              key={startup.id}
              role="button"
              tabIndex={0}
              onClick={() => onSelectStartup(startup)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectStartup(startup);
                }
              }}
              onMouseEnter={() => onHoverStartup(startup.id)}
              onMouseLeave={() => onHoverStartup(null)}
              className={`block w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-teal-50/70'
                  : 'bg-white hover:bg-slate-50'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 leading-snug">
                  {startup.displayName}
                </h3>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleBookmark(startup);
                  }}
                  aria-label={
                    isBookmarked
                      ? `Remove ${startup.displayName} from bookmarks`
                      : `Bookmark ${startup.displayName} to attend or apply later`
                  }
                  title={
                    isBookmarked
                      ? 'Bookmarked to attend / apply later (click to remove)'
                      : 'Bookmark to attend / visit without applying yet'
                  }
                  className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-medium transition-colors shrink-0 cursor-pointer ${
                    isBookmarked
                      ? 'border-amber-300 bg-amber-50 text-amber-800'
                      : 'border-slate-200 bg-white text-slate-500 hover:text-slate-800 hover:border-slate-300'
                  }`}
                >
                  <Bookmark
                    className={`h-3 w-3 ${isBookmarked ? 'fill-amber-500 text-amber-600' : ''}`}
                  />
                  <span>{isBookmarked ? 'Bookmarked' : 'Attend'}</span>
                </button>
              </div>

              {/* Clean Unboxed Startup Profile Line (Stage, Team Size, Rating, Distance) */}
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600 tabular-nums">
                <span>{sectorLabel}</span>
                {profile && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{profile.stage}</span>
                    <span aria-hidden="true">·</span>
                    <span>{profile.teamSize}</span>
                  </>
                )}
                {startup.rating != null && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-0.5 font-medium text-slate-800">
                      <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                      {startup.rating.toFixed(1)}
                    </span>
                  </>
                )}
                {startup.distanceMeters != null && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[11px] text-teal-700">
                      {formatDistance(startup.distanceMeters)}
                    </span>
                  </>
                )}
              </div>

              <p className="mt-1 text-xs text-slate-500 line-clamp-1">
                {startup.formattedAddress}
              </p>

              {/* Hiring, Fresher, Verification & Response Transparency Line */}
              <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium text-slate-700 tabular-nums">
                <span className="text-emerald-700 font-semibold">
                  {slotsOpen} {slotsOpen === 1 ? 'vacancy' : 'vacancies'}
                </span>
                {fresherCount > 0 && (
                  <>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="text-teal-700 font-semibold">
                      Fresher / Intern OK
                    </span>
                  </>
                )}
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="font-mono text-slate-600">{topSalary}</span>
                {isVerified && (
                  <>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-emerald-700">
                      <ShieldCheck className="h-3 w-3" />
                      Verified
                    </span>
                  </>
                )}
                {resp && (
                  <>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span
                      className={
                        resp.responseTier === 'Fast Responder'
                          ? 'text-sky-700'
                          : resp.responseTier === 'Consistent'
                            ? 'text-slate-600'
                            : 'text-amber-700'
                      }
                    >
                      {resp.responseRatePercent}% replies
                    </span>
                  </>
                )}
              </div>

              {skillMatch.matchCount > 0 && (
                <div className="mt-1 text-[11px] font-medium text-teal-800 tabular-nums">
                  Skill match ({skillMatch.matchCount}/{skillMatch.totalCandidateSkills}):{' '}
                  <span className="font-mono">
                    {skillMatch.matchedSkills.join(', ')}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
};
