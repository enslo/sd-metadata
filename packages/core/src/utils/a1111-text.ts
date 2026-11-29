/**
 * Recognizing A1111-style generation text
 */

/**
 * Whether a text looks like A1111-style generation text
 *
 * Looks for the settings line or the negative prompt marker, so that a
 * JSON blob or an unrelated comment is not taken for a prompt.
 *
 * @param text - Text of a `parameters` chunk or an Exif UserComment
 */
export function isA1111Text(text: string): boolean {
  return text.includes('Steps:') || text.includes('Negative prompt:');
}
