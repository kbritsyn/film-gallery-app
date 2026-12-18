import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Clock,
  Info,
  Loader2,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Minimize2,
  X,
} from 'lucide-react';
import type { LocationEntry, Photo } from '../types/gallery';
import {
  formatDateTime,
  formatFileSize,
  formatFrameNumber,
  formatRollNumber,
  getFilmAccentClasses,
  getFullResUrl,
  getThumbUrl,
} from '../lib/gallery';
const LocationMapPopover = lazy(() =>
  import('./LocationMapPopover').then((m) => ({ default: m.LocationMapPopover })),
);

interface LightboxProps {
  photo: Photo;
  location: LocationEntry | undefined;
  isDuplicate: boolean;
  currentIndex: number;
  totalCount: number;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
}

export function Lightbox({
  photo,
  location,
  isDuplicate,
  currentIndex,
  totalCount,
  onClose,
  onPrev,
  onNext,
}: LightboxProps) {
  const [zoomed, setZoomed] = useState(false);
  const [showMeta, setShowMeta] = useState(true);
  const [showMap, setShowMap] = useState(false);
  const [fullResLoaded, setFullResLoaded] = useState(false);
  const [fullResError, setFullResError] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const hasCoords =
    photo.metadata.latitude != null && photo.metadata.longitude != null;

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const fitImgRef = useRef<HTMLImageElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
    moved: boolean;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    scrollLeft: 0,
    scrollTop: 0,
    moved: false,
  });

  // Pending focal ratio (0..1) when zooming in via click
  const pendingFocusRef = useRef<{ rx: number; ry: number } | null>(null);

  const fullResUrl = getFullResUrl(photo);
  const thumbUrl = getThumbUrl(photo);
  const accent = getFilmAccentClasses(photo.filmStock.accent);

  // Reset zoom & load state when switching photos
  useEffect(() => {
    setZoomed(false);
    setFullResLoaded(false);
    setFullResError(false);
    pendingFocusRef.current = null;
  }, [photo.id]);

  // Lock background scroll while open
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Center scroll position onto clicked spot (or image center) when entering 1:1 zoom
  useEffect(() => {
    if (!zoomed) return;
    const container = scrollContainerRef.current;
    if (!container) return;

    const focus = pendingFocusRef.current ?? { rx: 0.5, ry: 0.5 };
    pendingFocusRef.current = null;

    requestAnimationFrame(() => {
      const targetX = photo.width * focus.rx - container.clientWidth / 2;
      const targetY = photo.height * focus.ry - container.clientHeight / 2;
      container.scrollLeft = Math.max(0, targetX);
      container.scrollTop = Math.max(0, targetY);
    });
  }, [zoomed, photo.width, photo.height]);

  const toggleZoom = useCallback(() => {
    setZoomed((z) => !z);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onNext();
      } else if (e.key === 'z' || e.key === 'Z') {
        e.preventDefault();
        toggleZoom();
      } else if (e.key === 'i' || e.key === 'I') {
        e.preventDefault();
        setShowMeta((s) => !s);
      } else if ((e.key === 'm' || e.key === 'M') && hasCoords) {
        e.preventDefault();
        setShowMap((s) => !s);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, onPrev, onNext, toggleZoom, hasCoords]);

  const handleFitImageClick = (e: React.MouseEvent<HTMLImageElement>) => {
    const img = fitImgRef.current;
    if (img) {
      const rect = img.getBoundingClientRect();
      const rx = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      const ry = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
      pendingFocusRef.current = { rx, ry };
    }
    setZoomed(true);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!zoomed || e.button !== 0) return;
    const container = scrollContainerRef.current;
    if (!container) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: container.scrollLeft,
      scrollTop: container.scrollTop,
      moved: false,
    };
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active) return;
    const container = scrollContainerRef.current;
    if (!container) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      drag.moved = true;
    }
    container.scrollLeft = drag.scrollLeft - dx;
    container.scrollTop = drag.scrollTop - dy;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active) return;
    drag.active = false;
    setIsDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    // Simple click without dragging exits 1:1 zoom
    if (!drag.moved) {
      setZoomed(false);
    }
  };

  const exposureParts = [
    photo.metadata.shutterSpeed,
    photo.metadata.aperture,
    photo.metadata.focalLength,
    photo.metadata.iso ? `ISO ${photo.metadata.iso}` : null,
  ].filter(Boolean);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Photo Roll ${formatRollNumber(photo.rollNumber)} Frame ${formatFrameNumber(
        photo.frameNumber,
      )}`}
      className="fixed inset-0 z-50 flex flex-col bg-[#0a0a09]/96 text-[#f2efe9] backdrop-blur-sm select-none"
    >
      {/* Top Bar */}
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="font-mono-tech text-xs font-medium text-white/90">
            Roll {formatRollNumber(photo.rollNumber)} · #{formatFrameNumber(photo.frameNumber)}
          </span>
          <span
            className={`font-mono-tech hidden items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-medium sm:inline-flex ${accent.badge}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${accent.dot}`} />
            {photo.filmStock.name}
          </span>
          {isDuplicate && (
            <span className="font-mono-tech rounded-full border border-amber-400/35 bg-amber-400/10 px-2 py-0.5 text-[10px] font-medium text-amber-300">
              Duplicate
            </span>
          )}
          <span className="font-mono-tech text-[11px] text-white/45">
            {currentIndex + 1} / {totalCount}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Full-res loading status */}
          {!fullResLoaded && !fullResError && (
            <span className="font-mono-tech mr-1 inline-flex items-center gap-1.5 rounded-md bg-white/8 px-2.5 py-1 text-[11px] text-white/70">
              <Loader2 className="h-3 w-3 animate-spin" />
              <span className="hidden sm:inline">
                Full-res ({formatFileSize(photo.fileSizeBytes)})
              </span>
            </span>
          )}

          {/* 1:1 Zoom Toggle */}
          <button
            type="button"
            onClick={toggleZoom}
            title="Toggle 1:1 native pixel zoom (Z)"
            className={`font-mono-tech inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
              zoomed
                ? 'border-amber-400/50 bg-amber-400/15 text-amber-200'
                : 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10 hover:text-white'
            }`}
          >
            {zoomed ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            <span>{zoomed ? 'Fit' : '1:1'}</span>
          </button>

          {/* On-demand Location Map Toggle */}
          {hasCoords && (
            <button
              type="button"
              onClick={() => setShowMap((s) => !s)}
              title="Toggle shooting location map (M)"
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-xs transition-colors ${
                showMap
                  ? 'border-amber-400/50 bg-amber-400/15 text-amber-200'
                  : 'border-white/15 bg-white/5 text-white/75 hover:bg-white/10 hover:text-white'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Map</span>
            </button>
          )}

          {/* Toggle EXIF Bar */}
          <button
            type="button"
            onClick={() => setShowMeta((s) => !s)}
            title="Toggle shooting metadata (I)"
            className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border transition-colors ${
              showMeta
                ? 'border-white/25 bg-white/12 text-white'
                : 'border-white/15 bg-white/5 text-white/70 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Info className="h-4 w-4" />
          </button>

          {/* Close */}
          <button
            type="button"
            onClick={onClose}
            title="Close (Esc)"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-white/15 bg-white/5 text-white/80 transition-colors hover:bg-white/15 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main Image Stage */}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {/* Prev / Next Navigation Buttons */}
        {!zoomed && (
          <>
            <button
              type="button"
              onClick={onPrev}
              aria-label="Previous photo"
              title="Previous (←)"
              className="absolute left-3 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/12 bg-black/50 text-white/85 backdrop-blur-xs transition hover:bg-black/80 hover:text-white sm:left-5"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={onNext}
              aria-label="Next photo"
              title="Next (→)"
              className="absolute right-3 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/12 bg-black/50 text-white/85 backdrop-blur-xs transition hover:bg-black/80 hover:text-white sm:right-5"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}

        {zoomed ? (
          /* 1:1 Native Pixel Pan Canvas */
          <div
            ref={scrollContainerRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={`h-full w-full overflow-auto ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            <div
              style={{
                width: `${photo.width}px`,
                height: `${photo.height}px`,
              }}
              className="relative mx-auto"
            >
              <img
                src={fullResError ? thumbUrl : fullResUrl}
                alt={`Full resolution frame ${photo.id}`}
                width={photo.width}
                height={photo.height}
                draggable={false}
                onLoad={() => setFullResLoaded(true)}
                onError={() => setFullResError(true)}
                style={{
                  width: `${photo.width}px`,
                  height: `${photo.height}px`,
                  maxWidth: 'none',
                  maxHeight: 'none',
                }}
                className="block"
              />
            </div>
          </div>
        ) : (
          /* Fit-to-screen Canvas */
          <div className="flex h-full w-full items-center justify-center p-4 sm:p-8">
            <div className="relative flex h-full w-full items-center justify-center">
              {/* Instant thumbnail backing until full-res finishes */}
              {!fullResLoaded && (
                <img
                  src={thumbUrl}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none max-h-full max-w-full object-contain opacity-90"
                />
              )}
              <img
                ref={fitImgRef}
                src={fullResError ? thumbUrl : fullResUrl}
                alt={`Roll ${formatRollNumber(photo.rollNumber)} frame ${formatFrameNumber(
                  photo.frameNumber,
                )}`}
                onClick={handleFitImageClick}
                onLoad={() => setFullResLoaded(true)}
                onError={() => setFullResError(true)}
                draggable={false}
                title="Click to inspect at 1:1 native resolution"
                className={`max-h-full max-w-full cursor-zoom-in object-contain shadow-2xl transition-opacity duration-200 ${
                  fullResLoaded ? 'relative opacity-100' : 'absolute opacity-0'
                }`}
              />
            </div>
          </div>
        )}

        {/* Zoom hint pill when in 1:1 mode */}
        {zoomed && (
          <div className="font-mono-tech pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full border border-white/15 bg-black/75 px-3 py-1 text-[11px] text-white/80 backdrop-blur-xs">
            1:1 Native · {photo.width} × {photo.height}px · Drag to pan, click or press Z to fit
          </div>
        )}

        {/* On-demand Location Map Popover (lazy-loaded) */}
        {showMap && hasCoords && (
          <Suspense fallback={null}>
            <LocationMapPopover
              latitude={photo.metadata.latitude!}
              longitude={photo.metadata.longitude!}
              label={location?.label}
              onClose={() => setShowMap(false)}
            />
          </Suspense>
        )}
      </div>

      {/* Bottom Shooting Metadata Bar */}
      {showMeta && (
        <div className="shrink-0 border-t border-white/10 bg-[#121210]/95 px-4 py-3 sm:px-6">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs">
            {/* Primary Exposure & Gear */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
              {/* Exposure Telemetry */}
              {exposureParts.length > 0 && (
                <div className="font-mono-tech flex items-center gap-2 font-medium text-white">
                  {exposureParts.map((part, idx) => (
                    <span key={idx} className="inline-flex items-center gap-2">
                      {idx > 0 && <span className="text-white/25">·</span>}
                      <span>{part}</span>
                    </span>
                  ))}
                </div>
              )}

              {/* Camera & Lens */}
              <div className="flex items-center gap-1.5 text-white/75">
                <Camera className="h-3.5 w-3.5 text-white/45" />
                <span>
                  {[photo.metadata.camera, photo.metadata.lens].filter(Boolean).join(' · ')}
                </span>
              </div>

              {/* Film Stock (visible on mobile where top badge hides) */}
              <span
                className={`font-mono-tech inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-medium sm:hidden ${accent.badge}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${accent.dot}`} />
                {photo.filmStock.name}
              </span>
            </div>

            {/* Secondary Context: Time, Location, Resolution */}
            <div className="font-mono-tech flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-white/55">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3 w-3 text-white/40" />
                {formatDateTime(photo.metadata.dateTimeOriginal)}
              </span>

              {location && (
                <button
                  type="button"
                  onClick={() => hasCoords && setShowMap((s) => !s)}
                  title={hasCoords ? 'Show on map (M)' : undefined}
                  className={`inline-flex items-center gap-1.5 transition-colors ${
                    hasCoords
                      ? 'cursor-pointer text-white/75 hover:text-amber-300'
                      : 'text-white/70'
                  }`}
                >
                  <MapPin className="h-3 w-3 text-amber-400/80" />
                  <span className={hasCoords ? 'underline decoration-white/25 underline-offset-3' : ''}>
                    {location.label}
                  </span>
                </button>
              )}

              <span className="hidden text-white/40 md:inline">
                {photo.width}×{photo.height} · {formatFileSize(photo.fileSizeBytes)}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
