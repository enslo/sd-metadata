import { describe, expect, it } from 'vitest';
import {
  convertNovelaiPngToSegments,
  convertNovelaiSegmentsToPng,
} from '../../../src/converters/novelai';
import type { MetadataSegment, PngTextChunk } from '../../../src/types';

/**
 * PNG chunks as NovelAI writes them, with the given generation time key
 */
function novelaiChunks(timeKey: string): PngTextChunk[] {
  return [
    { type: 'tEXt', keyword: 'Title', text: 'NovelAI generated image' },
    { type: 'tEXt', keyword: 'Description', text: '1girl' },
    { type: 'tEXt', keyword: 'Software', text: 'NovelAI' },
    { type: 'tEXt', keyword: 'Source', text: 'NovelAI Diffusion V5 70AB5786' },
    { type: 'tEXt', keyword: timeKey, text: '1.5' },
    { type: 'tEXt', keyword: 'Comment', text: '{"prompt": "1girl"}' },
  ];
}

/**
 * WebP segments as NovelAI writes them, with the given generation time key
 */
function novelaiSegments(timeKey: string): MetadataSegment[] {
  return [
    { source: { type: 'exifDocumentName' }, data: 'NovelAI generated image' },
    { source: { type: 'exifImageDescription' }, data: '1girl' },
    { source: { type: 'exifSoftware' }, data: 'NovelAI Diffusion V5 70AB5786' },
    {
      source: { type: 'exifUserComment' },
      data: JSON.stringify({
        Comment: '{"prompt": "1girl"}',
        Description: '1girl',
        [timeKey]: '1.5',
        Software: 'NovelAI',
        Source: 'NovelAI Diffusion V5 70AB5786',
        Title: 'NovelAI generated image',
      }),
    },
  ];
}

describe('NovelAI converter', () => {
  describe('PNG to segments', () => {
    it('should write the Exif layout of NovelAI WebP files', () => {
      const segments = convertNovelaiPngToSegments(
        novelaiChunks('Generation time'),
      );

      expect(segments.map((s) => s.source)).toEqual([
        { type: 'exifDocumentName' },
        { type: 'exifImageDescription' },
        { type: 'exifSoftware' },
        { type: 'exifUserComment', encoding: 'utf8' },
      ]);
      expect(segments[0]?.data).toBe('NovelAI generated image');
      expect(segments[2]?.data).toBe('NovelAI Diffusion V5 70AB5786');
    });

    it('should prefix the Description with NUL bytes for V4 and later', () => {
      const segments = convertNovelaiPngToSegments(
        novelaiChunks('Generation time'),
      );

      // \x00 rather than \0: "\01" would be read as one octal escape
      expect(segments[1]?.data).toBe('\x00\x00\x00\x001girl');
      const json = JSON.parse(segments[3]?.data ?? '');
      expect(Object.keys(json)).toEqual([
        'Comment',
        'Description',
        'Generation time',
        'Software',
        'Source',
        'Title',
      ]);
      expect(json.Description).toBe('\x00\x00\x00\x001girl');
    });

    it('should keep the V3 layout: Generation_time and no NUL prefix', () => {
      const segments = convertNovelaiPngToSegments(
        novelaiChunks('Generation_time'),
      );

      expect(segments[1]?.data).toBe('1girl');
      const json = JSON.parse(segments[3]?.data ?? '');
      expect(Object.keys(json)).toEqual([
        'Comment',
        'Description',
        'Generation_time',
        'Software',
        'Source',
        'Title',
      ]);
      expect(json.Description).toBe('1girl');
      expect(json.Generation_time).toBe('1.5');
    });

    it('should leave out the tags whose chunks are missing', () => {
      const chunks = novelaiChunks('Generation time').filter(
        (c) => c.keyword !== 'Title' && c.keyword !== 'Source',
      );

      const segments = convertNovelaiPngToSegments(chunks);

      expect(segments.map((s) => s.source.type)).toEqual([
        'exifImageDescription',
        'exifUserComment',
      ]);
    });
  });

  describe('segments to PNG', () => {
    for (const timeKey of ['Generation time', 'Generation_time']) {
      it(`should restore the chunks under "${timeKey}"`, () => {
        const chunks = convertNovelaiSegmentsToPng(novelaiSegments(timeKey));

        expect(chunks.map((c) => c.keyword)).toEqual([
          'Title',
          'Description',
          'Software',
          'Source',
          timeKey,
          'Comment',
        ]);
        expect(chunks.find((c) => c.keyword === timeKey)?.text).toBe('1.5');
      });
    }
  });
});

describe('NovelAI converter - missing segments', () => {
  it('should restore the chunks from the UserComment alone when ImageDescription is missing', () => {
    const segments = novelaiSegments('Generation time').filter(
      (s) => s.source.type === 'exifUserComment',
    );

    const chunks = convertNovelaiSegmentsToPng(segments);

    expect(chunks.map((c) => c.keyword)).toEqual([
      'Title',
      'Description',
      'Software',
      'Source',
      'Generation time',
      'Comment',
    ]);
    expect(chunks.find((c) => c.keyword === 'Description')?.text).toBe('1girl');
  });

  it('should strip the NUL prefix from a Description taken from the UserComment JSON', () => {
    const segments: MetadataSegment[] = [
      {
        source: { type: 'exifUserComment' },
        data: JSON.stringify({
          Comment: '{"prompt": "1girl"}',
          Description: '\x00\x00\x00\x001girl',
        }),
      },
    ];

    const chunks = convertNovelaiSegmentsToPng(segments);

    expect(chunks.find((c) => c.keyword === 'Description')?.text).toBe('1girl');
  });

  it('should produce no chunks without a UserComment', () => {
    const segments = novelaiSegments('Generation time').filter(
      (s) => s.source.type !== 'exifUserComment',
    );

    expect(convertNovelaiSegmentsToPng(segments)).toEqual([]);
  });
});

describe('NovelAI converter - Description source', () => {
  /**
   * Segments with a Description as the reader returns it: the
   * ImageDescription trimmed (and split at a label-like start), the JSON
   * exact
   */
  const segments = (
    imageDescription: MetadataSegment | undefined,
    jsonDescription: string,
    encoding?: 'utf8',
  ): MetadataSegment[] =>
    [
      imageDescription,
      {
        source: { type: 'exifUserComment', ...(encoding && { encoding }) },
        data: JSON.stringify({
          Comment: '{"prompt": "1girl"}',
          Description: jsonDescription,
          Software: 'NovelAI',
        }),
      } satisfies MetadataSegment,
    ].filter((s) => s !== undefined);
  const description = (chunks: PngTextChunk[]) =>
    chunks.find((c) => c.keyword === 'Description')?.text;
  const imageDescription = (data: string): MetadataSegment => ({
    source: { type: 'exifImageDescription' },
    data,
  });

  it('should keep whitespace the ImageDescription lost', () => {
    const chunks = convertNovelaiSegmentsToPng(
      segments(
        imageDescription('\x00\x00\x00\x001girl, #テスト'),
        '\x00\x00\x00\x001girl, #テスト\n',
        'utf8',
      ),
    );

    expect(description(chunks)).toBe('1girl, #テスト\n');
  });

  it('should keep an empty Description whose ImageDescription was dropped', () => {
    // NovelAI writes an empty ImageDescription ("\0"), which the reader drops
    const chunks = convertNovelaiSegmentsToPng(segments(undefined, ''));

    expect(description(chunks)).toBe('');
  });

  it('should keep a label-like start the reader split off', () => {
    const chunks = convertNovelaiSegmentsToPng(
      segments(
        {
          source: { type: 'exifImageDescription', prefix: 'artist' },
          data: 'wlop, 1girl',
        },
        'artist: wlop, 1girl',
      ),
    );

    expect(description(chunks)).toBe('artist: wlop, 1girl');
  });

  it('should trust a plain ASCII JSON without the utf8 mark', () => {
    const chunks = convertNovelaiSegmentsToPng(
      segments(imageDescription('1girl'), ' 1girl'),
    );

    expect(description(chunks)).toBe(' 1girl');
  });

  it('should prefer the ImageDescription over JSON beyond ASCII without the utf8 mark', () => {
    // A NovelAI WebP copied by an earlier version of this library: the JSON
    // Description was misread as windows-1252 and written back as UTF-16
    const chunks = convertNovelaiSegmentsToPng(
      segments(
        imageDescription('\x00\x00\x00\x00#テスト'),
        '\x00\x00\x00\x00#ãƒ†ã‚¹ãƒˆ',
      ),
    );

    expect(description(chunks)).toBe('#テスト');
  });
});
