/**
 * Exif/TIFF tag constants
 *
 * Shared between readers and writers for consistent tag handling.
 */

/** UserComment tag ID in Exif */
export const USER_COMMENT_TAG = 0x9286;

/** DocumentName tag ID */
export const DOCUMENT_NAME_TAG = 0x010d;

/** ImageDescription tag ID */
export const IMAGE_DESCRIPTION_TAG = 0x010e;

/** Make tag ID */
export const MAKE_TAG = 0x010f;

/** Model tag ID */
export const MODEL_TAG = 0x0110;

/** Software tag ID */
export const SOFTWARE_TAG = 0x0131;

/** Exif IFD pointer tag */
export const EXIF_IFD_POINTER_TAG = 0x8769;

/** Orientation tag ID: how the stored pixels are turned for display */
export const ORIENTATION_TAG = 0x0112;
