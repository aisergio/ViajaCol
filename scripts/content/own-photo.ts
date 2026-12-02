/**
 * Foto propia del equipo para la portada (no viene de Wikimedia Commons).
 *
 *   node scripts/content/own-photo.ts <original.jpg> portada/<slug>
 *
 * Genera las mismas tres variantes WebP que `fetch-commons-images.ts` (ADR 0006: 480, 960 y 1600 px,
 * cada una con su presupuesto de peso) y actualiza la foto en `packages/content/data/portada.json`,
 * sin tocar sus textos. El original se queda con el equipo y no va al repositorio. `sharp` no copia
 * los metadatos del original (EXIF, GPS) a las variantes.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const PUBLIC_MEDIA = join(ROOT, 'apps', 'web', 'public', 'media');
const MANIFEST = join(ROOT, 'packages', 'content', 'data', 'portada.json');
const WIDTHS = [1600, 960, 480];
/** Los mismos presupuestos y calidades que las fotos del catálogo (ADR 0006). */
const BUDGET_KB: Record<number, number> = { 1600: 350, 960: 140, 480: 50 };
const QUALITY = { start: 75, min: 40, step: 5 };

type Variant = { data: Buffer; width: number; height: number; quality: number };

/** Codifica una variante con la mejor calidad que cabe en su presupuesto de peso. */
async function encode(source: Buffer, width: number): Promise<Variant> {
  for (let quality = QUALITY.start; ; quality -= QUALITY.step) {
    const { data, info } = await sharp(source)
      .rotate()
      .resize({ width, withoutEnlargement: true })
      .webp({ quality, effort: 5 })
      .toBuffer({ resolveWithObject: true });
    const fits = data.byteLength <= BUDGET_KB[width]! * 1024;
    if (fits || quality - QUALITY.step < QUALITY.min) {
      if (!fits)
        console.warn(`aviso: ${width} px sigue en ${(data.byteLength / 1024).toFixed(0)} KB`);
      return { data, width: info.width, height: info.height, quality };
    }
  }
}

const [sourcePath, key] = process.argv.slice(2);
if (!sourcePath || !key || !/^portada\/[a-z0-9-]+$/.test(key)) {
  console.error('Uso: own-photo.ts <original.jpg> portada/<slug>');
  process.exit(2);
}

const source = readFileSync(sourcePath);
const variants = new Map<number, Variant>();
for (const width of WIDTHS) variants.set(width, await encode(source, width));
const large = variants.get(1600)!;
// El hash cubre las tres variantes: si cambia cualquiera, cambia la dirección (caché inmutable).
const digest = createHash('sha256');
for (const width of WIDTHS) digest.update(variants.get(width)!.data);
const hash = digest.digest('hex').slice(0, 8);
const blur = await sharp(source).rotate().resize({ width: 16 }).webp({ quality: 40 }).toBuffer();

const [folder, slug] = key.split('/') as [string, string];
const dir = join(PUBLIC_MEDIA, folder);
mkdirSync(dir, { recursive: true });
for (const old of readdirSync(dir).filter((name) => name.startsWith(`${slug}-`))) {
  if (/^[0-9a-f]{8}-\d+\.webp$/.test(old.slice(slug.length + 1))) rmSync(join(dir, old));
}
for (const [width, variant] of variants) {
  writeFileSync(join(dir, `${slug}-${hash}-${width}.webp`), variant.data);
}

/**
 * El manifiesto actual, o uno vacío si todavía no existe. Se lee directamente, sin comprobar antes si
 * existe: así no queda un intervalo entre la comprobación y la escritura (CodeQL, js/file-system-race).
 */
function readManifest(): Record<string, unknown> {
  try {
    return JSON.parse(readFileSync(MANIFEST, 'utf8')) as Record<string, unknown>;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return {};
    throw error;
  }
}

const manifest = readManifest();
const photo = {
  key,
  hash,
  width: large.width,
  height: large.height,
  blur: `data:image/webp;base64,${blur.toString('base64')}`,
};
writeFileSync(MANIFEST, `${JSON.stringify({ ...manifest, ...photo }, null, 2)}\n`);

const sizes = WIDTHS.map((width) => {
  const variant = variants.get(width)!;
  return `${width}: ${(variant.data.byteLength / 1024).toFixed(0)} KB q${variant.quality}`;
});
console.log(`${key}: ${large.width}×${large.height}, ${sizes.join(' · ')}, hash ${hash}`);
