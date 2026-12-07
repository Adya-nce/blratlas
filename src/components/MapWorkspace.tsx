import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  AdvancedMarker,
  AdvancedMarkerAnchorPoint,
  CollisionBehavior,
  InfoWindow,
  Map as GoogleMap,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import type {BBox, Feature, Point} from 'geojson';
import {
  Bookmark,
  Crosshair,
  Download,
  Flame,
  Layers,
  LayoutGrid,
  Moon,
  Navigation,
  Radar,
  RefreshCw,
  Sparkles,
  Sun,
  TrainFront,
} from 'lucide-react';
import Supercluster from 'supercluster';
import {exportMapViewToPng} from '../utils/exportMapPng';
import {
  BENGALURU_CENTER,
  BENGALURU_HUBS,
  assignStartupToHub,
  buildConstellationEdges,
  buildHubRadialEdges,
  formatDistance,
  haversineDistanceMeters,
  inferStartupSector,
} from '../data/bengaluruEcosystem';
import type {
  HubId,
  LatLngLiteral,
  LiveLocationState,
  MapStyleMode,
  RouteSummary,
  SectorFilter,
  StartupOpportunityProfile,
  StartupPlace,
  TravelModeOption,
} from '../types/startup';
import {reportQuotaIfExhausted} from '../utils/quotaDefense';
import {
  createOpportunityRadarOverlay,
  type RadarTargetPoint,
} from './OpportunityRadarOverlay';
import {
  createStartupHeatmapOverlay,
  type HeatmapPoint,
} from './StartupHeatmapOverlay';

const Z_INDEX_SELECTED = 1000;
const Z_INDEX_HOVER = 999;

interface DotColorSpec {
  core: string;
  ring: string;
  glow: string;
}

const DARK_DOT_PALETTE: DotColorSpec[] = [
  {core: '#22D3EE', ring: '#CFFAFE', glow: 'rgba(34, 211, 238, 0.55)'},
  {core: '#FACC15', ring: '#FEF9C3', glow: 'rgba(250, 204, 21, 0.55)'},
  {core: '#34D399', ring: '#D1FAE5', glow: 'rgba(52, 211, 153, 0.55)'},
  {core: '#FB7185', ring: '#FFE4E6', glow: 'rgba(251, 113, 133, 0.55)'},
  {core: '#C084FC', ring: '#F3E8FF', glow: 'rgba(192, 132, 252, 0.55)'},
  {core: '#FB923C', ring: '#FFEDD5', glow: 'rgba(251, 146, 60, 0.55)'},
  {core: '#F472B6', ring: '#FCE7F3', glow: 'rgba(244, 114, 182, 0.55)'},
];

const LIGHT_DOT_PALETTE: DotColorSpec[] = [
  {core: '#0284C7', ring: '#FFFFFF', glow: 'rgba(2, 132, 199, 0.42)'},
  {core: '#D97706', ring: '#FFFFFF', glow: 'rgba(217, 119, 6, 0.42)'},
  {core: '#059669', ring: '#FFFFFF', glow: 'rgba(5, 150, 105, 0.42)'},
  {core: '#E11D48', ring: '#FFFFFF', glow: 'rgba(225, 29, 72, 0.42)'},
  {core: '#7C3AED', ring: '#FFFFFF', glow: 'rgba(124, 58, 237, 0.42)'},
  {core: '#EA580C', ring: '#FFFFFF', glow: 'rgba(234, 88, 12, 0.42)'},
  {core: '#DB2777', ring: '#FFFFFF', glow: 'rgba(219, 39, 119, 0.42)'},
];

function getStartupDotColor(
  id: string,
  index: number,
  isDarkBackground: boolean
): DotColorSpec {
  let hash = index;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  const palette = isDarkBackground ? DARK_DOT_PALETTE : LIGHT_DOT_PALETTE;
  return palette[hash % palette.length];
}

const DOMAIN_KEYWORD_MATCHERS: Record<SectorFilter, RegExp> = {
  all: /.*/,
  ai: /\bai\b|llm|ml|machine learning|rag|neural|data|analytics|vision/i,
  fintech: /fin|pay|upi|ledger|credit|risk|fraud|treasury|bank/i,
  saas: /saas|full-stack|product|workflow|api|cloud|b2b|growth|devtools/i,
  deeptech: /robot|firmware|embedded|slam|hardware|mechatronic|ev|sensor|ros/i,
  hubs: /hub|incubator|cohort|community|accelerator|demo day/i,
};

function matchesPreferredDomains(
  startup: StartupPlace,
  profile: StartupOpportunityProfile | undefined,
  domains: SectorFilter[]
): boolean {
  if (domains.length === 0) return false;
  const inferred = inferStartupSector(startup);
  if (domains.includes(inferred)) return true;
  if (!profile) return false;
  const roleHay = profile.roles
    .map((r) => `${r.title} ${r.department} ${r.projectDomain} ${r.skills.join(' ')}`)
    .join(' ');
  return domains.some((d) => DOMAIN_KEYWORD_MATCHERS[d]?.test(roleHay));
}

interface StartupClusterProps {
  startupId: string;
  vacancies: number;
  hiringCount: number;
  radarCount: number;
  bookmarkedCount: number;
}

interface SmartClusterMarkerProps {
  clusterId: number;
  position: LatLngLiteral;
  pointCount: number;
  totalVacancies: number;
  radarCount: number;
  bookmarkedCount: number;
  isDarkBackground: boolean;
  onSelectCluster: (
    clusterId: number,
    position: LatLngLiteral,
    marker: google.maps.marker.AdvancedMarkerElement | null
  ) => void;
}

const SmartClusterMarker: React.FC<SmartClusterMarkerProps> = ({
  clusterId,
  position,
  pointCount,
  totalVacancies,
  radarCount,
  bookmarkedCount,
  isDarkBackground,
  onSelectCluster,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [hovered, setHovered] = useState(false);

  const diameter = pointCount >= 12 ? 46 : pointCount >= 5 ? 40 : 34;

  return (
    <AdvancedMarker
      ref={markerRef}
      position={position}
      zIndex={hovered ? Z_INDEX_HOVER : 320 + pointCount}
      clickable={true}
      title={`${pointCount} startups · ${totalVacancies} open roles`}
      anchorPoint={AdvancedMarkerAnchorPoint.CENTER}
      collisionBehavior={CollisionBehavior.REQUIRED}
      onClick={() => onSelectCluster(clusterId, position, marker)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className="relative flex flex-col items-center cursor-pointer select-none">
        {hovered && (
          <div
            className={`pointer-events-none absolute bottom-full mb-2 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold shadow-lg border backdrop-blur-md ${
              isDarkBackground
                ? 'bg-slate-950/95 text-white border-teal-400/60'
                : 'bg-white/95 text-slate-900 border-slate-300'
            }`}
          >
            {pointCount} startups ·{' '}
            <span className={isDarkBackground ? 'text-emerald-300' : 'text-emerald-700'}>
              {totalVacancies} vacancies
            </span>
            {bookmarkedCount > 0 ? ` · ${bookmarkedCount} bookmarked` : ''}
          </div>
        )}

        <div
          className="relative flex items-center justify-center rounded-full transition-transform duration-150 hover:scale-110"
          style={{
            width: diameter,
            height: diameter,
            backgroundColor: isDarkBackground
              ? 'rgba(15, 23, 42, 0.92)'
              : 'rgba(255, 255, 255, 0.96)',
            border: `2.5px solid ${
              radarCount > 0
                ? isDarkBackground
                  ? '#2DD4BF'
                  : '#0D9488'
                : isDarkBackground
                  ? '#38BDF8'
                  : '#0F172A'
            }`,
            boxShadow: isDarkBackground
              ? `0 0 14px ${
                  radarCount > 0 ? 'rgba(45, 212, 191, 0.5)' : 'rgba(56, 189, 248, 0.45)'
                }`
              : '0 3px 10px rgba(15, 23, 42, 0.25)',
          }}
        >
          <span
            className={`font-mono text-xs font-bold tabular-nums ${
              isDarkBackground ? 'text-white' : 'text-slate-900'
            }`}
          >
            {pointCount}
          </span>
          {bookmarkedCount > 0 && (
            <span
              className="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-amber-400 border-2 border-white shadow"
              title={`${bookmarkedCount} bookmarked`}
            />
          )}
        </div>
      </div>
    </AdvancedMarker>
  );
};

interface StartupMarkerProps {
  startup: StartupPlace;
  dotColor: DotColorSpec;
  isDarkBackground: boolean;
  isSelected: boolean;
  isHovered: boolean;
  isBookmarked: boolean;
  isTriangleMarker: boolean;
  isRadarMatch: boolean;
  zIndex: number;
  vacancies: number;
  hubLabel: string;
  onSelect: (
    startup: StartupPlace,
    marker: google.maps.marker.AdvancedMarkerElement | null
  ) => void;
  onHover: (id: string | null) => void;
}

const StartupMarker: React.FC<StartupMarkerProps> = ({
  startup,
  dotColor,
  isDarkBackground,
  isSelected,
  isHovered,
  isBookmarked,
  isTriangleMarker,
  isRadarMatch,
  zIndex,
  vacancies,
  hubLabel,
  onSelect,
  onHover,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();

  const handleClick = useCallback(() => {
    onSelect(startup, marker);
  }, [onSelect, startup, marker]);

  const active = isSelected || isHovered;
  const boxSize = active ? 36 : 30;
  const triSize = isSelected ? 24 : isHovered ? 22 : 19;
  const strokeOutline = isDarkBackground ? '#F8FAFC' : '#0F172A';

  return (
    <AdvancedMarker
      ref={markerRef}
      position={startup.location}
      zIndex={zIndex}
      clickable={true}
      title={`${startup.displayName} (${vacancies} vacancies)`}
      anchorPoint={AdvancedMarkerAnchorPoint.CENTER}
      collisionBehavior={CollisionBehavior.REQUIRED}
      onClick={handleClick}
      onMouseEnter={() => onHover(startup.id)}
      onMouseLeave={() => onHover(null)}
    >
      <div className="group relative flex flex-col items-center cursor-pointer select-none">
        {active && (
          <div
            className={`pointer-events-none absolute bottom-full mb-2.5 max-w-[260px] truncate rounded-md px-2.5 py-1 text-xs font-semibold shadow-lg border backdrop-blur-md transition-transform duration-150 ${
              isDarkBackground
                ? isSelected
                  ? 'bg-slate-950/95 text-amber-300 border-amber-400/70'
                  : 'bg-slate-950/92 text-white border-slate-600'
                : isSelected
                  ? 'bg-slate-900 text-amber-300 border-slate-800'
                  : 'bg-white/95 text-slate-900 border-slate-300'
            }`}
          >
            {startup.displayName}
            <span
              className={`ml-1.5 font-mono text-[10px] tabular-nums ${
                isDarkBackground ? 'text-teal-300' : 'text-teal-700'
              }`}
            >
              · {vacancies} {vacancies === 1 ? 'vacancy' : 'vacancies'} ·{' '}
              {hubLabel}
            </span>
          </div>
        )}

        {/* High-Contrast Interactive Hit Target (Dot or Hiring Area Triangle + Optional Radar Pulse) */}
        <div
          className={`relative flex items-center justify-center transition-transform duration-150 ${
            isSelected
              ? 'scale-115'
              : isHovered
                ? 'scale-110'
                : 'hover:scale-110'
          }`}
          style={{width: boxSize, height: boxSize}}
        >
          {/* Opportunity Radar Pulsing Dual-Ring Indicator */}
          {isRadarMatch && (
            <>
              <span
                className="radar-pulse-ring pointer-events-none absolute inset-0 rounded-full"
                style={{
                  border: `2px solid ${isDarkBackground ? '#2DD4BF' : '#0D9488'}`,
                  backgroundColor: isDarkBackground
                    ? 'rgba(45, 212, 191, 0.22)'
                    : 'rgba(13, 148, 136, 0.16)',
                }}
              />
              <span
                className="radar-pulse-ring-outer pointer-events-none absolute inset-0 rounded-full"
                style={{
                  border: `1.5px solid ${isDarkBackground ? '#5EEAD4' : '#0F766E'}`,
                }}
              />
            </>
          )}

          {/* Subtle Dot Radiate Halo */}
          <span
            className="dot-radiate pointer-events-none absolute inset-1 rounded-full"
            style={{
              backgroundColor: dotColor.glow,
              border: `1.5px solid ${dotColor.core}`,
            }}
          />

          {active && (
            <span
              className="pointer-events-none absolute -inset-1 rounded-full"
              style={{
                border: `2px solid ${dotColor.core}`,
                boxShadow: `0 0 14px ${dotColor.glow}`,
              }}
            />
          )}

          {isBookmarked && (
            <span
              className="pointer-events-none absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-amber-400 border border-slate-950 shadow-xs z-10"
              title="Bookmarked to attend / apply later"
            />
          )}

          {isTriangleMarker ? (
            <svg
              width={triSize}
              height={triSize}
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="relative"
              style={{
                filter: isDarkBackground
                  ? `drop-shadow(0 0 6px ${dotColor.core})`
                  : 'drop-shadow(0 1px 3px rgba(15, 23, 42, 0.55))',
              }}
            >
              <polygon
                points="12,2.5 22,20.5 2,20.5"
                fill={dotColor.core}
                stroke={isBookmarked ? '#FBBF24' : strokeOutline}
                strokeWidth={isBookmarked ? '2.8' : '2.2'}
                strokeLinejoin="round"
              />
            </svg>
          ) : (
            <span
              className="relative rounded-full transition-all"
              style={{
                width: isSelected ? 16 : isHovered ? 15 : 13,
                height: isSelected ? 16 : isHovered ? 15 : 13,
                backgroundColor: dotColor.core,
                border: `2.5px solid ${
                  isBookmarked
                    ? '#FBBF24'
                    : isDarkBackground
                      ? dotColor.ring
                      : '#0F172A'
                }`,
                boxShadow: isDarkBackground
                  ? `0 0 ${active ? 16 : 10}px ${dotColor.core}`
                  : `0 1px 4px rgba(15, 23, 42, 0.45), 0 0 0 2px #FFFFFF`,
              }}
            />
          )}
        </div>
      </div>
    </AdvancedMarker>
  );
};

interface MapEffectsControllerProps {
  centerTarget: {center: LatLngLiteral; zoom?: number; nonce: number} | null;
  liveLocation: LiveLocationState;
  radiusKm: number | null;
  startups: StartupPlace[];
  opportunitiesByPlaceId: Record<string, StartupOpportunityProfile>;
  radarTargets: RadarTargetPoint[];
  radarFocusCenter: LatLngLiteral;
  selectedId: string | null;
  hoveredId: string | null;
  showConstellation: boolean;
  showHeatmap: boolean;
  showRadar: boolean;
  isDarkBackground: boolean;
  routeOrigin: LatLngLiteral | null;
  routeDestination: LatLngLiteral | null;
  travelMode: TravelModeOption;
  showTraffic: boolean;
  showTransit: boolean;
  onRouteComputed: (summary: RouteSummary | null, error: string | null) => void;
  onRouteLoadingChange: (loading: boolean) => void;
  onViewportReady: (bounds: google.maps.LatLngBounds | null, zoom: number) => void;
}

const MapEffectsController: React.FC<MapEffectsControllerProps> = ({
  centerTarget,
  liveLocation,
  radiusKm,
  startups,
  opportunitiesByPlaceId,
  radarTargets,
  radarFocusCenter,
  selectedId,
  hoveredId,
  showConstellation,
  showHeatmap,
  showRadar,
  isDarkBackground,
  routeOrigin,
  routeDestination,
  travelMode,
  showTraffic,
  showTransit,
  onRouteComputed,
  onRouteLoadingChange,
  onViewportReady,
}) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const mapsLib = useMapsLibrary('maps');
  const routePolylinesRef = useRef<google.maps.Polyline[]>([]);
  const constellationPolylinesRef = useRef<google.maps.Polyline[]>([]);
  const heatmapControllerRef = useRef<ReturnType<
    typeof createStartupHeatmapOverlay
  > | null>(null);
  const radarControllerRef = useRef<ReturnType<
    typeof createOpportunityRadarOverlay
  > | null>(null);
  const accuracyCircleRef = useRef<google.maps.Circle | null>(null);
  const radiusFilterCircleRef = useRef<google.maps.Circle | null>(null);
  const trafficLayerRef = useRef<google.maps.TrafficLayer | null>(null);
  const transitLayerRef = useRef<google.maps.TransitLayer | null>(null);

  // Sync camera when hub or startup target changes explicitly
  useEffect(() => {
    if (!map || !centerTarget) return;
    map.panTo(centerTarget.center);
    if (centerTarget.zoom != null) {
      map.setZoom(centerTarget.zoom);
    }
  }, [map, centerTarget]);

  // Report current bounds & zoom to parent when map settles
  useEffect(() => {
    if (!map) return;
    const listener = map.addListener('idle', () => {
      onViewportReady(map.getBounds() ?? null, map.getZoom() ?? 12);
    });
    return () => {
      google.maps.event.removeListener(listener);
    };
  }, [map, onViewportReady]);

  // Density Heatmap Overlay across Bengaluru Tech Hubs (weighted by startup density + vacancies)
  useEffect(() => {
    if (!map) return;
    const controller = createStartupHeatmapOverlay(map);
    heatmapControllerRef.current = controller;
    return () => {
      controller.destroy();
      heatmapControllerRef.current = null;
    };
  }, [map]);

  useEffect(() => {
    const controller = heatmapControllerRef.current;
    if (!controller) return;
    const points: HeatmapPoint[] = startups.map((s) => {
      const profile = opportunitiesByPlaceId[s.id];
      const vacancies = profile
        ? profile.roles.reduce((acc, r) => acc + (r.slotsOpen || 1), 0)
        : 2;
      return {
        lat: s.location.lat,
        lng: s.location.lng,
        weight: 1 + vacancies * 0.45,
      };
    });
    controller.update(points, showHeatmap && startups.length > 0, isDarkBackground);
  }, [startups, opportunitiesByPlaceId, showHeatmap, isDarkBackground]);

  // Visual Opportunity Radar Overlay highlighting preferred-domain hiring startups
  useEffect(() => {
    if (!map) return;
    const controller = createOpportunityRadarOverlay(map);
    radarControllerRef.current = controller;
    return () => {
      controller.destroy();
      radarControllerRef.current = null;
    };
  }, [map]);

  useEffect(() => {
    const controller = radarControllerRef.current;
    if (!controller) return;
    controller.update(
      radarTargets,
      radarFocusCenter,
      showRadar && radarTargets.length > 0,
      isDarkBackground
    );
  }, [radarTargets, radarFocusCenter, showRadar, isDarkBackground]);

  // Draw Thin, Background-Contrasting Hub-to-Startup & Constellation Polylines
  useEffect(() => {
    constellationPolylinesRef.current.forEach((p) => p.setMap(null));
    constellationPolylinesRef.current = [];

    if (!map || !mapsLib || !showConstellation || startups.length === 0) {
      return;
    }

    const activeFocusId = selectedId || hoveredId;
    const created: google.maps.Polyline[] = [];

    const spokeColor = isDarkBackground ? '#7DD3FC' : '#1E293B';
    const spokeOpacity = isDarkBackground ? 0.62 : 0.58;
    const spokeHighlightColor = isDarkBackground ? '#FDE047' : '#E11D48';

    const clusterColor = isDarkBackground ? '#E2E8F0' : '#475569';
    const clusterOpacity = isDarkBackground ? 0.28 : 0.24;
    const clusterHighlightColor = isDarkBackground ? '#FEF08A' : '#FB7185';

    const tetherColor = isDarkBackground ? '#2DD4BF' : '#0F766E';

    // 1. Thin Hub-to-Startup Radial Spokes
    const {edges: hubEdges} = buildHubRadialEdges(startups);
    for (const spoke of hubEdges) {
      const isHighlighted =
        Boolean(activeFocusId) && spoke.startupId === activeFocusId;

      const radialLine = new mapsLib.Polyline({
        path: [spoke.hubCenter, spoke.startupLocation],
        geodesic: true,
        clickable: false,
        strokeColor: isHighlighted ? spokeHighlightColor : spokeColor,
        strokeOpacity: isHighlighted ? 0.96 : spokeOpacity,
        strokeWeight: isHighlighted ? 1.8 : 0.9,
        zIndex: isHighlighted ? 35 : 15,
        map,
      });
      created.push(radialLine);
    }

    // 2. Thin Secondary Inter-Startup Star-Map Links
    if (startups.length >= 2) {
      const clusterEdges = buildConstellationEdges(startups);
      for (const edge of clusterEdges) {
        const isHighlighted =
          Boolean(activeFocusId) &&
          (edge.fromId === activeFocusId || edge.toId === activeFocusId);

        const line = new mapsLib.Polyline({
          path: [edge.from, edge.to],
          geodesic: true,
          clickable: false,
          strokeColor: isHighlighted ? clusterHighlightColor : clusterColor,
          strokeOpacity: isHighlighted ? 0.72 : clusterOpacity,
          strokeWeight: isHighlighted ? 1.3 : 0.65,
          zIndex: isHighlighted ? 28 : 8,
          map,
        });
        created.push(line);
      }
    }

    // 3. Active GPS Tether Line
    if (liveLocation.coords && startups.length > 0) {
      let nearest = startups[0];
      let bestDist = haversineDistanceMeters(
        liveLocation.coords,
        nearest.location
      );
      for (const s of startups.slice(1)) {
        const d = haversineDistanceMeters(liveLocation.coords, s.location);
        if (d < bestDist) {
          bestDist = d;
          nearest = s;
        }
      }
      const userTether = new mapsLib.Polyline({
        path: [liveLocation.coords, nearest.location],
        geodesic: true,
        clickable: false,
        strokeColor: tetherColor,
        strokeOpacity: 0.85,
        strokeWeight: 1.4,
        icons: [
          {
            icon: {
              path: 'M 0,-1 0,1',
              strokeOpacity: 1,
              scale: 1.8,
            },
            offset: '0',
            repeat: '10px',
          },
        ],
        zIndex: 30,
        map,
      });
      created.push(userTether);
    }

    constellationPolylinesRef.current = created;

    return () => {
      constellationPolylinesRef.current.forEach((p) => p.setMap(null));
      constellationPolylinesRef.current = [];
    };
  }, [
    map,
    mapsLib,
    showConstellation,
    isDarkBackground,
    startups,
    selectedId,
    hoveredId,
    liveLocation.coords,
  ]);

  // Traffic & Transit Layers
  useEffect(() => {
    if (!map) return;
    if (showTraffic) {
      if (!trafficLayerRef.current) {
        trafficLayerRef.current = new google.maps.TrafficLayer();
      }
      trafficLayerRef.current.setMap(map);
    } else if (trafficLayerRef.current) {
      trafficLayerRef.current.setMap(null);
    }
    return () => {
      trafficLayerRef.current?.setMap(null);
    };
  }, [map, showTraffic]);

  useEffect(() => {
    if (!map) return;
    if (showTransit) {
      if (!transitLayerRef.current) {
        transitLayerRef.current = new google.maps.TransitLayer();
      }
      transitLayerRef.current.setMap(map);
    } else if (transitLayerRef.current) {
      transitLayerRef.current.setMap(null);
    }
    return () => {
      transitLayerRef.current?.setMap(null);
    };
  }, [map, showTransit]);

  // Real-time GPS accuracy circle
  useEffect(() => {
    if (!map) return;
    if (!liveLocation.coords) {
      if (accuracyCircleRef.current) {
        accuracyCircleRef.current.setMap(null);
        accuracyCircleRef.current = null;
      }
      return;
    }

    if (!accuracyCircleRef.current) {
      accuracyCircleRef.current = new google.maps.Circle({
        map,
        strokeColor: '#2dd4bf',
        strokeOpacity: 0.65,
        strokeWeight: 1.5,
        fillColor: '#2dd4bf',
        fillOpacity: 0.14,
        clickable: false,
      });
    }

    accuracyCircleRef.current.setCenter(liveLocation.coords);
    accuracyCircleRef.current.setRadius(
      Math.min(Math.max(liveLocation.accuracyMeters ?? 40, 20), 600)
    );
    accuracyCircleRef.current.setMap(map);

    return () => {
      accuracyCircleRef.current?.setMap(null);
    };
  }, [map, liveLocation.coords, liveLocation.accuracyMeters]);

  // College / Home Radius Filter Circle
  useEffect(() => {
    if (!map) return;
    if (!liveLocation.coords || radiusKm == null) {
      if (radiusFilterCircleRef.current) {
        radiusFilterCircleRef.current.setMap(null);
        radiusFilterCircleRef.current = null;
      }
      return;
    }

    if (!radiusFilterCircleRef.current) {
      radiusFilterCircleRef.current = new google.maps.Circle({
        map,
        clickable: false,
        strokeWeight: 1.5,
        strokeOpacity: 0.7,
        fillOpacity: 0.06,
      });
    }

    radiusFilterCircleRef.current.setOptions({
      center: liveLocation.coords,
      radius: radiusKm * 1000,
      strokeColor: isDarkBackground ? '#38BDF8' : '#0284C7',
      fillColor: isDarkBackground ? '#38BDF8' : '#0284C7',
    });
    radiusFilterCircleRef.current.setMap(map);

    return () => {
      radiusFilterCircleRef.current?.setMap(null);
    };
  }, [map, liveLocation.coords, radiusKm, isDarkBackground]);

  // Modern Routes API computation & polyline rendering (Route.computeRoutes)
  useEffect(() => {
    routePolylinesRef.current.forEach((p) => p.setMap(null));
    routePolylinesRef.current = [];

    if (!map || !routesLib || !routeOrigin || !routeDestination) {
      onRouteComputed(null, null);
      onRouteLoadingChange(false);
      return;
    }

    let cancelled = false;
    onRouteLoadingChange(true);

    const request = {
      origin: routeOrigin,
      destination: routeDestination,
      travelMode,
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport', 'legs'],
    };

    (routesLib.Route as unknown as {
      computeRoutes: (req: unknown) => Promise<{
        routes?: Array<{
          distanceMeters?: number;
          durationMillis?: number;
          viewport?: google.maps.LatLngBounds;
          legs?: Array<{
            steps?: Array<{
              navigationInstruction?: {instructions?: string};
              distanceMeters?: number;
            }>;
          }>;
          createPolylines: () => google.maps.Polyline[];
        }>;
      }>;
    })
      .computeRoutes(request)
      .then((response) => {
        if (cancelled) return;
        onRouteLoadingChange(false);
        const routes = response?.routes;
        if (!routes || routes.length === 0) {
          onRouteComputed(
            null,
            `No ${travelMode.toLowerCase().replace('_', '-')} route found between these points.`
          );
          return;
        }

        const primaryRoute = routes[0];
        const created = primaryRoute.createPolylines();
        created.forEach((polyline) => {
          polyline.setOptions({
            strokeColor: isDarkBackground ? '#2dd4bf' : '#0f766e',
            strokeOpacity: 0.96,
            strokeWeight: 5,
            zIndex: 60,
          });
          polyline.setMap(map);
        });
        routePolylinesRef.current = created;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, {
            top: 64,
            bottom: 64,
            left: 48,
            right: 48,
          });
        }

        const rawSteps = primaryRoute.legs?.[0]?.steps ?? [];
        const steps = rawSteps
          .filter((s) => s.navigationInstruction?.instructions)
          .slice(0, 10)
          .map((s) => ({
            instruction: s.navigationInstruction?.instructions || '',
            distanceText: formatDistance(s.distanceMeters),
          }));

        onRouteComputed(
          {
            distanceMeters: primaryRoute.distanceMeters ?? 0,
            durationMillis: primaryRoute.durationMillis ?? 0,
            travelMode,
            steps,
          },
          null
        );
      })
      .catch((err) => {
        if (cancelled) return;
        onRouteLoadingChange(false);
        reportQuotaIfExhausted(err);
        onRouteComputed(
          null,
          err instanceof Error
            ? err.message
            : 'Unable to calculate route for this travel mode.'
        );
      });

    return () => {
      cancelled = true;
      routePolylinesRef.current.forEach((p) => p.setMap(null));
      routePolylinesRef.current = [];
    };
  }, [
    map,
    routesLib,
    routeOrigin,
    routeDestination,
    travelMode,
    isDarkBackground,
    onRouteComputed,
    onRouteLoadingChange,
  ]);

  return null;
};

interface MapWorkspaceProps {
  startups: StartupPlace[];
  opportunitiesByPlaceId: Record<string, StartupOpportunityProfile>;
  savedIds: Record<string, boolean>;
  activeHubId: HubId;
  preferredDomains: SectorFilter[];
  sectorFilter: SectorFilter;
  selectedStartup: StartupPlace | null;
  hoveredId: string | null;
  centerTarget: {center: LatLngLiteral; zoom?: number; nonce: number} | null;
  liveLocation: LiveLocationState;
  radiusKm?: number | null;
  routeOrigin: LatLngLiteral | null;
  routeDestination: LatLngLiteral | null;
  travelMode: TravelModeOption;
  isSearching: boolean;
  onSelectStartup: (startup: StartupPlace) => void;
  onToggleSaveStartup: (startup: StartupPlace) => void;
  onHoverStartup: (id: string | null) => void;
  onSelectHub?: (hubId: HubId) => void;
  onSearchArea: (bounds: google.maps.LatLngBounds) => void;
  onCenterLiveLocation: () => void;
  onRouteComputed: (summary: RouteSummary | null, error: string | null) => void;
  onRouteLoadingChange: (loading: boolean) => void;
}

export const MapWorkspace: React.FC<MapWorkspaceProps> = ({
  startups,
  opportunitiesByPlaceId,
  savedIds,
  activeHubId,
  preferredDomains,
  sectorFilter,
  selectedStartup,
  hoveredId,
  centerTarget,
  liveLocation,
  radiusKm = null,
  routeOrigin,
  routeDestination,
  travelMode,
  isSearching,
  onSelectStartup,
  onToggleSaveStartup,
  onHoverStartup,
  onSelectHub,
  onSearchArea,
  onCenterLiveLocation,
  onRouteComputed,
  onRouteLoadingChange,
}) => {
  const [mapTheme, setMapTheme] = useState<'dark' | 'light'>('dark');
  const [mapTypeId, setMapTypeId] = useState<MapStyleMode>('satellite');
  const [showClustering, setShowClustering] = useState(true);
  const [showConstellation, setShowConstellation] = useState(true);
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [showRadar, setShowRadar] = useState(true);
  const [showTraffic, setShowTraffic] = useState(false);
  const [showTransit, setShowTransit] = useState(false);
  const [currentBounds, setCurrentBounds] =
    useState<google.maps.LatLngBounds | null>(null);
  const [viewportBbox, setViewportBbox] = useState<BBox>([-180, -90, 180, 90]);
  const [viewportZoom, setViewportZoom] = useState<number>(12);
  const [internalPanTarget, setInternalPanTarget] = useState<{
    center: LatLngLiteral;
    zoom?: number;
    nonce: number;
  } | null>(null);

  const [infoWindowStartup, setInfoWindowStartup] =
    useState<StartupPlace | null>(null);
  const [infoWindowMarker, setInfoWindowMarker] =
    useState<google.maps.marker.AdvancedMarkerElement | null>(null);
  const [clusterInfoWindow, setClusterInfoWindow] = useState<{
    anchor: google.maps.marker.AdvancedMarkerElement | null;
    center: LatLngLiteral;
    startups: StartupPlace[];
    totalVacancies: number;
    expansionZoom: number;
  } | null>(null);

  const [isExportingPng, setIsExportingPng] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const lastCameraRef = useRef<{center: LatLngLiteral; zoom: number}>({
    center: BENGALURU_CENTER,
    zoom: 12,
  });

  const isDarkBackground =
    mapTheme === 'dark' ||
    mapTypeId === 'satellite' ||
    mapTypeId === 'hybrid';

  const handleViewportReady = useCallback(
    (bounds: google.maps.LatLngBounds | null, zoom: number) => {
      setCurrentBounds(bounds);
      setViewportZoom(zoom);
      if (bounds) {
        const sw = bounds.getSouthWest();
        const ne = bounds.getNorthEast();
        const pad = (360 / (Math.pow(2, zoom) * 256)) * 96;
        setViewportBbox([
          sw.lng() - pad,
          Math.max(-90, sw.lat() - pad),
          ne.lng() + pad,
          Math.min(90, ne.lat() + pad),
        ]);
      }
    },
    []
  );

  const handleSelectTheme = (nextTheme: 'dark' | 'light') => {
    setMapTheme(nextTheme);
    setInfoWindowMarker(null);
    setClusterInfoWindow(null);
    if (nextTheme === 'light' && mapTypeId !== 'roadmap') {
      setMapTypeId('roadmap');
    }
  };

  const handleSelectMapType = (nextType: MapStyleMode) => {
    setMapTypeId(nextType);
    if (nextType === 'satellite' || nextType === 'hybrid') {
      if (mapTheme !== 'dark') {
        setInfoWindowMarker(null);
        setClusterInfoWindow(null);
        setMapTheme('dark');
      }
    }
  };

  const sortedStartups = useMemo(() => {
    return [...startups]
      .sort((a, b) => b.location.lat - a.location.lat)
      .map((item, idx) => ({item, baseZIndex: 100 + idx}));
  }, [startups]);

  const startupById = useMemo(() => {
    const dict: Record<string, StartupPlace> = {};
    for (const s of startups) {
      dict[s.id] = s;
    }
    return dict;
  }, [startups]);

  const {activeHubs} = useMemo(
    () => buildHubRadialEdges(startups),
    [startups]
  );

  // Sync InfoWindow if selectedStartup is picked from DiscoveryRail / Dashboard
  useEffect(() => {
    if (selectedStartup) {
      setInfoWindowStartup(selectedStartup);
    } else {
      setInfoWindowStartup(null);
      setInfoWindowMarker(null);
    }
  }, [selectedStartup]);

  const effectiveRadarDomains = useMemo<SectorFilter[]>(() => {
    if (preferredDomains.length > 0) return preferredDomains;
    if (sectorFilter !== 'all') return [sectorFilter];
    return [];
  }, [preferredDomains, sectorFilter]);

  const radarMatchMap = useMemo(() => {
    const matched: Record<string, boolean> = {};
    for (const s of startups) {
      const profile = opportunitiesByPlaceId[s.id];
      const hasOpenRoles = Boolean(
        profile &&
          profile.roles.length > 0 &&
          profile.roles.some((r) => (r.slotsOpen || 1) > 0)
      );
      if (!hasOpenRoles) continue;

      if (effectiveRadarDomains.length > 0) {
        if (matchesPreferredDomains(s, profile, effectiveRadarDomains)) {
          matched[s.id] = true;
        }
      } else if (profile?.hiringStatus === 'Actively Hiring') {
        matched[s.id] = true;
      }
    }
    return matched;
  }, [startups, opportunitiesByPlaceId, effectiveRadarDomains]);

  const radarTargets = useMemo<RadarTargetPoint[]>(() => {
    return startups
      .filter((s) => radarMatchMap[s.id])
      .map((s) => {
        const profile = opportunitiesByPlaceId[s.id];
        const vacancies = profile
          ? profile.roles.reduce((acc, r) => acc + (r.slotsOpen || 1), 0)
          : 2;
        return {
          lat: s.location.lat,
          lng: s.location.lng,
          label: s.displayName,
          vacancies,
        };
      });
  }, [startups, radarMatchMap, opportunitiesByPlaceId]);

  const radarFocusCenter = useMemo<LatLngLiteral>(() => {
    if (activeHubId !== 'all') {
      const hub = BENGALURU_HUBS.find((h) => h.id === activeHubId);
      if (hub) return hub.center;
    }
    if (radarTargets.length > 0) {
      const sum = radarTargets.reduce(
        (acc, t) => ({lat: acc.lat + t.lat, lng: acc.lng + t.lng}),
        {lat: 0, lng: 0}
      );
      return {
        lat: sum.lat / radarTargets.length,
        lng: sum.lng / radarTargets.length,
      };
    }
    return BENGALURU_CENTER;
  }, [activeHubId, radarTargets]);

  const chosenAreaHub = useMemo(
    () =>
      activeHubId !== 'all'
        ? BENGALURU_HUBS.find((h) => h.id === activeHubId) || null
        : null,
    [activeHubId]
  );

  const totalVisibleVacancies = useMemo(() => {
    return startups.reduce((total, s) => {
      const profile = opportunitiesByPlaceId[s.id];
      const v = profile
        ? profile.roles.reduce((acc, r) => acc + (r.slotsOpen || 1), 0)
        : 2;
      return total + v;
    }, 0);
  }, [startups, opportunitiesByPlaceId]);

  const clusterer = useMemo(() => {
    const instance = new Supercluster<
      StartupClusterProps,
      {
        vacancies: number;
        hiringCount: number;
        radarCount: number;
        bookmarkedCount: number;
      }
    >({
      radius: 64,
      maxZoom: 14,
      minPoints: 2,
      map: (props) => ({
        vacancies: props.vacancies,
        hiringCount: props.hiringCount,
        radarCount: props.radarCount,
        bookmarkedCount: props.bookmarkedCount,
      }),
      reduce: (accumulated, props) => {
        accumulated.vacancies += props.vacancies;
        accumulated.hiringCount += props.hiringCount;
        accumulated.radarCount += props.radarCount;
        accumulated.bookmarkedCount += props.bookmarkedCount;
      },
    });

    const features: Array<Feature<Point, StartupClusterProps>> = sortedStartups.map(
      ({item}) => {
        const profile = opportunitiesByPlaceId[item.id];
        const vacancies = profile
          ? profile.roles.reduce((acc, r) => acc + (r.slotsOpen || 1), 0)
          : 2;
        const isHiring =
          vacancies > 0 && (profile ? profile.roles.length > 0 : true);
        const isRadarMatch = showRadar && Boolean(radarMatchMap[item.id]);
        const isBookmarked = Boolean(savedIds[item.id]);

        return {
          type: 'Feature',
          id: item.id,
          geometry: {
            type: 'Point',
            coordinates: [item.location.lng, item.location.lat],
          },
          properties: {
            startupId: item.id,
            vacancies,
            hiringCount: isHiring ? 1 : 0,
            radarCount: isRadarMatch ? 1 : 0,
            bookmarkedCount: isBookmarked ? 1 : 0,
          },
        };
      }
    );

    instance.load(features);
    return instance;
  }, [sortedStartups, opportunitiesByPlaceId, showRadar, radarMatchMap, savedIds]);

  const activeClusters = useMemo(() => {
    if (!showClustering || startups.length <= 5) return null;
    return clusterer.getClusters(viewportBbox, Math.floor(viewportZoom));
  }, [showClustering, startups.length, clusterer, viewportBbox, viewportZoom]);

  const handleClusterSelect = useCallback(
    (
      clusterId: number,
      position: LatLngLiteral,
      marker: google.maps.marker.AdvancedMarkerElement | null
    ) => {
      setInfoWindowStartup(null);
      setInfoWindowMarker(null);
      const leaves = clusterer.getLeaves(clusterId, 25);
      const memberStartups = leaves
        .map((leaf) => startupById[leaf.properties.startupId])
        .filter((s): s is StartupPlace => Boolean(s));
      const totalClusterVacancies = leaves.reduce(
        (sum, leaf) => sum + (leaf.properties.vacancies || 0),
        0
      );
      const expansionZoom = Math.min(
        clusterer.getClusterExpansionZoom(clusterId),
        16
      );
      setClusterInfoWindow({
        anchor: marker,
        center: position,
        startups: memberStartups,
        totalVacancies: totalClusterVacancies,
        expansionZoom,
      });
    },
    [clusterer, startupById]
  );

  const handleMarkerSelect = useCallback(
    (
      startup: StartupPlace,
      marker: google.maps.marker.AdvancedMarkerElement | null
    ) => {
      setClusterInfoWindow(null);
      setInfoWindowStartup(startup);
      setInfoWindowMarker(marker);
      onSelectStartup(startup);
    },
    [onSelectStartup]
  );

  const handleMapClick = useCallback(() => {
    setInfoWindowStartup(null);
    setInfoWindowMarker(null);
    setClusterInfoWindow(null);
  }, []);

  const handleExportPng = async () => {
    if (isExportingPng) return;
    setIsExportingPng(true);
    setExportNotice(null);
    try {
      const result = await exportMapViewToPng({
        center: lastCameraRef.current.center,
        zoom: lastCameraRef.current.zoom,
        mapTypeId,
        mapTheme,
        isDarkBackground,
        activeHubId,
        startups,
        opportunitiesByPlaceId,
        radarMatchMap,
        savedIds,
        selectedStartupId: selectedStartup?.id ?? null,
        showConstellation,
        showHeatmap,
        showRadar,
      });
      setExportNotice(
        `Exported ${result.width}×${result.height} PNG (${result.fileName})`
      );
      window.setTimeout(() => setExportNotice(null), 4500);
    } catch (err) {
      setExportNotice(
        err instanceof Error ? err.message : 'Unable to export PNG right now.'
      );
      window.setTimeout(() => setExportNotice(null), 4500);
    } finally {
      setIsExportingPng(false);
    }
  };

  const infoWindowProfile = infoWindowStartup
    ? opportunitiesByPlaceId[infoWindowStartup.id]
    : null;
  const infoWindowVacancies = infoWindowProfile
    ? infoWindowProfile.roles.reduce((sum, r) => sum + (r.slotsOpen || 1), 0)
    : 2;

  const surfaceChrome = isDarkBackground
    ? 'bg-slate-950/90 border-slate-700/80 text-white'
    : 'bg-white/95 border-slate-300 text-slate-900';

  const inactiveBtnChrome = isDarkBackground
    ? 'text-slate-300 hover:text-white hover:bg-slate-800'
    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100';

  const heatmapAvailable = startups.length > 0;
  const radarAvailable = radarTargets.length > 0;
  const effectiveCenterTarget = internalPanTarget || centerTarget;

  return (
    <div
      className={`relative h-full w-full ${
        isDarkBackground ? 'bg-slate-950' : 'bg-slate-100'
      }`}
    >
      <GoogleMap
        key={`blr-map-${mapTheme}`}
        defaultCenter={lastCameraRef.current.center}
        defaultZoom={lastCameraRef.current.zoom}
        mapId="DEMO_MAP_ID"
        mapTypeId={mapTypeId}
        colorScheme={mapTheme === 'dark' ? 'DARK' : 'LIGHT'}
        gestureHandling="greedy"
        disableDefaultUI={false}
        mapTypeControl={false}
        streetViewControl={false}
        fullscreenControl={false}
        clickableIcons={false}
        onCameraChanged={(ev) => {
          if (ev.detail?.center) {
            lastCameraRef.current = {
              center: ev.detail.center,
              zoom: ev.detail.zoom ?? lastCameraRef.current.zoom,
            };
          }
        }}
        onClick={handleMapClick}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{width: '100%', height: '100%'}}
      >
        <MapEffectsController
          centerTarget={effectiveCenterTarget}
          liveLocation={liveLocation}
          radiusKm={radiusKm}
          startups={startups}
          opportunitiesByPlaceId={opportunitiesByPlaceId}
          radarTargets={radarTargets}
          radarFocusCenter={radarFocusCenter}
          selectedId={selectedStartup?.id ?? null}
          hoveredId={hoveredId}
          showConstellation={showConstellation}
          showHeatmap={showHeatmap}
          showRadar={showRadar}
          isDarkBackground={isDarkBackground}
          routeOrigin={routeOrigin}
          routeDestination={routeDestination}
          travelMode={travelMode}
          showTraffic={showTraffic}
          showTransit={showTransit}
          onRouteComputed={onRouteComputed}
          onRouteLoadingChange={onRouteLoadingChange}
          onViewportReady={handleViewportReady}
        />

        {/* Clickable Hub Center Beacon Dots */}
        {showConstellation &&
          activeHubs.map(({hub}) => (
            <AdvancedMarker
              key={`hub_anchor_${hub.id}`}
              position={hub.center}
              zIndex={40}
              clickable={true}
              title={`Focus ${hub.label} Hub`}
              anchorPoint={AdvancedMarkerAnchorPoint.CENTER}
              collisionBehavior={CollisionBehavior.REQUIRED}
              onClick={() => onSelectHub?.(hub.id)}
            >
              <div className="flex flex-col items-center select-none cursor-pointer">
                <div
                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold tracking-tight border shadow-sm transition-colors ${
                    activeHubId === hub.id
                      ? 'bg-teal-600 border-teal-300 text-white'
                      : isDarkBackground
                        ? 'bg-slate-950/90 border-cyan-300/60 text-cyan-200 hover:border-cyan-200'
                        : 'bg-white/95 border-slate-800/50 text-slate-900 hover:border-slate-900'
                  }`}
                >
                  {hub.shortLabel}
                </div>
                <div className="relative mt-0.5 flex h-4 w-4 items-center justify-center">
                  <span
                    className="dot-radiate absolute inset-0 rounded-full"
                    style={{
                      backgroundColor: isDarkBackground
                        ? 'rgba(255, 255, 255, 0.35)'
                        : 'rgba(15, 23, 42, 0.28)',
                      border: `1px solid ${
                        isDarkBackground ? '#E0F2FE' : '#0F172A'
                      }`,
                    }}
                  />
                  <span
                    className="relative h-2.5 w-2.5 rounded-full"
                    style={{
                      backgroundColor: isDarkBackground ? '#FFFFFF' : '#0F172A',
                      border: `2px solid ${
                        isDarkBackground ? '#38BDF8' : '#FFFFFF'
                      }`,
                      boxShadow: isDarkBackground
                        ? '0 0 10px rgba(125,211,252,0.95)'
                        : '0 0 6px rgba(15,23,42,0.5)',
                    }}
                  />
                </div>
              </div>
            </AdvancedMarker>
          ))}

        {activeClusters
          ? activeClusters.map((feature) => {
              const [lng, lat] = feature.geometry.coordinates;
              const props = feature.properties as
                | (StartupClusterProps & {cluster?: false})
                | {
                    cluster: true;
                    cluster_id: number;
                    point_count: number;
                    vacancies?: number;
                    radarCount?: number;
                    bookmarkedCount?: number;
                  };

              if (props.cluster) {
                return (
                  <SmartClusterMarker
                    key={`cluster_${props.cluster_id}`}
                    clusterId={props.cluster_id}
                    position={{lat, lng}}
                    pointCount={props.point_count}
                    totalVacancies={props.vacancies || 0}
                    radarCount={props.radarCount || 0}
                    bookmarkedCount={props.bookmarkedCount || 0}
                    isDarkBackground={isDarkBackground}
                    onSelectCluster={handleClusterSelect}
                  />
                );
              }

              const item = startupById[props.startupId];
              if (!item) return null;
              const idx = sortedStartups.findIndex((s) => s.item.id === item.id);
              const baseZIndex = idx >= 0 ? sortedStartups[idx].baseZIndex : 120;
              const isSelected = selectedStartup?.id === item.id;
              const isHovered = hoveredId === item.id;
              const zIndex = isSelected
                ? Z_INDEX_SELECTED
                : isHovered
                  ? Z_INDEX_HOVER
                  : baseZIndex;
              const profile = opportunitiesByPlaceId[item.id];
              const vacancies = profile
                ? profile.roles.reduce((acc, r) => acc + (r.slotsOpen || 1), 0)
                : 2;
              const hub = assignStartupToHub(item);
              const dotColor = getStartupDotColor(
                item.id,
                Math.max(0, idx),
                isDarkBackground
              );
              const isHiring =
                vacancies > 0 && (profile ? profile.roles.length > 0 : true);
              const isTriangleMarker =
                activeHubId !== 'all' &&
                isHiring &&
                (hub.id === activeHubId || startups.length <= 24);
              const isRadarMatch = showRadar && Boolean(radarMatchMap[item.id]);

              return (
                <StartupMarker
                  key={item.id}
                  startup={item}
                  dotColor={dotColor}
                  isDarkBackground={isDarkBackground}
                  isSelected={isSelected}
                  isHovered={isHovered}
                  isBookmarked={Boolean(savedIds[item.id])}
                  isTriangleMarker={isTriangleMarker}
                  isRadarMatch={isRadarMatch}
                  zIndex={
                    isRadarMatch && !isSelected && !isHovered ? zIndex + 60 : zIndex
                  }
                  vacancies={vacancies}
                  hubLabel={hub.shortLabel}
                  onSelect={handleMarkerSelect}
                  onHover={onHoverStartup}
                />
              );
            })
          : sortedStartups.map(({item, baseZIndex}, idx) => {
              const isSelected = selectedStartup?.id === item.id;
              const isHovered = hoveredId === item.id;
              const zIndex = isSelected
                ? Z_INDEX_SELECTED
                : isHovered
                  ? Z_INDEX_HOVER
                  : baseZIndex;
              const profile = opportunitiesByPlaceId[item.id];
              const vacancies = profile
                ? profile.roles.reduce((acc, r) => acc + (r.slotsOpen || 1), 0)
                : 2;
              const hub = assignStartupToHub(item);
              const dotColor = getStartupDotColor(item.id, idx, isDarkBackground);
              const isHiring =
                vacancies > 0 && (profile ? profile.roles.length > 0 : true);
              const isTriangleMarker =
                activeHubId !== 'all' &&
                isHiring &&
                (hub.id === activeHubId || startups.length <= 24);
              const isRadarMatch = showRadar && Boolean(radarMatchMap[item.id]);

              return (
                <StartupMarker
                  key={item.id}
                  startup={item}
                  dotColor={dotColor}
                  isDarkBackground={isDarkBackground}
                  isSelected={isSelected}
                  isHovered={isHovered}
                  isBookmarked={Boolean(savedIds[item.id])}
                  isTriangleMarker={isTriangleMarker}
                  isRadarMatch={isRadarMatch}
                  zIndex={
                    isRadarMatch && !isSelected && !isHovered ? zIndex + 60 : zIndex
                  }
                  vacancies={vacancies}
                  hubLabel={hub.shortLabel}
                  onSelect={handleMarkerSelect}
                  onHover={onHoverStartup}
                />
              );
            })}

        {liveLocation.coords && (
          <AdvancedMarker
            position={liveLocation.coords}
            zIndex={Z_INDEX_SELECTED + 50}
            title={liveLocation.sourceLabel}
            anchorPoint={AdvancedMarkerAnchorPoint.CENTER}
          >
            <div className="relative flex items-center justify-center">
              <span className="h-8 w-8 rounded-full bg-teal-400/25 border border-teal-300/70 flex items-center justify-center">
                <span className="h-3.5 w-3.5 rounded-full bg-teal-400 border-2 border-white shadow-lg" />
              </span>
            </div>
          </AdvancedMarker>
        )}

        {clusterInfoWindow && (
          <InfoWindow
            anchor={clusterInfoWindow.anchor ?? undefined}
            position={!clusterInfoWindow.anchor ? clusterInfoWindow.center : undefined}
            pixelOffset={[0, -16]}
            onCloseClick={() => setClusterInfoWindow(null)}
          >
            <div className="min-w-[235px] max-w-[275px] p-0.5 text-slate-900">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-slate-900 tabular-nums">
                  {clusterInfoWindow.startups.length} startups ·{' '}
                  <span className="text-emerald-700">
                    {clusterInfoWindow.totalVacancies} vacancies
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setInternalPanTarget({
                      center: clusterInfoWindow.center,
                      zoom: clusterInfoWindow.expansionZoom,
                      nonce: Date.now(),
                    });
                    setClusterInfoWindow(null);
                  }}
                  className="rounded bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  Zoom in
                </button>
              </div>
              <div className="mt-2 max-h-44 overflow-y-auto divide-y divide-slate-100">
                {clusterInfoWindow.startups.slice(0, 8).map((s) => {
                  const prof = opportunitiesByPlaceId[s.id];
                  const v = prof
                    ? prof.roles.reduce((sum, r) => sum + (r.slotsOpen || 1), 0)
                    : 2;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setClusterInfoWindow(null);
                        setInfoWindowStartup(s);
                        setInfoWindowMarker(null);
                        onSelectStartup(s);
                      }}
                      className="flex w-full items-center justify-between gap-2 py-1.5 text-left hover:bg-slate-50 cursor-pointer"
                    >
                      <span className="text-xs font-medium text-slate-800 truncate">
                        {s.displayName}
                      </span>
                      <span className="font-mono text-[10px] font-semibold text-emerald-700 shrink-0 tabular-nums">
                        {v} roles
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </InfoWindow>
        )}

        {infoWindowStartup && (infoWindowMarker || infoWindowStartup.location) && (
          <InfoWindow
            anchor={infoWindowMarker ?? undefined}
            position={!infoWindowMarker ? infoWindowStartup.location : undefined}
            pixelOffset={[0, -14]}
            onCloseClick={() => {
              setInfoWindowStartup(null);
              setInfoWindowMarker(null);
            }}
          >
            <div className="min-w-[235px] max-w-[275px] p-0.5 text-slate-900">
              <div className="text-sm font-semibold leading-snug">
                {infoWindowStartup.displayName}
              </div>
              <div className="mt-1 text-xs text-slate-600 tabular-nums">
                {infoWindowStartup.primaryType} ·{' '}
                <span className="font-semibold text-emerald-700">
                  {infoWindowVacancies}{' '}
                  {infoWindowVacancies === 1 ? 'vacancy' : 'vacancies'} open
                </span>
              </div>
              {infoWindowProfile && (
                <div className="mt-1 text-[11px] text-slate-700 tabular-nums">
                  {infoWindowProfile.stage} · {infoWindowProfile.teamSize}
                </div>
              )}
              {infoWindowProfile && (
                <div className="mt-0.5 text-[11px] font-medium text-slate-700 tabular-nums">
                  <span
                    className={
                      infoWindowProfile.verificationStatus === 'Unverified Listing'
                        ? 'text-amber-700'
                        : 'text-emerald-700'
                    }
                  >
                    {infoWindowProfile.verificationStatus}
                  </span>
                  {' · '}
                  <span
                    className={
                      infoWindowProfile.responseTransparency.responseTier ===
                      'Slow / Low Reply'
                        ? 'text-rose-700'
                        : 'text-teal-700'
                    }
                  >
                    {infoWindowProfile.responseTransparency.responseRatePercent}% replies
                  </span>
                </div>
              )}
              {radarMatchMap[infoWindowStartup.id] && (
                <div className="mt-0.5 text-[11px] font-semibold text-teal-700">
                  Opportunity Radar match
                </div>
              )}
              {infoWindowStartup.isOpenNow != null ? (
                <div
                  className={`mt-0.5 text-[11px] font-medium ${
                    infoWindowStartup.isOpenNow
                      ? 'text-emerald-700'
                      : 'text-rose-700'
                  }`}
                >
                  {infoWindowStartup.isOpenNow
                    ? 'Available / Open now'
                    : 'Currently closed'}
                </div>
              ) : infoWindowStartup.businessStatus === 'OPERATIONAL' ? (
                <div className="mt-0.5 text-[11px] font-medium text-teal-700">
                  Active Bengaluru office
                </div>
              ) : null}
              {infoWindowProfile && (
                <div className="mt-1 text-[11px] font-medium text-teal-700">
                  {infoWindowProfile.hiringEmail}
                </div>
              )}
              <div className="mt-1 text-xs text-slate-500 line-clamp-2">
                {infoWindowStartup.formattedAddress}
              </div>
              <div className="mt-2 pt-1.5 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => onToggleSaveStartup(infoWindowStartup)}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                    savedIds[infoWindowStartup.id]
                      ? 'border-amber-400 bg-amber-50 text-amber-900'
                      : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <Bookmark
                    className={`h-3 w-3 ${
                      savedIds[infoWindowStartup.id]
                        ? 'fill-amber-500 text-amber-600'
                        : ''
                    }`}
                  />
                  <span>
                    {savedIds[infoWindowStartup.id]
                      ? 'Bookmarked to Attend'
                      : 'Bookmark to Attend Later'}
                  </span>
                </button>
              </div>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>

      {/* Top Floating Map Controls */}
      <div className="pointer-events-none absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 z-10">
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!currentBounds || isSearching}
            onClick={() => {
              if (currentBounds) onSearchArea(currentBounds);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg backdrop-blur-md border px-3 py-2 text-xs font-medium shadow-md disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${surfaceChrome}`}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-teal-500 ${
                isSearching ? 'animate-spin' : ''
              }`}
            />
            <span>{isSearching ? 'Scanning area…' : 'Search this area'}</span>
          </button>

          {/* Dark / Light Map Theme Switcher */}
          <div
            className={`inline-flex items-center gap-0.5 rounded-lg backdrop-blur-md border p-1 shadow-md ${surfaceChrome}`}
          >
            <button
              type="button"
              onClick={() => handleSelectTheme('dark')}
              aria-pressed={mapTheme === 'dark'}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                mapTheme === 'dark'
                  ? 'bg-slate-800 text-amber-300'
                  : inactiveBtnChrome
              }`}
            >
              <Moon className="h-3 w-3" />
              <span>Dark</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectTheme('light')}
              aria-pressed={mapTheme === 'light'}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                mapTheme === 'light'
                  ? 'bg-slate-900 text-white'
                  : inactiveBtnChrome
              }`}
            >
              <Sun className="h-3 w-3" />
              <span>Light</span>
            </button>
          </div>

          {/* Satellite / Hybrid / Road Map Type Switcher */}
          <div
            className={`inline-flex items-center gap-0.5 rounded-lg backdrop-blur-md border p-1 shadow-md ${surfaceChrome}`}
          >
            {(
              [
                {id: 'satellite', label: 'Satellite'},
                {id: 'hybrid', label: 'Hybrid'},
                {id: 'roadmap', label: 'Map'},
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => handleSelectMapType(mode.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  mapTypeId === mode.id
                    ? 'bg-teal-600 text-white'
                    : inactiveBtnChrome
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          {routeOrigin && routeDestination && (
            <div className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 text-white px-3 py-2 text-xs font-semibold shadow-md whitespace-nowrap shrink-0">
              <Navigation className="h-3.5 w-3.5" />
              <span>Route active</span>
            </div>
          )}
        </div>

        <div
          className={`pointer-events-auto flex flex-wrap items-center gap-1 rounded-lg backdrop-blur-md border p-1 shadow-md ${surfaceChrome}`}
        >
          <button
            type="button"
            onClick={() => setShowClustering((v) => !v)}
            aria-pressed={showClustering}
            title="Smart cluster nearby startups by zoom level and open vacancies"
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showClustering
                ? isDarkBackground
                  ? 'bg-indigo-500/25 text-indigo-200 border border-indigo-400/50'
                  : 'bg-indigo-600 text-white'
                : inactiveBtnChrome
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>Clusters</span>
          </button>
          <button
            type="button"
            disabled={!radarAvailable}
            onClick={() => setShowRadar((v) => !v)}
            aria-pressed={showRadar && radarAvailable}
            title={
              radarAvailable
                ? 'Highlight startups offering roles in your preferred domains'
                : 'No domain-matching roles currently loaded'
            }
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
              showRadar && radarAvailable
                ? isDarkBackground
                  ? 'bg-teal-500/25 text-teal-200 border border-teal-400/50'
                  : 'bg-teal-600 text-white'
                : inactiveBtnChrome
            }`}
          >
            <Radar className="h-3.5 w-3.5" />
            <span>Radar</span>
          </button>
          <button
            type="button"
            disabled={!heatmapAvailable}
            onClick={() => setShowHeatmap((v) => !v)}
            aria-pressed={showHeatmap && heatmapAvailable}
            title={
              heatmapAvailable
                ? 'Toggle tech-hub startup & vacancy density heatmap'
                : 'Heatmap layer becomes available once startups load'
            }
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
              showHeatmap && heatmapAvailable
                ? isDarkBackground
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-400/45'
                  : 'bg-amber-600 text-white'
                : inactiveBtnChrome
            }`}
          >
            <Flame className="h-3.5 w-3.5" />
            <span>Heatmap</span>
          </button>
          <button
            type="button"
            onClick={() => setShowConstellation((v) => !v)}
            aria-pressed={showConstellation}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showConstellation
                ? isDarkBackground
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-400/40'
                  : 'bg-slate-900 text-white'
                : inactiveBtnChrome
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Constellation</span>
          </button>
          <button
            type="button"
            onClick={() => setShowTraffic((v) => !v)}
            aria-pressed={showTraffic}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showTraffic
                ? isDarkBackground
                  ? 'bg-slate-800 text-white'
                  : 'bg-slate-200 text-slate-900'
                : inactiveBtnChrome
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Traffic</span>
          </button>
          <button
            type="button"
            onClick={() => setShowTransit((v) => !v)}
            aria-pressed={showTransit}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showTransit
                ? isDarkBackground
                  ? 'bg-slate-800 text-white'
                  : 'bg-slate-200 text-slate-900'
                : inactiveBtnChrome
            }`}
          >
            <TrainFront className="h-3.5 w-3.5" />
            <span>Metro</span>
          </button>
          <button
            type="button"
            disabled={isExportingPng}
            onClick={() => void handleExportPng()}
            title="Export current map, active startups, and hub connections as a high-resolution PNG"
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
              isDarkBackground
                ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/45 hover:bg-emerald-500/35'
                : 'bg-emerald-600 text-white hover:bg-emerald-700'
            }`}
          >
            <Download className="h-3.5 w-3.5" />
            <span>{isExportingPng ? 'Exporting…' : 'Export PNG'}</span>
          </button>
          {liveLocation.coords && (
            <button
              type="button"
              onClick={onCenterLiveLocation}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isDarkBackground
                  ? 'text-teal-300 hover:bg-slate-800'
                  : 'text-teal-700 hover:bg-slate-100'
              }`}
              title="Center map on your live position"
            >
              <Crosshair className="h-3.5 w-3.5" />
              <span>My GPS</span>
            </button>
          )}
        </div>
      </div>

      {exportNotice && (
        <div
          className={`pointer-events-none absolute top-16 right-3 z-20 rounded-lg border px-3 py-2 text-xs font-medium shadow-lg backdrop-blur-md ${surfaceChrome}`}
        >
          {exportNotice}
        </div>
      )}

      {/* Bottom-left Radiating Dots, Area Triangles, Radar & Density Legend */}
      <div
        className={`pointer-events-none absolute bottom-4 left-3 z-10 hidden sm:flex flex-wrap items-center gap-3 rounded-lg backdrop-blur-md border px-3 py-1.5 text-xs shadow-md ${surfaceChrome}`}
      >
        <span className="inline-flex items-center gap-1.5">
          {(isDarkBackground ? DARK_DOT_PALETTE : LIGHT_DOT_PALETTE)
            .slice(0, 4)
            .map((dot, idx) =>
              chosenAreaHub ? (
                <svg
                  key={idx}
                  width="11"
                  height="11"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <polygon
                    points="12,3 22,20 2,20"
                    fill={dot.core}
                    stroke={isDarkBackground ? '#F8FAFC' : '#0F172A'}
                    strokeWidth="2"
                  />
                </svg>
              ) : (
                <span
                  key={idx}
                  className="h-2.5 w-2.5 rounded-full inline-block"
                  style={{
                    backgroundColor: dot.core,
                    boxShadow: `0 0 6px ${dot.core}`,
                  }}
                />
              )
            )}
          <span className="ml-1 font-medium">
            {chosenAreaHub
              ? `Hiring in ${chosenAreaHub.shortLabel}`
              : `Startups linked to ${activeHubs.length} hubs`}
          </span>
        </span>
        {showRadar && radarAvailable && (
          <>
            <span
              aria-hidden="true"
              className={isDarkBackground ? 'text-slate-600' : 'text-slate-300'}
            >
              |
            </span>
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-medium tabular-nums ${
                isDarkBackground ? 'text-teal-300' : 'text-teal-700'
              }`}
            >
              <Radar className="h-3 w-3" />
              <span>
                Radar: {radarTargets.length}{' '}
                {effectiveRadarDomains.length > 0 ? 'domain matches' : 'active'}
              </span>
            </span>
          </>
        )}
        {showHeatmap && heatmapAvailable && (
          <>
            <span
              aria-hidden="true"
              className={isDarkBackground ? 'text-slate-600' : 'text-slate-300'}
            >
              |
            </span>
            <span className="inline-flex items-center gap-1.5 text-[11px]">
              <span>Density:</span>
              <span
                className="h-2 w-14 rounded-full inline-block"
                style={{
                  background: isDarkBackground
                    ? 'linear-gradient(90deg, #22d3ee, #34d399, #facc15, #fb7185)'
                    : 'linear-gradient(90deg, #0d9488, #d97706, #ea580c, #e11d48)',
                }}
              />
            </span>
          </>
        )}
        <span
          aria-hidden="true"
          className={isDarkBackground ? 'text-slate-600' : 'text-slate-300'}
        >
          |
        </span>
        <span
          className={`tabular-nums font-mono text-[11px] font-semibold ${
            isDarkBackground ? 'text-emerald-300' : 'text-emerald-700'
          }`}
        >
          {startups.length} startups · {totalVisibleVacancies} vacancies
        </span>
      </div>
    </div>
  );
};
