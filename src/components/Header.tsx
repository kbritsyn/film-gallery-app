import { Calendar, Eye, EyeOff, Film, Moon, Sun } from 'lucide-react';
import type { Theme } from '../hooks/useTheme';

export type ViewMode = 'chronological' | 'rolls';

interface HeaderProps {
  title: string;
  subtitle: string;
  viewMode: ViewMode;
  onChangeView: (mode: ViewMode) => void;
  theme: Theme;
  onToggleTheme: () => void;
  showDuplicates: boolean;
  duplicateCount: number;
  onToggleDuplicates: () => void;
}

export function Header({
  title,
  subtitle,
  viewMode,
  onChangeView,
  theme,
  onToggleTheme,
  showDuplicates,
  duplicateCount,
  onToggleDuplicates,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        <div className="min-w-0">
          <h1 className="font-serif-display text-2xl tracking-tight text-[var(--text-primary)] sm:text-3xl leading-none">
            {title}
          </h1>
          <p className="font-mono-tech mt-1 text-[11px] tracking-wide text-[var(--text-muted)] uppercase">
            {subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Duplicates Toggle */}
          {duplicateCount > 0 && (
            <button
              type="button"
              onClick={onToggleDuplicates}
              title={
                showDuplicates
                  ? 'Hide duplicate frames'
                  : `Show ${duplicateCount} hidden duplicate frames`
              }
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
                showDuplicates
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
              }`}
            >
              {showDuplicates ? (
                <>
                  <Eye className="h-3.5 w-3.5" />
                  <span>Showing {duplicateCount} duplicates</span>
                </>
              ) : (
                <>
                  <EyeOff className="h-3.5 w-3.5" />
                  <span>{duplicateCount} duplicates hidden</span>
                </>
              )}
            </button>
          )}

          {/* View Mode Segmented Control */}
          <nav
            aria-label="Gallery view"
            className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5"
          >
            <button
              type="button"
              onClick={() => onChangeView('chronological')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'chronological'
                  ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
              <span>By Day &amp; Place</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeView('rolls')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'rolls'
                  ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Film className="h-3.5 w-3.5" />
              <span>By Roll</span>
            </button>
          </nav>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </header>
  );
}
