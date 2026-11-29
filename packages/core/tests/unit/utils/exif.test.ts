import { describe, expect, it } from 'vitest';
import {
  decodeUserComment,
  parseExifMetadataSegments,
} from '../../../src/readers/exif';
import type { MetadataSegment } from '../../../src/types';
import {
  DOCUMENT_NAME_TAG,
  EXIF_IFD_POINTER_TAG,
  IMAGE_DESCRIPTION_TAG,
  MAKE_TAG,
  MODEL_TAG,
  SOFTWARE_TAG,
  USER_COMMENT_TAG,
} from '../../../src/utils/exif-constants';
import { buildExifTiffData } from '../../../src/writers/exif';

/**
 * Decode the raw ASCII tag value (prefix + separator + payload, exactly as
 * encoded) for the given tag out of a built TIFF. Unlike
 * parseExifMetadataSegments, this does not strip the prefix/separator, so it
 * can verify the literal bytes written — needed because a decode-based
 * round-trip can't distinguish "workflow: {...}" from "workflow:{...}" (the
 * reader's prefix regex tolerates both).
 */
function readAsciiTagRaw(tiff: Uint8Array, tag: number): string | undefined {
  const le = tiff[0] === 0x49; // "II" = little-endian, "MM" = big-endian
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
  const ifd0Offset = view.getUint32(4, le);
  const entryCount = view.getUint16(ifd0Offset, le);

  for (let i = 0; i < entryCount; i++) {
    const entryOffset = ifd0Offset + 2 + i * 12;
    if (view.getUint16(entryOffset, le) !== tag) continue;

    const byteCount = view.getUint32(entryOffset + 4, le);
    const valueOffset =
      byteCount <= 4 ? entryOffset + 8 : view.getUint32(entryOffset + 8, le);
    const bytes = tiff.subarray(valueOffset, valueOffset + byteCount - 1); // drop null terminator
    return new TextDecoder().decode(bytes);
  }
  return undefined;
}

/**
 * Extract the raw UserComment value (encoding prefix included) from a built
 * TIFF, honoring the TIFF byte order. parseExifMetadataSegments decodes the
 * text, so this is needed to verify the literal encoding the writer chose.
 */
function readUserCommentRaw(tiff: Uint8Array): Uint8Array | undefined {
  const le = tiff[0] === 0x49;
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);

  const scan = (ifdOffset: number): Uint8Array | undefined => {
    const entryCount = view.getUint16(ifdOffset, le);
    for (let i = 0; i < entryCount; i++) {
      const entryOffset = ifdOffset + 2 + i * 12;
      const tag = view.getUint16(entryOffset, le);
      const byteCount = view.getUint32(entryOffset + 4, le);
      const valueOffset =
        byteCount <= 4 ? entryOffset + 8 : view.getUint32(entryOffset + 8, le);
      if (tag === USER_COMMENT_TAG) {
        return tiff.subarray(valueOffset, valueOffset + byteCount);
      }
      if (tag === EXIF_IFD_POINTER_TAG) {
        const nested = scan(view.getUint32(entryOffset + 8, le));
        if (nested) return nested;
      }
    }
    return undefined;
  };

  return scan(view.getUint32(4, le));
}

/** "ASCII\0\0\0", the UserComment prefix NovelAI writes */
const ASCII_PREFIX = [0x41, 0x53, 0x43, 0x49, 0x49, 0x00, 0x00, 0x00];

/**
 * Build a big-endian TIFF holding a UserComment with the exact bytes
 */
function buildUserCommentTiff(comment: Uint8Array): Uint8Array {
  // 8 header + IFD0 (2 + 12 + 4) + Exif IFD (2 + 12 + 4)
  const exifIfdOffset = 26;
  const valueOffset = 44;
  const data = new Uint8Array(valueOffset + comment.length);
  const view = new DataView(data.buffer);

  data.set([0x4d, 0x4d], 0); // "MM" (big-endian)
  view.setUint16(2, 42);
  view.setUint32(4, 8); // IFD0 offset
  view.setUint16(8, 1);
  view.setUint16(10, EXIF_IFD_POINTER_TAG);
  view.setUint16(12, 4); // LONG
  view.setUint32(14, 1);
  view.setUint32(18, exifIfdOffset);
  view.setUint32(22, 0);
  view.setUint16(exifIfdOffset, 1);
  view.setUint16(exifIfdOffset + 2, USER_COMMENT_TAG);
  view.setUint16(exifIfdOffset + 4, 7); // UNDEFINED
  view.setUint32(exifIfdOffset + 6, comment.length);
  view.setUint32(exifIfdOffset + 10, valueOffset);
  view.setUint32(exifIfdOffset + 14, 0);
  data.set(comment, valueOffset);

  return data;
}

/**
 * UserComment bytes: the ASCII prefix followed by the given bytes
 */
function asciiPrefixed(bytes: Uint8Array | number[]): Uint8Array {
  return new Uint8Array([...ASCII_PREFIX, ...bytes]);
}

/**
 * Build a little-endian TIFF holding a single ASCII tag with the exact text
 *
 * buildExifTiffData writes a prefix with its separator, so this helper is
 * needed to build a value that did not come from a prefix (plain text, or a
 * label the reader must not split off).
 */
function buildAsciiTagTiff(tag: number, text: string): Uint8Array {
  const textBytes = new TextEncoder().encode(`${text}\0`);
  // A value of up to four bytes sits in the entry itself; a longer one
  // after 8 header + 2 entry count + 12 entry + 4 next-IFD pointer
  const inline = textBytes.length <= 4;
  const valueOffset = inline ? 18 : 26;
  const data = new Uint8Array(inline ? 26 : valueOffset + textBytes.length);
  const view = new DataView(data.buffer);

  data.set([0x49, 0x49], 0); // "II" (little-endian)
  view.setUint16(2, 42, true); // TIFF magic
  view.setUint32(4, 8, true); // IFD0 offset
  view.setUint16(8, 1, true); // Entry count
  view.setUint16(10, tag, true);
  view.setUint16(12, 2, true); // ASCII
  view.setUint32(14, textBytes.length, true);
  if (!inline) view.setUint32(18, valueOffset, true);
  view.setUint32(22, 0, true); // No next IFD
  data.set(textBytes, valueOffset);

  return data;
}

describe('Exif Utils - Decoding', () => {
  describe('decodeUserComment', () => {
    it('should decode ASCII prefix UserComment', () => {
      const data = new Uint8Array([
        0x41,
        0x53,
        0x43,
        0x49,
        0x49,
        0x00,
        0x00,
        0x00, // "ASCII\0\0\0"
        0x54,
        0x65,
        0x73,
        0x74, // "Test"
      ]);

      const result = decodeUserComment(data);

      expect(result).toBe('Test');
    });

    it('should decode UNICODE prefix UserComment (UTF-16LE)', () => {
      const data = new Uint8Array([
        0x55,
        0x4e,
        0x49,
        0x43,
        0x4f,
        0x44,
        0x45,
        0x00, // "UNICODE\0"
        0x54,
        0x00,
        0x65,
        0x00,
        0x73,
        0x00,
        0x74,
        0x00, // "Test" in UTF-16LE
      ]);

      const result = decodeUserComment(data);

      expect(result).toBe('Test');
    });

    it('should decode UNICODE prefix UserComment (UTF-16BE)', () => {
      const data = new Uint8Array([
        0x55,
        0x4e,
        0x49,
        0x43,
        0x4f,
        0x44,
        0x45,
        0x00, // "UNICODE\0"
        0x00,
        0x54,
        0x00,
        0x65,
        0x00,
        0x73,
        0x00,
        0x74, // "Test" in UTF-16BE
      ]);

      const result = decodeUserComment(data);

      expect(result).toBe('Test');
    });

    it('should decode UTF-16LE text starting with a non-ASCII character', () => {
      // "日本語" in UTF-16LE — both bytes of the first code unit are
      // non-zero, so the byte order cannot be sniffed from an ASCII
      // pattern and must fall back to the TIFF byte order
      const data = new Uint8Array([
        0x55,
        0x4e,
        0x49,
        0x43,
        0x4f,
        0x44,
        0x45,
        0x00, // "UNICODE\0"
        0xe5,
        0x65, // 日 (U+65E5, LE)
        0x2c,
        0x67, // 本 (U+672C, LE)
        0x9e,
        0x8a, // 語 (U+8A9E, LE)
      ]);

      const result = decodeUserComment(data, true);

      expect(result).toBe('日本語');
    });

    it('should decode UTF-16BE text starting with a non-ASCII character', () => {
      // "日本語" in UTF-16BE inside a big-endian TIFF
      const data = new Uint8Array([
        0x55,
        0x4e,
        0x49,
        0x43,
        0x4f,
        0x44,
        0x45,
        0x00, // "UNICODE\0"
        0x65,
        0xe5, // 日 (U+65E5, BE)
        0x67,
        0x2c, // 本 (U+672C, BE)
        0x8a,
        0x9e, // 語 (U+8A9E, BE)
      ]);

      const result = decodeUserComment(data, false);

      expect(result).toBe('日本語');
    });

    it('should decode UTF-8 without prefix (ComfyUI format)', () => {
      const jsonData = JSON.stringify({ prompt: 'test' });
      const data = new TextEncoder().encode(jsonData);

      const result = decodeUserComment(data);

      expect(result).toBe(jsonData);
    });

    it('should return null for empty or invalid data', () => {
      expect(decodeUserComment(new Uint8Array([]))).toBeNull();
      expect(decodeUserComment(new Uint8Array([0x00, 0x00]))).toBeNull();
    });

    it('should strip null terminator from UTF-8', () => {
      const text = '{"test":"value"}\0';
      const data = new TextEncoder().encode(text);

      const result = decodeUserComment(data);

      expect(result).toBe('{"test":"value"}');
    });
  });

  describe('parseExifMetadataSegments', () => {
    it('should parse little-endian TIFF with UserComment', () => {
      // Build a minimal TIFF with UserComment
      const segments: MetadataSegment[] = [
        { source: { type: 'exifUserComment' }, data: 'Test comment' },
      ];
      const tiffData = buildExifTiffData(segments);

      const result = parseExifMetadataSegments(tiffData);

      expect(result).toHaveLength(1);
      expect(result.at(0)?.source.type).toBe('exifUserComment');
      expect(result.at(0)?.data).toBe('Test comment');
    });

    it('should parse big-endian TIFF', () => {
      // Manual big-endian TIFF with empty IFD
      const data = new Uint8Array([
        0x4d,
        0x4d, // "MM" (big-endian)
        0x00,
        0x2a, // Magic 42
        0x00,
        0x00,
        0x00,
        0x08, // IFD0 offset
        0x00,
        0x00, // 0 entries
        0x00,
        0x00,
        0x00,
        0x00, // Next IFD
      ]);

      const result = parseExifMetadataSegments(data);

      expect(result).toEqual([]);
    });

    it('should extract ImageDescription tag', () => {
      const segments: MetadataSegment[] = [
        { source: { type: 'exifImageDescription' }, data: 'Test description' },
      ];
      const tiffData = buildExifTiffData(segments);

      const result = parseExifMetadataSegments(tiffData);

      expect(result).toHaveLength(1);
      expect(result.at(0)?.source.type).toBe('exifImageDescription');
      expect(result.at(0)?.data).toBe('Test description');
    });

    it('should extract Make tag', () => {
      const segments: MetadataSegment[] = [
        { source: { type: 'exifMake' }, data: 'Test make' },
      ];
      const tiffData = buildExifTiffData(segments);

      const result = parseExifMetadataSegments(tiffData);

      expect(result).toHaveLength(1);
      expect(result.at(0)?.source.type).toBe('exifMake');
      expect(result.at(0)?.data).toBe('Test make');
    });

    it('should extract Model tag', () => {
      const segments: MetadataSegment[] = [
        { source: { type: 'exifModel' }, data: 'Test model' },
      ];
      const tiffData = buildExifTiffData(segments);

      const result = parseExifMetadataSegments(tiffData);

      expect(result).toHaveLength(1);
      expect(result.at(0)?.source.type).toBe('exifModel');
      expect(result.at(0)?.data).toBe('Test model');
    });

    it('should handle prefix extraction for ImageDescription', () => {
      const segments: MetadataSegment[] = [
        {
          source: { type: 'exifImageDescription', prefix: 'Workflow' },
          data: '{"test": true}',
        },
      ];
      const tiffData = buildExifTiffData(segments);

      const result = parseExifMetadataSegments(tiffData);

      expect(result).toHaveLength(1);
      const segment = result.at(0);

      expect(segment?.source.type).toBe('exifImageDescription');
      if (segment?.source.type === 'exifImageDescription') {
        // The bare label was written with a space after the colon, and the
        // reader keeps the separator
        expect(segment.source.prefix).toBe('Workflow: ');
      }
      expect(segment?.data).toBe('{"test": true}');
    });

    it('should extract a prefix written without a space after the colon', () => {
      // Save Animated WEBP writes Make as "workflow:{...}" (no space)
      const tiffData = buildAsciiTagTiff(MAKE_TAG, 'workflow:{"nodes": []}');

      const result = parseExifMetadataSegments(tiffData);

      expect(result).toHaveLength(1);
      expect(result.at(0)?.source).toEqual({
        type: 'exifMake',
        prefix: 'workflow:',
      });
      expect(result.at(0)?.data).toBe('{"nodes": []}');
    });

    it('should keep a colon that does not separate a prefix', () => {
      // A space-less colon only counts in front of JSON, so plain values
      // such as a camera maker URL must survive untouched.
      const tiffData = buildAsciiTagTiff(MAKE_TAG, 'http://example.com');

      const result = parseExifMetadataSegments(tiffData);

      expect(result).toHaveLength(1);
      expect(result.at(0)?.source).toEqual({ type: 'exifMake' });
      expect(result.at(0)?.data).toBe('http://example.com');
    });

    it('should extract DocumentName and Software tags', () => {
      const segments: MetadataSegment[] = [
        { source: { type: 'exifDocumentName' }, data: 'AI generated image' },
        {
          source: { type: 'exifSoftware' },
          data: 'NovelAI Diffusion V5 0ADF9AB7',
        },
      ];
      const tiffData = buildExifTiffData(segments);

      expect(parseExifMetadataSegments(tiffData)).toEqual(segments);
    });

    it('should keep an empty DocumentName or Software', () => {
      for (const [tag, type] of [
        [DOCUMENT_NAME_TAG, 'exifDocumentName'],
        [SOFTWARE_TAG, 'exifSoftware'],
      ] as const) {
        const tiffData = buildAsciiTagTiff(tag, '');

        expect(parseExifMetadataSegments(tiffData)).toEqual([
          { source: { type }, data: '' },
        ]);
      }
    });

    it('should split a label in front of JSON in every IFD0 ASCII tag', () => {
      // Save Animated WEBP counts down from Make, so a third extra_pnginfo
      // key reaches DocumentName
      const tags = [
        [DOCUMENT_NAME_TAG, 'exifDocumentName'],
        [IMAGE_DESCRIPTION_TAG, 'exifImageDescription'],
        [MAKE_TAG, 'exifMake'],
        [MODEL_TAG, 'exifModel'],
        [SOFTWARE_TAG, 'exifSoftware'],
      ] as const;
      for (const [tag, type] of tags) {
        const tiffData = buildAsciiTagTiff(tag, 'notes:{"text": "hi"}');

        expect(parseExifMetadataSegments(tiffData)).toEqual([
          { source: { type, prefix: 'notes:' }, data: '{"text": "hi"}' },
        ]);
      }
    });

    it('should keep the plain values of DocumentName and Software whole', () => {
      const values = [
        'NovelAI Diffusion V5 0ADF9AB7',
        'Fooocus v2.5.5',
        'Workflow: not JSON',
      ];
      const tags = [
        [DOCUMENT_NAME_TAG, 'exifDocumentName'],
        [SOFTWARE_TAG, 'exifSoftware'],
      ] as const;
      for (const [tag, type] of tags) {
        for (const value of values) {
          expect(
            parseExifMetadataSegments(buildAsciiTagTiff(tag, value)),
          ).toEqual([{ source: { type }, data: value }]);
        }
      }
    });

    it('should read UTF-8 behind the ASCII prefix and mark it for writing back', () => {
      // NovelAI WebP: raw UTF-8 in an ASCII-prefixed UserComment
      const text = '{"Description":"1girl, #テスト"}';
      const tiffData = buildUserCommentTiff(
        asciiPrefixed(new TextEncoder().encode(text)),
      );

      expect(parseExifMetadataSegments(tiffData)).toEqual([
        { source: { type: 'exifUserComment', encoding: 'utf8' }, data: text },
      ]);
    });

    it('should not mark an ASCII-prefixed comment that is plain ASCII', () => {
      const tiffData = buildUserCommentTiff(
        asciiPrefixed(new TextEncoder().encode('Steps: 20')),
      );

      expect(parseExifMetadataSegments(tiffData)).toEqual([
        { source: { type: 'exifUserComment' }, data: 'Steps: 20' },
      ]);
    });

    it('should read bytes that are not UTF-8 behind the ASCII prefix as windows-1252', () => {
      // "café" in windows-1252: 0xE9 alone is not valid UTF-8
      const tiffData = buildUserCommentTiff(
        asciiPrefixed([0x63, 0x61, 0x66, 0xe9]),
      );

      expect(parseExifMetadataSegments(tiffData)).toEqual([
        { source: { type: 'exifUserComment' }, data: 'café' },
      ]);
    });

    it('should keep leading and trailing whitespace of a tag', () => {
      const tiffData = buildAsciiTagTiff(
        IMAGE_DESCRIPTION_TAG,
        ' 1girl, solo\n',
      );

      expect(parseExifMetadataSegments(tiffData)).toEqual([
        { source: { type: 'exifImageDescription' }, data: ' 1girl, solo\n' },
      ]);
    });

    it('should keep a tag that holds whitespace only', () => {
      const tiffData = buildAsciiTagTiff(IMAGE_DESCRIPTION_TAG, '   ');

      expect(parseExifMetadataSegments(tiffData)).toEqual([
        { source: { type: 'exifImageDescription' }, data: '   ' },
      ]);
    });

    it('should keep an empty tag', () => {
      // NovelAI writes an empty Description as a bare NUL
      const tiffData = buildAsciiTagTiff(IMAGE_DESCRIPTION_TAG, '');

      expect(parseExifMetadataSegments(tiffData)).toEqual([
        { source: { type: 'exifImageDescription' }, data: '' },
      ]);
    });

    it('should not take "word: " in front of plain text for a label', () => {
      // A NovelAI V3 prompt: no NUL bytes in front, unlike later versions
      const tiffData = buildAsciiTagTiff(
        IMAGE_DESCRIPTION_TAG,
        'artist: wlop, 1girl',
      );

      const result = parseExifMetadataSegments(tiffData);

      expect(result).toHaveLength(1);
      expect(result.at(0)?.source).toEqual({ type: 'exifImageDescription' });
      expect(result.at(0)?.data).toBe('artist: wlop, 1girl');
    });

    it('should take "Word: " in front of JSON for a label', () => {
      // save-image-extended: ImageDescription "Workflow: {...}"
      const tiffData = buildAsciiTagTiff(
        IMAGE_DESCRIPTION_TAG,
        'Workflow: {"nodes": []}',
      );

      const result = parseExifMetadataSegments(tiffData);

      expect(result.at(0)?.source).toEqual({
        type: 'exifImageDescription',
        prefix: 'Workflow: ',
      });
      expect(result.at(0)?.data).toBe('{"nodes": []}');
    });

    it('should take "Signature: " in front of base64 for a label', () => {
      // xAI: ImageDescription "Signature: <base64>" in a Grok image
      const signature = 'q83vEjRWeJq8XmAyNFVniZq7zN3u/w+ABC9kZXZ+=';
      const tiffData = buildAsciiTagTiff(
        IMAGE_DESCRIPTION_TAG,
        `Signature: ${signature}`,
      );

      const result = parseExifMetadataSegments(tiffData);

      expect(result.at(0)?.source).toEqual({
        type: 'exifImageDescription',
        prefix: 'Signature: ',
      });
      expect(result.at(0)?.data).toBe(signature);
    });

    it('should not take "Signature: " in front of other text for a label', () => {
      const tiffData = buildAsciiTagTiff(
        IMAGE_DESCRIPTION_TAG,
        'Signature: drawn by hand, 2026',
      );

      const result = parseExifMetadataSegments(tiffData);

      expect(result.at(0)?.source).toEqual({ type: 'exifImageDescription' });
      expect(result.at(0)?.data).toBe('Signature: drawn by hand, 2026');
    });

    it('should return empty array for invalid TIFF (bad byte order)', () => {
      const data = new Uint8Array([0x00, 0x00, 0x00, 0x2a]);

      const result = parseExifMetadataSegments(data);

      expect(result).toEqual([]);
    });

    it('should return empty array for invalid TIFF (bad magic number)', () => {
      const data = new Uint8Array([
        0x49,
        0x49, // "II" (little-endian)
        0x00,
        0x00, // Wrong magic
        0x00,
        0x00,
        0x00,
        0x08,
      ]);

      const result = parseExifMetadataSegments(data);

      expect(result).toEqual([]);
    });

    it('should return empty array for too short data', () => {
      const data = new Uint8Array([0x49, 0x49]);

      const result = parseExifMetadataSegments(data);

      expect(result).toEqual([]);
    });
  });
});

describe('Exif Utils - Encoding', () => {
  describe('buildExifTiffData', () => {
    it('should build TIFF with UserComment', () => {
      const segments: MetadataSegment[] = [
        { source: { type: 'exifUserComment' }, data: 'Test' },
      ];

      const result = buildExifTiffData(segments);

      expect(result.length).toBeGreaterThan(0);
      // Big-endian TIFF header, matching what the A1111 family writes
      expect(result.at(0)).toBe(0x4d); // 'M'
      expect(result.at(1)).toBe(0x4d); // 'M'
      expect(result.at(2)).toBe(0);
      expect(result.at(3)).toBe(42); // Magic (BE)
    });

    it('should build TIFF with ImageDescription', () => {
      const segments: MetadataSegment[] = [
        { source: { type: 'exifImageDescription' }, data: 'Description' },
      ];

      const result = buildExifTiffData(segments);

      expect(result.length).toBeGreaterThan(0);
      expect(result.at(0)).toBe(0x4d);
      expect(result.at(1)).toBe(0x4d);
    });

    it('should write the Exif IFD pointer with count 1, not byte length', () => {
      // The TIFF count field holds the number of typed values, not bytes.
      // A LONG (type 4) pointer is one value; writing 4 made strict
      // readers (e.g. lite) treat the 16 "bytes" as an out-of-line value
      // and misread the pointer.
      const tiff = buildExifTiffData([
        { source: { type: 'exifUserComment' }, data: 'x' },
      ]);
      const le = tiff[0] === 0x49;
      const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
      const ifd0 = view.getUint32(4, le);
      const entryCount = view.getUint16(ifd0, le);

      let found = false;
      for (let i = 0; i < entryCount; i++) {
        const entry = ifd0 + 2 + i * 12;
        if (view.getUint16(entry, le) !== EXIF_IFD_POINTER_TAG) continue;
        found = true;
        expect(view.getUint16(entry + 2, le)).toBe(4); // LONG
        expect(view.getUint32(entry + 4, le)).toBe(1); // one LONG value
      }
      expect(found).toBe(true);
    });

    it('should write pure-ASCII UserComment with the ASCII prefix', () => {
      // Single-byte code units have no byte-order ambiguity and take
      // half the space of UTF-16 — the same tExt/iTXt spirit as PNG.
      // NovelAI writes this exact shape (samples/webp/novelai-*.webp),
      // including the absence of a NUL terminator.
      const text = 'plain ascii prompt, masterpiece\nSteps: 20';
      const segments: MetadataSegment[] = [
        { source: { type: 'exifUserComment' }, data: text },
      ];

      const tiff = buildExifTiffData(segments);
      const raw = readUserCommentRaw(tiff);

      expect(raw).toBeDefined();
      if (!raw) return;
      expect([...raw.subarray(0, 8)]).toEqual([
        0x41,
        0x53,
        0x43,
        0x49,
        0x49,
        0x00,
        0x00,
        0x00, // "ASCII\0\0\0"
      ]);
      expect(new TextDecoder('ascii').decode(raw.subarray(8))).toBe(text);
    });

    it('should write non-ASCII UserComment as UTF-16BE like the A1111 ecosystem', () => {
      // piexif (used by A1111's PNG Info to read JPEG metadata) treats
      // UNICODE UserComments as UTF-16BE unconditionally, and every
      // UTF-16 sample except SwarmUI's is BE — so BE is what interops
      const segments: MetadataSegment[] = [
        { source: { type: 'exifUserComment' }, data: '日本語' },
      ];

      const tiff = buildExifTiffData(segments);
      const raw = readUserCommentRaw(tiff);

      expect(raw).toBeDefined();
      if (!raw) return;
      expect([...raw.subarray(0, 8)]).toEqual([
        0x55,
        0x4e,
        0x49,
        0x43,
        0x4f,
        0x44,
        0x45,
        0x00, // "UNICODE\0"
      ]);
      expect([...raw.subarray(8)]).toEqual([
        0x65,
        0xe5, // 日 (U+65E5, BE)
        0x67,
        0x2c, // 本 (U+672C, BE)
        0x8a,
        0x9e, // 語 (U+8A9E, BE)
      ]);
    });

    it('should build TIFF with Make tag', () => {
      const segments: MetadataSegment[] = [
        { source: { type: 'exifMake' }, data: 'Maker' },
      ];

      const result = buildExifTiffData(segments);

      expect(result.length).toBeGreaterThan(0);
    });

    it('should build TIFF with prefix for ImageDescription', () => {
      const segments: MetadataSegment[] = [
        {
          source: { type: 'exifImageDescription', prefix: 'Workflow' },
          data: '{}',
        },
      ];

      const result = buildExifTiffData(segments);

      expect(result.length).toBeGreaterThan(0);
    });

    it('should write a prefix that ends with its separator as it is', () => {
      // save-image-extended puts a space after "Workflow", Save Image
      // (LoraManager) does not; both come back as written
      const segments: MetadataSegment[] = [
        {
          source: { type: 'exifImageDescription', prefix: 'Workflow:' },
          data: '{"nodes": []}',
        },
        {
          source: { type: 'exifMake', prefix: 'Prompt: ' },
          data: '{"1": {}}',
        },
        {
          source: { type: 'exifModel', prefix: 'notes: ' },
          data: '{"a": 1}',
        },
      ];

      const result = buildExifTiffData(segments);

      expect(readAsciiTagRaw(result, IMAGE_DESCRIPTION_TAG)).toBe(
        'Workflow:{"nodes": []}',
      );
      expect(readAsciiTagRaw(result, MAKE_TAG)).toBe('Prompt: {"1": {}}');
      expect(readAsciiTagRaw(result, MODEL_TAG)).toBe('notes: {"a": 1}');
    });

    it('should write bare workflow/prompt labels without a space, matching Save Animated WEBP exactly', () => {
      const segments: MetadataSegment[] = [
        {
          source: { type: 'exifMake', prefix: 'workflow' },
          data: '{"nodes": []}',
        },
        { source: { type: 'exifModel', prefix: 'prompt' }, data: '{"1": {}}' },
      ];

      const result = buildExifTiffData(segments);

      expect(readAsciiTagRaw(result, MAKE_TAG)).toBe('workflow:{"nodes": []}');
      expect(readAsciiTagRaw(result, MODEL_TAG)).toBe('prompt:{"1": {}}');
    });

    it("should write save-image-extended's bare Workflow and Prompt labels with a space", () => {
      const segments: MetadataSegment[] = [
        {
          source: { type: 'exifImageDescription', prefix: 'Workflow' },
          data: '{"nodes": []}',
        },
        { source: { type: 'exifMake', prefix: 'Prompt' }, data: '{"1": {}}' },
      ];

      const result = buildExifTiffData(segments);

      expect(readAsciiTagRaw(result, IMAGE_DESCRIPTION_TAG)).toBe(
        'Workflow: {"nodes": []}',
      );
      expect(readAsciiTagRaw(result, MAKE_TAG)).toBe('Prompt: {"1": {}}');
    });

    it('should write every other bare label without a space, as Save Animated WEBP does', () => {
      // Its extra_pnginfo keys count down from Make: "key:{...}" for each
      const segments: MetadataSegment[] = [
        {
          source: { type: 'exifImageDescription', prefix: 'notes' },
          data: '{"a": 1}',
        },
        {
          source: { type: 'exifDocumentName', prefix: 'Extra' },
          data: '{"b": 2}',
        },
        {
          source: { type: 'exifSoftware', prefix: 'WORKFLOW' },
          data: '{"c": 3}',
        },
      ];

      const result = buildExifTiffData(segments);

      expect(readAsciiTagRaw(result, IMAGE_DESCRIPTION_TAG)).toBe(
        'notes:{"a": 1}',
      );
      expect(readAsciiTagRaw(result, DOCUMENT_NAME_TAG)).toBe('Extra:{"b": 2}');
      expect(readAsciiTagRaw(result, SOFTWARE_TAG)).toBe('WORKFLOW:{"c": 3}');
    });

    it('should build TIFF with multiple segments', () => {
      const segments: MetadataSegment[] = [
        { source: { type: 'exifImageDescription' }, data: 'Desc' },
        { source: { type: 'exifMake' }, data: 'Make' },
        { source: { type: 'exifUserComment' }, data: 'Comment' },
      ];

      const result = buildExifTiffData(segments);

      expect(result.length).toBeGreaterThan(0);
    });

    it('should write DocumentName and Software to their IFD0 tags', () => {
      const segments: MetadataSegment[] = [
        { source: { type: 'exifDocumentName' }, data: 'AI generated image' },
        { source: { type: 'exifSoftware' }, data: 'NovelAI Diffusion V5' },
      ];

      const result = buildExifTiffData(segments);

      expect(readAsciiTagRaw(result, DOCUMENT_NAME_TAG)).toBe(
        'AI generated image',
      );
      expect(readAsciiTagRaw(result, SOFTWARE_TAG)).toBe(
        'NovelAI Diffusion V5',
      );
    });

    it('should write UTF-8 behind the ASCII prefix for the utf8 encoding', () => {
      const text = '{"Description":"1girl, #テスト"}';
      const segments: MetadataSegment[] = [
        { source: { type: 'exifUserComment', encoding: 'utf8' }, data: text },
      ];

      const comment = readUserCommentRaw(buildExifTiffData(segments));

      // No NUL terminator, as NovelAI writes it
      expect(comment).toEqual(asciiPrefixed(new TextEncoder().encode(text)));
    });

    it('should keep UTF-16BE for text beyond ASCII without an encoding', () => {
      const segments: MetadataSegment[] = [
        { source: { type: 'exifUserComment' }, data: 'テスト' },
      ];

      const comment = readUserCommentRaw(buildExifTiffData(segments));

      expect(comment).toEqual(
        new Uint8Array([
          ...new TextEncoder().encode('UNICODE\0'),
          0x30,
          0xc6,
          0x30,
          0xb9,
          0x30,
          0xc8,
        ]),
      );
    });

    it('should return empty array for empty segments', () => {
      const result = buildExifTiffData([]);

      expect(result).toEqual(new Uint8Array(0));
    });

    it('should return empty array for non-Exif segments', () => {
      const segments: MetadataSegment[] = [
        { source: { type: 'jpegCom' }, data: 'test' },
      ];

      const result = buildExifTiffData(segments);

      expect(result).toEqual(new Uint8Array(0));
    });
  });
});

describe('Exif Utils - Round-trip', () => {
  it('should preserve UserComment through encode-decode cycle', () => {
    const original = 'Test comment with 日本語';
    const segments: MetadataSegment[] = [
      { source: { type: 'exifUserComment' }, data: original },
    ];

    const encoded = buildExifTiffData(segments);
    const decoded = parseExifMetadataSegments(encoded);

    expect(decoded).toHaveLength(1);
    expect(decoded.at(0)?.data).toBe(original);
  });

  it('should preserve ImageDescription through encode-decode cycle', () => {
    const original = 'Test description';
    const segments: MetadataSegment[] = [
      { source: { type: 'exifImageDescription' }, data: original },
    ];

    const encoded = buildExifTiffData(segments);
    const decoded = parseExifMetadataSegments(encoded);

    expect(decoded).toHaveLength(1);
    expect(decoded.at(0)?.data).toBe(original);
  });

  it('should preserve Make through encode-decode cycle', () => {
    const original = 'Test make';
    const segments: MetadataSegment[] = [
      { source: { type: 'exifMake' }, data: original },
    ];

    const encoded = buildExifTiffData(segments);
    const decoded = parseExifMetadataSegments(encoded);

    expect(decoded).toHaveLength(1);
    expect(decoded.at(0)?.data).toBe(original);
  });

  it('should preserve the Save Animated WEBP tag layout through encode-decode cycle', () => {
    // Make carries the workflow and Model the prompt here — the reverse of
    // save-image-extended, so the labels are what keeps the two apart.
    const segments: MetadataSegment[] = [
      {
        source: { type: 'exifMake', prefix: 'workflow:' },
        data: '{"nodes": []}',
      },
      {
        source: { type: 'exifModel', prefix: 'prompt:' },
        data: '{"1": {"class_type": "KSampler"}}',
      },
    ];

    const encoded = buildExifTiffData(segments);
    const decoded = parseExifMetadataSegments(encoded);

    expect(decoded).toEqual(segments);
  });

  it('should preserve labels on DocumentName and Software through encode-decode cycle', () => {
    const segments: MetadataSegment[] = [
      {
        source: { type: 'exifDocumentName', prefix: 'notes:' },
        data: '{"text": "hi"}',
      },
      {
        source: { type: 'exifSoftware', prefix: 'Extra:' },
        data: '{"a": 1}',
      },
    ];

    const encoded = buildExifTiffData(segments);
    const decoded = parseExifMetadataSegments(encoded);

    expect(decoded).toEqual(segments);
  });

  it('should preserve the NovelAI tag layout through encode-decode cycle', () => {
    const segments: MetadataSegment[] = [
      { source: { type: 'exifDocumentName' }, data: 'NovelAI generated image' },
      {
        source: { type: 'exifImageDescription' },
        data: '\x00\x00\x00\x001girl, #テスト',
      },
      {
        source: { type: 'exifSoftware' },
        data: 'NovelAI Diffusion V5 0ADF9AB7',
      },
      {
        source: { type: 'exifUserComment', encoding: 'utf8' },
        data: '{"Description":"\\u0000\\u0000\\u0000\\u00001girl, #テスト"}',
      },
    ];

    const encoded = buildExifTiffData(segments);
    const decoded = parseExifMetadataSegments(encoded);

    expect(decoded).toEqual(segments);
  });

  it('should preserve whitespace and label-like text through encode-decode cycle', () => {
    const segments: MetadataSegment[] = [
      { source: { type: 'exifImageDescription' }, data: 'artist: wlop\n' },
      { source: { type: 'exifMake' }, data: '  ' },
      { source: { type: 'exifModel' }, data: '' },
    ];

    const encoded = buildExifTiffData(segments);
    const decoded = parseExifMetadataSegments(encoded);

    expect(decoded).toEqual(segments);
  });

  it('should preserve prefix through encode-decode cycle', () => {
    // The same label with and without a space after the colon
    for (const prefix of ['Workflow: ', 'Workflow:']) {
      const segments: MetadataSegment[] = [
        {
          source: { type: 'exifImageDescription', prefix },
          data: '{"test": true}',
        },
      ];

      const encoded = buildExifTiffData(segments);
      const decoded = parseExifMetadataSegments(encoded);

      expect(decoded).toEqual(segments);
    }
  });

  it('should preserve multiple segments through encode-decode cycle', () => {
    const segments: MetadataSegment[] = [
      { source: { type: 'exifImageDescription' }, data: 'Desc' },
      { source: { type: 'exifMake' }, data: 'Make' },
      { source: { type: 'exifUserComment' }, data: 'Comment' },
    ];

    const encoded = buildExifTiffData(segments);
    const decoded = parseExifMetadataSegments(encoded);

    expect(decoded).toHaveLength(3);
    // Sort both arrays by type for comparison
    const sortedOriginal = [...segments].sort((a, b) =>
      a.source.type.localeCompare(b.source.type),
    );
    const sortedDecoded = [...decoded].sort((a, b) =>
      a.source.type.localeCompare(b.source.type),
    );

    for (let i = 0; i < sortedOriginal.length; i++) {
      expect(sortedDecoded.at(i)?.source.type).toBe(
        sortedOriginal.at(i)?.source.type,
      );
      expect(sortedDecoded.at(i)?.data).toBe(sortedOriginal.at(i)?.data);
    }
  });

  it('should preserve long text through encode-decode cycle', () => {
    const original = 'A'.repeat(1000);
    const segments: MetadataSegment[] = [
      { source: { type: 'exifUserComment' }, data: original },
    ];

    const encoded = buildExifTiffData(segments);
    const decoded = parseExifMetadataSegments(encoded);

    expect(decoded).toHaveLength(1);
    expect(decoded.at(0)?.data).toBe(original);
  });

  it('should preserve text starting with a non-ASCII character through encode-decode cycle', () => {
    // The first UTF-16 code unit has no zero byte here, so decoding must
    // rely on the TIFF byte order instead of ASCII-based sniffing
    const original = '日本語で始まるプロンプト, masterpiece';
    const segments: MetadataSegment[] = [
      { source: { type: 'exifUserComment' }, data: original },
    ];

    const encoded = buildExifTiffData(segments);
    const decoded = parseExifMetadataSegments(encoded);

    expect(decoded).toHaveLength(1);
    expect(decoded.at(0)?.data).toBe(original);
  });

  it('should preserve text starting with an emoji through encode-decode cycle', () => {
    // A surrogate pair leads with 0xD83C — neither byte is zero in
    // either byte order, exercising the same fallback path
    const original = '🎨 emoji first';
    const segments: MetadataSegment[] = [
      { source: { type: 'exifUserComment' }, data: original },
    ];

    const encoded = buildExifTiffData(segments);
    const decoded = parseExifMetadataSegments(encoded);

    expect(decoded).toHaveLength(1);
    expect(decoded.at(0)?.data).toBe(original);
  });

  it('should preserve special characters through encode-decode cycle', () => {
    const original = 'Test with émojis 🎨 and unicode ✨';
    const segments: MetadataSegment[] = [
      { source: { type: 'exifUserComment' }, data: original },
    ];

    const encoded = buildExifTiffData(segments);
    const decoded = parseExifMetadataSegments(encoded);

    expect(decoded).toHaveLength(1);
    expect(decoded.at(0)?.data).toBe(original);
  });
});

describe('decodeUserComment - byte order', () => {
  /** "UNICODE\0" prefix followed by the text in UTF-16 of the given order */
  function unicodeComment(text: string, littleEndian: boolean): Uint8Array {
    const data = new Uint8Array(8 + text.length * 2);
    data.set([0x55, 0x4e, 0x49, 0x43, 0x4f, 0x44, 0x45, 0x00]);
    const view = new DataView(data.buffer);
    for (let i = 0; i < text.length; i++) {
      view.setUint16(8 + i * 2, text.charCodeAt(i), littleEndian);
    }
    return data;
  }

  it('reads UTF-16BE text in a big-endian TIFF when it starts with 一 (U+4E00)', () => {
    // The low byte of 一 is zero, which looked like a little-endian ASCII
    // character and swapped the whole text
    const text = '一人の少女, masterpiece';
    expect(decodeUserComment(unicodeComment(text, false), false)).toBe(text);
  });

  it('reads UTF-16BE text in a big-endian TIFF when it is all CJK', () => {
    const text = '一人の少女';
    expect(decodeUserComment(unicodeComment(text, false), false)).toBe(text);
  });

  it('reads UTF-16LE text in a little-endian TIFF when it starts with an ideographic space', () => {
    const text = '　少女, masterpiece';
    expect(decodeUserComment(unicodeComment(text, true), true)).toBe(text);
  });

  it('still reads UTF-16BE text written into a little-endian TIFF, as CivitAI does', () => {
    const text = '{"3": {"class_type": "KSampler", "inputs": {"seed": 1}}}';
    expect(decodeUserComment(unicodeComment(text, false), true)).toBe(text);
  });

  it('still reads UTF-16LE text written into a big-endian TIFF', () => {
    const text = 'masterpiece, 1girl\nNegative prompt: lowres\nSteps: 20';
    expect(decodeUserComment(unicodeComment(text, true), false)).toBe(text);
  });
});
