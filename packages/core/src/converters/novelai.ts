/**
 * NovelAI metadata conversion utilities
 *
 * Converts NovelAI metadata between PNG chunks and JPEG/WebP segments.
 */

import type { MetadataSegment, PngTextChunk } from '../types';
import { parseJson } from '../utils/json';
import { createEncodedChunk } from './chunk-encoding';
import { createTextChunk, findSegment, stringify } from './utils';

/** Fixed values for NovelAI PNG chunks */
const NOVELAI_TITLE = 'NovelAI generated image';
const NOVELAI_SOFTWARE = 'NovelAI';

/**
 * Convert NovelAI PNG chunks to JPEG/WebP segments
 *
 * PNG structure:
 * - Title: \"NovelAI generated image\"
 * - Description: short prompt
 * - Software: \"NovelAI\"
 * - Source: version info
 * - Generation time: time ("Generation_time" in V3)
 * - Comment: full JSON parameters
 *
 * The segments follow the Exif layout of NovelAI's own WebP files (see
 * samples/webp/novelai-*.webp):
 * - DocumentName: Title
 * - ImageDescription: Description
 * - Software: Source
 * - UserComment: every chunk as JSON, UTF-8 behind the ASCII prefix
 *
 * V4 and later prefix the Description with four NUL bytes, both in the
 * ImageDescription and in the JSON; V3 does not. The "Generation_time"
 * spelling marks V3 output, so the prefix is left out for it.
 *
 * @param chunks - PNG text chunks
 * @returns Metadata segments for JPEG/WebP
 */
export function convertNovelaiPngToSegments(
  chunks: PngTextChunk[],
): MetadataSegment[] {
  const find = (keyword: string) => chunks.find((c) => c.keyword === keyword);
  const title = find('Title');
  const description = find('Description');
  const source = find('Source');
  const isV3 = chunks.some((c) => c.keyword === 'Generation_time');
  const descriptionPrefix = isV3 ? '' : '\0\0\0\0';

  const segments: Array<MetadataSegment | undefined> = [
    title && { source: { type: 'exifDocumentName' }, data: title.text },
    description && {
      source: { type: 'exifImageDescription' },
      data: `${descriptionPrefix}${description.text}`,
    },
    source && { source: { type: 'exifSoftware' }, data: source.text },
    {
      source: { type: 'exifUserComment', encoding: 'utf8' },
      data: JSON.stringify(buildUserCommentJson(chunks, descriptionPrefix)),
    },
  ];
  return segments.filter((segment) => segment !== undefined);
}

/**
 * Build UserComment JSON from PNG chunks in NovelAI's standard key order
 *
 * @param chunks - PNG text chunks
 * @param descriptionPrefix - What NovelAI puts in front of the Description
 */
function buildUserCommentJson(
  chunks: PngTextChunk[],
  descriptionPrefix: string,
): Record<string, string> {
  return Object.fromEntries(
    NOVELAI_KEY_ORDER.flatMap((key) => {
      const chunk = chunks.find((c) => c.keyword === key);
      if (!chunk) return [];
      const text =
        key === 'Description'
          ? `${descriptionPrefix}${chunk.text}`
          : chunk.text;
      return [[key, text]];
    }),
  );
}

/**
 * NovelAI standard key order for UserComment JSON
 */
const NOVELAI_KEY_ORDER = [
  'Comment',
  'Description',
  'Generation time',
  'Generation_time',
  'Software',
  'Source',
  'Title',
] as const;

/**
 * Convert JPEG/WebP segments to NovelAI PNG chunks
 *
 * The UserComment JSON holds every chunk; the ImageDescription only
 * supplies a cleaner copy of the Description, so a file without it still
 * converts. Without a UserComment there is nothing to convert.
 *
 * @param segments - Metadata segments from JPEG/WebP
 * @returns PNG text chunks
 */
export function convertNovelaiSegmentsToPng(
  segments: MetadataSegment[],
): PngTextChunk[] {
  const userCommentSeg = findSegment(segments, 'exifUserComment');
  const descriptionSeg = findSegment(segments, 'exifImageDescription');

  return parseSegments(userCommentSeg, descriptionSeg);
}

/**
 * Parse UserComment JSON and convert to PNG chunks
 */
function parseSegments(
  userCommentSeg: MetadataSegment | undefined,
  descriptionSeg: MetadataSegment | undefined,
): PngTextChunk[] {
  if (!userCommentSeg) {
    return [];
  }

  const parsed = parseJson(userCommentSeg.data);
  if (!parsed.ok || parsed.type !== 'object') {
    // If parsing fails or not an object, treat the whole thing as Comment
    return createTextChunk('Comment', userCommentSeg.data);
  }

  const jsonData = parsed.value;

  // Extract Description text (prefer exifImageDescription over the JSON)
  const descriptionText = extractDescriptionText(
    descriptionSeg,
    stringify(jsonData.Description),
  );

  return [
    // Title (required, use default if missing)
    createTextChunk('Title', stringify(jsonData.Title) ?? NOVELAI_TITLE),
    // Description (optional, prefer exifImageDescription over JSON)
    createEncodedChunk('Description', descriptionText, 'dynamic'),
    // Software (required, use default if missing)
    createTextChunk(
      'Software',
      stringify(jsonData.Software) ?? NOVELAI_SOFTWARE,
    ),
    // Source (optional)
    createTextChunk('Source', stringify(jsonData.Source)),
    // Generation time (optional, "Generation_time" in V3)
    createTextChunk('Generation time', stringify(jsonData['Generation time'])),
    createTextChunk('Generation_time', stringify(jsonData.Generation_time)),
    // Comment (optional)
    createTextChunk('Comment', stringify(jsonData.Comment)),
  ].flat();
}

/**
 * Extract Description text from exifImageDescription or UserComment JSON
 *
 * The ImageDescription is preferred: earlier versions of this library read
 * the UTF-8 in NovelAI's UserComment as windows-1252 and, when copying a
 * NovelAI WebP to JPEG/WebP, wrote that misread JSON Description back, while
 * the ImageDescription stayed intact.
 */
function extractDescriptionText(
  descriptionSeg: MetadataSegment | undefined,
  jsonDescription: string | undefined,
): string | undefined {
  // First, try exifImageDescription segment (strip 4-byte null prefix)
  if (descriptionSeg?.data) {
    const data = descriptionSeg.data;
    // NovelAI WebP format has 4-byte null prefix before ImageDescription
    return data.startsWith('\0\0\0\0') ? data.slice(4) : data;
  }

  // Fallback: use JSON value (for non-NovelAI WebP sources)
  if (jsonDescription) {
    // Strip 4-byte null prefix if present
    return jsonDescription.startsWith('\0\0\0\0')
      ? jsonDescription.slice(4)
      : jsonDescription;
  }

  return undefined;
}
