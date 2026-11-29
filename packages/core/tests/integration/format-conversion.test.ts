import { describe, expect, it } from 'vitest';
import { type ParseResult, read, write } from '../../src/index';
import type { MetadataSegment } from '../../src/types';
import {
  createMinimalJpeg,
  createMinimalPng,
  createMinimalWebp,
} from '../helpers/minimal-images';
import { expectNovelAIRawEqual, expectRawEqual } from '../helpers/raw-equal';
import { expectRawStructure } from '../helpers/raw-structure';
import {
  JPEG_SAMPLES,
  loadSample,
  PNG_SAMPLES,
  WEBP_SAMPLES,
} from '../helpers/samples';

/**
 * Empty metadata for stripping all AI generation data
 */
const EMPTY_METADATA: ParseResult = { status: 'empty' };

describe('Format conversion accuracy', () => {
  // Minimal images for conversion targets
  const getJpegBase = createMinimalJpeg;
  const getWebpBase = createMinimalWebp;
  const getPngBase = createMinimalPng;

  // ============================================================================
  // Same-format conversions
  // ============================================================================

  describe('PNG → PNG', () => {
    for (const filename of PNG_SAMPLES) {
      it(`should preserve metadata for ${filename}`, () => {
        const original = loadSample('png', filename);
        const parseResult = read(original, { strict: true });
        expect(parseResult.status).toBe('success');
        if (parseResult.status !== 'success') return;

        const converted = write(original, parseResult);
        expect(converted.ok).toBe(true);
        if (!converted.ok) return;

        const convertedRead = read(converted.value, { strict: true });
        expect(convertedRead.status).toBe('success');
        if (convertedRead.status !== 'success') return;

        // Full metadata comparison
        expect(convertedRead.metadata).toEqual(parseResult.metadata);

        // Raw structure verification
        expectRawStructure(
          convertedRead.raw,
          parseResult.metadata.software,
          'png',
        );

        // Written back to its own format, the raw metadata is as it was read
        expectRawEqual(convertedRead.raw, parseResult.raw);
      });
    }
  });

  describe('JPEG → JPEG', () => {
    for (const filename of JPEG_SAMPLES) {
      it(`should preserve metadata for ${filename}`, () => {
        const original = loadSample('jpg', filename);
        const parseResult = read(original, { strict: true });
        expect(parseResult.status).toBe('success');
        if (parseResult.status !== 'success') return;

        const converted = write(original, parseResult);
        expect(converted.ok).toBe(true);
        if (!converted.ok) return;

        const convertedRead = read(converted.value, { strict: true });
        expect(convertedRead.status).toBe('success');
        if (convertedRead.status !== 'success') return;

        // Full metadata comparison
        expect(convertedRead.metadata).toEqual(parseResult.metadata);

        // Raw structure verification
        expectRawStructure(
          convertedRead.raw,
          parseResult.metadata.software,
          'jpeg',
        );

        // Written back to its own format, the raw metadata is as it was
        // read. NovelAI lists its IFD0 tags in an order of its own
        if (filename.startsWith('novelai')) {
          expectNovelAIRawEqual(convertedRead.raw, parseResult.raw);
        } else {
          expectRawEqual(convertedRead.raw, parseResult.raw);
        }
      });
    }
  });

  describe('WebP → WebP', () => {
    for (const filename of WEBP_SAMPLES) {
      it(`should preserve metadata for ${filename}`, () => {
        const original = loadSample('webp', filename);
        const parseResult = read(original, { strict: true });
        expect(parseResult.status).toBe('success');
        if (parseResult.status !== 'success') return;

        const converted = write(original, parseResult);
        expect(converted.ok).toBe(true);
        if (!converted.ok) return;

        const convertedRead = read(converted.value, { strict: true });
        expect(convertedRead.status).toBe('success');
        if (convertedRead.status !== 'success') return;

        // Full metadata comparison
        expect(convertedRead.metadata).toEqual(parseResult.metadata);

        // Raw structure verification
        expectRawStructure(
          convertedRead.raw,
          parseResult.metadata.software,
          'webp',
        );

        // Written back to its own format, the raw metadata is as it was
        // read. NovelAI lists its IFD0 tags in an order of its own
        if (filename.startsWith('novelai')) {
          expectNovelAIRawEqual(convertedRead.raw, parseResult.raw);
        } else {
          expectRawEqual(convertedRead.raw, parseResult.raw);
        }
      });
    }
  });

  // ============================================================================
  // Cross-format conversions: PNG source
  // ============================================================================

  describe('PNG → JPEG', () => {
    for (const filename of PNG_SAMPLES) {
      it(`should preserve metadata for ${filename}`, () => {
        const pngData = loadSample('png', filename);
        const parseResult = read(pngData, { strict: true });
        expect(parseResult.status).toBe('success');
        if (parseResult.status !== 'success') return;

        const converted = write(getJpegBase(), parseResult);
        expect(converted.ok).toBe(true);
        if (!converted.ok) return;

        const convertedRead = read(converted.value, { strict: true });
        expect(convertedRead.status).toBe('success');
        if (convertedRead.status !== 'success') return;

        // Full metadata comparison
        expect(convertedRead.metadata).toEqual(parseResult.metadata);

        // Raw structure verification
        expectRawStructure(
          convertedRead.raw,
          parseResult.metadata.software,
          'jpeg',
        );
      });
    }
  });

  describe('PNG → WebP', () => {
    for (const filename of PNG_SAMPLES) {
      it(`should preserve metadata for ${filename}`, () => {
        const pngData = loadSample('png', filename);
        const parseResult = read(pngData, { strict: true });
        expect(parseResult.status).toBe('success');
        if (parseResult.status !== 'success') return;

        const converted = write(getWebpBase(), parseResult);
        expect(converted.ok).toBe(true);
        if (!converted.ok) return;

        const convertedRead = read(converted.value, { strict: true });
        expect(convertedRead.status).toBe('success');
        if (convertedRead.status !== 'success') return;

        // Full metadata comparison
        expect(convertedRead.metadata).toEqual(parseResult.metadata);

        // Raw structure verification
        expectRawStructure(
          convertedRead.raw,
          parseResult.metadata.software,
          'webp',
        );
      });
    }
  });

  // ============================================================================
  // Cross-format conversions: JPEG source
  // ============================================================================

  describe('JPEG → PNG', () => {
    for (const filename of JPEG_SAMPLES) {
      it(`should preserve metadata for ${filename}`, () => {
        const jpegData = loadSample('jpg', filename);
        const parseResult = read(jpegData, { strict: true });
        expect(parseResult.status).toBe('success');
        if (parseResult.status !== 'success') return;

        const converted = write(getPngBase(), parseResult);
        expect(converted.ok).toBe(true);
        if (!converted.ok) return;

        const convertedRead = read(converted.value, { strict: true });
        expect(convertedRead.status).toBe('success');
        if (convertedRead.status !== 'success') return;

        // Full metadata comparison
        expect(convertedRead.metadata).toEqual(parseResult.metadata);

        // Raw structure verification
        expectRawStructure(
          convertedRead.raw,
          parseResult.metadata.software,
          'png',
        );
      });
    }
  });

  describe('JPEG → WebP', () => {
    for (const filename of JPEG_SAMPLES) {
      it(`should preserve metadata for ${filename}`, () => {
        const jpegData = loadSample('jpg', filename);
        const parseResult = read(jpegData, { strict: true });
        expect(parseResult.status).toBe('success');
        if (parseResult.status !== 'success') return;

        const converted = write(getWebpBase(), parseResult);
        expect(converted.ok).toBe(true);
        if (!converted.ok) return;

        const convertedRead = read(converted.value, { strict: true });
        expect(convertedRead.status).toBe('success');
        if (convertedRead.status !== 'success') return;

        // Full metadata comparison
        expect(convertedRead.metadata).toEqual(parseResult.metadata);

        // Raw structure verification
        expectRawStructure(
          convertedRead.raw,
          parseResult.metadata.software,
          'webp',
        );
      });
    }
  });

  // ============================================================================
  // Cross-format conversions: WebP source
  // ============================================================================

  describe('WebP → PNG', () => {
    for (const filename of WEBP_SAMPLES) {
      it(`should preserve metadata for ${filename}`, () => {
        const webpData = loadSample('webp', filename);
        const parseResult = read(webpData, { strict: true });
        expect(parseResult.status).toBe('success');
        if (parseResult.status !== 'success') return;

        const converted = write(getPngBase(), parseResult);
        expect(converted.ok).toBe(true);
        if (!converted.ok) return;

        const convertedRead = read(converted.value, { strict: true });
        expect(convertedRead.status).toBe('success');
        if (convertedRead.status !== 'success') return;

        // Full metadata comparison
        expect(convertedRead.metadata).toEqual(parseResult.metadata);

        // Raw structure verification
        expectRawStructure(
          convertedRead.raw,
          parseResult.metadata.software,
          'png',
        );
      });
    }
  });

  describe('WebP → JPEG', () => {
    for (const filename of WEBP_SAMPLES) {
      it(`should preserve metadata for ${filename}`, () => {
        const webpData = loadSample('webp', filename);
        const parseResult = read(webpData, { strict: true });
        expect(parseResult.status).toBe('success');
        if (parseResult.status !== 'success') return;

        const converted = write(getJpegBase(), parseResult);
        expect(converted.ok).toBe(true);
        if (!converted.ok) return;

        const convertedRead = read(converted.value, { strict: true });
        expect(convertedRead.status).toBe('success');
        if (convertedRead.status !== 'success') return;

        // Full metadata comparison
        expect(convertedRead.metadata).toEqual(parseResult.metadata);

        // Raw structure verification
        expectRawStructure(
          convertedRead.raw,
          parseResult.metadata.software,
          'jpeg',
        );
      });
    }
  });

  // ============================================================================
  // Empty file conversions (no AI metadata)
  // ============================================================================

  /**
   * Empty sample files for edge case testing
   */
  const EMPTY_SAMPLES = {
    png: 'empty.png',
    jpg: 'empty.jpg',
    webp: 'empty.webp',
  } as const;

  describe('Empty file conversions', () => {
    it('should maintain empty status: PNG → JPEG → WebP → PNG', () => {
      // Start with empty PNG
      const pngData = loadSample('png', EMPTY_SAMPLES.png);
      const pngRead = read(pngData, { strict: true });
      expect(pngRead.status).toBe('empty');

      // PNG → JPEG
      const jpegConverted = write(getJpegBase(), EMPTY_METADATA);
      expect(jpegConverted.ok).toBe(true);
      if (!jpegConverted.ok) return;

      const jpegRead = read(jpegConverted.value, { strict: true });
      expect(jpegRead.status).toBe('empty');

      // JPEG → WebP
      const webpConverted = write(getWebpBase(), EMPTY_METADATA);
      expect(webpConverted.ok).toBe(true);
      if (!webpConverted.ok) return;

      const webpRead = read(webpConverted.value, { strict: true });
      expect(webpRead.status).toBe('empty');

      // WebP → PNG
      const pngConverted = write(getPngBase(), EMPTY_METADATA);
      expect(pngConverted.ok).toBe(true);
      if (!pngConverted.ok) return;

      const finalRead = read(pngConverted.value, { strict: true });
      expect(finalRead.status).toBe('empty');
    });

    it('should maintain empty status: JPEG → PNG', () => {
      const jpegData = loadSample('jpg', EMPTY_SAMPLES.jpg);
      const jpegRead = read(jpegData, { strict: true });
      expect(jpegRead.status).toBe('empty');

      const pngConverted = write(getPngBase(), EMPTY_METADATA);
      expect(pngConverted.ok).toBe(true);
      if (!pngConverted.ok) return;

      const pngRead = read(pngConverted.value, { strict: true });
      expect(pngRead.status).toBe('empty');
    });

    it('should maintain empty status: WebP → JPEG', () => {
      const webpData = loadSample('webp', EMPTY_SAMPLES.webp);
      const webpRead = read(webpData, { strict: true });
      expect(webpRead.status).toBe('empty');

      const jpegConverted = write(getJpegBase(), EMPTY_METADATA);
      expect(jpegConverted.ok).toBe(true);
      if (!jpegConverted.ok) return;

      const jpegRead = read(jpegConverted.value, { strict: true });
      expect(jpegRead.status).toBe('empty');
    });
  });

  // ============================================================================
  // GIMP file conversions (unrecognized metadata)
  // ============================================================================

  /**
   * GIMP sample files for unrecognized metadata testing
   */
  const GIMP_SAMPLES = {
    png: 'gimp.png',
    jpg: 'gimp.jpg',
    webp: 'gimp.webp',
  } as const;

  describe('GIMP file conversions (unrecognized metadata)', () => {
    // Same-format write: metadata should be preserved with raw equality
    it('should preserve GIMP PNG metadata when writing to different PNG', () => {
      const gimpData = loadSample('png', GIMP_SAMPLES.png);
      const gimpRead = read(gimpData, { strict: true });
      expect(gimpRead.status).toBe('unrecognized');
      if (gimpRead.status !== 'unrecognized') return;

      // Write to different PNG file (same format)
      const result = write(getPngBase(), gimpRead);
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      // No warning for same format
      expect(result.warning).toBeUndefined();

      // Metadata should be preserved
      const reread = read(result.value, { strict: true });
      expect(reread.status).toBe('unrecognized');
      if (reread.status !== 'unrecognized') return;

      // Raw should be equal
      expectRawEqual(reread.raw, gimpRead.raw);
    });

    it('should preserve GIMP JPEG metadata when writing to different JPEG', () => {
      const gimpData = loadSample('jpg', GIMP_SAMPLES.jpg);
      const gimpRead = read(gimpData, { strict: true });
      expect(gimpRead.status).toBe('unrecognized');
      if (gimpRead.status !== 'unrecognized') return;

      // Write to different JPEG file (same format)
      const result = write(getJpegBase(), gimpRead);
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      // No warning for same format
      expect(result.warning).toBeUndefined();

      // Metadata should be preserved
      const reread = read(result.value, { strict: true });
      expect(reread.status).toBe('unrecognized');
      if (reread.status !== 'unrecognized') return;

      // Raw should be equal
      expectRawEqual(reread.raw, gimpRead.raw);
    });

    it('should preserve GIMP WebP metadata when writing to different WebP', () => {
      const gimpData = loadSample('webp', GIMP_SAMPLES.webp);
      const gimpRead = read(gimpData, { strict: true });
      expect(gimpRead.status).toBe('unrecognized');
      if (gimpRead.status !== 'unrecognized') return;

      // Write to different WebP file (same format)
      const result = write(getWebpBase(), gimpRead);
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      // No warning for same format
      expect(result.warning).toBeUndefined();

      // Metadata should be preserved
      const reread = read(result.value, { strict: true });
      expect(reread.status).toBe('unrecognized');
      if (reread.status !== 'unrecognized') return;

      // Raw should be equal
      expectRawEqual(reread.raw, gimpRead.raw);
    });

    // Cross-format write: metadata should be dropped (by design)
    it('should drop GIMP PNG metadata when converting to JPEG', () => {
      const gimpData = loadSample('png', GIMP_SAMPLES.png);
      const gimpRead = read(gimpData, { strict: true });
      expect(gimpRead.status).toBe('unrecognized');

      // Write to different format (PNG → JPEG)
      const result = write(getJpegBase(), gimpRead);
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      // Warning should indicate metadata was dropped
      expect(result.warning).toBeDefined();
      expect(result.warning?.type).toBe('metadataDropped');
      expect(result.warning?.reason).toBe('unrecognizedCrossFormat');

      // Metadata should be empty after cross-format write
      const reread = read(result.value, { strict: true });
      expect(reread.status).toBe('empty');
    });

    it('should drop GIMP PNG metadata when converting to WebP', () => {
      const gimpData = loadSample('png', GIMP_SAMPLES.png);
      const gimpRead = read(gimpData, { strict: true });
      expect(gimpRead.status).toBe('unrecognized');

      // Write to different format (PNG → WebP)
      const result = write(getWebpBase(), gimpRead);
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      // Warning should indicate metadata was dropped
      expect(result.warning).toBeDefined();
      expect(result.warning?.type).toBe('metadataDropped');
      expect(result.warning?.reason).toBe('unrecognizedCrossFormat');

      // Metadata should be empty after cross-format write
      const reread = read(result.value, { strict: true });
      expect(reread.status).toBe('empty');
    });

    it('should drop GIMP JPEG metadata when converting to PNG', () => {
      const gimpData = loadSample('jpg', GIMP_SAMPLES.jpg);
      const gimpRead = read(gimpData, { strict: true });
      expect(gimpRead.status).toBe('unrecognized');

      // Write to different format (JPEG → PNG)
      const result = write(getPngBase(), gimpRead);
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      // Warning should indicate metadata was dropped
      expect(result.warning).toBeDefined();
      expect(result.warning?.type).toBe('metadataDropped');
      expect(result.warning?.reason).toBe('unrecognizedCrossFormat');

      // Metadata should be empty after cross-format write
      const reread = read(result.value, { strict: true });
      expect(reread.status).toBe('empty');
    });
  });
});

/**
 * Find the TIFF structure of an image's Exif: the APP1 segment of a JPEG
 * or the EXIF chunk of a WebP, without the "Exif\0\0" header if present
 */
function findExifTiff(data: Uint8Array): Uint8Array {
  const header = new TextEncoder().encode('Exif\0\0');
  const hasHeader = (at: number) => header.every((b, i) => data[at + i] === b);
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);

  if (data[0] === 0xff && data[1] === 0xd8) {
    let offset = 2;
    while (offset + 4 <= data.length && data[offset] === 0xff) {
      const length = view.getUint16(offset + 2);
      if (data[offset + 1] === 0xe1 && hasHeader(offset + 4)) {
        return data.subarray(offset + 10, offset + 2 + length);
      }
      offset += 2 + length;
    }
  } else {
    let offset = 12;
    while (offset + 8 <= data.length) {
      const id = String.fromCharCode(...data.subarray(offset, offset + 4));
      const size = view.getUint32(offset + 4, true);
      if (id === 'EXIF') {
        const start = offset + 8;
        return data.subarray(
          hasHeader(start) ? start + 6 : start,
          start + size,
        );
      }
      offset += 8 + size + (size % 2);
    }
  }
  throw new Error('No Exif found');
}

/**
 * List the tags of a TIFF's IFD0 and Exif IFD as "<ifd>:<tag>/<type>",
 * sorted, with the encoding prefix of a UserComment appended
 */
function listExifTags(tiff: Uint8Array): string[] {
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
  const le = tiff[0] === 0x49;
  const tags: string[] = [];

  const scan = (ifdOffset: number, ifd: string) => {
    const count = view.getUint16(ifdOffset, le);
    for (let i = 0; i < count; i++) {
      const entry = ifdOffset + 2 + i * 12;
      const tag = view.getUint16(entry, le);
      const type = view.getUint16(entry + 2, le);
      const value = view.getUint32(entry + 8, le);
      const name = `${ifd}:${tag.toString(16).padStart(4, '0')}/${type}`;
      if (tag === 0x9286) {
        const prefix = tiff.subarray(value, value + 8);
        tags.push(`${name} ${String.fromCharCode(...prefix)}`);
      } else {
        tags.push(name);
      }
      if (tag === 0x8769) scan(value, 'exif');
    }
  };

  scan(view.getUint32(4, le), 'ifd0');
  return tags.sort();
}

describe('NovelAI Exif layout', () => {
  const novelaiPngs = PNG_SAMPLES.filter((f) => f.startsWith('novelai'));

  // NovelAI's own WebP: DocumentName, ImageDescription and Software in
  // IFD0, UserComment with the ASCII prefix in the Exif IFD
  const nativeTags = listExifTags(
    findExifTiff(loadSample('webp', 'novelai-v5-full.webp')),
  );

  it("should match every NovelAI WebP sample's tags", () => {
    for (const filename of WEBP_SAMPLES.filter((f) =>
      f.startsWith('novelai'),
    )) {
      const tags = listExifTags(findExifTiff(loadSample('webp', filename)));
      expect(tags, filename).toEqual(nativeTags);
    }
  });

  for (const filename of novelaiPngs) {
    for (const target of ['jpeg', 'webp'] as const) {
      it(`should write ${filename} to ${target.toUpperCase()} with those tags`, () => {
        const parseResult = read(loadSample('png', filename), { strict: true });
        const base =
          target === 'jpeg' ? createMinimalJpeg() : createMinimalWebp();

        const result = write(base, parseResult);
        expect(result.ok).toBe(true);
        if (!result.ok) return;

        expect(listExifTags(findExifTiff(result.value))).toEqual(nativeTags);
      });
    }
  }
});

/**
 * A NovelAI WebP sample with another Description, in both the
 * ImageDescription and the UserComment JSON, keeping the sample's layout
 *
 * @returns The written file and the ImageDescription it holds
 */
function novelaiWebpWithDescription(filename: string, description: string) {
  const original = loadSample('webp', filename);
  const parsed = read(original, { strict: true });
  if (parsed.status !== 'success' || parsed.raw.format !== 'webp') {
    throw new Error(`${filename} did not parse`);
  }
  // NovelAI prefixes a non-empty Description from V4 on
  const prefix =
    filename === 'novelai-v3.webp' || description === '' ? '' : '\0\0\0\0';
  const segments = parsed.raw.segments.map((segment) => {
    if (segment.source.type === 'exifImageDescription') {
      return {
        source: { type: segment.source.type },
        data: prefix + description,
      };
    }
    if (segment.source.type === 'exifUserComment') {
      const json = JSON.parse(segment.data);
      return {
        ...segment,
        data: JSON.stringify({ ...json, Description: prefix + description }),
      };
    }
    return segment;
  });
  const written = write(original, {
    ...parsed,
    raw: { format: 'webp', segments },
  });
  if (!written.ok) throw new Error(`${filename} did not write`);
  return { data: written.value, imageDescription: prefix + description };
}

describe('NovelAI Description', () => {
  // Texts the reader used to change (trimmed, dropped when empty, split at
  // "word: "), in the V3 layout (no NUL bytes) and the V5 one
  const cases: [file: string, description: string][] = [
    ['novelai-v3.webp', ''],
    ['novelai-v3.webp', ' 1girl, solo'],
    ['novelai-v3.webp', 'artist: wlop, 1girl'],
    ['novelai-v5-full.webp', '1girl, #テスト\n'],
    ['novelai-v5-full.webp', '  '],
    ['novelai-v5-full.webp', ''],
  ];

  for (const [filename, description] of cases) {
    it(`should keep ${JSON.stringify(description)} from ${filename}`, () => {
      const { data, imageDescription } = novelaiWebpWithDescription(
        filename,
        description,
      );
      const webp = read(data, { strict: true });
      expect(webp.status).toBe('success');
      if (webp.status !== 'success' || webp.raw.format !== 'webp') return;

      // The reader returns the ImageDescription as written...
      expect(
        webp.raw.segments.find((s) => s.source.type === 'exifImageDescription'),
      ).toEqual({
        source: { type: 'exifImageDescription' },
        data: imageDescription,
      });

      // ...the PNG Description holds the same text...
      const png = write(createMinimalPng(), webp);
      expect(png.ok).toBe(true);
      if (!png.ok) return;
      const pngRead = read(png.value, { strict: true });
      expect(pngRead.status).toBe('success');
      if (pngRead.status !== 'success' || pngRead.raw.format !== 'png') return;
      expect(
        pngRead.raw.chunks.find((c) => c.keyword === 'Description')?.text,
      ).toBe(description);

      // ...and the WebP written from that PNG matches the original
      const back = write(createMinimalWebp(), pngRead);
      expect(back.ok).toBe(true);
      if (!back.ok) return;
      const backRead = read(back.value, { strict: true });
      expect(backRead.status).toBe('success');
      if (backRead.status !== 'success') return;
      expectNovelAIRawEqual(backRead.raw, webp.raw);
    });
  }
});

describe('NovelAI PNG and WebP of the same request', () => {
  // novelai-v3-i2i-empty.png and .webp: the same img2img request, saved
  // once in each format. They differ only in what each generation draws
  // anew, and in the spelling of the time key, which NovelAI writes as
  // "Generation time" to PNG and "Generation_time" to a V3 WebP; the
  // converter keeps the spelling of its source.
  const PER_GENERATION = ['seed', 'extra_noise_seed', 'signed_hash'];

  /** Segments by source, the UserComment JSON parsed */
  const describeWebp = (data: Uint8Array) => {
    const parsed = read(data, { strict: true });
    if (parsed.status !== 'success' || parsed.raw.format !== 'webp') {
      throw new Error('not a NovelAI WebP');
    }
    const segments = Object.fromEntries(
      parsed.raw.segments.map((s) => [s.source.type, s]),
    );
    const { exifUserComment, ...tags } = segments;
    const json = JSON.parse(exifUserComment?.data ?? '{}');
    const comment = JSON.parse(json.Comment);
    for (const key of PER_GENERATION) delete comment[key];
    const time = json['Generation time'] ?? json.Generation_time;
    delete json['Generation time'];
    delete json.Generation_time;
    return {
      tags,
      commentSource: exifUserComment?.source,
      outer: { ...json, Comment: comment },
      hasTime: typeof time === 'string',
    };
  };

  it('should convert the PNG into what NovelAI writes to the WebP', () => {
    const png = read(loadSample('png', 'novelai-v3-i2i-empty.png'), {
      strict: true,
    });
    const converted = write(createMinimalWebp(), png);
    expect(converted.ok).toBe(true);
    if (!converted.ok) return;

    const actual = describeWebp(converted.value);
    const expected = describeWebp(
      loadSample('webp', 'novelai-v3-i2i-empty.webp'),
    );

    expect(actual).toEqual(expected);
    expect(actual.hasTime).toBe(true);
  });
});

describe('IFD0 ASCII tag text', () => {
  // Cameras may pad ImageDescription with spaces, and NovelAI writes an
  // empty Description as a bare NUL: both values are kept
  for (const text of ['     ', '']) {
    it(`should keep a tag that holds ${text ? 'whitespace only' : 'nothing'}`, () => {
      const raw = {
        format: 'jpeg' as const,
        segments: [
          { source: { type: 'exifImageDescription' as const }, data: text },
        ],
      };
      const written = write(createMinimalJpeg(), {
        status: 'unrecognized',
        raw,
      });
      expect(written.ok).toBe(true);
      if (!written.ok) return;

      const reread = read(written.value, { strict: true });
      expect(reread.status).toBe('unrecognized');
      if (reread.status !== 'unrecognized') return;
      expectRawEqual(reread.raw, raw);
    });
  }
});

describe('Save Animated WEBP with more extra_pnginfo keys', () => {
  // The node writes "prompt" to Model and every extra_pnginfo key counting
  // down from Make: the second key lands on ImageDescription, the third on
  // DocumentName. The sample has one key, "workflow"; these add others.
  const sample = () => {
    const parsed = read(loadSample('webp', 'comfyui-animated-webp.webp'), {
      strict: true,
    });
    if (parsed.status !== 'success' || parsed.raw.format !== 'webp') {
      throw new Error('sample did not parse');
    }
    const { segments } = parsed.raw;
    const label = (type: 'exifMake' | 'exifModel') =>
      segments.find((s) => s.source.type === type)?.data ?? '';
    return { parsed, workflow: label('exifMake'), prompt: label('exifModel') };
  };

  /** A WebP holding the given IFD0 segments */
  const webpWith = (segments: MetadataSegment[]) => {
    const { parsed } = sample();
    const written = write(createMinimalWebp(), {
      ...parsed,
      raw: { format: 'webp', segments },
    });
    if (!written.ok) throw new Error('write failed');
    return read(written.value, { strict: true });
  };

  it('should read a third key from DocumentName under its label', () => {
    const { parsed, workflow, prompt } = sample();
    const segments: MetadataSegment[] = [
      { source: { type: 'exifMake', prefix: 'workflow:' }, data: workflow },
      { source: { type: 'exifModel', prefix: 'prompt:' }, data: prompt },
      {
        source: { type: 'exifImageDescription', prefix: 'notes:' },
        data: '{"a": 1}',
      },
      {
        source: { type: 'exifDocumentName', prefix: 'extra:' },
        data: '{"b": 2}',
      },
    ];

    const result = webpWith(segments);

    expect(result.status).toBe('success');
    if (result.status !== 'success') return;
    expect(result.metadata).toEqual(parsed.metadata);
    expectRawEqual(result.raw, {
      format: 'webp',
      segments: [...segments].sort(byTag),
    });
  });

  it('should find the workflow when DocumentName holds it', () => {
    const { workflow, prompt } = sample();
    const result = webpWith([
      { source: { type: 'exifMake', prefix: 'first:' }, data: '{"a": 1}' },
      {
        source: { type: 'exifImageDescription', prefix: 'second:' },
        data: '{"b": 2}',
      },
      {
        source: { type: 'exifDocumentName', prefix: 'workflow:' },
        data: workflow,
      },
      { source: { type: 'exifModel', prefix: 'prompt:' }, data: prompt },
    ]);
    expect(result.status).toBe('success');
    if (result.status !== 'success') return;

    const png = write(createMinimalPng(), result);
    expect(png.ok).toBe(true);
    if (!png.ok) return;
    const pngRead = read(png.value, { strict: true });
    if (pngRead.status !== 'success' || pngRead.raw.format !== 'png') {
      throw new Error('PNG did not parse');
    }
    const { chunks } = pngRead.raw;
    const chunk = (keyword: string) =>
      chunks.find((c) => c.keyword === keyword)?.text;
    expect(JSON.parse(chunk('workflow') ?? '')).toEqual(JSON.parse(workflow));
    expect(JSON.parse(chunk('prompt') ?? '')).toEqual(JSON.parse(prompt));
  });
});

/** Order of IFD0 tags, in which the reader returns their segments */
const IFD0_TAG_ORDER = [
  'exifDocumentName',
  'exifImageDescription',
  'exifMake',
  'exifModel',
  'exifSoftware',
];
const byTag = (a: MetadataSegment, b: MetadataSegment) =>
  IFD0_TAG_ORDER.indexOf(a.source.type) - IFD0_TAG_ORDER.indexOf(b.source.type);
