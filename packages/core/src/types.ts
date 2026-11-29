/**
 * Result type for explicit error handling
 */
export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

/**
 * Helper functions for Result type
 */
export const Result = {
  ok: <T, E>(value: T): Result<T, E> => ({ ok: true, value }),
  error: <T, E>(error: E): Result<T, E> => ({ ok: false, error }),
};

// ============================================================================
// PNG Text Chunk Types
// ============================================================================

/**
 * PNG text chunk (tEXt or iTXt)
 */
export type PngTextChunk = TExtChunk | ITXtChunk;

/**
 * tEXt chunk (Latin-1 encoded text)
 */
export interface TExtChunk {
  type: 'tEXt';
  /** Chunk keyword (e.g., 'parameters', 'Comment') */
  keyword: string;
  /** Text content */
  text: string;
  /**
   * How `write()` encodes the text. `latin1` is what the PNG specification
   * prescribes and what PIL-based tools (A1111, ComfyUI) read; the
   * converters set it on the chunks they build. A chunk read from a file
   * carries no encoding and is written back as UTF-8, which keeps the
   * bytes of tools that write UTF-8 into tEXt (TensorArt) unchanged.
   */
  encoding?: 'latin1' | 'utf8';
}

/**
 * iTXt chunk (UTF-8 encoded international text)
 */
export interface ITXtChunk {
  type: 'iTXt';
  /** Chunk keyword */
  keyword: string;
  /** Compression flag (0=uncompressed, 1=compressed) */
  compressionFlag: number;
  /** Compression method (0=zlib/deflate) */
  compressionMethod: number;
  /** Language tag (BCP 47) */
  languageTag: string;
  /** Translated keyword */
  translatedKeyword: string;
  /** Text content */
  text: string;
}

// ============================================================================
// Exif Metadata Types (shared between JPEG/WebP)
// ============================================================================

/**
 * Source location of a metadata segment.
 * Used for round-tripping: reading and writing back to the correct location.
 */
export type MetadataSegmentSource =
  | {
      type: 'exifUserComment';
      /**
       * How `write()` encodes text beyond ASCII. Without it, such text is
       * written as UTF-16BE behind the `UNICODE` prefix, which is what
       * piexif-based tools (A1111) read back. `utf8` writes the UTF-8 bytes
       * behind the `ASCII` prefix, the way NovelAI does; a comment read in
       * that form carries it, so it is written back unchanged.
       */
      encoding?: 'utf8';
    }
  | { type: 'exifImageDescription'; prefix?: string }
  | { type: 'exifDocumentName'; prefix?: string }
  | { type: 'exifMake'; prefix?: string }
  | { type: 'exifModel'; prefix?: string }
  | { type: 'exifSoftware'; prefix?: string }
  | { type: 'jpegCom' }
  | { type: 'xmpPacket' };

/**
 * A single metadata segment with source tracking
 */
export interface MetadataSegment {
  /** Source location of this segment */
  source: MetadataSegmentSource;
  /** Raw data string */
  data: string;
}

/**
 * Raw metadata for write-back (preserves original format)
 */
export type RawMetadata =
  | {
      format: 'png';
      chunks: PngTextChunk[];
      /**
       * Segments stored in an `eXIf` chunk (CivitAI PNGs); absent when the
       * file has none. Written back as an eXIf chunk, never as text chunks.
       */
      exif?: MetadataSegment[];
    }
  | { format: 'jpeg'; segments: MetadataSegment[] }
  | { format: 'webp'; segments: MetadataSegment[] };

// ============================================================================
// Generation Software
// ============================================================================

/**
 * Known AI image generation software
 */
export type GenerationSoftware =
  | 'novelai'
  | 'comfyui'
  | 'swarmui'
  | 'tensorart'
  | 'stability-matrix'
  | 'invokeai'
  | 'forge'
  | 'forge-classic'
  | 'forge-neo'
  | 'reforge'
  | 'easy-reforge'
  | 'sd-webui'
  | 'sd-next'
  | 'civitai'
  | 'hf-space'
  | 'easydiffusion'
  | 'fooocus'
  | 'ruined-fooocus'
  | 'draw-things'
  | 'dezgo'
  | 'kusart';

// ============================================================================
// Unified Metadata Types
// ============================================================================

/**
 * Base metadata fields shared by all tools
 */
export interface BaseMetadata {
  /** Positive prompt */
  prompt: string;
  /** Negative prompt */
  negativePrompt: string;
  /** Model settings */
  model?: ModelSettings;
  /** Sampling settings */
  sampling?: SamplingSettings;
  /** Hires.fix settings (if applied) */
  hires?: HiresSettings;
  /** Upscale settings (if applied) */
  upscale?: UpscaleSettings;
  /** LoRAs that affected the image, in the order the tool lists them; absent when none */
  loras?: LoraSettings[];
  /** Image width */
  width: number;
  /** Image height */
  height: number;
}

/**
 * NovelAI-specific metadata
 */
export interface NovelAIMetadata extends BaseMetadata {
  software: 'novelai';
  /** V4 character prompts (when using character placement) */
  characterPrompts?: CharacterPrompt[];
  /** Use character coordinates for placement */
  useCoords?: boolean;
  /** Use character order */
  useOrder?: boolean;
}

/**
 * Character prompt with position (NovelAI V4)
 */
export interface CharacterPrompt {
  /** Character-specific prompt */
  prompt: string;
  /** Character position (normalized 0-1) */
  center?: { x: number; y: number };
}

/**
 * ComfyUI-format metadata (ComfyUI, TensorArt, Stability Matrix)
 *
 * These tools use ComfyUI-compatible workflow format.
 */

/**
 * ComfyUI node reference (for node outputs)
 *
 * Format: [nodeId, outputIndex]
 * Example: ["CheckpointLoader_Base", 0]
 */
export type ComfyNodeReference = [nodeId: string, outputIndex: number];

/**
 * ComfyUI node input value
 */
export type ComfyNodeInputValue =
  | string
  | number
  | boolean
  | ComfyNodeReference
  | ComfyNodeInputValue[];

/**
 * ComfyUI node structure
 */
export interface ComfyNode {
  /** Node class type (e.g., "CheckpointLoaderSimple", "KSampler") */
  class_type: string;
  /** Node inputs */
  inputs: Record<string, ComfyNodeInputValue>;
  /** Node metadata (ComfyUI only) */
  _meta?: {
    /** Node title for display */
    title?: string;
  };
  /** Change detection hash (rare, for caching) */
  is_changed?: string[] | null;
}

/**
 * ComfyUI node graph
 *
 * Maps node IDs to their corresponding node data.
 */
export type ComfyNodeGraph = Record<string, ComfyNode>;

/**
 * ComfyUI-format metadata (ComfyUI, TensorArt, Stability Matrix)
 *
 * These tools always have nodes in all formats.
 */
export interface BasicComfyUIMetadata extends BaseMetadata {
  software: 'comfyui' | 'tensorart' | 'stability-matrix';
  /**
   * ComfyUI node graph (required)
   *
   * Always present in all image formats (PNG, JPEG, WebP).
   * Structure: Record<nodeId, ComfyNode> where ComfyNode contains inputs and class_type.
   *
   * Empty for a ComfyUI image without the API prompt graph: a save that
   * stored only the UI workflow, or a save node that wrote A1111-style
   * text instead (Save Image (LoraManager), comfy-image-saver), whose
   * fields are then read from that text.
   */
  nodes: ComfyNodeGraph;
}

/**
 * SwarmUI-specific metadata
 *
 * SwarmUI uses ComfyUI workflow format but nodes are only present in PNG.
 */
export interface SwarmUIMetadata extends BaseMetadata {
  software: 'swarmui';
  /**
   * ComfyUI node graph (optional for SwarmUI)
   *
   * Only present in PNG format. JPEG/WebP contain SwarmUI parameters only.
   * Structure: Record<nodeId, ComfyNode> where ComfyNode contains inputs and class_type.
   */
  nodes?: ComfyNodeGraph;
}

/**
 * ComfyUI-format metadata (union of BasicComfyUI and SwarmUI)
 *
 * This is a union type to handle different node graph requirements:
 * - ComfyUI/TensorArt/Stability Matrix: nodes are always present
 * - SwarmUI: nodes are only present in PNG format
 */
export type ComfyUIMetadata = BasicComfyUIMetadata | SwarmUIMetadata;

/**
 * Standard metadata (SD WebUI, Forge, InvokeAI, and others)
 *
 * Baseline generation metadata without tool-specific extensions.
 * Used by most SD tools that don't require special features like
 * NovelAI's character prompts or ComfyUI's node graphs.
 */
export interface StandardMetadata extends BaseMetadata {
  software:
    | 'sd-webui'
    | 'sd-next'
    | 'forge'
    | 'forge-classic'
    | 'forge-neo'
    | 'reforge'
    | 'easy-reforge'
    | 'invokeai'
    | 'civitai'
    | 'hf-space'
    | 'easydiffusion'
    | 'fooocus'
    | 'ruined-fooocus'
    | 'draw-things'
    | 'dezgo'
    | 'kusart';
}

/**
 * Unified generation metadata (discriminated union)
 *
 * Use `metadata.software` to narrow by specific tool:
 * ```typescript
 * if (metadata.software === 'comfyui' ||
 *     metadata.software === 'tensorart' ||
 *     metadata.software === 'stability-matrix' ||
 *     metadata.software === 'swarmui') {
 *   // TypeScript knows metadata is ComfyUIMetadata
 *   if (metadata.nodes) {
 *     // Access workflow graph
 *   }
 * }
 * ```
 */
export type GenerationMetadata =
  | NovelAIMetadata
  | ComfyUIMetadata
  | StandardMetadata;

/**
 * User-created custom metadata for the embed() and stringify() APIs
 *
 * While {@link GenerationMetadata} represents parsed output from a known AI tool,
 * EmbedMetadata is designed for users to compose their own metadata from
 * scratch. Includes all base generation fields plus optional character
 * prompts and extras for the settings line.
 */
export type EmbedMetadata = BaseMetadata &
  Pick<NovelAIMetadata, 'characterPrompts'> & {
    /** Additional key-value pairs for the settings line */
    extras?: Record<string, string | number>;
  };

// ============================================================================
// Settings Types
// ============================================================================

/**
 * Model settings
 */
export interface ModelSettings {
  /** Model name */
  name?: string;
  /** Model hash */
  hash?: string;
  /** VAE name */
  vae?: string;
}

/**
 * Sampling settings
 */
export interface SamplingSettings {
  /** Sampler name */
  sampler?: string;
  /** Scheduler (sometimes included in sampler, sometimes separate) */
  scheduler?: string;
  /** Sampling steps */
  steps?: number;
  /** CFG scale */
  cfg?: number;
  /**
   * Random seed as a decimal string
   *
   * Seeds are identifiers rather than quantities, and some tools (e.g.
   * Fooocus) use 64-bit seeds beyond `Number.MAX_SAFE_INTEGER`, so the
   * value is kept as text to avoid silent rounding.
   */
  seed?: string;
  /** CLIP skip layers */
  clipSkip?: number;
  /**
   * Denoising strength of the main pass: img2img's strength, or a lowered
   * strength in a plain generation. 1 means full denoising. A hires pass's
   * strength is {@link HiresSettings.denoise}.
   */
  denoise?: number;
}

/**
 * Hires.fix settings
 */
export interface HiresSettings {
  /** Upscale factor */
  scale?: number;
  /** Upscaler name */
  upscaler?: string;
  /** Hires steps */
  steps?: number;
  /** Hires denoising strength */
  denoise?: number;
}

/**
 * Upscale settings (post-generation)
 */
export interface UpscaleSettings {
  /** Upscaler name */
  upscaler?: string;
  /** Scale factor */
  scale?: number;
}

/**
 * A LoRA (or LyCORIS) applied to the generation
 */
export interface LoraSettings {
  /** Name exactly as the tool wrote it: file stem, file name, path, URN or display name */
  name: string;
  /** Strength applied to the diffusion model (UNet); the only weight for single-value tools */
  weight?: number;
  /** Strength applied to the text encoder (CLIP), present only when the tool records it separately */
  clipWeight?: number;
  /** Hash exactly as the tool wrote it (AutoV2, sha256, "blake3:..."); never normalized */
  hash?: string;
}

// ============================================================================
// Vendor (commercial AI services)
// ============================================================================

/**
 * Vendor whose AI service declared an image as AI-generated.
 *
 * Coarse by design: the declaration identifies the vendor, and only sometimes
 * the service (see {@link VendorInfo.product}).
 */
export type Vendor =
  | 'openai'
  | 'google'
  | 'xai'
  | 'meta'
  | 'kuaishou'
  | 'bytedance'
  | 'tencent'
  | 'unknown';

/**
 * Where a vendor declaration was read from.
 *
 * - `c2pa`: C2PA Content Credentials manifest (PNG `caBX`, JPEG APP11,
 *   MP4 `uuid` box)
 * - `xmp`: IPTC DigitalSourceType in the XMP packet (JPEG APP1, WebP `XMP `,
 *   MP4 `uuid` box)
 * - `signature`: xAI's `Signature: <base64>` value (EXIF ImageDescription,
 *   MP4 `©cmt`)
 * - `aigc`: the AIGC label of China's GB 45438-2025 (a PNG text chunk named
 *   `AIGC`, or `{"AIGC": {...}}` in an EXIF UserComment). It names the
 *   provider and no service, so {@link VendorInfo.product} is absent.
 */
export type VendorSource = 'c2pa' | 'xmp' | 'signature' | 'aigc';

/**
 * A commercial AI service's declaration that it made an image or a video.
 *
 * Unlike {@link GenerationMetadata}, this carries no prompt/sampling/size data:
 * commercial AI services (ChatGPT, Gemini, Grok, ...) embed provenance, not
 * generation parameters. The declaration is read as written — no signature is
 * verified, so presence is not proof of authenticity (the strings are
 * forgeable). Likewise, absence is not proof of human origin: these markers are
 * routinely stripped by screenshots, re-encoding, and social-media re-uploads.
 */
export interface VendorInfo {
  /**
   * Vendor that made the image. Declared, not cryptographically verified —
   * never treat as proof of origin.
   */
  vendor: Vendor;
  /**
   * The vendor's AI service as declared, verbatim (e.g. `"ChatGPT"`,
   * `"gpt-image"`, `"Grok Imagine"`). Absent when the declaration names none.
   * Use {@link productLabel} for a normalized display name.
   */
  product?: string;
  /** Where the declaration was found. */
  source: VendorSource;
  /**
   * Whether the declaration came from an image or a video file. Decides
   * the service {@link productLabel} assumes when no product is declared.
   */
  media: 'image' | 'video';
}

// ============================================================================
// Parse Result
// ============================================================================

/**
 * Parse result with 5-status design
 *
 * - `success`: Generation metadata parsed; metadata and raw data available
 * - `vendor`: A commercial AI service declared the image as its own (no generation params)
 * - `empty`: No metadata found in the file
 * - `unrecognized`: Metadata exists but format is not recognized
 * - `invalid`: File is corrupted or not a valid image
 */
export type ParseResult =
  | {
      status: 'success';
      metadata: GenerationMetadata;
      raw: RawMetadata;
      /**
       * True when the metadata was recovered from pixel LSBs (Stealth
       * PNGInfo) rather than regular metadata. Only set by parse().
       */
      stealth?: boolean;
    }
  | { status: 'vendor'; info: VendorInfo }
  | { status: 'empty' }
  | {
      status: 'unrecognized';
      raw: RawMetadata;
      /**
       * True when the raw data was recovered from pixel LSBs (Stealth
       * PNGInfo) rather than regular metadata. Only set by parse().
       */
      stealth?: boolean;
    }
  | { status: 'invalid'; message?: string };

// ============================================================================
// Video
// ============================================================================

/**
 * One text metadata entry of a video file.
 */
export interface VideoTag {
  /**
   * Key as written: an mdta key (`"workflow"`), an iTunes or QuickTime atom
   * (`"desc"`, `"©too"`, `"©swr"`), or a Matroska TagName (`"PROMPT"`).
   */
  key: string;
  /** Text value */
  value: string;
  /**
   * Where the tag was written: MP4 `keys`/`ilst` (`mdta`), MP4 `ilst` with
   * an atom type (`itunes`), a QuickTime `udta` text item (`quicktime`), or
   * a Matroska SimpleTag (`matroska`).
   */
  source: 'mdta' | 'itunes' | 'quicktime' | 'matroska';
}

/**
 * Raw metadata of a video file.
 */
export interface VideoRawMetadata {
  /**
   * Container: ISO BMFF by its brand (`mov` for QuickTime `qt`, otherwise
   * `mp4`), Matroska by its DocType.
   */
  format: 'mp4' | 'mov' | 'webm' | 'mkv';
  /**
   * Text metadata in file order. Matroska tags are those whose target is
   * the whole file; binary values (e.g. cover art) are left out.
   */
  tags: VideoTag[];
}

/**
 * Parse result of {@link parseVideo}, with the same statuses as
 * {@link ParseResult}.
 *
 * - `success`: Generation metadata parsed; metadata and raw tags available
 * - `vendor`: A commercial AI service declared the video as its own
 * - `empty`: No metadata beyond what encoders always write
 * - `unrecognized`: Metadata exists but format is not recognized
 * - `invalid`: Not a supported video file, or corrupted
 */
export type VideoParseResult =
  | { status: 'success'; metadata: GenerationMetadata; raw: VideoRawMetadata }
  | { status: 'vendor'; info: VendorInfo }
  | { status: 'empty' }
  | { status: 'unrecognized'; raw: VideoRawMetadata }
  | { status: 'invalid'; message?: string };

/**
 * Options for {@link parseVideo}
 */
export interface VideoReadOptions {
  /**
   * When true, dimensions are taken strictly from metadata only.
   * When false (default), missing dimensions are taken from the video track.
   * @default false
   */
  strict?: boolean;
}

// ============================================================================
// API Types
// ============================================================================

/**
 * Decoded RGBA pixel data for the stealth scan
 *
 * Interleaved RGBA bytes, four per pixel, row-major. A
 * Uint8ClampedArray (e.g. from canvas getImageData) is accepted as-is.
 */
export interface RgbaPixels {
  data: Uint8Array | Uint8ClampedArray;
  width: number;
  height: number;
}

/**
 * Options for the read function
 */
export interface ReadOptions {
  /**
   * When true, dimensions are taken strictly from metadata only.
   * When false (default), missing dimensions are extracted from image headers.
   * @default false
   */
  strict?: boolean;

  /**
   * Decode WebP pixels for the stealth scan.
   *
   * @deprecated parse() decodes WebP pixels itself in every runtime, so
   * no decoder needs to be supplied. The callback is only asked for a
   * WebP the built-in decoder has no pixels for, and will be removed in
   * the next major version.
   */
  decodePixels?: (
    data: Uint8Array,
    format: 'webp',
  ) => Promise<RgbaPixels | null>;
}

/**
 * Warning types for write operations
 *
 * The image was written, but without some or all of the metadata:
 * - `unrecognizedCrossFormat`: unrecognized metadata cannot be converted
 *   to another image format, so none was written
 * - `conversionEmpty`: the detected tool's converter found nothing the
 *   target format can hold (e.g. a NovelAI JPEG without its UserComment),
 *   so none was written
 * - `segmentTooLarge`: a JPEG COM or XMP segment was left out because its
 *   text does not fit the 16-bit segment length; `message` names it
 */
export type WriteWarning =
  | { type: 'metadataDropped'; reason: 'unrecognizedCrossFormat' }
  | { type: 'metadataDropped'; reason: 'conversionEmpty' }
  | { type: 'metadataDropped'; reason: 'segmentTooLarge'; message: string };

/**
 * Error types for write operations
 */
type WriteError =
  | { type: 'unsupportedFormat' }
  | { type: 'conversionFailed'; message: string }
  | { type: 'writeFailed'; message: string };

/**
 * Result of the write operation
 *
 * Success case may include a warning when metadata was intentionally dropped.
 */
export type WriteResult =
  | { ok: true; value: Uint8Array; warning?: WriteWarning }
  | { ok: false; error: WriteError };

/**
 * Warning types for strip operations
 *
 * The image was written without its metadata chunks and segments, but
 * stealth data may be left in its pixels:
 * - `stealthUnchecked`: the pixels could not be examined. `reason` says
 *   why: a PNG layout the decoder does not take (a palette image), an
 *   image past the size cap, or pixel data that does not decode
 * - `stealthRemains`: stealth data was found and is still there, because
 *   the runtime has no CompressionStream to store PNG pixels again
 */
export type StripWarning =
  | {
      type: 'stealthUnchecked';
      reason: 'unsupportedLayout' | 'imageTooLarge' | 'undecodable';
    }
  | { type: 'stealthRemains' };

/**
 * Error types for strip operations
 */
type StripError =
  | { type: 'unsupportedFormat' }
  | { type: 'writeFailed'; message: string };

/**
 * Result of the strip operation
 *
 * `stealthRemoved` is true when pixels were rewritten to take stealth data
 * out. A warning tells when stealth data may still be in the image.
 */
export type StripResult =
  | {
      ok: true;
      value: Uint8Array;
      stealthRemoved: boolean;
      warning?: StripWarning;
    }
  | { ok: false; error: StripError };
