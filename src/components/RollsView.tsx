import type { Photo } from '../types/gallery';
import {
  formatDateSpan,
  formatRollNumber,
  getFilmAccentClasses,
  type RollGroup,
} from '../lib/gallery';
import { PhotoGrid } from './PhotoGrid';

interface RollsViewProps {
  rolls: RollGroup[];
  onSelectPhoto: (photo: Photo) => void;
  duplicateIds?: Set<string>;
}

export function RollsView({ rolls, onSelectPhoto, duplicateIds }: RollsViewProps) {
  return (
    <div>
      {/* Quick-jump roll strip */}
      <div className="mb-8 flex items-center gap-2 overflow-x-auto pb-2">
        {rolls.map(({ roll }) => {
          const accent = getFilmAccentClasses(roll.filmStock.accent);
          return (
            <a
              key={roll.number}
              href={`#roll-${roll.number}`}
              className="inline-flex shrink-0 items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs transition-colors hover:border-[var(--border-strong)]"
            >
              <span className={`h-2 w-2 rounded-full ${accent.dot}`} />
              <span className="font-mono-tech font-medium text-[var(--text-primary)]">
                {formatRollNumber(roll.number)}
              </span>
              <span className="text-[11px] text-[var(--text-secondary)]">
                {roll.filmStock.name}
              </span>
            </a>
          );
        })}
      </div>

      {/* Roll sections */}
      <div className="space-y-16">
        {rolls.map(({ roll, photos, hiddenCount }) => {
          const accent = getFilmAccentClasses(roll.filmStock.accent);
          const dateSpan = formatDateSpan(roll.startDate, roll.endDate);

          return (
            <section
              key={roll.number}
              id={`roll-${roll.number}`}
              className="scroll-mt-24"
            >
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3.5">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono-tech text-xs font-medium tracking-wider text-[var(--text-muted)] uppercase">
                    Roll {formatRollNumber(roll.number)}
                  </span>
                  <h2 className="font-serif-display text-2xl text-[var(--text-primary)] sm:text-3xl">
                    {roll.filmStock.name}
                  </h2>
                  <span
                    className={`font-mono-tech inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${accent.badge}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${accent.dot}`} />
                    {roll.filmStock.iso ? `ISO ${roll.filmStock.iso}` : '35mm'}
                  </span>
                </div>

                <div className="font-mono-tech flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
                  {roll.camera && <span>{roll.camera}</span>}
                  {dateSpan && (
                    <>
                      <span>·</span>
                      <span>{dateSpan}</span>
                    </>
                  )}
                  <span>·</span>
                  <span>
                    {photos.length} {photos.length === 1 ? 'frame' : 'frames'}
                    {hiddenCount > 0 && (
                      <span className="ml-1.5 opacity-75">
                        ({hiddenCount} {hiddenCount === 1 ? 'dup' : 'dups'} hidden)
                      </span>
                    )}
                  </span>
                </div>
              </div>

              <PhotoGrid
                photos={photos}
                onSelectPhoto={onSelectPhoto}
                duplicateIds={duplicateIds}
              />
            </section>
          );
        })}
      </div>
    </div>
  );
}
