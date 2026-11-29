/**
 * Exif reading utilities
 *
 * Functions for parsing Exif/TIFF structures and extracting metadata segments.
 */

import type { MetadataSegment } from '../types';
import { readUint16, readUint32 } from '../utils/binary';
import {
  DOCUMENT_NAME_TAG,
  EXIF_IFD_POINTER_TAG,
  IMAGE_DESCRIPTION_TAG,
  MAKE_TAG,
  MODEL_TAG,
  SOFTWARE_TAG,
  USER_COMMENT_TAG,
} from '../utils/exif-constants';

/**
 * IFD0 ASCII tags read as metadata segments, mapped to their segment source
 *
 * Tools label the value with the PNG chunk keyword it stands in for, so the
 * prefix identifies the payload while the tag is merely where it landed:
 * - Save Image Extended: ImageDescription "Workflow: ...", Make "Prompt: ..."
 * - Save Animated WEBP (built-in): Model "prompt:...", Make "workflow:..."
 *
 * Save Animated WEBP assigns tags counting down from Make for every
 * extra_pnginfo key, so a second key lands on ImageDescription and a third
 * on DocumentName.
 *
 * NovelAI writes its Title chunk to DocumentName and its Source chunk to
 * Software, without a label (see samples/webp/novelai-*.webp). Every tag is
 * read the same way: a label is split off when one is there.
 */
const IFD0_TAG_SOURCES: Record<
  number,
  | 'exifDocumentName'
  | 'exifImageDescription'
  | 'exifMake'
  | 'exifModel'
  | 'exifSoftware'
> = {
  [DOCUMENT_NAME_TAG]: 'exifDocumentName',
  [IMAGE_DESCRIPTION_TAG]: 'exifImageDescription',
  [MAKE_TAG]: 'exifMake',
  [MODEL_TAG]: 'exifModel',
  [SOFTWARE_TAG]: 'exifSoftware',
};

/**
 * Parse Exif TIFF structure and extract all metadata segments
 *
 * Extracts metadata from:
 * - DocumentName (0x010D), ImageDescription (0x010E), Make (0x010F),
 *   Model (0x0110), Software (0x0131) - see {@link IFD0_TAG_SOURCES}
 * - UserComment (0x9286) - Used by most tools
 *
 * @param exifData - TIFF data (starting with II/MM byte order marker)
 * @returns Array of metadata segments found
 */
export function parseExifMetadataSegments(
  exifData: Uint8Array,
): MetadataSegment[] {
  if (exifData.length < 8) return [];

  // Check TIFF byte order
  const isLittleEndian = exifData[0] === 0x49 && exifData[1] === 0x49; // "II"
  const isBigEndian = exifData[0] === 0x4d && exifData[1] === 0x4d; // "MM"

  if (!isLittleEndian && !isBigEndian) return [];

  // Verify TIFF magic number (42)
  const magic = readUint16(exifData, 2, isLittleEndian);
  if (magic !== 42) return [];

  // Get IFD0 offset
  const ifd0Offset = readUint32(exifData, 4, isLittleEndian);

  // Extract all tags from IFD0
  const ifd0Segments = extractTagsFromIfd(exifData, ifd0Offset, isLittleEndian);

  // Find Exif IFD and extract UserComment from there
  const exifIfdOffset = findExifIfdOffset(exifData, ifd0Offset, isLittleEndian);
  const exifIfdSegments =
    exifIfdOffset !== null
      ? extractTagsFromIfd(exifData, exifIfdOffset, isLittleEndian)
      : [];

  return [...ifd0Segments, ...exifIfdSegments];
}

/**
 * Extract metadata tags from an IFD
 */
function extractTagsFromIfd(
  data: Uint8Array,
  ifdOffset: number,
  isLittleEndian: boolean,
): MetadataSegment[] {
  const segments: MetadataSegment[] = [];

  if (ifdOffset + 2 > data.length) return segments;

  const entryCount = readUint16(data, ifdOffset, isLittleEndian);
  let offset = ifdOffset + 2;

  for (let i = 0; i < entryCount; i++) {
    if (offset + 12 > data.length) return segments;

    const tag = readUint16(data, offset, isLittleEndian);
    const type = readUint16(data, offset + 2, isLittleEndian);
    const count = readUint32(data, offset + 4, isLittleEndian);

    // Calculate data size based on type
    const typeSize = getTypeSize(type);
    const dataSize = count * typeSize;

    // Early bailout for implausibly large data sizes
    if (dataSize > data.length) {
      offset += 12;
      continue;
    }

    let valueOffset: number;
    if (dataSize <= 4) {
      valueOffset = offset + 8;
    } else {
      valueOffset = readUint32(data, offset + 8, isLittleEndian);
    }

    if (valueOffset + dataSize > data.length) {
      offset += 12;
      continue;
    }

    const tagData = data.slice(valueOffset, valueOffset + dataSize);

    // Process known tags
    const ifd0Source = IFD0_TAG_SOURCES[tag];
    if (ifd0Source) {
      const { prefix, body } = splitPrefixedText(decodeAsciiString(tagData));
      segments.push({
        source: { type: ifd0Source, prefix },
        data: body,
      });
    } else if (tag === USER_COMMENT_TAG) {
      const text = decodeUserComment(tagData, isLittleEndian);
      if (text) {
        // UTF-8 behind the ASCII prefix (NovelAI) is written back that way
        const utf8 =
          hasAsciiPrefix(tagData) && decodeAscii(tagData.slice(8)).utf8;
        segments.push({
          source: {
            type: 'exifUserComment',
            ...(utf8 && { encoding: 'utf8' }),
          },
          data: text,
        });
      }
    }

    offset += 12;
  }

  return segments;
}

/** A label in front of a JSON object, the space after the colon optional */
const JSON_LABEL = /^([A-Za-z]+): ?(?=\{)/;

/**
 * xAI's label in front of the base64 signature of a Grok image, the one
 * label in front of something other than JSON
 */
const SIGNATURE_LABEL = /^(Signature): ?(?=[A-Za-z0-9+/]+={0,2}$)/;

/**
 * Split a labelled tag value like "Workflow: {...}" into prefix and payload
 *
 * The separator varies by tool: Save Image Extended writes "Workflow: {...}"
 * while Save Animated WEBP writes "workflow:{...}", so the space is optional.
 * Every labelled value these tools write is a JSON object, and only a label
 * in front of one counts: ordinary text that opens with "word: " (a NovelAI
 * V3 prompt such as "artist: wlop, 1girl", stored without the NUL bytes
 * later versions put first) or "http://example.com" keeps its text intact.
 * The exception is xAI's "Signature: <base64>", whose payload is base64
 * only.
 *
 * The prefix keeps the separator as written ("Workflow: ", "workflow:"), so
 * that writing it back gives the same bytes; `segmentLabel()` gives the
 * label alone.
 *
 * @param text - Decoded tag value
 * @returns Prefix (absent when the value carries no label) and the payload
 */
function splitPrefixedText(text: string): { prefix?: string; body: string } {
  const match = text.match(JSON_LABEL) ?? text.match(SIGNATURE_LABEL);
  if (!match) return { body: text };
  return { prefix: match[0], body: text.slice(match[0].length) };
}

/**
 * Get size in bytes for TIFF data type
 */
function getTypeSize(type: number): number {
  switch (type) {
    case 1:
      return 1; // BYTE
    case 2:
      return 1; // ASCII
    case 3:
      return 2; // SHORT
    case 4:
      return 4; // LONG
    case 5:
      return 8; // RATIONAL
    case 7:
      return 1; // UNDEFINED
    default:
      return 1;
  }
}

/**
 * Decode ASCII/UTF-8 string from tag data
 *
 * The text is kept as written, whitespace included, so that writing it back
 * gives the same value: NovelAI's ImageDescription is the prompt, which may
 * end with a line break. An empty value (a bare NUL) is kept as well: a tag
 * written empty is not the same as no tag, and NovelAI writes an empty
 * Description that way. A PNG text chunk is likewise kept when empty.
 */
function decodeAsciiString(data: Uint8Array): string {
  const text = new TextDecoder('utf-8').decode(data);
  // Remove null terminator if present
  return text.endsWith('\0') ? text.slice(0, -1) : text;
}

/**
 * Find Exif IFD offset from IFD0
 */
function findExifIfdOffset(
  data: Uint8Array,
  ifdOffset: number,
  isLittleEndian: boolean,
): number | null {
  if (ifdOffset + 2 > data.length) return null;

  const entryCount = readUint16(data, ifdOffset, isLittleEndian);
  let offset = ifdOffset + 2;

  for (let i = 0; i < entryCount; i++) {
    if (offset + 12 > data.length) return null;

    const tag = readUint16(data, offset, isLittleEndian);

    if (tag === EXIF_IFD_POINTER_TAG) {
      // Exif IFD pointer found
      return readUint32(data, offset + 8, isLittleEndian);
    }

    offset += 12;
  }

  return null;
}

/**
 * Decode UserComment based on encoding prefix
 *
 * @param data - UserComment data including encoding prefix
 * @param isLittleEndian - Byte order of the enclosing TIFF structure, which
 *   UNICODE text follows unless it clearly reads in the other order; see
 *   {@link decodeUtf16}
 * @returns Decoded string
 */
export function decodeUserComment(
  data: Uint8Array,
  isLittleEndian = true,
): string | null {
  if (data.length < 8) return null;

  // Check for UNICODE prefix
  if (
    data[0] === 0x55 && // U
    data[1] === 0x4e && // N
    data[2] === 0x49 && // I
    data[3] === 0x43 && // C
    data[4] === 0x4f && // O
    data[5] === 0x44 && // D
    data[6] === 0x45 && // E
    data[7] === 0x00 // NULL
  ) {
    return decodeUtf16(data.slice(8), isLittleEndian);
  }

  if (hasAsciiPrefix(data)) {
    return decodeAscii(data.slice(8)).text;
  }

  // Try UTF-8 (for ComfyUI JSON format without prefix)
  try {
    const decoder = new TextDecoder('utf-8', { fatal: true });
    let result = decoder.decode(data);
    // Strip null terminator if present
    if (result.endsWith('\0')) {
      result = result.slice(0, -1);
    }
    return result;
  } catch {
    return null;
  }
}

/**
 * Decode UTF-16 text in the TIFF byte order, unless it was written in the
 * other one
 *
 * Per the Exif spec the text follows the TIFF byte order, but some tools
 * write the opposite (CivitAI puts UTF-16BE text in a little-endian TIFF).
 * Prompts and JSON are mostly ASCII, and an ASCII code unit read in the
 * wrong order becomes a CJK-range one, so the reading in which most code
 * units are ASCII is the one that was written. The swapped reading is taken
 * only when it is clearly that one: mostly ASCII, and far more so than the
 * TIFF-order reading. Sniffing the first code unit alone misread CJK text
 * whose first character has a zero low byte (一 U+4E00, the ideographic
 * space U+3000) as ASCII in the other order.
 */
function decodeUtf16(data: Uint8Array, isLittleEndian: boolean): string {
  const expected = isLittleEndian ? decodeUtf16LE(data) : decodeUtf16BE(data);
  const swapped = isLittleEndian ? decodeUtf16BE(data) : decodeUtf16LE(data);
  const expectedAscii = countAscii(expected);
  const swappedAscii = countAscii(swapped);
  return swappedAscii > expectedAscii * 2 && swappedAscii * 2 > swapped.length
    ? swapped
    : expected;
}

/**
 * Number of code units that are printable ASCII, a tab or a line break
 */
function countAscii(text: string): number {
  let count = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (
      (code >= 0x20 && code <= 0x7e) ||
      code === 0x0a ||
      code === 0x0d ||
      code === 0x09
    ) {
      count++;
    }
  }
  return count;
}

/**
 * Decode UTF-16BE string, stopping at first null character
 */
function decodeUtf16BE(data: Uint8Array): string {
  const decoded = new TextDecoder('utf-16be').decode(data);
  const nullIndex = decoded.indexOf('\0');
  return nullIndex >= 0 ? decoded.slice(0, nullIndex) : decoded;
}

/**
 * Decode UTF-16LE string, stopping at first null character
 */
function decodeUtf16LE(data: Uint8Array): string {
  const decoded = new TextDecoder('utf-16le').decode(data);
  const nullIndex = decoded.indexOf('\0');
  return nullIndex >= 0 ? decoded.slice(0, nullIndex) : decoded;
}

/**
 * Whether UserComment data starts with the "ASCII\0\0\0" encoding prefix
 */
function hasAsciiPrefix(data: Uint8Array): boolean {
  return (
    data.length >= 8 &&
    data[0] === 0x41 && // A
    data[1] === 0x53 && // S
    data[2] === 0x43 && // C
    data[3] === 0x49 && // I
    data[4] === 0x49 && // I
    data[5] === 0x00 &&
    data[6] === 0x00 &&
    data[7] === 0x00
  );
}

/**
 * Decode an ASCII-prefixed comment, stopping at the first null byte
 *
 * NovelAI writes UTF-8 behind the ASCII prefix, so bytes that form valid
 * UTF-8 are read as UTF-8. Anything else falls back to windows-1252, which
 * maps every byte to a character of its own.
 *
 * @param data - Comment bytes after the prefix
 * @returns The text, and whether it holds UTF-8 beyond ASCII
 */
function decodeAscii(data: Uint8Array): { text: string; utf8: boolean } {
  const nullIndex = data.indexOf(0);
  const sliced = nullIndex >= 0 ? data.subarray(0, nullIndex) : data;
  if (sliced.every((byte) => byte <= 0x7f)) {
    return { text: new TextDecoder('ascii').decode(sliced), utf8: false };
  }
  try {
    const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
    return { text: decoder.decode(sliced), utf8: true };
  } catch {
    return { text: new TextDecoder('ascii').decode(sliced), utf8: false };
  }
}
