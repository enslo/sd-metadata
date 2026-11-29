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
 * - Generation time: time ("Generation_time" in V3 WebPs and in some V3
 *   PNGs: novelai-v3.png, a txt2img, has it, novelai-v3-i2i-empty.png, an
 *   img2img, does not; the spelling is carried over as it is)
 * - Comment: full JSON parameters
 *
 * The segments follow the Exif layout of NovelAI's own WebP files (see
 * samples/webp/novelai-*.webp):
 * - DocumentName: Title
 * - ImageDescription: Description
 * - Software: Source
 * - UserComment: every chunk as JSON, UTF-8 behind the ASCII prefix
 *
 * V4 and later prefix a Description with four NUL bytes, both in the
 * ImageDescription and in the JSON; V3 does not, and neither version
 * prefixes an empty one (samples/webp/novelai-*-i2i-empty.webp). V4 and
 * later are told apart by the `v4_prompt` of the Comment JSON: the
 * generation time spelling cannot tell, since V3 PNGs use both.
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
  const descriptionPrefix =
    description?.text && isV4OrLater(find('Comment')?.text) ? '\0\0\0\0' : '';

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
 * Whether a Comment JSON comes from V4 or later, which add `v4_prompt`
 *
 * @param comment - Text of the Comment chunk, if any
 */
function isV4OrLater(comment: string | undefined): boolean {
  if (comment === undefined) return false;
  const parsed = parseJson(comment);
  return parsed.ok && parsed.type === 'object' && 'v4_prompt' in parsed.value;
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
 * The UserComment JSON holds every chunk, so a file without an
 * ImageDescription still converts; see {@link extractDescriptionText} for
 * when the ImageDescription supplies the Description instead. Without a
 * UserComment there is nothing to convert.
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

  const descriptionText = extractDescriptionText(
    descriptionSeg,
    stringify(jsonData.Description),
    isTrustedComment(userCommentSeg),
  );

  return [
    // Title (required, use default if missing)
    createTextChunk('Title', stringify(jsonData.Title) ?? NOVELAI_TITLE),
    // Description (optional)
    createEncodedChunk('Description', descriptionText, 'dynamic'),
    // Software (required, use default if missing)
    createTextChunk(
      'Software',
      stringify(jsonData.Software) ?? NOVELAI_SOFTWARE,
    ),
    // Source (optional)
    createTextChunk('Source', stringify(jsonData.Source)),
    // Generation time (optional, "Generation_time" in V3 WebPs)
    createTextChunk('Generation time', stringify(jsonData['Generation time'])),
    createTextChunk('Generation_time', stringify(jsonData.Generation_time)),
    // Comment (optional)
    createTextChunk('Comment', stringify(jsonData.Comment)),
  ].flat();
}

/**
 * Whether a UserComment holds the JSON exactly as NovelAI wrote it
 *
 * NovelAI writes the JSON as UTF-8 behind the ASCII prefix, which the reader
 * marks `utf8` when the text goes beyond ASCII. Earlier versions of this
 * library read those bytes as windows-1252 and, when copying a NovelAI WebP
 * to JPEG/WebP, wrote the misread JSON back as UTF-16 behind the UNICODE
 * prefix. Text beyond ASCII without the mark may therefore be misread; plain
 * ASCII text cannot be.
 */
function isTrustedComment(segment: MetadataSegment): boolean {
  if (segment.source.type === 'exifUserComment' && segment.source.encoding) {
    return true;
  }
  for (let i = 0; i < segment.data.length; i++) {
    if (segment.data.charCodeAt(i) > 0x7f) return false;
  }
  return true;
}

/**
 * Remove the four NUL bytes NovelAI V4 and later put before the Description
 */
const stripNulPrefix = (text: string): string =>
  text.startsWith('\0\0\0\0') ? text.slice(4) : text;

/**
 * Extract Description text from the UserComment JSON or the ImageDescription
 *
 * The JSON is NovelAI's full record, while the ImageDescription is a copy in
 * a general-purpose tag that other programs may rewrite (a photo manager's
 * caption, say). The JSON is therefore used whenever it can be trusted (see
 * {@link isTrustedComment}); otherwise the ImageDescription is preferred, as
 * it stays intact where the JSON may be misread. An empty value counts as a
 * value either way.
 *
 * @param descriptionSeg - ImageDescription segment, if any
 * @param jsonDescription - Description from the UserComment JSON, if any
 * @param trustJson - Whether the JSON holds the text as NovelAI wrote it
 */
function extractDescriptionText(
  descriptionSeg: MetadataSegment | undefined,
  jsonDescription: string | undefined,
  trustJson: boolean,
): string | undefined {
  if (trustJson && jsonDescription !== undefined) {
    return stripNulPrefix(jsonDescription);
  }
  if (descriptionSeg) {
    return stripNulPrefix(descriptionSeg.data);
  }
  return jsonDescription === undefined
    ? undefined
    : stripNulPrefix(jsonDescription);
}
