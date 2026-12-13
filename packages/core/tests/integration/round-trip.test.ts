import { describe, expect, it } from 'vitest';
import { read, write } from '../../src/index';
import {
  createMinimalJpeg,
  createMinimalPng,
  createMinimalWebp,
} from '../helpers/minimal-images';
import { expectNovelAIRawEqual, expectRawEqual } from '../helpers/raw-equal';
import {
  droppedPngChunks,
  droppedSegments,
  isItxtUpgradeExpected,
  isRawMismatchExpected,
  JPEG_SAMPLES,
  loadSample,
  PNG_SAMPLES,
  rawMismatchExpectedFiles,
  WEBP_SAMPLES,
} from '../helpers/samples';

describe('Round-trip preservation', () => {
  // Minimal images for cross-format conversion targets
  const getJpegBase = createMinimalJpeg;
  const getWebpBase = createMinimalWebp;
  const getPngBase = createMinimalPng;

  describe('PNG → JPEG → PNG', () => {
    for (const filename of PNG_SAMPLES) {
      it(`should preserve metadata for ${filename}`, () => {
        const pngOriginal = loadSample('png', filename);
        const originalMetadata = read(pngOriginal, { strict: true });
        expect(originalMetadata.status).toBe('success');
        if (originalMetadata.status !== 'success') return;

        // PNG → JPEG
        const jpegWithMetadata = write(getJpegBase(), originalMetadata);
        expect(jpegWithMetadata.ok).toBe(true);
        if (!jpegWithMetadata.ok) return;

        const jpegRead = read(jpegWithMetadata.value, { strict: true });
        expect(jpegRead.status).toBe('success');
        if (jpegRead.status !== 'success') return;

        // JPEG → PNG
        const pngRestored = write(pngOriginal, jpegRead);
        expect(pngRestored.ok).toBe(true);
        if (!pngRestored.ok) return;

        const finalRead = read(pngRestored.value, { strict: true });
        expect(finalRead.status).toBe('success');
        if (finalRead.status !== 'success') return;

        // Final metadata should match original
        expect(finalRead.metadata).toEqual(originalMetadata.metadata);

        // Raw comparison (skip for raw mismatch expected files)
        if (!isRawMismatchExpected(filename)) {
          expectRawEqual(finalRead.raw, originalMetadata.raw, {
            allowItxtUpgrade: isItxtUpgradeExpected(filename),
            droppedChunks: droppedPngChunks(filename),
          });
        }
      });
    }
  });

  describe('PNG → WebP → PNG', () => {
    for (const filename of PNG_SAMPLES) {
      it(`should preserve metadata for ${filename}`, () => {
        const pngOriginal = loadSample('png', filename);
        const originalMetadata = read(pngOriginal, { strict: true });
        expect(originalMetadata.status).toBe('success');
        if (originalMetadata.status !== 'success') return;

        // PNG → WebP
        const webpWithMetadata = write(getWebpBase(), originalMetadata);
        expect(webpWithMetadata.ok).toBe(true);
        if (!webpWithMetadata.ok) return;

        const webpRead = read(webpWithMetadata.value, { strict: true });
        expect(webpRead.status).toBe('success');
        if (webpRead.status !== 'success') return;

        // WebP → PNG
        const pngRestored = write(pngOriginal, webpRead);
        expect(pngRestored.ok).toBe(true);
        if (!pngRestored.ok) return;

        const finalRead = read(pngRestored.value, { strict: true });
        expect(finalRead.status).toBe('success');
        if (finalRead.status !== 'success') return;

        // Final metadata should match original
        expect(finalRead.metadata).toEqual(originalMetadata.metadata);

        // Raw comparison (skip for raw mismatch expected files)
        if (!isRawMismatchExpected(filename)) {
          expectRawEqual(finalRead.raw, originalMetadata.raw, {
            allowItxtUpgrade: isItxtUpgradeExpected(filename),
            droppedChunks: droppedPngChunks(filename),
          });
        }
      });
    }
  });

  describe('JPEG → WebP → JPEG', () => {
    for (const filename of JPEG_SAMPLES) {
      it(`should preserve metadata for ${filename}`, () => {
        const jpegOriginal = loadSample('jpg', filename);
        const originalMetadata = read(jpegOriginal, { strict: true });
        expect(originalMetadata.status).toBe('success');
        if (originalMetadata.status !== 'success') return;

        // JPEG → WebP
        const webpWithMetadata = write(getWebpBase(), originalMetadata);
        expect(webpWithMetadata.ok).toBe(true);
        if (!webpWithMetadata.ok) return;

        const webpRead = read(webpWithMetadata.value, { strict: true });
        expect(webpRead.status).toBe('success');
        if (webpRead.status !== 'success') return;

        // WebP → JPEG
        const jpegRestored = write(jpegOriginal, webpRead);
        expect(jpegRestored.ok).toBe(true);
        if (!jpegRestored.ok) return;

        const finalRead = read(jpegRestored.value, { strict: true });
        expect(finalRead.status).toBe('success');
        if (finalRead.status !== 'success') return;

        // Final metadata should match original
        expect(finalRead.metadata).toEqual(originalMetadata.metadata);

        // Raw comparison (skip for raw mismatch expected files)
        if (!isRawMismatchExpected(filename)) {
          expectRawEqual(finalRead.raw, originalMetadata.raw);
        }
      });
    }
  });

  describe('JPEG → PNG → JPEG', () => {
    for (const filename of JPEG_SAMPLES) {
      it(`should preserve metadata for ${filename}`, () => {
        const jpegOriginal = loadSample('jpg', filename);
        const originalMetadata = read(jpegOriginal, { strict: true });
        expect(originalMetadata.status).toBe('success');
        if (originalMetadata.status !== 'success') return;

        // JPEG → PNG
        const pngWithMetadata = write(getPngBase(), originalMetadata);
        expect(pngWithMetadata.ok).toBe(true);
        if (!pngWithMetadata.ok) return;

        const pngRead = read(pngWithMetadata.value, { strict: true });
        expect(pngRead.status).toBe('success');
        if (pngRead.status !== 'success') return;

        // PNG → JPEG
        const jpegRestored = write(jpegOriginal, pngRead);
        expect(jpegRestored.ok).toBe(true);
        if (!jpegRestored.ok) return;

        const finalRead = read(jpegRestored.value, { strict: true });
        expect(finalRead.status).toBe('success');
        if (finalRead.status !== 'success') return;

        // Final metadata should match original
        expect(finalRead.metadata).toEqual(originalMetadata.metadata);

        // Raw comparison (skip for raw mismatch expected files)
        if (!isRawMismatchExpected(filename)) {
          expectRawEqual(finalRead.raw, originalMetadata.raw, {
            droppedSegments: droppedSegments(filename),
          });
        }
      });
    }
  });

  describe('WebP → PNG → WebP', () => {
    for (const filename of WEBP_SAMPLES) {
      it(`should preserve metadata for ${filename}`, () => {
        const webpOriginal = loadSample('webp', filename);
        const originalMetadata = read(webpOriginal, { strict: true });
        expect(originalMetadata.status).toBe('success');
        if (originalMetadata.status !== 'success') return;

        // WebP → PNG
        const pngWithMetadata = write(getPngBase(), originalMetadata);
        expect(pngWithMetadata.ok).toBe(true);
        if (!pngWithMetadata.ok) return;

        const pngRead = read(pngWithMetadata.value, { strict: true });
        expect(pngRead.status).toBe('success');
        if (pngRead.status !== 'success') return;

        // PNG → WebP
        const webpRestored = write(webpOriginal, pngRead);
        expect(webpRestored.ok).toBe(true);
        if (!webpRestored.ok) return;

        const finalRead = read(webpRestored.value, { strict: true });
        expect(finalRead.status).toBe('success');
        if (finalRead.status !== 'success') return;

        // Final metadata should match original
        expect(finalRead.metadata).toEqual(originalMetadata.metadata);

        // Raw comparison (skip for raw mismatch expected files)
        if (!isRawMismatchExpected(filename)) {
          // NovelAI lists its IFD0 tags in an order of its own
          if (filename.startsWith('novelai')) {
            expectNovelAIRawEqual(finalRead.raw, originalMetadata.raw);
          } else {
            expectRawEqual(finalRead.raw, originalMetadata.raw, {
              droppedSegments: droppedSegments(filename),
            });
          }
        }
      });
    }
  });

  describe('WebP → JPEG → WebP', () => {
    for (const filename of WEBP_SAMPLES) {
      it(`should preserve metadata for ${filename}`, () => {
        const webpOriginal = loadSample('webp', filename);
        const originalMetadata = read(webpOriginal, { strict: true });
        expect(originalMetadata.status).toBe('success');
        if (originalMetadata.status !== 'success') return;

        // WebP → JPEG
        const jpegWithMetadata = write(getJpegBase(), originalMetadata);
        expect(jpegWithMetadata.ok).toBe(true);
        if (!jpegWithMetadata.ok) return;

        const jpegRead = read(jpegWithMetadata.value, { strict: true });
        expect(jpegRead.status).toBe('success');
        if (jpegRead.status !== 'success') return;

        // JPEG → WebP
        const webpRestored = write(webpOriginal, jpegRead);
        expect(webpRestored.ok).toBe(true);
        if (!webpRestored.ok) return;

        const finalRead = read(webpRestored.value, { strict: true });
        expect(finalRead.status).toBe('success');
        if (finalRead.status !== 'success') return;

        // Final metadata should match original
        expect(finalRead.metadata).toEqual(originalMetadata.metadata);

        // Raw comparison (skip for raw mismatch expected files)
        if (!isRawMismatchExpected(filename)) {
          // NovelAI lists its IFD0 tags in an order of its own
          if (filename.startsWith('novelai')) {
            expectNovelAIRawEqual(finalRead.raw, originalMetadata.raw);
          } else {
            expectRawEqual(finalRead.raw, originalMetadata.raw);
          }
        }
      });
    }
  });
});

describe('Files exempt from the raw comparison', () => {
  // The round trips above skip the raw comparison for these files; each one
  // must still be a sample whose raw metadata really changes, so that the
  // list holds no file that could be compared
  for (const filename of rawMismatchExpectedFiles()) {
    it(`${filename} still differs after a round trip`, () => {
      const format = filename.endsWith('.png')
        ? 'png'
        : filename.endsWith('.webp')
          ? 'webp'
          : 'jpg';
      const original = loadSample(format, filename);
      const originalRead = read(original, { strict: true });
      expect(originalRead.status).toBe('success');
      if (originalRead.status !== 'success') return;

      // Through PNG, or through JPEG for a PNG
      const via = write(
        format === 'png' ? createMinimalJpeg() : createMinimalPng(),
        originalRead,
      );
      if (!via.ok) throw new Error(via.error.type);
      const viaRead = read(via.value, { strict: true });
      if (viaRead.status !== 'success') throw new Error(viaRead.status);

      const back = write(original, viaRead);
      if (!back.ok) throw new Error(back.error.type);
      const backRead = read(back.value, { strict: true });
      if (backRead.status !== 'success') throw new Error(backRead.status);

      expect(backRead.metadata).toEqual(originalRead.metadata);
      expect(() => expectRawEqual(backRead.raw, originalRead.raw)).toThrow();
    });
  }
});
