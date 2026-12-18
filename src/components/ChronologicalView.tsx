import { MapPin } from 'lucide-react';
import type { Photo } from '../types/gallery';
import { type DayGroup, formatDayHeading } from '../lib/gallery';
import { PhotoGrid } from './PhotoGrid';

interface ChronologicalViewProps {
  days: DayGroup[];
  onSelectPhoto: (photo: Photo) => void;
  duplicateIds?: Set<string>;
}

export function ChronologicalView({
  days,
  onSelectPhoto,
  duplicateIds,
}: ChronologicalViewProps) {
  return (
    <div>
      {/* Quick-jump day rail */}
      <div className="mb-8 flex items-center gap-1.5 overflow-x-auto pb-2">
        {days.map((day) => {
          const { shortLabel } = formatDayHeading(day.dayKey);
          const primaryCity = day.locations[0]?.location.city ?? '';
          return (
            <a
              key={day.dayKey}
              href={`#day-${day.dayKey}`}
              className="group inline-flex shrink-0 items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs transition-colors hover:border-[var(--border-strong)]"
            >
              <span className="font-mono-tech text-[11px] font-medium text-[var(--text-primary)]">
                {shortLabel}
              </span>
              {primaryCity && (
                <span className="text-[11px] text-[var(--text-muted)] group-hover:text-[var(--text-secondary)]">
                  {primaryCity}
                </span>
              )}
            </a>
          );
        })}
      </div>

      {/* Days & Locations */}
      <div className="space-y-14">
        {days.map((day) => {
          const { weekday, dateLabel } = formatDayHeading(day.dayKey);
          return (
            <section
              key={day.dayKey}
              id={`day-${day.dayKey}`}
              className="scroll-mt-24"
            >
              {/* Day Header */}
              <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                <div className="flex flex-wrap items-baseline gap-3">
                  <span className="font-mono-tech text-xs font-medium tracking-wider text-[var(--text-muted)] uppercase">
                    Day {String(day.dayIndex).padStart(2, '0')}
                  </span>
                  <h2 className="font-serif-display text-2xl text-[var(--text-primary)] sm:text-3xl">
                    {weekday}, {dateLabel}
                  </h2>
                </div>
                <span className="font-mono-tech text-xs text-[var(--text-muted)]">
                  {day.photoCount} {day.photoCount === 1 ? 'frame' : 'frames'}
                  {day.hiddenCount > 0 && (
                    <span className="ml-1.5 opacity-75">
                      · {day.hiddenCount} {day.hiddenCount === 1 ? 'dup' : 'dups'} hidden
                    </span>
                  )}
                </span>
              </div>

              {/* Location Sub-groups */}
              <div className="space-y-9">
                {day.locations.map(({ location, photos, hiddenCount }) => (
                  <div key={location.id}>
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <MapPin className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                        <h3 className="text-sm font-medium text-[var(--text-primary)]">
                          <span>{location.city}</span>
                          <span className="mx-1.5 text-[var(--text-muted)]">·</span>
                          <span className="text-[var(--text-secondary)]">{location.area}</span>
                        </h3>
                      </div>
                      <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                        {photos.length}
                        {hiddenCount > 0 && (
                          <span className="ml-1.5 opacity-75">· {hiddenCount} hidden</span>
                        )}
                      </span>
                    </div>
                    <PhotoGrid
                      photos={photos}
                      onSelectPhoto={onSelectPhoto}
                      showFilmStockBadge
                      duplicateIds={duplicateIds}
                    />
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
