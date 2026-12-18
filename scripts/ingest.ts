import fs from 'node:fs/promises';
import path from 'node:path';
import exifr from 'exifr';
import sharp from 'sharp';
import type {
  FilmStockInfo,
  GalleryManifest,
  LocationEntry,
  Photo,
  Roll,
  Trip,
} from '../src/types/gallery.ts';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const FILM_PHOTOS_DIR = path.resolve(ROOT_DIR, '../Film photos');
const THUMBS_DIR = path.resolve(ROOT_DIR, 'public/thumbs');
const DATA_DIR = path.resolve(ROOT_DIR, 'src/data');
const MANIFEST_PATH = path.resolve(DATA_DIR, 'gallery.json');
const LOCATIONS_PATH = path.resolve(DATA_DIR, 'locations.json');

const THUMB_LONG_EDGE = 760;
const THUMB_QUALITY = 82;

// Curated neighborhood/area presets by (dayKey + approximate GPS centroid)
// so initial auto-clustering produces clean, human-readable Japanese area names.
// Everything is written to src/data/locations.json so it can be freely edited later.
interface KnownArea {
  city: string;
  area: string;
  lat: number;
  lon: number;
  radiusKm: number;
}

const KNOWN_AREAS: KnownArea[] = [
  { city: 'Tokyo', area: 'Akihabara & Kanda', lat: 35.6988, lon: 139.7671, radiusKm: 2.5 },
  { city: 'Tokyo', area: 'Yanaka & Ueno', lat: 35.7167, lon: 139.7690, radiusKm: 2.0 },
  { city: 'Tokyo', area: 'Asakusa', lat: 35.7084, lon: 139.7948, radiusKm: 2.0 },
  { city: 'Tokyo', area: 'Tsukiji & Hamarikyu', lat: 35.6598, lon: 139.7638, radiusKm: 2.0 },
  { city: 'Tokyo', area: 'Kichijoji & Inokashira', lat: 35.7015, lon: 139.5767, radiusKm: 2.5 },
  { city: 'Tokyo', area: 'Marunouchi', lat: 35.6799, lon: 139.7622, radiusKm: 1.5 },
  { city: 'Tokyo', area: 'Shiba Park', lat: 35.6583, lon: 139.7493, radiusKm: 1.4 },
  { city: 'Tokyo', area: 'Hamamatsucho', lat: 35.6564, lon: 139.7579, radiusKm: 1.0 },
  { city: 'Tokyo', area: 'Nihonbashi', lat: 35.6850, lon: 139.7746, radiusKm: 1.2 },
  { city: 'Yamanashi', area: 'Otsuki', lat: 35.6131, lon: 138.9422, radiusKm: 3.0 },
  { city: 'Yamanashi', area: 'Fujiyoshida', lat: 35.4952, lon: 138.8007, radiusKm: 3.0 },
  { city: 'Yamanashi', area: 'Lake Kawaguchiko', lat: 35.5140, lon: 138.7650, radiusKm: 4.0 },
  { city: 'Kyoto', area: 'Downtown & Kiyamachi', lat: 35.0047, lon: 135.7703, radiusKm: 0.7 },
  { city: 'Kyoto', area: 'Gion & Higashiyama', lat: 35.0030, lon: 135.7785, radiusKm: 2.5 },
  { city: 'Osaka', area: 'Osaka Castle & Chuo', lat: 34.6902, lon: 135.5200, radiusKm: 2.2 },
  { city: 'Osaka', area: 'Nakanoshima', lat: 34.6927, lon: 135.4992, radiusKm: 1.5 },
  { city: 'Osaka', area: 'Shinsekai & Tennoji', lat: 34.6500, lon: 135.5098, radiusKm: 1.8 },
  { city: 'Osaka', area: 'Dotonbori', lat: 34.6691, lon: 135.5030, radiusKm: 1.2 },
  { city: 'Nara', area: 'Nara Park', lat: 34.6810, lon: 135.8424, radiusKm: 3.5 },
  { city: 'Kobe', area: 'Maiko & Akashi Kaikyo', lat: 34.6289, lon: 135.0384, radiusKm: 3.0 },
  { city: 'Kobe', area: 'Harborland', lat: 34.6821, lon: 135.1863, radiusKm: 3.0 },
  { city: 'Shizuoka', area: 'Yui Coast', lat: 35.0729, lon: 138.5422, radiusKm: 4.0 },
  { city: 'Shizuoka', area: 'Central Shizuoka', lat: 34.9769, lon: 138.3838, radiusKm: 4.0 },
];

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function parseFilmStock(folderName: string): { rollNumber: number; filmStock: FilmStockInfo } {
  const match = folderName.match(/^(\d+)\s+(.+)$/);
  if (!match) {
    throw new Error(`Unexpected roll folder name: ${folderName}`);
  }
  const rollNumber = Number.parseInt(match[1], 10);
  const name = match[2].trim();
  const lower = name.toLowerCase();

  let brand: FilmStockInfo['brand'] = 'Other';
  let accent: FilmStockInfo['accent'] = 'neutral';
  if (lower.includes('kodak')) {
    brand = 'Kodak';
    accent = lower.includes('gold') ? 'kodak-gold' : 'kodak-amber';
  } else if (lower.includes('fuji')) {
    brand = 'Fujifilm';
    accent = 'fuji-green';
  } else if (lower.includes('ilford')) {
    brand = 'Ilford';
  } else if (lower.includes('cinestill')) {
    brand = 'CineStill';
  }

  const isoMatch = name.match(/\b(50|100|125|160|200|400|800|1600|3200)\b/);
  const iso = isoMatch ? Number.parseInt(isoMatch[1], 10) : null;

  return {
    rollNumber,
    filmStock: { name, brand, iso, accent },
  };
}

function formatShutterSpeed(exposureTime: number | undefined): string | null {
  if (exposureTime == null || !Number.isFinite(exposureTime) || exposureTime <= 0) return null;
  if (exposureTime >= 1) {
    const rounded = Math.round(exposureTime * 10) / 10;
    return `${rounded}s`;
  }
  const denom = Math.round(1 / exposureTime);
  return `1/${denom}s`;
}

function formatAperture(fNumber: number | undefined): string | null {
  if (fNumber == null || !Number.isFinite(fNumber) || fNumber <= 0) return null;
  const rounded = Math.round(fNumber * 10) / 10;
  return `f/${rounded}`;
}

function formatFocalLength(focalLength: number | undefined): string | null {
  if (focalLength == null || !Number.isFinite(focalLength) || focalLength <= 0) return null;
  return `${Math.round(focalLength)}mm`;
}

function formatLocalExifDate(date: Date | string | undefined): string | null {
  if (!date) return null;
  if (typeof date === 'string') {
    // EXIF format "2026:12:01 12:37:00"
    const m = date.match(/^(\d{4}):(\d{2}):(\d{2})\s+(\d{2}):(\d{2})(?::(\d{2}))?/);
    if (m) {
      return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6] ?? '00'}`;
    }
    return date;
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function resolveAreaName(lat: number, lon: number, dayKey: string): { city: string; area: string } {
  // Special case: Dec 5 22:00 single photo in central Kyoto is right on the edge of Gion/Downtown
  if (dayKey === '2026-12-05' && haversineKm(lat, lon, 35.0047, 135.7703) < 1.0) {
    return { city: 'Kyoto', area: 'Downtown & Kiyamachi' };
  }

  let best: { area: KnownArea; dist: number } | null = null;
  for (const candidate of KNOWN_AREAS) {
    const dist = haversineKm(lat, lon, candidate.lat, candidate.lon);
    if (dist <= candidate.radiusKm && (!best || dist < best.dist)) {
      best = { area: candidate, dist };
    }
  }
  if (best) {
    return { city: best.area.city, area: best.area.area };
  }
  return { city: 'Japan', area: `${lat.toFixed(2)}°N, ${lon.toFixed(2)}°E` };
}

async function main() {
  console.log(`Reading rolls from: ${FILM_PHOTOS_DIR}`);
  await fs.mkdir(THUMBS_DIR, { recursive: true });
  await fs.mkdir(DATA_DIR, { recursive: true });

  const entries = await fs.readdir(FILM_PHOTOS_DIR, { withFileTypes: true });
  const rollDirs = entries
    .filter((e) => e.isDirectory() && /^\d+\s+/.test(e.name))
    .map((e) => e.name)
    .sort((a, b) => Number.parseInt(a, 10) - Number.parseInt(b, 10));

  const tripId = 'japan-2026';
  const rolls: Roll[] = [];
  const photos: Photo[] = [];

  for (const folderName of rollDirs) {
    const { rollNumber, filmStock } = parseFilmStock(folderName);
    const rollPad = String(rollNumber).padStart(2, '0');
    const rollDirPath = path.join(FILM_PHOTOS_DIR, folderName);
    const thumbRollDir = path.join(THUMBS_DIR, rollPad);
    await fs.mkdir(thumbRollDir, { recursive: true });

    const files = (await fs.readdir(rollDirPath))
      .filter((f) => /\.jpe?g$/i.test(f))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

    let rollStartDate: string | null = null;
    let rollEndDate: string | null = null;
    let rollCamera: string | null = null;

    console.log(`Processing Roll #${rollPad} (${filmStock.name}) — ${files.length} frames...`);

    for (let idx = 0; idx < files.length; idx++) {
      const filename = files[idx];
      const frameNumber = idx + 1;
      const framePad = String(frameNumber).padStart(2, '0');
      const photoId = `${rollPad}-${framePad}`;
      const absPath = path.join(rollDirPath, filename);
      const stat = await fs.stat(absPath);

      // Parse EXIF directly from JPG
      const exif = await exifr.parse(absPath, {
        tiff: true,
        exif: true,
        gps: true,
        translateValues: false,
      });

      const imgMeta = await sharp(absPath).metadata();
      const width = imgMeta.width ?? 4358;
      const height = imgMeta.height ?? 3023;

      // Generate WebP thumbnail if not already up-to-date
      const thumbRelPath = `thumbs/${rollPad}/${photoId}.webp`;
      const thumbAbsPath = path.resolve(ROOT_DIR, 'public', thumbRelPath);
      let needThumb = true;
      try {
        const thumbStat = await fs.stat(thumbAbsPath);
        if (thumbStat.mtimeMs >= stat.mtimeMs) {
          needThumb = false;
        }
      } catch {
        needThumb = true;
      }

      if (needThumb) {
        await sharp(absPath)
          .rotate() // respect EXIF orientation if any
          .resize({
            width: width >= height ? THUMB_LONG_EDGE : undefined,
            height: height > width ? THUMB_LONG_EDGE : undefined,
            withoutEnlargement: true,
          })
          .webp({ quality: THUMB_QUALITY, effort: 4 })
          .toFile(thumbAbsPath);
      }

      const make = typeof exif?.Make === 'string' ? exif.Make.trim() : '';
      const model = typeof exif?.Model === 'string' ? exif.Model.trim() : '';
      const camera = [make, model].filter(Boolean).join(' ') || null;
      if (camera && !rollCamera) rollCamera = camera;

      const lensModel =
        typeof exif?.LensModel === 'string' && exif.LensModel.trim()
          ? exif.LensModel.trim()
          : null;

      const dateTimeOriginal = formatLocalExifDate(
        exif?.DateTimeOriginal ?? exif?.CreateDate ?? exif?.ModifyDate,
      );
      const dayKey = dateTimeOriginal ? dateTimeOriginal.slice(0, 10) : 'unknown';

      if (dateTimeOriginal) {
        if (!rollStartDate || dateTimeOriginal < rollStartDate) rollStartDate = dateTimeOriginal;
        if (!rollEndDate || dateTimeOriginal > rollEndDate) rollEndDate = dateTimeOriginal;
      }

      const latitude = typeof exif?.latitude === 'number' ? exif.latitude : null;
      const longitude = typeof exif?.longitude === 'number' ? exif.longitude : null;

      photos.push({
        id: photoId,
        tripId,
        rollNumber,
        frameNumber,
        filename,
        fullResPath: `${folderName}/${filename}`,
        thumbPath: thumbRelPath,
        width,
        height,
        aspectRatio: Number((width / height).toFixed(4)),
        fileSizeBytes: stat.size,
        filmStock,
        metadata: {
          camera,
          lens: lensModel,
          shutterSpeed: formatShutterSpeed(exif?.ExposureTime),
          aperture: formatAperture(exif?.FNumber),
          focalLength: formatFocalLength(exif?.FocalLength),
          iso: typeof exif?.ISO === 'number' ? exif.ISO : filmStock.iso,
          dateTimeOriginal,
          latitude,
          longitude,
        },
        dayKey,
        locationId: '',
      });
    }

    rolls.push({
      number: rollNumber,
      tripId,
      folderName,
      filmStock,
      frameCount: files.length,
      startDate: rollStartDate,
      endDate: rollEndDate,
      camera: rollCamera,
    });
  }

  // Cluster chronologically by day + GPS proximity to build LocationEntry items
  const photosChrono = [...photos].sort((a, b) =>
    (a.metadata.dateTimeOriginal ?? '').localeCompare(b.metadata.dateTimeOriginal ?? ''),
  );

  const byDay = new Map<string, Photo[]>();
  for (const p of photosChrono) {
    const list = byDay.get(p.dayKey) ?? [];
    list.push(p);
    byDay.set(p.dayKey, list);
  }

  const locations: LocationEntry[] = [];
  const usedIds = new Set<string>();

  for (const [dayKey, dayPhotos] of [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const clusters: Photo[][] = [];
    for (const photo of dayPhotos) {
      const lat = photo.metadata.latitude;
      const lon = photo.metadata.longitude;
      if (clusters.length === 0 || lat == null || lon == null) {
        clusters.push([photo]);
        continue;
      }
      const lastCluster = clusters[clusters.length - 1];
      const withGps = lastCluster.filter(
        (p) => p.metadata.latitude != null && p.metadata.longitude != null,
      );
      if (withGps.length === 0) {
        lastCluster.push(photo);
        continue;
      }
      const cLat = withGps.reduce((s, p) => s + p.metadata.latitude!, 0) / withGps.length;
      const cLon = withGps.reduce((s, p) => s + p.metadata.longitude!, 0) / withGps.length;
      const dist = haversineKm(cLat, cLon, lat, lon);
      if (dist > 1.8) {
        clusters.push([photo]);
      } else {
        lastCluster.push(photo);
      }
    }

    for (const cluster of clusters) {
      const withGps = cluster.filter(
        (p) => p.metadata.latitude != null && p.metadata.longitude != null,
      );
      const centerLat =
        withGps.length > 0
          ? withGps.reduce((s, p) => s + p.metadata.latitude!, 0) / withGps.length
          : 0;
      const centerLon =
        withGps.length > 0
          ? withGps.reduce((s, p) => s + p.metadata.longitude!, 0) / withGps.length
          : 0;

      const { city, area } = resolveAreaName(centerLat, centerLon, dayKey);
      let locId = `${dayKey}_${slugify(area)}`;
      let suffix = 2;
      while (usedIds.has(locId)) {
        locId = `${dayKey}_${slugify(area)}-${suffix++}`;
      }
      usedIds.add(locId);

      locations.push({
        id: locId,
        dayKey,
        city,
        area,
        label: `${city} · ${area}`,
        centerLat: Number(centerLat.toFixed(5)),
        centerLon: Number(centerLon.toFixed(5)),
      });

      for (const p of cluster) {
        p.locationId = locId;
      }
    }
  }

  const allDates = photos
    .map((p) => p.dayKey)
    .filter((d) => d !== 'unknown')
    .sort();

  const trips: Trip[] = [
    {
      id: tripId,
      title: 'Japan on 35mm',
      subtitle: 'December 2026 · Nikon F80 · Rolls #09–#15',
      startDate: allDates[0] ?? '2026-12-01',
      endDate: allDates[allDates.length - 1] ?? '2026-12-14',
      rollNumbers: rolls.map((r) => r.number),
    },
  ];

  const manifest: GalleryManifest = {
    generatedAt: new Date().toISOString(),
    trips,
    rolls,
    photos,
  };

  await fs.writeFile(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n', 'utf-8');
  await fs.writeFile(LOCATIONS_PATH, JSON.stringify(locations, null, 2) + '\n', 'utf-8');

  console.log(
    `\nDone! Indexed ${photos.length} photos across ${rolls.length} rolls and ${locations.length} day-location groups.`,
  );
  console.log(`Manifest:  ${MANIFEST_PATH}`);
  console.log(`Locations: ${LOCATIONS_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
