import type { Photo } from '../types/gallery';
import {
  formatFrameNumber,
  formatRollNumber,
  getFilmAccentClasses,
  getThumbUrl,
} from '../lib/gallery';

interface PhotoGridProps {
  photos: Photo[];
  onSelectPhoto: (photo: Photo) => void;
  showFilmStockBadge?: boolean;
}

const TARGET_ROW_HEIGHT = 250;

export function PhotoGrid({
  photos,
  onSelectPhoto,
  showFilmStockBadge = false,
}: PhotoGridProps) {
  return (
    <div className="photo-row-grid">
      {photos.map((photo) => {
        const accent = getFilmAccentClasses(photo.filmStock.accent);
        const basisPx = Math.round(photo.aspectRatio * TARGET_ROW_HEIGHT);
        const exposureBrief = [
          photo.metadata.shutterSpeed,
          photo.metadata.aperture,
          photo.metadata.focalLength,
        ]
          .filter(Boolean)
          .join(' · ');

        return (
          <button
            key={photo.id}
            type="button"
            onClick={() => onSelectPhoto(photo)}
            style={{
              flexGrow: photo.aspectRatio,
              flexBasis: `${basisPx}px`,
              maxWidth: `${Math.round(basisPx * 1.45)}px`,
            }}
            className="group relative cursor-pointer overflow-hidden rounded-[3px] bg-[var(--frame-mat)] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/80"
          >
            <div style={{ aspectRatio: `${photo.width} / ${photo.height}` }} className="w-full">
              <img
                src={getThumbUrl(photo)}
                alt={`Roll ${formatRollNumber(photo.rollNumber)} frame ${formatFrameNumber(
                  photo.frameNumber,
                )} — ${photo.filmStock.name}`}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02]"
              />
            </div>

            {/* Subtle hover telemetry bar */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/75 via-black/35 to-transparent px-2.5 pb-2 pt-7 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${accent.dot}`} />
                <span className="font-mono-tech truncate text-[10px] font-medium text-white/95">
                  {showFilmStockBadge
                    ? `${formatRollNumber(photo.rollNumber)}·${formatFrameNumber(
                        photo.frameNumber,
                      )} ${photo.filmStock.name}`
                    : `#${formatFrameNumber(photo.frameNumber)}`}
                </span>
              </div>
              {exposureBrief && (
                <span className="font-mono-tech shrink-0 text-[10px] text-white/75">
                  {exposureBrief}
                </span>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}
