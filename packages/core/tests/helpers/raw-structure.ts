/**
 * Raw structure verification helpers for format conversion tests
 *
 * Defines expected segment/chunk structure by software and provides
 * verification functions to validate conversion output.
 */

import { expect } from 'vitest';
import type {
  GenerationSoftware,
  MetadataSegmentSource,
  RawMetadata,
} from '../../src/types';

/**
 * Expected segment patterns for JPEG/WebP (exact match required)
 *
 * Some software produces different segment structures depending on the source.
 * Each array represents an acceptable pattern (any one pattern matching is OK).
 *
 * IMPORTANT: Matching is EXACT - actual segments must match one pattern exactly
 * (same elements, same count). Extra or missing segments will cause test failure.
 */
type SegmentPattern = MetadataSegmentSource['type'][];

const EXPECTED_TO_JPEG_WEBP: Record<GenerationSoftware, SegmentPattern[]> = {
  // NovelAI: DocumentName, ImageDescription, Software and UserComment, the
  // layout of its own WebP files (an empty Description is an empty tag)
  novelai: [
    [
      'exifDocumentName',
      'exifImageDescription',
      'exifSoftware',
      'exifUserComment',
    ],
  ],

  // A1111-family: UserComment only
  'sd-webui': [['exifUserComment']],
  'sd-next': [['exifUserComment']],
  forge: [['exifUserComment']],
  'forge-classic': [['exifUserComment']],
  'forge-neo': [['exifUserComment']],
  reforge: [['exifUserComment']],
  'easy-reforge': [['exifUserComment']],

  // ComfyUI-family: our writer always uses the Save Animated WEBP tag pair;
  // reading also accepts save-image-extended and the saveimage-plus envelope
  // (real-world files we don't ourselves produce anymore).
  // Save Animated WEBP (built-in, our write default): exifMake + exifModel
  // save-image-extended: exifImageDescription + exifMake
  // saveimage-plus: exifUserComment
  // comfy-image-saver (embed_workflow on): exifMake + exifModel + exifUserComment
  // Save Image (LoraManager): exifImageDescription + exifUserComment
  comfyui: [
    ['exifMake', 'exifModel'],
    ['exifImageDescription', 'exifMake'],
    // saveimage-plus, or the A1111-style text of a save node that wrote no
    // graph (comfy-image-saver, Save Image (LoraManager))
    ['exifUserComment'],
    // The tag pair next to the node's A1111-style text, kept verbatim
    // between JPEG and WebP
    ['exifMake', 'exifModel', 'exifUserComment'],
    // Save Image (LoraManager): the UI workflow as ImageDescription
    // "Workflow:" next to its A1111-style text
    ['exifImageDescription', 'exifUserComment'],
  ],
  // TensorArt and Stability Matrix are PNG-native formats without JPEG/WebP variants.
  // sd-metadata converts them using the saveimage-plus format (exifUserComment).
  tensorart: [['exifUserComment']],
  'stability-matrix': [['exifUserComment']],

  // CivitAI: UserComment (JSON or A1111 text); its own JPEGs add a Software
  // tag holding a UUID
  civitai: [['exifUserComment'], ['exifSoftware', 'exifUserComment']],

  // InvokeAI: UserComment (KV JSON)
  invokeai: [['exifUserComment']],

  // SwarmUI: UserComment + optional Make for node graph
  swarmui: [['exifUserComment'], ['exifUserComment', 'exifMake']],

  // Simple formats: UserComment only
  'hf-space': [['exifUserComment']],
  // Fooocus JPEG/WebP add a Software tag with its version
  fooocus: [['exifUserComment'], ['exifSoftware', 'exifUserComment']],
  'ruined-fooocus': [['exifUserComment']],
  easydiffusion: [['exifUserComment']],

  // Draw Things: XMP packet (preserved as-is)
  'draw-things': [['xmpPacket']],

  // Dezgo: the YAML job record in UserComment
  dezgo: [['exifUserComment']],

  // KusArt: Copyright and extra packed into one UserComment JSON
  kusart: [['exifUserComment']],
};

/**
 * Expected PNG chunk patterns (exact match required)
 *
 * Some software produces different chunk structures depending on the source.
 * Each array represents an acceptable pattern (any one pattern matching is OK).
 *
 * IMPORTANT: Matching is EXACT - actual chunks must match one pattern exactly
 * (same keywords, same count). Extra or missing chunks will cause test failure.
 */
type ChunkPattern = string[];

const EXPECTED_TO_PNG: Partial<Record<GenerationSoftware, ChunkPattern[]>> = {
  // NovelAI: Full set of descriptive chunks
  novelai: [
    [
      'Title',
      'Description',
      'Software',
      'Source',
      'Generation time',
      'Comment',
    ],
    // V3 WebPs, and some V3 PNGs, spell the generation time key with an
    // underscore
    [
      'Title',
      'Description',
      'Software',
      'Source',
      'Generation_time',
      'Comment',
    ],
  ],

  // A1111-family: parameters chunk
  'sd-webui': [['parameters']],
  'sd-next': [['parameters']],
  forge: [['parameters']],
  'forge-classic': [['parameters']],
  'forge-neo': [['parameters']],
  reforge: [['parameters']],
  'easy-reforge': [['parameters']],

  // ComfyUI-family: prompt + workflow chunks (or variant with extra chunks)
  comfyui: [
    ['prompt', 'workflow'],
    ['parameters', 'prompt', 'workflow'], // comfy-image-saver / saveimagewithmetadata variant
    // A save node that wrote A1111-style text and no graph: Save Image
    // (LoraManager), with or without its UI workflow, or comfy-image-saver
    // converted from JPEG/WebP
    ['parameters'],
    ['parameters', 'workflow'],
  ],

  // TensorArt: uses generation_data + prompt
  tensorart: [['generation_data', 'prompt']],

  // Stability Matrix: uses prompt + parameters + parameters-json + smproj
  'stability-matrix': [['prompt', 'parameters', 'parameters-json', 'smproj']],

  // CivitAI: the EXIF goes into an eXIf chunk (pseudo keyword, see
  // expectRawStructure), no text chunks
  civitai: [['eXIf']],

  // InvokeAI: invokeai_metadata + invokeai_graph
  invokeai: [['invokeai_metadata', 'invokeai_graph']],

  // SwarmUI: parameters (+ optional prompt for node graph)
  swarmui: [['parameters'], ['prompt', 'parameters']],

  // HF-Space: parameters
  'hf-space': [['parameters']],

  // Fooocus: parameters chunk + fooocus_scheme marker ('fooocus' | 'a1111')
  fooocus: [['parameters', 'fooocus_scheme']],

  // Ruined Fooocus: parameters chunk
  'ruined-fooocus': [['parameters']],

  // EasyDiffusion: varies based on input, no fixed expectation
  // easydiffusion: undefined - skip verification

  // Draw Things: XMP iTXt chunk
  'draw-things': [['XML:com.adobe.xmp']],

  // Dezgo: GenInfo + GenCode + eXIf as written by Dezgo, or only the eXIf
  // chunk when converted from JPEG/WebP (GenInfo has no JPEG/WebP slot)
  dezgo: [['GenInfo', 'GenCode', 'eXIf'], ['eXIf']],

  // KusArt: Copyright + extra iTXt chunks
  kusart: [['Copyright', 'extra']],
};

/**
 * Check if two arrays have exactly the same elements (order-independent)
 */
function arraysExactMatch<T>(actual: T[], expected: T[]): boolean {
  if (actual.length !== expected.length) return false;
  const sortedActual = [...actual].sort();
  const sortedExpected = [...expected].sort();
  return sortedActual.every((val, idx) => val === sortedExpected[idx]);
}

/**
 * Check if actual segments exactly match any expected pattern (no extra, no missing)
 */
function matchesAnySegmentPattern(
  actualSources: MetadataSegmentSource['type'][],
  patterns: SegmentPattern[],
): boolean {
  return patterns.some((pattern) => arraysExactMatch(actualSources, pattern));
}

/**
 * Check if actual chunks exactly match any expected pattern (no extra, no missing)
 */
function matchesAnyChunkPattern(
  actualKeywords: string[],
  patterns: ChunkPattern[],
): boolean {
  return patterns.some((pattern) => arraysExactMatch(actualKeywords, pattern));
}

/**
 * Verify raw structure matches expected pattern for software and target format
 *
 * @param raw - Actual raw metadata from conversion
 * @param software - Source software identifier
 * @param targetFormat - Target format of conversion
 */
export function expectRawStructure(
  raw: RawMetadata,
  software: GenerationSoftware,
  targetFormat: 'png' | 'jpeg' | 'webp',
): void {
  if (targetFormat === 'png') {
    expect(raw.format).toBe('png');
    if (raw.format !== 'png') return;

    const expectedPatterns = EXPECTED_TO_PNG[software];
    if (!expectedPatterns) {
      // No specific expectations for this software (e.g., easydiffusion)
      return;
    }

    // The eXIf chunk has no keyword; it is matched as the pseudo keyword eXIf
    const actualKeywords = [
      ...raw.chunks.map((c) => c.keyword),
      ...(raw.exif && raw.exif.length > 0 ? ['eXIf'] : []),
    ];
    const matches = matchesAnyChunkPattern(actualKeywords, expectedPatterns);

    expect(
      matches,
      `Expected PNG chunks for ${software} to match one of: ${JSON.stringify(expectedPatterns)}. ` +
        `Actual: ${JSON.stringify(actualKeywords)}`,
    ).toBe(true);
  } else {
    // JPEG or WebP
    expect(raw.format).toBe(targetFormat);
    if (raw.format === 'png') return;

    const expectedPatterns = EXPECTED_TO_JPEG_WEBP[software];
    const actualSources = raw.segments.map((s) => s.source.type);
    const matches = matchesAnySegmentPattern(actualSources, expectedPatterns);

    expect(
      matches,
      `Expected segments for ${software} to match one of: ${JSON.stringify(expectedPatterns)}. ` +
        `Actual: ${JSON.stringify(actualSources)}`,
    ).toBe(true);
  }
}

/**
 * Get expected segment sources for a software when converting to JPEG/WebP
 */
export function getExpectedSegmentSources(
  software: GenerationSoftware,
): SegmentPattern[] {
  return EXPECTED_TO_JPEG_WEBP[software] ?? [['exifUserComment']];
}

/**
 * Get expected PNG chunk keywords for a software when converting from JPEG/WebP
 */
export function getExpectedPngKeywords(
  software: GenerationSoftware,
): ChunkPattern[] | undefined {
  return EXPECTED_TO_PNG[software];
}
