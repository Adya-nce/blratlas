import {
  assignStartupToHub,
  buildConstellationEdges,
  buildHubRadialEdges,
} from '../data/bengaluruEcosystem';
import type {
  HubId,
  LatLngLiteral,
  MapStyleMode,
  StartupOpportunityProfile,
  StartupPlace,
} from '../types/startup';

interface ExportDotColor {
  core: string;
  ring: string;
  glow: string;
}

const EXPORT_DARK_PALETTE: ExportDotColor[] = [
  {core: '#22D3EE', ring: '#CFFAFE', glow: 'rgba(34, 211, 238, 0.45)'},
  {core: '#FACC15', ring: '#FEF9C3', glow: 'rgba(250, 204, 21, 0.45)'},
  {core: '#34D399', ring: '#D1FAE5', glow: 'rgba(52, 211, 153, 0.45)'},
  {core: '#FB7185', ring: '#FFE4E6', glow: 'rgba(251, 113, 133, 0.45)'},
  {core: '#C084FC', ring: '#F3E8FF', glow: 'rgba(192, 132, 252, 0.45)'},
  {core: '#FB923C', ring: '#FFEDD5', glow: 'rgba(251, 146, 60, 0.45)'},
  {core: '#F472B6', ring: '#FCE7F3', glow: 'rgba(244, 114, 182, 0.45)'},
];

const EXPORT_LIGHT_PALETTE: ExportDotColor[] = [
  {core: '#0284C7', ring: '#FFFFFF', glow: 'rgba(2, 132, 199, 0.35)'},
  {core: '#D97706', ring: '#FFFFFF', glow: 'rgba(217, 119, 6, 0.35)'},
  {core: '#059669', ring: '#FFFFFF', glow: 'rgba(5, 150, 105, 0.35)'},
  {core: '#E11D48', ring: '#FFFFFF', glow: 'rgba(225, 29, 72, 0.35)'},
  {core: '#7C3AED', ring: '#FFFFFF', glow: 'rgba(124, 58, 237, 0.35)'},
  {core: '#EA580C', ring: '#FFFFFF', glow: 'rgba(234, 88, 12, 0.35)'},
  {core: '#DB2777', ring: '#FFFFFF', glow: 'rgba(219, 39, 119, 0.35)'},
];

function getExportDotColor(
  id: string,
  index: number,
  isDarkBackground: boolean
): ExportDotColor {
  let hash = index;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  const palette = isDarkBackground ? EXPORT_DARK_PALETTE : EXPORT_LIGHT_PALETTE;
  return palette[hash % palette.length];
}

function projectWorld(lat: number, lng: number): {x: number; y: number} {
  const siny = Math.sin((lat * Math.PI) / 180);
  const clampedSiny = Math.min(Math.max(siny, -0.9999), 0.9999);
  return {
    x: 256 * (0.5 + lng / 360),
    y:
      256 *
      (0.5 - Math.log((1 + clampedSiny) / (1 - clampedSiny)) / (4 * Math.PI)),
  };
}

function latLngToCanvasPx(
  point: LatLngLiteral,
  center: LatLngLiteral,
  zoomInt: number,
  width: number,
  height: number,
  cssToCanvasScale: number
): {x: number; y: number} {
  const worldPoint = projectWorld(point.lat, point.lng);
  const worldCenter = projectWorld(center.lat, center.lng);
  const zoomScale = Math.pow(2, zoomInt) * cssToCanvasScale;
  return {
    x: width / 2 + (worldPoint.x - worldCenter.x) * zoomScale,
    y: height / 2 + (worldPoint.y - worldCenter.y) * zoomScale,
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load exported map image'));
    img.src = src;
  });
}

function drawFallbackCartographicBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  isDarkBackground: boolean
) {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  if (isDarkBackground) {
    bg.addColorStop(0, '#020617');
    bg.addColorStop(0.55, '#0b1324');
    bg.addColorStop(1, '#081b26');
  } else {
    bg.addColorStop(0, '#f8fafc');
    bg.addColorStop(0.55, '#f1f5f9');
    bg.addColorStop(1, '#e2e8f0');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = isDarkBackground
    ? 'rgba(148, 163, 184, 0.12)'
    : 'rgba(71, 85, 105, 0.12)';
  ctx.lineWidth = 1;
  const step = 80;
  for (let x = 0; x <= width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y <= height; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
}

export interface ExportMapPngOptions {
  center: LatLngLiteral;
  zoom: number;
  mapTypeId: MapStyleMode;
  mapTheme: 'dark' | 'light';
  isDarkBackground: boolean;
  activeHubId: HubId;
  startups: StartupPlace[];
  opportunitiesByPlaceId: Record<string, StartupOpportunityProfile>;
  radarMatchMap: Record<string, boolean>;
  savedIds: Record<string, boolean>;
  selectedStartupId: string | null;
  showConstellation: boolean;
  showHeatmap: boolean;
  showRadar: boolean;
}

export interface ExportMapPngResult {
  fileName: string;
  usedStaticBaseMap: boolean;
  width: number;
  height: number;
}

export async function exportMapViewToPng(
  options: ExportMapPngOptions
): Promise<ExportMapPngResult> {
  const {
    center,
    zoom,
    mapTypeId,
    mapTheme,
    isDarkBackground,
    activeHubId,
    startups,
    opportunitiesByPlaceId,
    radarMatchMap,
    savedIds,
    selectedStartupId,
    showConstellation,
    showHeatmap,
    showRadar,
  } = options;

  // Google Static Maps API uses integer zoom; match projection identically so vectors align 1:1.
  const zoomInt = Math.max(10, Math.min(18, Math.round(zoom || 12)));
  const STATIC_W = 640;
  const STATIC_H = 420;
  const EXPORT_W = 1920;
  const EXPORT_H = 1260;
  const CSS_TO_CANVAS_SCALE = EXPORT_W / STATIC_W; // 3x crisp high-resolution output

  const canvas = document.createElement('canvas');
  canvas.width = EXPORT_W;
  canvas.height = EXPORT_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable in this browser.');
  }

  let usedStaticBaseMap = false;
  let staticObjectUrl: string | null = null;
  try {
    const params = new URLSearchParams({
      lat: center.lat.toFixed(6),
      lng: center.lng.toFixed(6),
      zoom: String(zoomInt),
      maptype: mapTypeId,
      theme: mapTheme,
      width: String(STATIC_W),
      height: String(STATIC_H),
      scale: '2',
    });
    const res = await fetch(`/api/maps/static-export?${params.toString()}`);
    if (res.ok && res.headers.get('content-type')?.startsWith('image/')) {
      const blob = await res.blob();
      staticObjectUrl = URL.createObjectURL(blob);
      const baseImg = await loadImage(staticObjectUrl);
      ctx.drawImage(baseImg, 0, 0, EXPORT_W, EXPORT_H);
      usedStaticBaseMap = true;
    }
  } catch {
    // Graceful cartographic fallback handled below
  } finally {
    if (staticObjectUrl) {
      URL.revokeObjectURL(staticObjectUrl);
    }
  }

  if (!usedStaticBaseMap) {
    drawFallbackCartographicBackdrop(ctx, EXPORT_W, EXPORT_H, isDarkBackground);
  }

  // Subtle contrast vignette for star-map constellation readability
  if (isDarkBackground) {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.22)';
    ctx.fillRect(0, 0, EXPORT_W, EXPORT_H);
  }

  const project = (loc: LatLngLiteral) =>
    latLngToCanvasPx(
      loc,
      center,
      zoomInt,
      EXPORT_W,
      EXPORT_H,
      CSS_TO_CANVAS_SCALE
    );

  // 1. Density Heatmap Layer
  if (showHeatmap && startups.length > 0) {
    ctx.save();
    for (const s of startups) {
      const p = project(s.location);
      if (p.x < -160 || p.x > EXPORT_W + 160 || p.y < -160 || p.y > EXPORT_H + 160) {
        continue;
      }
      const profile = opportunitiesByPlaceId[s.id];
      const vacancies = profile
        ? profile.roles.reduce((acc, r) => acc + (r.slotsOpen || 1), 0)
        : 2;
      const radius = Math.min(180, 95 + vacancies * 10);
      const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
      if (isDarkBackground) {
        grad.addColorStop(0, 'rgba(250, 204, 21, 0.24)');
        grad.addColorStop(0.45, 'rgba(45, 212, 191, 0.14)');
        grad.addColorStop(1, 'rgba(45, 212, 191, 0)');
      } else {
        grad.addColorStop(0, 'rgba(234, 88, 12, 0.2)');
        grad.addColorStop(0.45, 'rgba(13, 148, 136, 0.12)');
        grad.addColorStop(1, 'rgba(13, 148, 136, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 2. Hub Connections & Inter-Startup Constellation Polylines
  const {edges: hubEdges, activeHubs} = buildHubRadialEdges(startups);
  if (showConstellation && startups.length > 0) {
    ctx.save();
    if (startups.length >= 2) {
      const clusterEdges = buildConstellationEdges(startups);
      ctx.lineWidth = 1.1;
      for (const edge of clusterEdges) {
        const isHighlighted =
          Boolean(selectedStartupId) &&
          (edge.fromId === selectedStartupId || edge.toId === selectedStartupId);
        const a = project(edge.from);
        const b = project(edge.to);
        ctx.strokeStyle = isHighlighted
          ? isDarkBackground
            ? 'rgba(254, 240, 138, 0.78)'
            : 'rgba(225, 29, 72, 0.72)'
          : isDarkBackground
            ? 'rgba(226, 232, 240, 0.26)'
            : 'rgba(71, 85, 105, 0.25)';
        ctx.lineWidth = isHighlighted ? 2.1 : 1.0;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }

    for (const spoke of hubEdges) {
      const isHighlighted =
        Boolean(selectedStartupId) && spoke.startupId === selectedStartupId;
      const a = project(spoke.hubCenter);
      const b = project(spoke.startupLocation);
      ctx.strokeStyle = isHighlighted
        ? isDarkBackground
          ? 'rgba(253, 224, 71, 0.95)'
          : 'rgba(225, 29, 72, 0.92)'
        : isDarkBackground
          ? 'rgba(125, 211, 252, 0.68)'
          : 'rgba(30, 41, 59, 0.58)';
      ctx.lineWidth = isHighlighted ? 2.8 : 1.5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3. Hub Center Beacons & Hub Labels
  if (showConstellation) {
    ctx.save();
    ctx.font = '600 18px Inter, system-ui, -apple-system, sans-serif';
    for (const {hub} of activeHubs) {
      const pt = project(hub.center);
      if (pt.x < -80 || pt.x > EXPORT_W + 80 || pt.y < -80 || pt.y > EXPORT_H + 80) {
        continue;
      }

      // Beacon glow
      ctx.fillStyle = isDarkBackground
        ? 'rgba(56, 189, 248, 0.28)'
        : 'rgba(15, 23, 42, 0.16)';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 16, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isDarkBackground ? '#FFFFFF' : '#0F172A';
      ctx.strokeStyle = isDarkBackground ? '#38BDF8' : '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const label = hub.shortLabel;
      const textWidth = ctx.measureText(label).width;
      const boxW = textWidth + 18;
      const boxH = 28;
      const boxX = pt.x - boxW / 2;
      const boxY = pt.y - 38;

      ctx.fillStyle =
        activeHubId === hub.id
          ? '#0D9488'
          : isDarkBackground
            ? 'rgba(2, 6, 23, 0.9)'
            : 'rgba(255, 255, 255, 0.94)';
      ctx.strokeStyle =
        activeHubId === hub.id
          ? '#99F6E4'
          : isDarkBackground
            ? 'rgba(103, 232, 249, 0.55)'
            : 'rgba(15, 23, 42, 0.4)';
      ctx.lineWidth = 1.5;
      drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle =
        activeHubId === hub.id
          ? '#FFFFFF'
          : isDarkBackground
            ? '#BAE6FD'
            : '#0F172A';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, boxX + 9, boxY + boxH / 2 + 0.5);
    }
    ctx.restore();
  }

  // 4. Active Startups + Labels (with simple collision avoidance)
  const placedBoxes: Array<{x1: number; y1: number; x2: number; y2: number}> = [];
  let totalVacancies = 0;
  let bookmarkedCount = 0;

  ctx.save();
  startups.forEach((startup, idx) => {
    const profile = opportunitiesByPlaceId[startup.id];
    const vacancies = profile
      ? profile.roles.reduce((acc, r) => acc + (r.slotsOpen || 1), 0)
      : 2;
    totalVacancies += vacancies;
    const isBookmarked = Boolean(savedIds[startup.id]);
    if (isBookmarked) bookmarkedCount += 1;

    const pt = project(startup.location);
    if (pt.x < 16 || pt.x > EXPORT_W - 16 || pt.y < 16 || pt.y > EXPORT_H - 46) {
      return;
    }

    const dotColor = getExportDotColor(startup.id, idx, isDarkBackground);
    const isSelected = startup.id === selectedStartupId;
    const isRadarMatch = showRadar && Boolean(radarMatchMap[startup.id]);
    const hub = assignStartupToHub(startup);
    const isTriangleMarker =
      activeHubId !== 'all' &&
      vacancies > 0 &&
      (hub.id === activeHubId || startups.length <= 24);

    if (isRadarMatch) {
      ctx.strokeStyle = isDarkBackground ? '#2DD4BF' : '#0D9488';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 20, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (isBookmarked) {
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 16, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Radiating halo
    ctx.fillStyle = dotColor.glow;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, isSelected ? 18 : 13, 0, Math.PI * 2);
    ctx.fill();

    if (isTriangleMarker) {
      const size = isSelected ? 16 : 12;
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y - size);
      ctx.lineTo(pt.x + size * 0.9, pt.y + size * 0.78);
      ctx.lineTo(pt.x - size * 0.9, pt.y + size * 0.78);
      ctx.closePath();
      ctx.fillStyle = dotColor.core;
      ctx.strokeStyle = isDarkBackground ? '#F8FAFC' : '#0F172A';
      ctx.lineWidth = 2.5;
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, isSelected ? 10 : 8, 0, Math.PI * 2);
      ctx.fillStyle = dotColor.core;
      ctx.strokeStyle = isDarkBackground ? dotColor.ring : '#0F172A';
      ctx.lineWidth = 2.6;
      ctx.fill();
      ctx.stroke();
    }

    // Label key/selected/bookmarked/first startups cleanly without overlapping
    const shouldTryLabel =
      isSelected || isBookmarked || startups.length <= 22 || idx % 2 === 0;
    if (shouldTryLabel && pt.y > 96) {
      ctx.font = '600 15px Inter, system-ui, -apple-system, sans-serif';
      const rawName =
        startup.displayName.length > 22
          ? `${startup.displayName.slice(0, 21)}…`
          : startup.displayName;
      const tag = isBookmarked ? `★ ${rawName}` : rawName;
      const w = ctx.measureText(tag).width + 14;
      const h = 23;
      const bx = Math.min(Math.max(18, pt.x + 14), EXPORT_W - w - 18);
      const by = Math.min(Math.max(92, pt.y - h / 2), EXPORT_H - 64);

      const overlaps = placedBoxes.some(
        (b) => !(bx + w + 6 < b.x1 || bx - 6 > b.x2 || by + h + 4 < b.y1 || by - 4 > b.y2)
      );
      if (!overlaps) {
        placedBoxes.push({x1: bx, y1: by, x2: bx + w, y2: by + h});
        ctx.fillStyle = isDarkBackground
          ? 'rgba(2, 6, 23, 0.84)'
          : 'rgba(255, 255, 255, 0.92)';
        ctx.strokeStyle = isBookmarked
          ? '#F59E0B'
          : isDarkBackground
            ? 'rgba(148, 163, 184, 0.45)'
            : 'rgba(15, 23, 42, 0.22)';
        ctx.lineWidth = 1.2;
        drawRoundedRect(ctx, bx, by, w, h, 5);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isBookmarked
          ? isDarkBackground
            ? '#FDE68A'
            : '#B45309'
          : isDarkBackground
            ? '#F8FAFC'
            : '#0F172A';
        ctx.textBaseline = 'middle';
        ctx.fillText(tag, bx + 7, by + h / 2 + 0.5);
      }
    }
  });
  ctx.restore();

  // 5. Top-left Shareable Summary Banner (leaves bottom Google attribution unobstructed)
  ctx.save();
  const timestamp = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const titleText = 'BlrAtlas · Bengaluru Startup Ecosystem Map';
  const statsText = `${startups.length} active startups · ${totalVacancies} open roles · ${activeHubs.length} hub connections${
    bookmarkedCount > 0 ? ` · ${bookmarkedCount} bookmarked` : ''
  } · ${timestamp}`;

  ctx.font = '700 22px Inter, system-ui, -apple-system, sans-serif';
  const titleW = ctx.measureText(titleText).width;
  ctx.font = '500 16px Inter, system-ui, -apple-system, sans-serif';
  const statsW = ctx.measureText(statsText).width;
  const cardW = Math.max(titleW, statsW) + 40;
  const cardH = 74;

  ctx.fillStyle = isDarkBackground
    ? 'rgba(2, 6, 23, 0.88)'
    : 'rgba(255, 255, 255, 0.94)';
  ctx.strokeStyle = isDarkBackground
    ? 'rgba(45, 212, 191, 0.45)'
    : 'rgba(15, 23, 42, 0.16)';
  ctx.lineWidth = 1.6;
  drawRoundedRect(ctx, 24, 20, cardW, cardH, 12);
  ctx.fill();
  ctx.stroke();

  ctx.font = '700 22px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillStyle = isDarkBackground ? '#FFFFFF' : '#0F172A';
  ctx.textBaseline = 'top';
  ctx.fillText(titleText, 44, 32);

  ctx.font = '500 16px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillStyle = isDarkBackground ? '#5EEAD4' : '#0F766E';
  ctx.fillText(statsText, 44, 62);
  ctx.restore();

  // Trigger high-res PNG file download
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Could not encode map canvas to PNG.'));
      },
      'image/png',
      1.0
    );
  });

  const fileName = `blratlas-bengaluru-map-${new Date()
    .toISOString()
    .slice(0, 10)}.png`;
  const downloadUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = downloadUrl;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1500);

  return {
    fileName,
    usedStaticBaseMap,
    width: EXPORT_W,
    height: EXPORT_H,
  };
}
