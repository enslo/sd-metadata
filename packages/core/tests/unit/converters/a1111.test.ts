import { describe, expect, it } from 'vitest';
import {
  convertA1111PngToSegments,
  convertA1111SegmentsToPng,
} from '../../../src/converters/a1111';
import type { MetadataSegment, PngTextChunk } from '../../../src/types';

const PARAMETERS =
  '1girl, solo\nNegative prompt: worst quality\nSteps: 20, Sampler: Euler a, CFG scale: 5.0, Seed: 1, Size: 1024x1024, Version: ComfyUI';
const WORKFLOW = '{"nodes": [], "links": []}';

const PARAMETERS_CHUNK: PngTextChunk = {
  type: 'tEXt',
  keyword: 'parameters',
  text: PARAMETERS,
  encoding: 'latin1',
};
const WORKFLOW_CHUNK: PngTextChunk = {
  type: 'tEXt',
  keyword: 'workflow',
  text: WORKFLOW,
  encoding: 'latin1',
};

describe('A1111 converter', () => {
  describe('convertA1111PngToSegments', () => {
    it('should write the parameters chunk to UserComment', () => {
      expect(convertA1111PngToSegments([PARAMETERS_CHUNK])).toEqual([
        { source: { type: 'exifUserComment' }, data: PARAMETERS },
      ]);
    });

    it('should write a workflow chunk as ImageDescription "Workflow:", as Save Image (LoraManager) does', () => {
      expect(
        convertA1111PngToSegments([PARAMETERS_CHUNK, WORKFLOW_CHUNK]),
      ).toEqual([
        {
          source: { type: 'exifImageDescription', prefix: 'Workflow:' },
          data: WORKFLOW,
        },
        { source: { type: 'exifUserComment' }, data: PARAMETERS },
      ]);
    });
  });

  describe('convertA1111SegmentsToPng', () => {
    it('should write UserComment to the parameters chunk', () => {
      const segments: MetadataSegment[] = [
        { source: { type: 'exifUserComment' }, data: PARAMETERS },
      ];

      expect(convertA1111SegmentsToPng(segments)).toEqual([PARAMETERS_CHUNK]);
    });

    it('should write a value labelled Workflow to the workflow chunk', () => {
      const segments: MetadataSegment[] = [
        {
          source: { type: 'exifImageDescription', prefix: 'Workflow:' },
          data: WORKFLOW,
        },
        { source: { type: 'exifUserComment' }, data: PARAMETERS },
      ];

      expect(convertA1111SegmentsToPng(segments)).toEqual([
        PARAMETERS_CHUNK,
        WORKFLOW_CHUNK,
      ]);
    });

    it('should leave an ImageDescription without a label out', () => {
      const segments: MetadataSegment[] = [
        { source: { type: 'exifImageDescription' }, data: WORKFLOW },
        { source: { type: 'exifUserComment' }, data: PARAMETERS },
      ];

      expect(convertA1111SegmentsToPng(segments)).toEqual([PARAMETERS_CHUNK]);
    });

    it('should leave a value with another label out', () => {
      const segments: MetadataSegment[] = [
        {
          source: { type: 'exifImageDescription', prefix: 'Prompt: ' },
          data: '{"1": {}}',
        },
        { source: { type: 'exifUserComment' }, data: PARAMETERS },
      ];

      expect(convertA1111SegmentsToPng(segments)).toEqual([PARAMETERS_CHUNK]);
    });
  });
});
