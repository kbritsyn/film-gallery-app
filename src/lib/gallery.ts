import type {
  FilmStockInfo,
  GalleryManifest,
  LocationEntry,
  Photo,
  Roll,
} from '../types/gallery';

const FULLRES_BASE = (import.meta.env.VITE_FULLRES_BASE_URL as string | undefined)?.replace(
  /\/+$/,
  '',
);

export function getThumbUrl(photo: Photo): string {
  return `/${photo.thumbPath}`;
}

export function getFullResUrl(photo: Photo): string {
  const encodedPath = photo.fullResPath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  if (FULLRES_BASE) {
    return `${FULLRES_BASE}/${encodedPath}`;
  }
  return `/fullres/${encodedPath}`;
}

export function formatRollNumber(num: number): string {
  return `#${String(num).padStart(2, '0')}`;
}

export function formatFrameNumber(num: number): string {
  return String(num).padStart(2, '0');
}

export function formatDayHeading(dayKey: string): {
  weekday: string;
  dateLabel: string;
  shortLabel: string;
} {
  const [y, m, d] = dayKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return {
    weekday: dt.toLocaleDateString('en-US', { weekday: 'long' }),
    dateLabel: dt.toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }),
    shortLabel: dt.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    }),
  };
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return 'Unknown date';
  const [datePart, timePart] = iso.split('T');
  const [y, m, d] = datePart.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const dateStr = dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const hhmm = timePart ? timePart.slice(0, 5) : '';
  return hhmm ? `${dateStr} · ${hhmm}` : dateStr;
}

export function formatDateSpan(startIso: string | null, endIso: string | null): string {
  if (!startIso) return '';
  const start = formatDayHeading(startIso.slice(0, 10)).shortLabel;
  if (!endIso) return start;
  const end = formatDayHeading(endIso.slice(0, 10)).shortLabel;
  return start === end ? start : `${start} – ${end}`;
}

export function formatFileSize(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getFilmAccentClasses(accent: FilmStockInfo['accent']): {
  dot: string;
  badge: string;
} {
  switch (accent) {
    case 'kodak-amber':
      return {
        dot: 'bg-amber-500',
        badge:
          'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
      };
    case 'kodak-gold':
      return {
        dot: 'bg-yellow-500',
        badge:
          'border-yellow-500/30 bg-yellow-500/10 text-yellow-700 dark:text-yellow-300',
      };
    case 'fuji-green':
      return {
        dot: 'bg-emerald-500',
        badge:
          'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
      };
    default:
      return {
        dot: 'bg-neutral-400',
        badge:
          'border-neutral-400/30 bg-neutral-400/10 text-neutral-700 dark:text-neutral-300',
      };
  }
}

export interface DuplicatesConfig {
  rolls: Record<string, number[]>;
}

export function buildDuplicateIdSet(config: DuplicatesConfig): Set<string> {
  const ids = new Set<string>();
  for (const [rollStr, frames] of Object.entries(config.rolls)) {
    const rollPad = String(Number.parseInt(rollStr, 10)).padStart(2, '0');
    for (const frameNum of frames) {
      const framePad = String(frameNum).padStart(2, '0');
      ids.add(`${rollPad}-${framePad}`);
    }
  }
  return ids;
}

export interface DayGroup {
  dayKey: string;
  dayIndex: number; // Day 1, Day 2, ...
  photoCount: number;
  hiddenCount: number;
  locations: {
    location: LocationEntry;
    photos: Photo[];
    hiddenCount: number;
  }[];
}

export function buildChronologicalGroups(
  manifest: GalleryManifest,
  locations: LocationEntry[],
  duplicateIds: Set<string>,
  showDuplicates: boolean,
): { days: DayGroup[]; orderedPhotos: Photo[] } {
  const locMap = new Map(locations.map((l) => [l.id, l]));
  const sorted = [...manifest.photos].sort((a, b) => {
    const dtCmp = (a.metadata.dateTimeOriginal ?? '').localeCompare(
      b.metadata.dateTimeOriginal ?? '',
    );
    if (dtCmp !== 0) return dtCmp;
    return a.id.localeCompare(b.id);
  });

  const dayMap = new Map<string, Map<string, Photo[]>>();
  for (const photo of sorted) {
    let locGroup = dayMap.get(photo.dayKey);
    if (!locGroup) {
      locGroup = new Map();
      dayMap.set(photo.dayKey, locGroup);
    }
    const list = locGroup.get(photo.locationId) ?? [];
    list.push(photo);
    locGroup.set(photo.locationId, list);
  }

  const days: DayGroup[] = [];
  const orderedPhotos: Photo[] = [];
  let dayIdx = 1;

  for (const [dayKey, locGroups] of [...dayMap.entries()].sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    const dayLocations: DayGroup['locations'] = [];
    let photoCount = 0;
    let dayHiddenCount = 0;

    for (const [locId, allLocPhotos] of locGroups.entries()) {
      const visiblePhotos = showDuplicates
        ? allLocPhotos
        : allLocPhotos.filter((p) => !duplicateIds.has(p.id));
      const locHiddenCount = allLocPhotos.length - visiblePhotos.length;
      dayHiddenCount += locHiddenCount;

      if (visiblePhotos.length === 0) continue;

      const location = locMap.get(locId) ?? {
        id: locId,
        dayKey,
        city: 'Japan',
        area: 'Unlabeled',
        label: 'Japan',
        centerLat: 0,
        centerLon: 0,
      };
      dayLocations.push({
        location,
        photos: visiblePhotos,
        hiddenCount: locHiddenCount,
      });
      photoCount += visiblePhotos.length;
      orderedPhotos.push(...visiblePhotos);
    }

    if (dayLocations.length > 0) {
      days.push({
        dayKey,
        dayIndex: dayIdx++,
        photoCount,
        hiddenCount: dayHiddenCount,
        locations: dayLocations,
      });
    } else {
      dayIdx++;
    }
  }

  return { days, orderedPhotos };
}

export interface RollGroup {
  roll: Roll;
  photos: Photo[];
  hiddenCount: number;
}

export function buildRollGroups(
  manifest: GalleryManifest,
  duplicateIds: Set<string>,
  showDuplicates: boolean,
): {
  rolls: RollGroup[];
  orderedPhotos: Photo[];
} {
  const byRoll = new Map<number, Photo[]>();
  for (const photo of manifest.photos) {
    const list = byRoll.get(photo.rollNumber) ?? [];
    list.push(photo);
    byRoll.set(photo.rollNumber, list);
  }

  const rolls: RollGroup[] = [];
  const orderedPhotos: Photo[] = [];

  for (const roll of [...manifest.rolls].sort((a, b) => a.number - b.number)) {
    const allRollPhotos = [...(byRoll.get(roll.number) ?? [])].sort(
      (a, b) => a.frameNumber - b.frameNumber,
    );
    const visiblePhotos = showDuplicates
      ? allRollPhotos
      : allRollPhotos.filter((p) => !duplicateIds.has(p.id));
    const hiddenCount = allRollPhotos.length - visiblePhotos.length;

    rolls.push({ roll, photos: visiblePhotos, hiddenCount });
    orderedPhotos.push(...visiblePhotos);
  }

  return { rolls, orderedPhotos };
}
