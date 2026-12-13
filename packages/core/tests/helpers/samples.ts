import fs from 'node:fs';
import path from 'node:path';
import type { MetadataSegmentSource } from '../../src/types';

/**
 * Patterns to exclude from sample lists
 *
 * These files are intentionally without AI generation metadata,
 * used for testing edge cases like empty files or non-AI images.
 */
const EXCLUDED_PATTERNS = ['empty', 'gimp'];

/**
 * Vendor (commercial AI service) samples.
 *
 * These images carry only a vendor's declaration (a C2PA manifest, an AIGC
 * label, an XMP DigitalSourceType or an xAI signature) and NO generation
 * parameters, so they are not handled by the SD-tool parsers. They live in
 * their own directory tree (samples/vendor/<format>/), so the
 * generation-metadata sweeps never see them; they are exercised by
 * tests/samples/vendor.test.ts.
 * `info` is the exact VendorInfo each one must produce.
 */
export const VENDOR_SAMPLES = [
  {
    format: 'png',
    filename: 'chatgpt-image2.png',
    info: {
      vendor: 'openai',
      product: 'gpt-image',
      source: 'c2pa',
      media: 'image',
    },
  },
  {
    format: 'png',
    filename: 'chatgpt-image2-latest.png',
    info: {
      vendor: 'openai',
      product: 'ChatGPT',
      source: 'c2pa',
      media: 'image',
    },
  },
  {
    format: 'png',
    filename: 'gemini_3.1pro.png',
    info: { vendor: 'google', source: 'c2pa', media: 'image' },
  },
  {
    format: 'png',
    filename: 'gemini_unknown.png',
    info: { vendor: 'google', source: 'c2pa', media: 'image' },
  },
  {
    format: 'png',
    filename: 'kling.png',
    info: {
      vendor: 'kuaishou',
      product: 'Kling AI',
      source: 'c2pa',
      media: 'image',
    },
  },
  {
    format: 'png',
    filename: 'yuanbao.png',
    info: { vendor: 'tencent', source: 'aigc', media: 'image' },
  },
  {
    format: 'jpg',
    filename: 'gemini_3.1pro-latest.jpg',
    info: { vendor: 'google', source: 'c2pa', media: 'image' },
  },
  {
    format: 'jpg',
    filename: 'grok-imagine2.jpg',
    info: {
      vendor: 'xai',
      product: 'Grok Imagine',
      source: 'c2pa',
      media: 'image',
    },
  },
  {
    format: 'jpg',
    filename: 'dreamina.jpeg',
    info: {
      vendor: 'bytedance',
      product: 'Dreamina/7.5.0',
      source: 'c2pa',
      media: 'image',
    },
  },
  {
    format: 'jpg',
    filename: 'muse-free.jpg',
    info: { vendor: 'unknown', source: 'xmp', media: 'image' },
  },
  {
    format: 'webp',
    filename: 'muse.webp',
    info: { vendor: 'meta', source: 'xmp', media: 'image' },
  },
] as const;

/**
 * Files whose raw metadata cannot stay identical through a cross-format
 * round trip, by exact file name
 *
 * A PNG with `prompt`/`workflow` chunks always writes the Make(0x010F)
 * "workflow:..." + Model(0x0110) "prompt:..." tag pair — byte-for-byte the
 * same layout the official Save Animated WEBP node writes, and the only one
 * ComfyUI's own frontend reads natively for WebP drag-and-drop (see
 * convertComfyUIPngToSegments). JPEG/WebP files in another layout therefore
 * can't stay raw-identical through a PNG round-trip:
 * - comfyui-save-image-extended.jpeg / .webp: labelled, but Title Case and
 *   the opposite tag (ImageDescription "Workflow: " + Make "Prompt: ")
 * - comfyui-saveimage-plus.jpg / .webp: a single exifUserComment JSON
 *   envelope, not the labelled tag pair
 *
 * Any other PNG chunk next to a prompt graph (the `parameters` text some
 * save nodes add) has no slot in that tag pair and is intentionally
 * dropped, and so is the UserComment holding that text in JPEG/WebP:
 * - comfyui-comfy-image-saver.png, comfyui-saveimagewithmetadata.png
 * - comfyui-comfy-image-saver-with-workflow.jpeg
 *
 * Easy Diffusion PNGs hold one text chunk per request field, so the typed
 * JSON values of a JPEG/WebP (`"seed": 530900047`, `"clip_skip": false`,
 * `"use_upscale": null`, LoRA arrays) come back as strings after a PNG
 * round-trip:
 * - easy-diffusion.jpeg, easy-diffusion-lora.webp,
 *   easy-diffusion-single-lora.webp
 *
 * The other files of these tools do round-trip raw-identical and are
 * compared: the PNGs of save-image-extended, saveimage-plus and Easy
 * Diffusion, and the text-only JPEG/WebP of comfy-image-saver and
 * SaveImageWithMetaData. Parsed metadata is compared for every file.
 */
const RAW_MISMATCH_EXPECTED: ReadonlySet<string> = new Set([
  'comfyui-save-image-extended.jpeg',
  'comfyui-save-image-extended.webp',
  'comfyui-saveimage-plus.jpg',
  'comfyui-saveimage-plus.webp',
  'comfyui-comfy-image-saver.png',
  'comfyui-comfy-image-saver-with-workflow.jpeg',
  'comfyui-saveimagewithmetadata.png',
  'easy-diffusion.jpeg',
  'easy-diffusion-lora.webp',
  'easy-diffusion-single-lora.webp',
]);

/**
 * PNG chunks a PNG → JPEG/WebP → PNG round trip drops, by tool prefix
 *
 * Dezgo PNGs hold the job record twice: JSON in GenInfo (with GenCode beside
 * it) and YAML in the eXIf UserComment. JPEG/WebP carry only the EXIF, so
 * GenInfo and GenCode do not come back; the eXIf chunk does, and parsed
 * metadata still matches (the YAML holds the same record).
 */
const DROPPED_PNG_CHUNKS: ReadonlyMap<string, readonly string[]> = new Map([
  ['dezgo', ['GenInfo', 'GenCode']],
]);

/**
 * JPEG/WebP segments a JPEG/WebP → PNG → JPEG/WebP round trip drops, by
 * tool prefix
 *
 * Fooocus writes its version to the Exif Software tag of a JPEG/WebP, but a
 * Fooocus PNG has no chunk for it, so the tag does not come back.
 */
const DROPPED_SEGMENTS: ReadonlyMap<
  string,
  readonly MetadataSegmentSource['type'][]
> = new Map([['fooocus', ['exifSoftware']]]);

/**
 * Files written before their tool switched from tEXt to iTXt, by exact name
 *
 * Stability Matrix before v2.16.0 stored non-Latin-1 text in tEXt chunks
 * (raw UTF-8, a PNG spec violation it fixed in #1535). The converter
 * emulates the fixed writer, so after a JPEG/WebP round-trip those chunks
 * come back as iTXt. Everything else about their raw chunks (keyword order,
 * text, iTXt fields) is still compared, see expectRawEqual's
 * allowItxtUpgrade. `stability-matrix-lora` was written by the fixed version
 * and gets the strict comparison, hence exact names instead of the prefix
 * rule.
 */
const ITXT_UPGRADE_EXPECTED = [
  'stability-matrix',
  'stability-matrix-hires',
  'stability-matrix-upscale',
];

/**
 * Get the samples directory path for a given format
 */
function getSamplesDir(format: 'png' | 'jpg' | 'webp'): string {
  return path.join(__dirname, '../../../../samples', format);
}

/**
 * Check if a filename should be excluded from sample lists
 */
function isExcluded(filename: string): boolean {
  const baseName = path.basename(filename, path.extname(filename));
  return EXCLUDED_PATTERNS.some(
    (pattern) => baseName === pattern || baseName.startsWith(`${pattern}-`),
  );
}

/**
 * Check if a file is expected to have raw metadata mismatch after cross-format round-trip
 *
 * Returns true for files that have intentional raw differences due to format normalization.
 * Parsed metadata should still match - only raw comparison is skipped for these files.
 */
export function isRawMismatchExpected(filename: string): boolean {
  return RAW_MISMATCH_EXPECTED.has(path.basename(filename));
}

/**
 * The files {@link isRawMismatchExpected} names, so that a test can check
 * each of them still exists and still differs after a round trip
 */
export function rawMismatchExpectedFiles(): string[] {
  return [...RAW_MISMATCH_EXPECTED];
}

/**
 * PNG chunks a cross-format round trip of this PNG drops by design
 *
 * See DROPPED_PNG_CHUNKS; empty for every other file.
 */
export function droppedPngChunks(filename: string): readonly string[] {
  if (path.extname(filename).toLowerCase() !== '.png') return [];
  const baseName = path.basename(filename, path.extname(filename));
  for (const [prefix, keywords] of DROPPED_PNG_CHUNKS) {
    if (baseName === prefix || baseName.startsWith(`${prefix}-`)) {
      return keywords;
    }
  }
  return [];
}

/**
 * JPEG/WebP segments a round trip through PNG drops by design
 *
 * See DROPPED_SEGMENTS; empty for every other file.
 */
export function droppedSegments(
  filename: string,
): readonly MetadataSegmentSource['type'][] {
  const baseName = path.basename(filename, path.extname(filename));
  for (const [prefix, sources] of DROPPED_SEGMENTS) {
    if (baseName === prefix || baseName.startsWith(`${prefix}-`)) {
      return sources;
    }
  }
  return [];
}

/**
 * Check if a PNG may come back with tEXt chunks upgraded to iTXt
 *
 * See ITXT_UPGRADE_EXPECTED. The raw comparison still runs for these files;
 * only that one difference is tolerated.
 */
export function isItxtUpgradeExpected(filename: string): boolean {
  const baseName = path.basename(filename, path.extname(filename));
  return ITXT_UPGRADE_EXPECTED.includes(baseName);
}

/**
 * List every image file in a format directory, the ones without generation
 * metadata (empty, gimp) included
 *
 * @param format - The image format directory to scan
 * @returns Array of filenames (not full paths)
 */
export function listSampleFiles(format: 'png' | 'jpg' | 'webp'): string[] {
  const dir = getSamplesDir(format);
  const files = fs.readdirSync(dir);

  return files
    .filter((file) => {
      const ext = path.extname(file).toLowerCase();
      const validExtensions =
        format === 'png'
          ? ['.png']
          : format === 'jpg'
            ? ['.jpg', '.jpeg']
            : ['.webp'];
      return validExtensions.includes(ext);
    })
    .sort();
}

/**
 * List all sample files in a format directory, excluding non-metadata files
 *
 * @param format - The image format directory to scan
 * @returns Array of filenames (not full paths)
 */
function listSamples(format: 'png' | 'jpg' | 'webp'): string[] {
  return listSampleFiles(format).filter((file) => !isExcluded(file));
}

/**
 * Load a sample file as Uint8Array
 *
 * @param format - The image format
 * @param filename - The filename within the format directory
 * @returns The file contents as Uint8Array
 */
export function loadSample(
  format: 'png' | 'jpg' | 'webp',
  filename: string,
): Uint8Array {
  const filePath = path.join(getSamplesDir(format), filename);
  return new Uint8Array(fs.readFileSync(filePath));
}

/**
 * Load a vendor (commercial AI service) sample file as Uint8Array
 *
 * Vendor fixtures live under samples/vendor/<format>/, separate from the
 * generation-metadata samples in samples/<format>/, so they are never picked
 * up by the generation sample sweeps.
 *
 * @param format - The image format
 * @param filename - The filename within samples/vendor/<format>/
 * @returns The file contents as Uint8Array
 */
export function loadVendorSample(
  format: 'png' | 'jpg' | 'webp',
  filename: string,
): Uint8Array {
  const filePath = path.join(
    __dirname,
    '../../../../samples/vendor',
    format,
    filename,
  );
  return new Uint8Array(fs.readFileSync(filePath));
}

/**
 * Pre-computed sample lists for each format
 *
 * These are computed once at module load time and reused across tests.
 * Only includes files with AI generation metadata (excludes empty, gimp, etc.)
 */
export const PNG_SAMPLES = listSamples('png');
export const JPEG_SAMPLES = listSamples('jpg');
export const WEBP_SAMPLES = listSamples('webp');

/**
 * Stealth PNGInfo carriers among the samples, by where the bits sit
 *
 * - Alpha, PNG: every NovelAI PNG, the alpha variants of the two stealth
 *   extensions, and forge.png, which carries stealth data although its
 *   name does not say so.
 * - RGB, PNG: the RGB variants of the extensions and the two
 *   forge-classic-lora files, RGB PNGs that carry stealth data as well.
 * - WebP: NovelAI writes stealth data into the alpha of its lossless WebP
 *   exports too.
 */
export const STEALTH_ALPHA_PNG_SAMPLES = PNG_SAMPLES.filter(
  (name) =>
    name.startsWith('novelai-') ||
    name.includes('-stealth-alpha-') ||
    name === 'forge.png',
);
export const STEALTH_RGB_PNG_SAMPLES = PNG_SAMPLES.filter(
  (name) =>
    name.includes('-stealth-rgb-') || name.startsWith('forge-classic-lora'),
);
export const STEALTH_WEBP_SAMPLES = WEBP_SAMPLES.filter((name) =>
  name.startsWith('novelai-'),
);

/**
 * Load a video sample file as Uint8Array
 *
 * Generation-metadata videos live under samples/<container>/ like images;
 * vendor videos live under samples/vendor/mp4/.
 *
 * @param dir - Directory within samples/ (e.g. 'mp4', 'vendor/mp4')
 * @param filename - The filename within that directory
 * @returns The file contents as Uint8Array
 */
export function loadVideoSample(dir: string, filename: string): Uint8Array {
  const filePath = path.join(__dirname, '../../../../samples', dir, filename);
  return new Uint8Array(fs.readFileSync(filePath));
}
