/**
 * Labels of IFD0 ASCII tag values
 */

import type { MetadataSegmentSource } from '../types';

/** The colon that ends a label, with the space some tools write after it */
const LABEL_SEPARATOR = /: ?$/;

/**
 * Whether a prefix ends with its separator, as the reader keeps it
 *
 * @param prefix - Segment prefix
 */
export function hasLabelSeparator(prefix: string): boolean {
  return LABEL_SEPARATOR.test(prefix);
}

/**
 * The label of a segment, without the separator written after it
 *
 * The reader keeps a label with its separator as written ("Workflow: ",
 * "workflow:"), so that writing it back gives the same bytes. A segment
 * built by hand may carry the bare label ("workflow"); both give the same
 * label here.
 *
 * @param source - Segment source
 * @returns The label, or undefined when the value has none
 */
export function segmentLabel(
  source: MetadataSegmentSource,
): string | undefined {
  if (!('prefix' in source) || source.prefix === undefined) return undefined;
  return source.prefix.replace(LABEL_SEPARATOR, '');
}
