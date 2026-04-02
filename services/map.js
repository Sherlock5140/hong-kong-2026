import { CATEGORY_CONFIG, MAP_DEFAULTS } from '../scripts/config.js';
import { escapeHtml } from '../scripts/utils.js';

export const getCleanMapQuery = (rawLocation) => {
  if (!rawLocation) return '';
  let temp = rawLocation;
  if (temp.includes('➔')) temp = temp.split('➔').pop().trim();
  temp = temp.replace(/^(交通|Transport|午餐|Lunch|晚餐|Dinner|午茶|Tea|住宿|Hotel)[：:]\s*/i, '');
  temp = temp.replace(/\s*\((計程車|Taxi|地鐵|Subway|公車|Bus|步行|Walk|機台|Kiosk|外帶|Takeout|Take-out|25分鐘|.*分鐘).*?\)/gi, '');
  temp = temp.replace(/[【】]/g, ' ');
  return temp.trim();
};

export const openExternalMap = (query) => {
  const clean = getCleanMapQuery(query);
  const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(clean)}`;
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (isStandalone) {
    window.location.href = url;
    return;
  }
  window.open(url, '_blank', 'noopener');
};

const isAirportEvent = (event) => {
  const text = `${event?.location || ''} ${event?.note || ''}`;
  return /香港機場|香港國際機場|HKG|Airport|機場/i.test(text);
};

export function createMapService({
  mapId = 'map',
  defaults = MAP_DEFAULTS,
  categoryConfig = CATEGORY_CONFIG,
  onMarkerClick = () => {},
  onMapError = () => {},
} = {}) {
  let map = null;
  let markersMap = new Map();
  let resizeObserver = null;
  let resizeRaf = 0;
  let retryCount = 0;
  let tileErrorTimestamps = [];

  const getBoundsMarkers = (events) => {
    const preferredEventIds = events.filter((event) => event.coords && !isAirportEvent(event)).map((event) => event.id);
    const fallbackEventIds = events.filter((event) => event.coords).map((event) => event.id);
    const targetIds = preferredEventIds.length > 0 ? preferredEventIds : fallbackEventIds;
    return targetIds.map((id) => markersMap.get(id)).filter(Boolean);
  };

  const fitBounds = (events) => {
    const targetMarkers = getBoundsMarkers(events);
    if (targetMarkers.length === 0 || !map) return;
    const group = L.featureGroup(targetMarkers);
    const isMobile = window.innerWidth < 768;
    const paddingBottom = isMobile ? 20 : 50;
    map.fitBounds(group.getBounds(), {
      paddingTopLeft: [50, 50],
      paddingBottomRight: [50, paddingBottom],
      maxZoom: defaults.maxBoundsZoom,
      animate: true,
    });
  };

  const clearMarkers = () => {
    markersMap.forEach((marker) => {
      marker.off('click');
      map.removeLayer(marker);
    });
    markersMap.clear();
  };

  return {
    init(renderEvents = []) {
      if (typeof L === 'undefined') {
        if (retryCount < 20) {
          retryCount += 1;
          window.setTimeout(() => this.init(renderEvents), 500);
        } else {
          onMapError(true);
        }
        return;
      }
      if (map) return;
      const mapDiv = document.getElementById(mapId);
      if (!mapDiv) {
        window.setTimeout(() => this.init(renderEvents), 300);
        return;
      }

      try {
        map = L.map(mapId, { zoomControl: false, zoomAnimation: true, fadeAnimation: true }).setView(
          defaults.center,
          defaults.zoom
        );
        const tileLayer = L.tileLayer(defaults.tileUrl, {
          attribution: defaults.attribution,
          maxZoom: defaults.maxZoom,
          subdomains: defaults.subdomains,
        }).addTo(map);

        tileLayer.on('tileerror', () => {
          const now = Date.now();
          tileErrorTimestamps = tileErrorTimestamps.filter((timestamp) => now - timestamp < 15000);
          tileErrorTimestamps.push(now);
          if (tileErrorTimestamps.length >= 20) onMapError(true);
        });
        tileLayer.on('load', () => {
          tileErrorTimestamps = [];
        });

        this.render(renderEvents);

        resizeObserver = new ResizeObserver(() => {
          if (resizeRaf) cancelAnimationFrame(resizeRaf);
          resizeRaf = requestAnimationFrame(() => {
            if (map) map.invalidateSize();
          });
        });
        resizeObserver.observe(mapDiv);
      } catch (error) {
        console.error('Map init error:', error);
        onMapError(true);
      }
    },
    render(events = []) {
      if (!map) return;
      clearMarkers();
      events.forEach((event) => {
        if (!event.coords) return;
        const config = categoryConfig[event.category] || categoryConfig.default;
        const iconHtml = `<div class="custom-marker-pin" style="background-color: ${config.markerColor};"><div class="marker-icon-inner"></div></div>`;
        const icon = L.divIcon({
          className: 'custom-marker',
          html: iconHtml,
          iconSize: [32, 32],
          iconAnchor: [16, 32],
          popupAnchor: [0, -36],
        });
        const marker = L.marker(event.coords, { icon }).addTo(map);
        marker.bindPopup(
          `
            <div class="font-sans p-1 min-w-[120px]">
                <div class="text-[9px] uppercase font-bold text-gray-400 mb-1 tracking-widest">${escapeHtml(event.category)}</div>
                <div class="font-bold text-sm leading-tight text-[#2F2F2D]">${escapeHtml(event.location)}</div>
            </div>
          `,
          { closeButton: false, className: 'rounded-xl shadow-lg border-none', offset: [0, -5] }
        );
        marker.on('click', () => onMarkerClick(event.id));
        markersMap.set(event.id, marker);
      });
      fitBounds(events);
    },
    focus(event) {
      if (!map || !event?.coords) return;
      markersMap.forEach((marker, markerId) => {
        const icon = marker.getElement();
        if (!icon) return;
        if (markerId === event.id) {
          icon.classList.add('active');
          marker.openPopup();
        } else {
          icon.classList.remove('active');
          marker.closePopup();
        }
      });
      map.flyTo(event.coords, defaults.focusZoom, { animate: true, duration: 1.2, easeLinearity: 0.25 });
    },
    reset(events = []) {
      if (!map) return;
      if (markersMap.size > 0) fitBounds(events);
      else map.flyTo(defaults.center, defaults.zoom, { animate: true, duration: 1 });
      markersMap.forEach((marker) => {
        const icon = marker.getElement();
        if (icon) icon.classList.remove('active');
        marker.closePopup();
      });
    },
    retry(events = []) {
      onMapError(false);
      retryCount = 0;
      if (map) {
        map.remove();
        map = null;
        markersMap.clear();
      }
      this.init(events);
    },
    destroy() {
      if (map) {
        map.remove();
        map = null;
      }
      if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver = null;
      }
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      markersMap.clear();
    },
  };
}
