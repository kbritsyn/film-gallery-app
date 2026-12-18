import { useCallback, useEffect, useMemo, useState } from 'react';
import rawManifest from './data/gallery.json';
import rawLocations from './data/locations.json';
import type { GalleryManifest, LocationEntry, Photo } from './types/gallery';
import { buildChronologicalGroups, buildRollGroups } from './lib/gallery';
import { useTheme } from './hooks/useTheme';
import { Header, type ViewMode } from './components/Header';
import { ChronologicalView } from './components/ChronologicalView';
import { RollsView } from './components/RollsView';
import { Lightbox } from './components/Lightbox';

const manifest = rawManifest as GalleryManifest;
const locations = rawLocations as LocationEntry[];

function readInitialUrlState(): { view: ViewMode; photoId: string | null } {
  const params = new URLSearchParams(window.location.search);
  const viewParam = params.get('view');
  const view: ViewMode = viewParam === 'rolls' ? 'rolls' : 'chronological';
  const photoId = params.get('photo');
  return { view, photoId };
}

export function App() {
  const { theme, toggleTheme } = useTheme();
  const initial = useMemo(() => readInitialUrlState(), []);
  const [viewMode, setViewMode] = useState<ViewMode>(initial.view);
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(initial.photoId);

  const locationMap = useMemo(
    () => new Map(locations.map((loc) => [loc.id, loc])),
    [],
  );

  const chronological = useMemo(
    () => buildChronologicalGroups(manifest, locations),
    [],
  );
  const rollGroups = useMemo(() => buildRollGroups(manifest), []);

  const activePhotoList =
    viewMode === 'chronological' ? chronological.orderedPhotos : rollGroups.orderedPhotos;

  const selectedIndex = useMemo(() => {
    if (!selectedPhotoId) return -1;
    return activePhotoList.findIndex((p) => p.id === selectedPhotoId);
  }, [activePhotoList, selectedPhotoId]);

  const selectedPhoto: Photo | null =
    selectedIndex >= 0 ? activePhotoList[selectedIndex] : null;

  // Keep URL query params in sync for clean shareable links
  useEffect(() => {
    const params = new URLSearchParams();
    if (viewMode === 'rolls') params.set('view', 'rolls');
    if (selectedPhotoId) params.set('photo', selectedPhotoId);
    const qs = params.toString();
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState(null, '', nextUrl);
  }, [viewMode, selectedPhotoId]);

  const handleSelectPhoto = useCallback((photo: Photo) => {
    setSelectedPhotoId(photo.id);
  }, []);

  const handleCloseLightbox = useCallback(() => {
    setSelectedPhotoId(null);
  }, []);

  const handlePrev = useCallback(() => {
    if (activePhotoList.length === 0) return;
    setSelectedPhotoId((prevId) => {
      const idx = activePhotoList.findIndex((p) => p.id === prevId);
      const nextIdx = idx <= 0 ? activePhotoList.length - 1 : idx - 1;
      return activePhotoList[nextIdx].id;
    });
  }, [activePhotoList]);

  const handleNext = useCallback(() => {
    if (activePhotoList.length === 0) return;
    setSelectedPhotoId((prevId) => {
      const idx = activePhotoList.findIndex((p) => p.id === prevId);
      const nextIdx = idx < 0 || idx >= activePhotoList.length - 1 ? 0 : idx + 1;
      return activePhotoList[nextIdx].id;
    });
  }, [activePhotoList]);

  const trip = manifest.trips[0];
  const subtitle = `${trip.subtitle} · ${manifest.photos.length} frames`;

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Header
        title={trip.title}
        subtitle={subtitle}
        viewMode={viewMode}
        onChangeView={setViewMode}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      <main className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
        {viewMode === 'chronological' ? (
          <ChronologicalView
            days={chronological.days}
            onSelectPhoto={handleSelectPhoto}
          />
        ) : (
          <RollsView rolls={rollGroups.rolls} onSelectPhoto={handleSelectPhoto} />
        )}
      </main>

      <footer className="mt-16 border-t border-[var(--border-subtle)] py-8 text-center">
        <p className="font-mono-tech text-[11px] text-[var(--text-muted)]">
          Shot on 35mm film · {manifest.rolls.length} rolls (#09–#15) · {manifest.photos.length}{' '}
          frames
        </p>
      </footer>

      {selectedPhoto && (
        <Lightbox
          photo={selectedPhoto}
          location={locationMap.get(selectedPhoto.locationId)}
          currentIndex={selectedIndex}
          totalCount={activePhotoList.length}
          onClose={handleCloseLightbox}
          onPrev={handlePrev}
          onNext={handleNext}
        />
      )}
    </div>
  );
}
export default App;
