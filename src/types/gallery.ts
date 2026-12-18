export interface FilmStockInfo {
  name: string;
  brand: 'Kodak' | 'Fujifilm' | 'Ilford' | 'CineStill' | 'Other';
  iso: number | null;
  accent: 'kodak-amber' | 'kodak-gold' | 'fuji-green' | 'neutral';
}

export interface PhotoMetadata {
  camera: string | null;
  lens: string | null;
  shutterSpeed: string | null;
  aperture: string | null;
  focalLength: string | null;
  iso: number | null;
  dateTimeOriginal: string | null; // ISO-like local timestamp "2026-12-01T12:37:00"
  latitude: number | null;
  longitude: number | null;
}

export interface Photo {
  id: string; // e.g. "09-01"
  tripId: string;
  rollNumber: number; // Lifetime roll number (e.g. 9)
  frameNumber: number; // Frame within roll (1..37)
  filename: string;
  fullResPath: string; // Relative to Film photos/, e.g. "09 Kodak UltraMax 400/1204114_0001.JPG"
  thumbPath: string; // Relative to public/, e.g. "thumbs/09/09-01.webp"
  width: number;
  height: number;
  aspectRatio: number;
  fileSizeBytes: number;
  filmStock: FilmStockInfo;
  metadata: PhotoMetadata;
  dayKey: string; // "2026-12-01"
  locationId: string; // References LocationEntry.id in locations.json
}

export interface Roll {
  number: number; // Lifetime roll number (9..15)
  tripId: string;
  folderName: string;
  filmStock: FilmStockInfo;
  frameCount: number;
  startDate: string | null;
  endDate: string | null;
  camera: string | null;
}

export interface Trip {
  id: string;
  title: string;
  subtitle: string;
  startDate: string;
  endDate: string;
  rollNumbers: number[];
}

export interface LocationEntry {
  id: string; // e.g. "2026-12-01_akihabara-kanda"
  dayKey: string; // "2026-12-01"
  city: string; // "Tokyo"
  area: string; // "Akihabara & Kanda"
  label: string; // "Tokyo · Akihabara & Kanda"
  centerLat: number;
  centerLon: number;
}

export interface GalleryManifest {
  generatedAt: string;
  trips: Trip[];
  rolls: Roll[];
  photos: Photo[];
}
