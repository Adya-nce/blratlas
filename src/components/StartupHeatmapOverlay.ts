export interface HeatmapPoint {
  lat: number;
  lng: number;
  weight: number;
}

function buildGradientLut(isDark: boolean): Uint8ClampedArray {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 1;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new Uint8ClampedArray(256 * 4);

  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  if (isDark) {
    grad.addColorStop(0.0, 'rgba(34, 211, 238, 0)');
    grad.addColorStop(0.25, 'rgba(34, 211, 238, 0.45)');
    grad.addColorStop(0.5, 'rgba(52, 211, 153, 0.72)');
    grad.addColorStop(0.75, 'rgba(250, 204, 21, 0.88)');
    grad.addColorStop(1.0, 'rgba(251, 113, 133, 0.96)');
  } else {
    grad.addColorStop(0.0, 'rgba(13, 148, 136, 0)');
    grad.addColorStop(0.25, 'rgba(13, 148, 136, 0.42)');
    grad.addColorStop(0.55, 'rgba(217, 119, 6, 0.72)');
    grad.addColorStop(0.8, 'rgba(234, 88, 12, 0.86)');
    grad.addColorStop(1.0, 'rgba(225, 29, 72, 0.94)');
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 1);
  return ctx.getImageData(0, 0, 256, 1).data;
}

/**
 * Custom Canvas OverlayView density heatmap for Google Maps JS API.
 * Renders smoothly across all Maps JS API versions (including v3.65+ where legacy
 * google.maps.visualization.HeatmapLayer was retired) and dynamically weights by vacancies.
 */
export function createStartupHeatmapOverlay(
  map: google.maps.Map
): {
  update: (
    points: HeatmapPoint[],
    visible: boolean,
    isDarkBackground: boolean
  ) => void;
  destroy: () => void;
} {
  let currentPoints: HeatmapPoint[] = [];
  let isVisible = false;
  let darkMode = true;
  let canvas: HTMLCanvasElement | null = null;
  let lut = buildGradientLut(true);

  class ThermalCanvasOverlay extends google.maps.OverlayView {
    onAdd(): void {
      canvas = document.createElement('canvas');
      canvas.style.position = 'absolute';
      canvas.style.pointerEvents = 'none';
      const panes = this.getPanes();
      panes?.overlayLayer.appendChild(canvas);
    }

    draw(): void {
      if (!canvas) return;
      if (!isVisible || currentPoints.length === 0) {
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

      // Render at half-res for crisp Gaussian smoothness and fast 60fps pans
      const scale = 0.5;
      const cw = Math.max(1, Math.round(spanW * scale));
      const ch = Math.max(1, Math.round(spanH * scale));
      if (canvas.width !== cw) canvas.width = cw;
      if (canvas.height !== ch) canvas.height = ch;

      const ctx = canvas.getContext('2d', {willReadFrequently: true});
      if (!ctx) return;

      ctx.clearRect(0, 0, cw, ch);

      const zoom = map.getZoom() ?? 12;
      const baseRadius = Math.max(22, Math.min(72, (zoom - 8) * 10)) * scale;

      const maxWeight = currentPoints.reduce(
        (m, p) => Math.max(m, p.weight),
        1
      );

      for (const pt of currentPoints) {
        const px = projection.fromLatLngToDivPixel(
          new google.maps.LatLng(pt.lat, pt.lng)
        );
        if (!px) continue;

        const x = (px.x - left) * scale;
        const y = (px.y - top) * scale;

        if (
          x < -baseRadius ||
          y < -baseRadius ||
          x > cw + baseRadius ||
          y > ch + baseRadius
        ) {
          continue;
        }

        const intensity = Math.min(0.85, 0.28 + (pt.weight / maxWeight) * 0.45);
        const radial = ctx.createRadialGradient(x, y, 0, x, y, baseRadius);
        radial.addColorStop(0, `rgba(0, 0, 0, ${intensity})`);
        radial.addColorStop(0.55, `rgba(0, 0, 0, ${intensity * 0.42})`);
        radial.addColorStop(1, 'rgba(0, 0, 0, 0)');

        ctx.fillStyle = radial;
        ctx.beginPath();
        ctx.arc(x, y, baseRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      const img = ctx.getImageData(0, 0, cw, ch);
      const data = img.data;
      for (let i = 0; i < data.length; i += 4) {
        const alpha = data[i + 3];
        if (alpha === 0) continue;
        const lutIdx = alpha * 4;
        data[i] = lut[lutIdx];
        data[i + 1] = lut[lutIdx + 1];
        data[i + 2] = lut[lutIdx + 2];
        data[i + 3] = Math.min(205, Math.round(lut[lutIdx + 3] * 0.78));
      }
      ctx.putImageData(img, 0, 0);
    }

    onRemove(): void {
      if (canvas && canvas.parentElement) {
        canvas.parentElement.removeChild(canvas);
      }
      canvas = null;
    }
  }

  const overlay = new ThermalCanvasOverlay();
  overlay.setMap(map);

  const boundsListener = map.addListener('bounds_changed', () => {
    if (isVisible) overlay.draw();
  });

  return {
    update(
      points: HeatmapPoint[],
      visible: boolean,
      isDarkBackground: boolean
    ) {
      currentPoints = points;
      isVisible = visible;
      if (darkMode !== isDarkBackground) {
        darkMode = isDarkBackground;
        lut = buildGradientLut(isDarkBackground);
      }
      overlay.draw();
    },
    destroy() {
      google.maps.event.removeListener(boundsListener);
      overlay.setMap(null);
    },
  };
}
