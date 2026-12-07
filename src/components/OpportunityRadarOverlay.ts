export interface RadarTargetPoint {
  lat: number;
  lng: number;
  label: string;
  vacancies: number;
}

/**
 * Visual Opportunity Radar Canvas OverlayView for Google Maps JS API.
 * Draws concentric range rings, a sweeping radar sector beam around the active
 * focus area, and synchronized pulsing reticles over domain-matched hiring startups.
 */
export function createOpportunityRadarOverlay(
  map: google.maps.Map
): {
  update: (
    targets: RadarTargetPoint[],
    focusCenter: google.maps.LatLngLiteral,
    visible: boolean,
    isDarkBackground: boolean
  ) => void;
  destroy: () => void;
} {
  let currentTargets: RadarTargetPoint[] = [];
  let currentFocus: google.maps.LatLngLiteral = {lat: 12.9716, lng: 77.5946};
  let isVisible = false;
  let darkMode = true;
  let canvas: HTMLCanvasElement | null = null;
  let rafId: number | null = null;
  let phaseAngle = 0;

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  class RadarCanvasOverlay extends google.maps.OverlayView {
    onAdd(): void {
      canvas = document.createElement('canvas');
      canvas.style.position = 'absolute';
      canvas.style.pointerEvents = 'none';
      const panes = this.getPanes();
      panes?.overlayLayer.appendChild(canvas);
    }

    draw(): void {
      if (!canvas) return;
      if (!isVisible || currentTargets.length === 0) {
        canvas.style.display = 'none';
        return;
      }

      const projection = this.getProjection();
      const mapDiv = map.getDiv();
      if (!projection || !mapDiv) return;

      const width = mapDiv.offsetWidth;
      const height = mapDiv.offsetHeight;
      if (width <= 0 || height <= 0) return;

      const bounds = map.getBounds();
      if (!bounds) return;

      const ne = projection.fromLatLngToDivPixel(bounds.getNorthEast());
      const sw = projection.fromLatLngToDivPixel(bounds.getSouthWest());
      if (!ne || !sw) return;

      const left = Math.min(sw.x, ne.x);
      const top = Math.min(ne.y, sw.y);
      const spanW = Math.max(1, Math.round(Math.abs(ne.x - sw.x)));
      const spanH = Math.max(1, Math.round(Math.abs(sw.y - ne.y)));

      canvas.style.display = 'block';
      canvas.style.left = `${left}px`;
      canvas.style.top = `${top}px`;
      canvas.style.width = `${spanW}px`;
      canvas.style.height = `${spanH}px`;

      if (canvas.width !== spanW) canvas.width = spanW;
      if (canvas.height !== spanH) canvas.height = spanH;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, spanW, spanH);

      const primaryStroke = darkMode
        ? 'rgba(45, 212, 191, 0.34)'
        : 'rgba(13, 148, 136, 0.36)';
      const secondaryStroke = darkMode
        ? 'rgba(52, 211, 153, 0.18)'
        : 'rgba(5, 150, 105, 0.22)';
      const sweepRgb = darkMode ? '45, 212, 191' : '13, 148, 136';

      // 1. Radar concentric rings & subtle rotating sweep beam centered on focus
      const focusPx = projection.fromLatLngToDivPixel(
        new google.maps.LatLng(currentFocus.lat, currentFocus.lng)
      );
      if (focusPx) {
        const cx = focusPx.x - left;
        const cy = focusPx.y - top;
        const maxRadarRadius = Math.min(spanW, spanH) * 0.42;

        ctx.save();
        ctx.setLineDash([5, 6]);
        ctx.lineWidth = 1;
        ctx.strokeStyle = secondaryStroke;

        for (const factor of [0.35, 0.68, 1.0]) {
          const r = maxRadarRadius * factor;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Crosshair axes
        ctx.beginPath();
        ctx.moveTo(cx - maxRadarRadius, cy);
        ctx.lineTo(cx + maxRadarRadius, cy);
        ctx.moveTo(cx, cy - maxRadarRadius);
        ctx.lineTo(cx, cy + maxRadarRadius);
        ctx.stroke();
        ctx.restore();

        // Subtle sweeping radar sector beam
        if (!prefersReducedMotion) {
          ctx.save();
          const sweepSpan = Math.PI / 4.5;
          const startAngle = phaseAngle;
          const endAngle = startAngle + sweepSpan;

          const grad = ctx.createRadialGradient(
            cx,
            cy,
            0,
            cx,
            cy,
            maxRadarRadius
          );
          grad.addColorStop(0, `rgba(${sweepRgb}, 0.18)`);
          grad.addColorStop(0.6, `rgba(${sweepRgb}, 0.08)`);
          grad.addColorStop(1, `rgba(${sweepRgb}, 0.0)`);

          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, maxRadarRadius, startAngle, endAngle);
          ctx.closePath();
          ctx.fill();

          // Leading edge ray
          ctx.strokeStyle = primaryStroke;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(
            cx + Math.cos(endAngle) * maxRadarRadius,
            cy + Math.sin(endAngle) * maxRadarRadius
          );
          ctx.stroke();
          ctx.restore();
        }
      }

      // 2. Pulsing target radar waves over each domain-matched startup
      const pulseT = prefersReducedMotion
        ? 0.45
        : ((phaseAngle / (Math.PI * 2)) * 1.4) % 1;

      for (const target of currentTargets) {
        const px = projection.fromLatLngToDivPixel(
          new google.maps.LatLng(target.lat, target.lng)
        );
        if (!px) continue;

        const tx = px.x - left;
        const ty = px.y - top;
        if (tx < -48 || ty < -48 || tx > spanW + 48 || ty > spanH + 48) {
          continue;
        }

        const r1 = 14 + pulseT * 24;
        const alpha1 = Math.max(0.06, (1 - pulseT) * (darkMode ? 0.65 : 0.55));
        ctx.strokeStyle = `rgba(${sweepRgb}, ${alpha1.toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(tx, ty, r1, 0, Math.PI * 2);
        ctx.stroke();

        const pulse2 = (pulseT + 0.5) % 1;
        const r2 = 14 + pulse2 * 24;
        const alpha2 = Math.max(0.04, (1 - pulse2) * (darkMode ? 0.42 : 0.36));
        ctx.strokeStyle = `rgba(${sweepRgb}, ${alpha2.toFixed(3)})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(tx, ty, r2, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    onRemove(): void {
      if (canvas && canvas.parentElement) {
        canvas.parentElement.removeChild(canvas);
      }
      canvas = null;
    }
  }

  const overlay = new RadarCanvasOverlay();
  overlay.setMap(map);

  const boundsListener = map.addListener('bounds_changed', () => {
    if (isVisible) overlay.draw();
  });

  let lastFrameTs = 0;
  const step = (ts: number) => {
    if (!isVisible || currentTargets.length === 0 || prefersReducedMotion) {
      rafId = null;
      return;
    }
    if (ts - lastFrameTs >= 40) {
      lastFrameTs = ts;
      phaseAngle = (phaseAngle + 0.045) % (Math.PI * 2);
      overlay.draw();
    }
    rafId = window.requestAnimationFrame(step);
  };

  const ensureLoop = () => {
    if (
      isVisible &&
      currentTargets.length > 0 &&
      !prefersReducedMotion &&
      rafId === null
    ) {
      rafId = window.requestAnimationFrame(step);
    } else if ((!isVisible || currentTargets.length === 0) && rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  };

  return {
    update(
      targets: RadarTargetPoint[],
      focusCenter: google.maps.LatLngLiteral,
      visible: boolean,
      isDarkBackground: boolean
    ) {
      currentTargets = targets;
      currentFocus = focusCenter;
      isVisible = visible;
      darkMode = isDarkBackground;
      overlay.draw();
      ensureLoop();
    },
    destroy() {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      google.maps.event.removeListener(boundsListener);
      overlay.setMap(null);
    },
  };
}
