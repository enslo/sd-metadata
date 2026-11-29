/**
 * A1111-format metadata conversion utilities
 *
 * Handles conversion for sd-webui, forge-classic, forge-neo, and civitai.
 * A1111 format stores metadata as plain text in:
 * - PNG: `parameters` tEXt/iTXt chunk (dynamic selection)
 * - JPEG/WebP: Exif UserComment
 *
 * ComfyUI save nodes that write A1111 text can store the UI workflow next to
 * it. Save Image (LoraManager) writes a `workflow` chunk in PNG and an
 * ImageDescription "Workflow:" tag in WebP, so the two are converted into
 * each other.
 */

import type { MetadataSegment, PngTextChunk } from '../types';
import { segmentLabel } from '../utils/label';
import { createEncodedChunk } from './chunk-encoding';

/**
 * IFD0 tag Save Image (LoraManager) writes the workflow to, and its label,
 * written without a space after the colon
 */
const WORKFLOW_SOURCE = {
  type: 'exifImageDescription',
  prefix: 'Workflow:',
} as const;

/**
 * Convert A1111-format PNG chunks to JPEG/WebP segments
 *
 * @param chunks - PNG text chunks
 * @returns Metadata segments for JPEG/WebP
 */
export function convertA1111PngToSegments(
  chunks: PngTextChunk[],
): MetadataSegment[] {
  // Find parameters chunk
  const parameters = chunks.find((c) => c.keyword === 'parameters');
  if (!parameters) {
    return [];
  }

  const workflow = chunks.find((c) => c.keyword === 'workflow');

  return [
    ...(workflow ? [{ source: WORKFLOW_SOURCE, data: workflow.text }] : []),
    {
      source: { type: 'exifUserComment' },
      data: parameters.text,
    },
  ];
}

/**
 * Convert JPEG/WebP segments to A1111-format PNG chunks
 *
 * The workflow is found by its label, not by the tag holding it, as the
 * reader keeps the label of every IFD0 ASCII tag in `prefix`.
 *
 * @param segments - Metadata segments from JPEG/WebP
 * @returns PNG text chunks
 */
export function convertA1111SegmentsToPng(
  segments: MetadataSegment[],
): PngTextChunk[] {
  const userComment = segments.find((s) => s.source.type === 'exifUserComment');
  if (!userComment) {
    return [];
  }

  const workflow = segments.find(
    (s) => segmentLabel(s.source)?.toLowerCase() === 'workflow',
  );

  // Use dynamic selection (tEXt for Latin-1, iTXt beyond), as PIL's
  // PngInfo.add_text does for both chunks
  return [
    ...createEncodedChunk('parameters', userComment.data, 'dynamic'),
    ...createEncodedChunk('workflow', workflow?.data, 'dynamic'),
  ];
}
