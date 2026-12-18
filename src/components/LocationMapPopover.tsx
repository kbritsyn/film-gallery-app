import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ExternalLink, MapPin, X } from 'lucide-react';

interface LocationMapPopoverProps {
  latitude: number;
  longitude: number;
  label?: string;
  onClose: () => void;
}

function formatCoords(lat: number, lon: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lonDir = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}° ${latDir}, ${Math.abs(lon).toFixed(4)}° ${lonDir}`;
}

function createPinIcon(): L.DivIcon {
  return L.divIcon({
    className: 'film-map-pin-wrapper',
    html: `
      <div style="
        width: 18px;
        height: 18px;
        border-radius: 9999px;
        background: #f59e0b;
        border: 2.5px solid #0a0a09;
        box-shadow: 0 0 0 4px rgba(245, 158, 11, 0.28), 0 2px 8px rgba(0, 0, 0, 0.6);
      "></div>
    `,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

export function LocationMapPopover({
  latitude,
  longitude,
  label,
  onClose,
}: LocationMapPopoverProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  // Initialize Leaflet map once on mount
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [latitude, longitude],
      zoom: 15,
      zoomControl: true,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      subdomains: 'abcd',
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap &copy; CARTO',
    }).addTo(map);

    const marker = L.marker([latitude, longitude], {
      icon: createPinIcon(),
    }).addTo(map);

    mapRef.current = map;
    markerRef.current = marker;

    // Ensure proper tile layout after popover paints
    const raf = requestAnimationFrame(() => map.invalidateSize());

    return () => {
      cancelAnimationFrame(raf);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Smoothly update center & pin when stepping between photos
  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;
    marker.setLatLng([latitude, longitude]);
    map.setView([latitude, longitude], map.getZoom(), { animate: true });
  }, [latitude, longitude]);

  const googleMapsUrl = `https://www.google.com/maps?q=${latitude.toFixed(6)},${longitude.toFixed(6)}`;

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="absolute bottom-4 right-4 z-30 w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-xl border border-white/15 bg-[#141412]/95 shadow-2xl backdrop-blur-md"
    >
      {/* Popover Header */}
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span className="truncate text-xs font-medium text-white/90">
            {label ?? 'Shooting Location'}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close map"
          title="Close map (M)"
          className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-white/60 transition-colors hover:bg-white/10 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Interactive Leaflet Map */}
      <div ref={containerRef} className="film-leaflet-dark h-56 w-full bg-[#1a1a18]" />

      {/* Coordinates & External Link Footer */}
      <div className="flex items-center justify-between gap-2 border-t border-white/10 px-3.5 py-2">
        <span className="font-mono-tech text-[11px] text-white/60">
          {formatCoords(latitude, longitude)}
        </span>
        <a
          href={googleMapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-300/90 transition-colors hover:text-amber-200"
        >
          <span>Google Maps</span>
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
}
