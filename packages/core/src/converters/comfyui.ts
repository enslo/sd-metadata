/**
 * ComfyUI metadata conversion utilities
 *
 * ComfyUI stores metadata as:
 * - PNG: `prompt` + `workflow` tEXt chunks (both JSON)
 * - JPEG/WebP: labelled IFD0 ASCII tags (Make/Model, matching the official
 *   Save Animated WEBP node) or exifUserComment with {"prompt": {...},
 *   "workflow": {...}} (saveimage-plus format)
 *
 * Save nodes that write A1111-style text and no API prompt graph (Save
 * Image (LoraManager), comfy-image-saver) are converted as A1111 text, with
 * the UI workflow next to it when there is one.
 */

import type { MetadataSegment, PngTextChunk } from '../types';
import { isA1111Text } from '../utils/a1111-text';
import { segmentLabel } from '../utils/label';
import { convertA1111PngToSegments, convertA1111SegmentsToPng } from './a1111';
import { convertKvSegmentsToPng } from './base-json';
import { createEncodedChunk } from './chunk-encoding';
import { findSegment } from './utils';

/**
 * Convert ComfyUI PNG chunks to JPEG/WebP segments
 *
 * Writes the same Make (0x010F) "workflow:..." / Model (0x0110) "prompt:..."
 * tag pair as the official Save Animated WEBP node — the only EXIF layout
 * ComfyUI's own frontend reads natively for WebP drag-and-drop workflow
 * loading (it splits each IFD0 ASCII tag on the first colon and looks for a
 * "workflow"/"prompt" key, which the saveimage-plus single-JSON-envelope
 * layout does not produce). JPEG uses the same layout for consistency, since
 * both formats carry this data as EXIF.
 *
 * Any chunk other than `prompt`/`workflow` is dropped rather than routed
 * elsewhere. In practice this is only the `parameters` chunk some custom save
 * nodes (e.g. comfy-image-saver) add alongside the real ComfyUI data: an
 * A1111-compatible text rendering for tools that don't understand the node
 * graph, redundant with — and never read back from — `prompt`.
 *
 * Without a `prompt` chunk, a `parameters` chunk of A1111-style text is the
 * metadata itself (Save Image (LoraManager) writes it next to the
 * workflow), and the chunks are converted as A1111 text.
 *
 * @param chunks - PNG text chunks
 * @returns Metadata segments for JPEG/WebP
 */
export function convertComfyUIPngToSegments(
  chunks: PngTextChunk[],
): MetadataSegment[] {
  const prompt = chunks.find((c) => c.keyword === 'prompt');
  const workflow = chunks.find((c) => c.keyword === 'workflow');

  const parameters = chunks.find((c) => c.keyword === 'parameters');
  if (!prompt && parameters && isA1111Text(parameters.text)) {
    return convertA1111PngToSegments(chunks);
  }

  const segments: MetadataSegment[] = [];
  if (workflow) {
    segments.push({
      source: { type: 'exifMake', prefix: 'workflow:' },
      data: workflow.text,
    });
  }
  if (prompt) {
    segments.push({
      source: { type: 'exifModel', prefix: 'prompt:' },
      data: prompt.text,
    });
  }
  return segments;
}

/**
 * Try the IFD0 ASCII tag formats (exifImageDescription/exifMake/exifModel)
 *
 * Node packs disagree on which tag holds what, so the tag alone cannot say:
 * - save-image-extended: ImageDescription "Workflow: ...", Make "Prompt: ..."
 * - Save Animated WEBP (built-in): Make "workflow:...", Model "prompt:..."
 *
 * The reader keeps each value's label as `prefix`, so route by label and fall
 * back to the save-image-extended layout for values that carry no label.
 * Save Animated WEBP counts down from Make for every extra_pnginfo key, so
 * a third key reaches DocumentName; labels are looked for there and in
 * Software too. It writes Make and Model whenever it gets that far.
 *
 * @param labelled - Only match when at least one value carries a label;
 *   without one, a Make tag may be a camera's, so the UserComment is tried
 *   first and the unlabelled layout last
 * @returns PNG chunks if format matches, null otherwise
 */
const tryParseExtendedFormat = (
  segments: MetadataSegment[],
  labelled: boolean,
): PngTextChunk[] | null => {
  const imageDescription = findSegment(segments, 'exifImageDescription');
  const make = findSegment(segments, 'exifMake');
  const model = findSegment(segments, 'exifModel');

  if (!imageDescription && !make && !model) {
    return null;
  }

  const tagged = [
    imageDescription,
    make,
    model,
    findSegment(segments, 'exifDocumentName'),
    findSegment(segments, 'exifSoftware'),
  ].filter((s) => s !== undefined);
  const byLabel = (keyword: string): string | undefined =>
    tagged.find((s) => segmentLabel(s.source)?.toLowerCase() === keyword)?.data;
  const prompt = byLabel('prompt');
  const workflow = byLabel('workflow');

  if (labelled && prompt === undefined && workflow === undefined) {
    return null;
  }

  return [
    ...createEncodedChunk(
      'prompt',
      prompt ?? make?.data,
      'text-unicode-escape',
    ),
    ...createEncodedChunk(
      'workflow',
      workflow ?? imageDescription?.data,
      'text-unicode-escape',
    ),
  ];
};

/**
 * Try saveimage-plus format (exifUserComment with JSON)
 *
 * @returns PNG chunks if format matches, null otherwise
 */
const tryParseSaveImagePlusFormat = (
  segments: MetadataSegment[],
): PngTextChunk[] | null => {
  const chunks = convertKvSegmentsToPng(segments, 'text-unicode-escape');
  return chunks.length > 0 ? chunks : null;
};

/**
 * Convert JPEG/WebP segments to ComfyUI PNG chunks
 *
 * Supports, in this order:
 * - A1111-style text in UserComment with no `prompt` label anywhere: Save
 *   Image (LoraManager), comfy-image-saver; converted as A1111 text
 * - labelled IFD0 ASCII tags: save-image-extended, Save Animated WEBP
 * - saveimage-plus format: exifUserComment with {"prompt": {...}, "workflow": {...}}
 * - unlabelled IFD0 ASCII tags in the save-image-extended layout
 *
 * @param segments - Metadata segments from JPEG/WebP
 * @returns PNG text chunks
 */
export function convertComfyUISegmentsToPng(
  segments: MetadataSegment[],
): PngTextChunk[] {
  if (hasA1111TextOnly(segments)) {
    return convertA1111SegmentsToPng(segments);
  }

  return (
    tryParseExtendedFormat(segments, true) ??
    tryParseSaveImagePlusFormat(segments) ??
    tryParseExtendedFormat(segments, false) ??
    []
  );
}

/**
 * Whether a UserComment holds A1111-style text, not JSON, and no tag holds
 * a prompt
 *
 * comfy-image-saver with embed_workflow on writes its A1111-style text next
 * to a labelled prompt; the prompt then carries the metadata, as for its
 * PNG.
 */
function hasA1111TextOnly(segments: MetadataSegment[]): boolean {
  const userComment = findSegment(segments, 'exifUserComment');
  if (
    !userComment ||
    userComment.data.trimStart().startsWith('{') ||
    !isA1111Text(userComment.data)
  ) {
    return false;
  }
  return !segments.some(
    (s) => segmentLabel(s.source)?.toLowerCase() === 'prompt',
  );
}
