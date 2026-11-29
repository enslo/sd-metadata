import { Result } from '../types';
import type { EntryRecord } from '../utils/entries';
import { hasA1111Text, parseA1111 } from './a1111';
import { parseComfyUI } from './comfyui';
import { detectSoftware } from './detect';
import { parseDezgo } from './dezgo';
import { parseDrawThings } from './draw-things';
import { parseEasyDiffusion } from './easydiffusion';
import { parseFooocus } from './fooocus';
import { parseHfSpace } from './hf-space';
import { parseInvokeAI } from './invokeai';
import { parseKusArt } from './kusart';
import { parseNovelAI } from './novelai';
import { parseRuinedFooocus } from './ruined-fooocus';
import { parseStabilityMatrix } from './stability-matrix';
import { parseSwarmUI } from './swarmui';
import { parseTensorArt } from './tensorart';
import type { InternalParseResult } from './types';

/**
 * Parse metadata entries to unified format
 *
 * Automatically detects the generation software and applies the appropriate parser.
 * This function returns metadata WITHOUT the `raw` field; callers should attach it.
 *
 * @param entries - Format-agnostic metadata entries
 * @returns Parsed metadata or error
 */
export function parseMetadata(entries: EntryRecord): InternalParseResult {
  try {
    return routeToParser(entries);
  } catch (error) {
    // A parser met a value shape it does not handle. The metadata is there
    // but unreadable, which the callers report as `unrecognized` with the
    // raw data attached, the same as malformed JSON.
    return Result.error({
      type: 'parseError',
      message: `Parser failed: ${error instanceof Error ? error.message : String(error)}`,
    });
  }
}

/**
 * Pick the parser for the detected software and run it
 */
function routeToParser(entries: EntryRecord): InternalParseResult {
  // Detect software from entries
  const software = detectSoftware(entries);
  if (software === null) {
    return Result.error({ type: 'unsupportedFormat' });
  }

  // Route to appropriate parser based on detected software. There is no
  // default case on purpose: every software returns from a case of its own,
  // so one added to GenerationSoftware without a case does not compile.
  switch (software) {
    case 'novelai':
      return parseNovelAI(entries);

    case 'sd-webui':
    case 'forge':
    case 'forge-classic':
    case 'forge-neo':
    case 'reforge':
    case 'easy-reforge':
    case 'sd-next':
      return parseA1111(entries, software);

    case 'hf-space':
      return parseHfSpace(entries);

    case 'civitai': {
      // Civitai uses ComfyUI JSON format with custom structure
      const comfyResult = parseComfyUI(entries);
      if (comfyResult.ok) {
        // Override software to preserve CivitAI detection
        return Result.ok({
          ...comfyResult.value,
          software: 'civitai' as const,
        });
      }
      // Fallback to A1111 format, when there is such text: a cut-off JSON
      // graph is not a prompt
      return hasA1111Text(entries)
        ? parseA1111(entries, 'civitai')
        : comfyResult;
    }

    case 'comfyui': {
      // ComfyUI can use either JSON or A1111 text format (e.g., comfy-image-saver)
      const comfyResult = parseComfyUI(entries);
      if (comfyResult.ok) return comfyResult;
      // A save node that wrote A1111-style text and no API prompt graph
      // (Save Image (LoraManager), comfy-image-saver): the text is read, and
      // the image stays ComfyUI with an empty graph, like a save that stored
      // only the UI workflow. A cut-off JSON graph is not such a text.
      if (!hasA1111Text(entries)) return comfyResult;
      const textResult = parseA1111(entries, 'sd-webui');
      return textResult.ok
        ? Result.ok({ ...textResult.value, software: 'comfyui', nodes: {} })
        : textResult;
    }

    case 'invokeai':
      return parseInvokeAI(entries);

    case 'swarmui':
      return parseSwarmUI(entries);

    case 'tensorart':
      return parseTensorArt(entries);

    case 'stability-matrix':
      return parseStabilityMatrix(entries);

    case 'easydiffusion':
      return parseEasyDiffusion(entries);

    case 'fooocus': {
      // Fooocus supports two user-selectable metadata schemes:
      // - 'fooocus': JSON format (default)
      // - 'a1111': A1111-compatible text format
      const scheme = entries.fooocus_scheme;
      const content = entries.parameters ?? entries.UserComment;
      if (scheme === 'a1111' || (content && !content.startsWith('{'))) {
        return parseA1111(entries, 'fooocus');
      }
      return parseFooocus(entries);
    }

    case 'ruined-fooocus':
      return parseRuinedFooocus(entries);

    case 'draw-things':
      return parseDrawThings(entries);

    case 'dezgo':
      return parseDezgo(entries);

    case 'kusart':
      return parseKusArt(entries);
  }
}
