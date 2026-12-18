# Japan on 35mm — Film Photo Gallery

A static photo gallery web app for 35mm film scans (Rolls `#09`–`#15`), built with React, TypeScript, Vite, and Tailwind CSS.

## Features
- **By Day & Place view** (default): Grouped chronologically by day, then by neighborhood/area cluster. Location labels live in `src/data/locations.json` and can be edited freely.
- **By Roll view**: Displays each lifetime-numbered roll (`#09`–`#15`) with its film stock name, ISO badge, camera, date span, and frame order.
- **Uncropped aspect-preserving grid**: Fast WebP thumbnails (`public/thumbs/`) with zero cropping across 3:2 landscape and 2:3 portrait frames.
- **Full-resolution detail lightbox**: Loads untouched original JPGs with zero recompression, defaults to fit-to-screen, and supports **1:1 native pixel zoom** (click to zoom into a spot, drag to pan, `Z` to toggle, `←`/`→` to navigate, `I` to toggle EXIF bar, `Esc` to close).
- **Dark / Light theme toggle** persisted in `localStorage`.

## Local Development

```bash
pnpm install
pnpm run dev
```

During local development (`pnpm run dev` or `pnpm run preview`), Vite serves the untouched full-resolution originals directly from `../Film photos/` at `/fullres/...` with no duplication or recompression.

## Updating Metadata / Adding Rolls

```bash
pnpm run ingest
```

Reads embedded EXIF directly from `../Film photos/<roll folder>/*.JPG`, parses roll number and film stock from folder names, generates WebP thumbnails into `public/thumbs/`, and updates `src/data/gallery.json` and `src/data/locations.json`.

## Deploying to Netlify + Cloudflare R2 (Full-Res Originals)

The Git repository and Netlify build only contain the lightweight web app, JSON manifests, and WebP thumbnails (~21 MB). To serve the ~1.1 GB of untouched full-res originals in production without recompression or egress costs:

1. Upload the roll folders (`09 Kodak UltraMax 400/`, …, `15 Fujifilm 400/`) to a public **Cloudflare R2** bucket (10 GB free storage, \$0 egress).
2. In Netlify Site Settings → Environment Variables, set:
   ```
   VITE_FULLRES_BASE_URL=https://<your-r2-public-domain>
   ```
3. Deploy `film-gallery-app` to Netlify (`netlify.toml` is preconfigured).
