import fs from 'node:fs/promises';
import path from 'node:path';
import { HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { GalleryManifest } from '../src/types/gallery.ts';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const FILM_PHOTOS_DIR = path.resolve(ROOT_DIR, '../Film photos');
const MANIFEST_PATH = path.resolve(ROOT_DIR, 'src/data/gallery.json');
const CONCURRENCY = 6;

async function loadEnvFile(filePath: string) {
  try {
    const raw = await fs.readFile(filePath, 'utf-8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  } catch {
    // Optional file
  }
}

function requireEnv(name: string): string {
  const val = process.env[name]?.trim();
  if (!val) {
    throw new Error(
      `Missing required env var ${name}. Add it to film-gallery-app/.env.local (see .env.example).`,
    );
  }
  return val;
}

async function objectAlreadyMatches(
  client: S3Client,
  bucket: string,
  key: string,
  expectedBytes: number,
): Promise<boolean> {
  try {
    const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return head.ContentLength === expectedBytes;
  } catch {
    return false;
  }
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');

  await loadEnvFile(path.resolve(ROOT_DIR, '.env.local'));
  await loadEnvFile(path.resolve(ROOT_DIR, '.env'));

  const manifestRaw = await fs.readFile(MANIFEST_PATH, 'utf-8');
  const manifest = JSON.parse(manifestRaw) as GalleryManifest;
  const photos = manifest.photos;

  const totalBytes = photos.reduce((s, p) => s + p.fileSizeBytes, 0);
  console.log(
    `Found ${photos.length} full-resolution originals (${(totalBytes / 1024 / 1024 / 1024).toFixed(2)} GB).`,
  );

  if (dryRun) {
    console.log('\n[DRY RUN] Sample keys to upload:');
    for (const p of photos.slice(0, 5)) {
      console.log(`  - ${p.fullResPath} (${(p.fileSizeBytes / 1024 / 1024).toFixed(2)} MB)`);
    }
    console.log(`  ... and ${Math.max(0, photos.length - 5)} more.`);
    return;
  }

  const accountId = requireEnv('R2_ACCOUNT_ID');
  const accessKeyId = requireEnv('R2_ACCESS_KEY_ID');
  const secretAccessKey = requireEnv('R2_SECRET_ACCESS_KEY');
  const bucket = requireEnv('R2_BUCKET_NAME');

  const client = new S3Client({
    region: 'auto',
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });

  let nextIdx = 0;
  let uploaded = 0;
  let skipped = 0;
  let failed = 0;

  async function worker() {
    while (true) {
      const idx = nextIdx++;
      if (idx >= photos.length) break;

      const photo = photos[idx];
      const key = photo.fullResPath;
      const absPath = path.resolve(FILM_PHOTOS_DIR, key);
      const label = `[${idx + 1}/${photos.length}]`;

      try {
        const stat = await fs.stat(absPath);
        const exists = await objectAlreadyMatches(client, bucket, key, stat.size);
        if (exists) {
          skipped++;
          console.log(`${label} Skipped (already uploaded): ${key}`);
          continue;
        }

        const body = await fs.readFile(absPath);
        await client.send(
          new PutObjectCommand({
            Bucket: bucket,
            Key: key,
            Body: body,
            ContentType: 'image/jpeg',
            CacheControl: 'public, max-age=31536000, immutable',
          }),
        );
        uploaded++;
        console.log(
          `${label} Uploaded: ${key} (${(stat.size / 1024 / 1024).toFixed(2)} MB)`,
        );
      } catch (err) {
        failed++;
        console.error(`${label} FAILED: ${key}`, err);
      }
    }
  }

  console.log(`\nUploading to R2 bucket "${bucket}" (concurrency=${CONCURRENCY})...\n`);
  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  console.log(
    `\nDone! Uploaded: ${uploaded}, Skipped: ${skipped}, Failed: ${failed}.`,
  );
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
