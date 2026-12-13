# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [4.3.0] - 2026-12-13

More Vendors, Exif as Written

### Added

- **More AI vendors** (#352, #353): Kling AI (Kuaishou) and Dreamina
  (ByteDance) are recognized by their C2PA, and China's AIGC label is read
  (Tencent Yuanbao, Kling). `productLabel()` shows `Name/1.2.3` as `Name`.
- **NovelAI's own JPEG/WebP layout** (#360): a NovelAI PNG converted to
  JPEG/WebP gets its Exif as NovelAI writes it, Title and Source included.
- **Save Image (LoraManager)** (#364): its workflow survives PNG ↔ JPEG/WebP,
  and its LoRAs are listed from the `Hashes` JSON (name and hash).
- **ComfyUI saves with A1111-style text** (#367): Save Image (LoraManager)
  and comfy-image-saver files whose text names ComfyUI are reported as
  `comfyui` with an empty `nodes`, no longer as `sd-webui`.

### Potentially Breaking Changes

- **New union members** (#352, #353, #360): `Vendor` adds `'kuaishou'`,
  `'bytedance'` and `'tencent'`, `VendorSource` adds `'aigc'`, and
  `MetadataSegmentSource` adds `exifDocumentName` and `exifSoftware`.
  TypeScript users with an exhaustive `switch` or `Record` need to handle them.

### Fixed

- **Exif text as written** (#361, #362, #366): IFD0 tags keep their
  whitespace, a NovelAI V3 prompt like `artist: wlop, 1girl` is no longer
  taken for a label, and labels keep their separator in `prefix`
  (`"workflow:"`, `"Workflow: "`) and when written back.
- **NovelAI UserComment** (#360): its UTF-8 is no longer misread in `raw`.
- **`require()`** (#376): CommonJS code can load the package on Node.js
  20.19+ and 22.12+, as the README says; `exports` listed only `import`.

### Demo Site

- The raw view names DocumentName and Software; the AIGC label is shown as
  a source (#353, #360).

### Maintenance

- **Smaller app bundles** (#347, #350): importing only `parse()` bundles 8%
  less code, `embed()` 42% and `stringify()` 53% less. The ESM build ships
  one file per module (213 files instead of 19); `dist/index.global.js` is
  unchanged in place.
- Update development dependencies

## [4.2.0] - 2026-11-22

Strip It All, WebP Built In

### New Features

- **`strip()`** (#341, #342, #344): new `@enslo/sd-metadata/strip` entry
  point. Removes every metadata block, known or not (C2PA included), and
  Stealth PNGInfo from PNG and WebP pixels; warns when stealth data may
  remain.
- **WebP stealth recovery everywhere** (#340): WebP pixels are decoded built
  in, so Node.js, Bun and Deno need no setup, and an alpha embedding is read
  even after a lossy re-save.

### Added

- **Re-saved stealth PNGs** (#344): interlaced, 16-bit and grayscale-with-alpha
  PNGs are scanned too.

### Deprecated

- **`ReadOptions.decodePixels`** (#340): no longer needed; only called for a
  WebP the built-in decoder cannot read. Removed in the next major version.

### Demo Site

- **Remove mode uses `strip()`** (#343): stealth data is removed as well.

## [4.1.0] - 2026-11-09

Safer Parsing, Compatible Writing

### Added

- **`write()` warns about dropped metadata** (#332): `WriteWarning.reason`
  adds `'conversionEmpty'` (nothing the target format can hold) and
  `'segmentTooLarge'` (a JPEG COM / XMP segment skipped, named in `message`).
- **`TExtChunk.encoding`** (#329): optional `'latin1' | 'utf8'`, set on the
  chunks the converters build.

### Potentially Breaking Changes

- **New `WriteWarning.reason` values** (#332): TypeScript users with an
  exhaustive `switch` on `reason` need to handle the two new values.

### Fixed

- **`parse()` and `read()` never throw** (#322): malformed metadata is
  reported as `unrecognized` instead of escaping as an exception.
- **Crafted files** (#325, #327, #330, #337): text scans are linear, the
  stealth scan's decompression is capped, YAML nesting and Matroska integers
  are bounded.
- **Writes other tools can read** (#324, #329): an oversized JPEG Exif
  segment is refused instead of corrupting the file, WebP gets the VP8X
  header libwebp needs, and tEXt chunks are written in Latin-1 as PIL reads
  them.
- **UTF-16 UserComment** (#333): text starting with 一 or an ideographic
  space is no longer decoded byte-swapped.
- **Settings values with commas** (#333): quoted as A1111 does, so
  `Model: "a, b"` survives a round-trip.
- **Settings line without a newline before it** (#323) is read.
- **Cut-off PNGs** (#328, #332): the chunks before the break are read;
  `write()` refuses the file instead of dropping image data.
- **Conversions that lost metadata** (#332): a NovelAI JPEG / WebP without
  its ImageDescription, a ComfyUI one with a camera `Make` tag.
- **ComfyUI graphs** (#334): wired `scale_by`, `model_name` and `seed`,
  `ImageScaleBy` factor, `parameters` + `workflow` PNGs, and no A1111
  fallback on a cut-off JSON graph.
- **Performance** (#335, #337): no stealth scan for vendor images, faster
  PNG unfilter, fragmented MP4 Blobs read through a window.

### Demo Site

- Security headers (#331); drops handled once, loading state, write warnings
  shown (#336).

## [4.0.0] - 2026-11-04

### New Features

- **`parse()` is the primary API** (#269): the new async `parse()` replaces
  `read()` as the entry point for reading image metadata. It takes the same
  input and options and returns the same `ParseResult`; being async lets it
  read beyond the metadata chunks (see Stealth PNGInfo recovery below).
  `read()` stays available but is deprecated.
- **LoRAs** (#293, #294, #295, #296, #299): `BaseMetadata.loras?:
  LoraSettings[]` lists the LoRAs applied to the image (`name`, `weight?`,
  `clipWeight?`, `hash?`, all exactly as the tool wrote them), absent when
  there are none. Read from A1111 `<lora:…>` / `<lyco:…>` tags and
  `Lora hashes` (sd-webui, Forge family, reForge, SD.Next, Fooocus's a1111
  scheme, SaveImageWithMetaData, CivitAI resources), from tool JSON
  (SwarmUI, InvokeAI, Fooocus, RuinedFooocus, Easy Diffusion, Draw Things,
  TensorArt), and from ComfyUI loader nodes (`LoraLoader`, rgthree,
  Efficiency, Comfyroll, Inspire and loaders recognized by shape), listing
  only the loaders the sampler depends on. `stringify()` and `embed()`
  write them as `<lora:name:weight>` tags.
- **Video files: `parseVideo()`** (#305): reads generation metadata from
  MP4 / MOV and WebM / MKV files through the same parsers as images, with the
  same result statuses. Verified with ComfyUI (`SaveVideo`, VideoHelperSuite
  `Video Combine`) and Forge Neo samples. A `Blob` (a browser `File`, Node's
  `fs.openAsBlob()`) is read in small ranges instead of being loaded whole.
  Vendor declarations in videos (Google Veo, xAI Grok Imagine, Meta Muse,
  OpenAI Sora) are reported as `vendor`. New types `VideoParseResult`,
  `VideoRawMetadata`, `VideoTag` and `VideoReadOptions`; `stringify()`
  accepts video results. Writing into videos is not supported.

### Breaking Changes

- **`seed` is a string** (#282): `SamplingSettings.seed` now holds the seed
  as a decimal string instead of a number. Seeds are identifiers, not
  quantities, and several tools (Fooocus, ComfyUI graphs) use 64-bit seeds
  beyond `Number.MAX_SAFE_INTEGER`, which a JavaScript number silently
  rounds. `EmbedMetadata` takes the string form as well (`seed: '12345'`).
- **`c2pa` status replaced by `vendor`** (#303): `{ status: 'c2pa'; c2pa }`
  is now `{ status: 'vendor'; info: VendorInfo }`, covering every way a
  commercial AI service declares an image as its own: C2PA manifests in PNG
  and JPEG, XMP packets in JPEG and WebP, and xAI's EXIF signature.
  `VendorInfo` is `{ vendor, product?, source, media }`.
  - `C2paMetadata`, `C2paVendor` and `c2paVendorLabels` are removed. Use
    `VendorInfo`, `Vendor` (`'openai' | 'google' | 'xai' | 'meta' |
    'unknown'`) and `vendorLabels` (company names such as `OpenAI`), plus the
    new `productLabel()` for the service name (`GPT Image`, `Gemini`,
    `Grok Imagine`, `Muse`, `Sora`, `Veo`).
  - `aiGenerated`, `digitalSourceType` and `claimGenerator` are gone: the
    `vendor` status itself means an AI declaration (or a known vendor's
    marker) was found.
  - A C2PA manifest with neither an AI DigitalSourceType nor a known vendor
    (cameras, ordinary editors) is no longer reported; such images fall
    through to `empty` / `unrecognized` as before 3.0.0.
  - JPEG / WebP images whose only metadata is a vendor XMP packet or an xAI
    signature move from `unrecognized` to `vendor`.
  - `stringify()` of a vendor result returns `<Vendor> <Service>` (e.g.
    `OpenAI GPT Image`) instead of the claim generator name.
- **`Denoising strength` without Hires keys is the main pass** (#308): the
  A1111 parser puts `Denoising strength` into `hires.denoise` only when a
  Hires key (`Hires upscale`, `Hires upscaler`, `Hires steps`, `Hires size`)
  is present; otherwise it is img2img's strength and goes to
  `sampling.denoise`, which is no longer documented as ComfyUI-only. Forge
  Neo's Wan videos previously reported `hires: { denoise: 1 }` with no hires
  pass at all.
- **New `GenerationSoftware` members** (#311, #312): `'dezgo'` and
  `'kusart'` added. TypeScript users with an exhaustive `switch` or
  `Record<GenerationSoftware, ...>` will need to handle the new values.
- **Deprecated aliases removed** (#317): `writeAsWebUI`, `formatAsWebUI` and
  `formatRaw`, deprecated since 2.x, are no longer exported. Use `embed()`
  and `stringify()`. `read()` stays available (see Deprecated).

### Added

- **Stealth PNGInfo recovery** (#269, #270, #271): NovelAI and the
  stealth-pnginfo family of extensions (A1111/Forge, ComfyUI) hide generation
  metadata in pixel least-significant bits, where it survives metadata
  stripping by image hosts. `parse()` recovers it from PNG and lossless WebP
  files that carry no readable metadata. All four stealth variants are
  supported (alpha- or RGB-channel embedding, compressed or uncompressed),
  still with zero dependencies: decompression uses the standard
  `DecompressionStream` (Node.js 18+, Bun 1.4+, Deno, all modern browsers).
  - In browsers WebP pixels are decoded by the platform (WebCodecs
    `ImageDecoder`, falling back to `createImageBitmap` + `OffscreenCanvas`);
    in other runtimes supply the new `ReadOptions.decodePixels` callback
    (e.g. backed by sharp) or the WebP scan is skipped gracefully.
  - `success` and `unrecognized` results carry `stealth: true` when the
    metadata was recovered from pixels, and feed `write()` unchanged, which
    restores the original tool's native metadata to the stripped image.
- **`originLabel()`** (#313): the display name of whatever made a file, in
  one call: the software of a `success` result (`NovelAI`, `ComfyUI`), or
  the vendor and its service of a `vendor` result (`xAI Grok Imagine`); an
  empty string for the other statuses. Takes a `ParseResult`, a
  `VideoParseResult`, a `GenerationMetadata` or a `VendorInfo`.
- **`stringify()` transcribes A1111 text** (#296): for images parsed by the
  A1111 parser (sd-webui, Forge family, reForge, SD.Next, CivitAI and
  Fooocus text schemes) the original text is returned as the tool wrote it,
  so keys the library does not model (`Version`, `Civitai resources`, ...)
  survive. Other tools get text rebuilt from the metadata, LoRAs included.
- **NovelAI Diffusion V5** (#309): the auto text block the web client
  appends (`, teXt: …`) is removed from `prompt` when the client generated
  it, img2img `strength` goes to `sampling.denoise`, and `Source` fills
  `model` (name and hash) for every NovelAI version.
- **AI provenance beyond PNG C2PA** (#303, #305): commercial AI services get
  the `vendor` status whatever container their declaration sits in: C2PA
  manifests in JPEG APP11 and MP4, IPTC DigitalSourceType in XMP packets
  (JPEG, WebP, MP4) and xAI's signature (EXIF ImageDescription, MP4 comment),
  in addition to PNG C2PA. Four vendors are recognized (OpenAI, Google, xAI,
  Meta), with `vendorLabels` for the company and the new `productLabel()`
  for the service (GPT Image, Gemini, Grok Imagine, Muse; Sora and Veo for
  videos). New `Vendor`, `VendorSource` and `VendorInfo` types; see
  Breaking Changes for what replaced the `c2pa` status.

- **Fooocus and Easy Diffusion verified with real samples** (#284, #285):
  both tools leave the experimental tier. Fooocus: both metadata schemes
  (`fooocus` JSON and `a1111` text), the PNG round-trip keeps
  `fooocus_scheme`. Easy Diffusion: clip skip, LoRAs and the latent
  upscaler are read.
- **Dezgo** (#311): `software: 'dezgo'`. Reads the job record from the PNG
  `GenInfo` chunk or `eXIf`, and from the JPEG / WebP UserComment: prompts,
  size, model, sampler, steps, guidance, seed, img2img strength and up to
  four LoRA slots. Round-trips across all three formats.
- **KusArt** (#312): `software: 'kusart'` (formerly KusaPics). Reads the
  PNG `Copyright` / `extra` iTXt chunks: prompts, size, the model from the
  task type, and styles as LoRAs. JPEG / WebP are supported through format
  conversion.

### Deprecated

- **`read()`** (#269): superseded by `parse()`. It remains available and
  unchanged for callers that need a synchronous read, but new code should
  use `parse()`.

### Fixed

- **ComfyUI: same text as positive and negative prompt** (#297): prompts
  follow the sampler's conditioning wiring: `ImpactWildcardProcessor`'s
  expanded text is read, a negative wired to the positive encoder yields an
  empty negative, and all-in-one encoders (`TextEncodeQwenImage21`) give
  each side its own text instead of the flat-scan fallback filling both.
- **CivitAI PNG downloads read as `empty`** (#288): CivitAI stores the EXIF
  of its PNG downloads in a PNG `eXIf` chunk, which was not read. It is now
  read like JPEG EXIF and written back as `eXIf`, never as text chunks;
  `RawMetadata` for PNG gains `exif?: MetadataSegment[]`.
- **ComfyUI: graphs outside the known node tables** (#298, #299): samplers
  (e.g. `ImpactKSamplerBasicPipe`), empty-latent nodes and LoRA loaders
  whose `class_type` is unknown were missed, and prompts behind pipes
  (`ToBasicPipe`, `detailer_pipe`, ...) came back empty. They are now
  recognized by their inputs, and prompts are followed through the pipes.
- **ComfyUI: float rounding noise** (#307): widget values saved by the
  frontend such as `1.0000000000000002` are read as `1`; genuine
  high-precision values are left alone.
- **NovelAI V3 through format conversion** (#310): `Generation_time` is
  carried in both directions and the V3 WebP ImageDescription gets no
  `\0\0\0\0` prefix, so PNG → JPEG / WebP → PNG keeps the V3 layout.
- **ComfyUI: linked sampling inputs leaked as links** (#301): `steps`,
  `cfg`, sampler and scheduler wired through primitive or switch nodes are
  resolved to their values instead of surfacing `["id", 0]` typed as a
  number.
- **Stability Matrix 2.16 chunks** (#286): `parameters`, `parameters-json`
  and `smproj` are written back as iTXt when they hold non-Latin-1 text,
  as Stability Matrix 2.16 writes them, so round-trips of current output
  are byte-exact.
- **C2PA DigitalSourceType read past its value** (#300): a URI followed by a
  short CBOR key was read with the key glued on, so some manifests (e.g.
  Sora's) were not recognized as AI declarations.

### Demo Site

- **Videos** (#306): drop an MP4 / MOV / WebM / MKV file to see
  `parseVideo()` results with the same tabs as images.
- **Copy tab** (#318): writing the loaded metadata into another uploaded
  image moves out of the Output tab into its own tab: pick the target on a
  preview card, save. The Output tab is left with metadata handling, output
  format and save.
- **Stealth recovery, LoRAs and vendor declarations** (#271, #296, #303):
  recovered metadata is flagged, LoRAs are listed with their weights and
  hashes, and vendor images show the vendor and service.

### Maintenance

- Update development dependencies; the workspace now uses pnpm 12 (#280)

## [3.3.0] - 2026-08-19

### Changed

- **Real-world compatible Exif output** (#267): `embed()` and cross-format
  conversion now write the Exif TIFF in the same shape as the A1111 family
  (sd-webui/Forge/reForge/SD.Next): big-endian (MM) structure, pure-ASCII
  UserComments with the `ASCII` prefix (no byte-order ambiguity, half the
  size), and UTF-16BE with the `UNICODE` prefix otherwise. Previously the
  text was always written as UTF-16LE, which piexif-based readers (e.g.
  A1111's PNG Info tab) unconditionally decode as UTF-16BE, displaying
  non-ASCII prompts as mojibake.

### Fixed

- **Mojibake when reading UTF-16 UserComments starting with non-ASCII text**
  (#266): The UTF-16 byte order was guessed only from an ASCII-shaped first
  character and unconditionally fell back to big-endian otherwise, so
  comments starting with e.g. Japanese or an emoji were misread. The reader
  now falls back to the enclosing TIFF byte order per the Exif specification.
- **Invalid count in the Exif IFD pointer entry** (#267): The IFD count
  field was written as a byte length instead of a value count, so strict
  readers (including `@enslo/sd-metadata-lite`) treated the pointer as an
  out-of-line value and lost the entire Exif IFD of `embed()` output.

### Demo Site

- **Unified Output tab** (#265): The save bar and Edit tab are merged into
  a single Output tab — choose to embed as-is, remove, or edit metadata,
  and save as PNG/JPEG/WebP or transplant the metadata into another
  uploaded image without re-encoding.

## [3.2.0] - 2026-08-17

### Added

- **ComfyUI prompt-enhancer workflow support** (#261): Extract the user's
  original prompt from workflows built on comfy-core's LLM prompt-enhancer
  template (e.g. Krea-2 Turbo). Text extraction now traverses
  `ComfySwitchNode` (If/Else) branches and `PreviewAny` pass-through nodes,
  and treats `TextGenerate` output as runtime-only so the branch carrying
  the user's typed prompt is used instead of the LLM instruction.

### Fixed

- **ADetailer Version shadowing software detection** (#262): A1111-format
  metadata containing `ADetailer Version:` (or any other prefixed
  `... Version:` key) before the standalone `Version:` parameter could be
  attributed to the wrong software. The version field is now matched only
  as a standalone parameter, so Forge Classic/Neo images with the ADetailer
  extension are detected correctly.

### Maintenance

- Update development dependencies (#259, #260)

## [3.1.0] - 2026-07-18

### Added

- **ComfyUI Save Animated WEBP support** (#250): Read metadata in the tag
  layout ComfyUI's official `Save Animated WEBP` node uses (EXIF
  `Make`/`Model`) — the only layout ComfyUI's own frontend reads natively
  for WebP drag-and-drop workflow loading.

### Changed

- **ComfyUI JPEG/WebP write format** (#250): Writing now defaults to the
  same `Make`/`Model` tag layout described above instead of the
  `comfyui-saveimage-plus` UserComment envelope. `read()` still parses both
  layouts, so round-tripping through this library is unaffected — but code
  that inspects the raw JPEG/WebP bytes for ComfyUI images (e.g. snapshot
  tests, or another tool expecting the old envelope) will see different
  output.

### Potentially Breaking Changes

- **New `MetadataSegmentSource` member** (#250): `{ type: 'exifModel';
  prefix?: string }` added. TypeScript users with an exhaustive `switch` on
  `segment.source.type` (or a `Record<MetadataSegmentSource['type'], ...>`)
  will need to handle the new `'exifModel'` case.

### Maintenance

- Update development dependencies (#245, #246)

## [3.0.0] - 2026-06-07

### Added

- **C2PA Content Credentials detection** (#234): Detect AI provenance metadata
  embedded by commercial tools (ChatGPT / OpenAI, Gemini / Google). When an
  image carries no recognized generation parameters but has a signed C2PA
  manifest, `read()` now returns a `c2pa` status with coarse vendor attribution
  and the declared AI-generated flag.
  - New `C2paMetadata` and `C2paVendor` types
  - The manifest is read as declared; its cryptographic signature is **not**
    verified, so presence is not proof of authenticity and absence is not proof
    of human origin

### Potentially Breaking Changes

- **New `ParseResult` variant** (#234): `{ status: 'c2pa'; c2pa: C2paMetadata }`
  added. TypeScript users with an exhaustive `switch` on `result.status` (or a
  `Record<...>` keyed by the status union) will need to handle the new `'c2pa'`
  case.
- **`read()` behavior change** (#234): images that carry a C2PA manifest but no
  recognized generation metadata now return `{ status: 'c2pa' }` instead of
  `{ status: 'unrecognized' }` or `{ status: 'empty' }`.

### Security

- **`read()` hardening** (#236): Fix two HIGH-severity issues when reading
  malformed input — a ReDoS via unbounded regex backtracking in XMP parsing,
  and an out-of-bounds `RangeError` while reading image dimensions.

### Maintenance

- Update development dependencies

## [2.3.0] - 2026-05-30

### Improved

- **ComfyUI metadata parsing** (#219): Improved accuracy and coverage for
  non-standard workflow topologies and custom nodes (`ShowText|pysssss`,
  `PromptStashSaver`). Several edge cases that previously caused parse failures
  or incorrect results — including workflows with `NaN`-containing JSON, node
  references in model fields, and workflow-only PNG files — are now handled
  correctly.

### Maintenance

- Add `index.d.ts.map` (declaration sourcemaps) to the published output (#216)
- Update development dependencies

## [2.2.0] - 2026-02-27

### Added

- **Draw Things parser** (#181): Read and write metadata from [Draw Things](https://drawthings.ai/) (macOS/iOS) generated images
  - Extract generation parameters from XMP (Adobe XML Metadata) packets
  - Native XMP read/write for JPEG (APP1 segment) and WebP (XMP chunk)
  - XMP reading from PNG iTXt chunks

### Potentially Breaking Changes

- **New `GenerationSoftware` member** (#181): `'draw-things'` added. TypeScript users with exhaustive `switch` or `Record<GenerationSoftware, ...>` will need to handle the new value.
- **New `MetadataSegmentSource` variant** (#181): `{ type: 'xmpPacket' }` added for XMP segment tracking. Exhaustive patterns on `MetadataSegmentSource` will need updating.

### Security

- **XMP regex ReDoS protection** (#181): Add 64KB size limit on XMP text input to prevent exponential backtracking on malformed XML
- **XML entity decoder hardening** (#181): Catch `RangeError` from `String.fromCodePoint` on invalid Unicode code points in XMP entities
- **JPEG COM segment overflow guard** (#181): Add 64KB size limit check to `buildComSegment`, matching the existing guard on `buildXmpApp1Segment`

### Maintenance

- Update development dependencies

## [2.1.1] - 2026-02-24

### Fixed

- **Malformed input hardening** (#163): Add defensive checks for corrupted or malicious binary data across all format readers and writers
  - PNG writer: validate chunk boundaries before slicing
  - EXIF reader: early bailout for implausibly large tag data sizes
  - JPEG reader: minimum segment length validation for APP1 and COM markers
  - WebP reader: fix off-by-one in chunk iteration boundary check
  - A1111 parser: input length guard for settings regex

### Maintenance

- Migrate to standard monorepo structure (#160)
- Use standard APIs for binary operations (#162)

## [2.1.0] - 2026-02-22

### Added

- **IIFE build for userscript support** (#157): Add `dist/index.global.js` (minified IIFE bundle) that exposes a `sdMetadata` global variable, enabling userscripts (Tampermonkey, Violentmonkey, etc.) to load the library via `@require`

## [2.0.1] - 2026-02-19

### Fixed

- **ComfyUI DetailerForEach support** (#150): Extract prompt, negative prompt, and sampling settings from workflows using `DetailerForEach` (ComfyUI Impact Pack inpainting/detailer nodes)
- **ComfyUI SamplerCustom support** (#150): Extract metadata from `SamplerCustom` nodes with dedicated handling for its input layout (cfg on node, noise_seed via reference, steps/scheduler from BasicScheduler)
- **ComfyUI conditioning chain traversal** (#150): Follow conditioning through intermediate nodes (e.g. ControlNet apply) to reach CLIPTextEncode for prompt text extraction

## [2.0.0] - 2026-02-19

### ⚠️ Breaking Changes

- **Forge family software identifiers** (#129): The `'forge'` identifier now refers specifically to the current [Forge](https://github.com/lllyasviel/stable-diffusion-webui-forge) main line. Images previously detected as `'forge'` (which was a catch-all for all `f`-prefixed versions) are now split into distinct identifiers:

  | v1.x `software` | v2.0.0 `software` | Tool |
  | --- | --- | --- |
  | `'forge'` | `'forge'` | [Forge](https://github.com/lllyasviel/stable-diffusion-webui-forge) (current main line) |
  | `'forge'` | `'forge-classic'` | [Forge Classic](https://github.com/Haoming02/sd-webui-forge-classic/tree/classic) |
  | `'forge'` | `'reforge'` | [reForge](https://github.com/Panchovix/stable-diffusion-webui-reForge) |
  | `'forge'` | `'easy-reforge'` | [EasyReforge](https://github.com/Zuntan03/EasyReforge) |

  If your code checks `metadata.software === 'forge'`, update it to handle the new identifiers. TypeScript users with exhaustive `switch` statements on `GenerationSoftware` will see compile errors for the new values.

### Added

- **`embed()` function** (#126): Write metadata in SD WebUI (A1111) format to any supported image
  - Unlike `write()` (which preserves the original format), `embed()` always writes in A1111 plain-text format
  - Accepts user-created `EmbedMetadata` or parsed `GenerationMetadata` directly
  - Optional `extras` field on `EmbedMetadata` for arbitrary key-value pairs in the settings line (e.g., `Version`, `Lora hashes`)
  - Extras override structured fields at their original position; new keys append at the end
  - Supports PNG (tEXt/iTXt), JPEG (Exif), and WebP (Exif)
- **`stringify()` function** (#125): Unified metadata formatting for display
  - Accepts `ParseResult`, `GenerationMetadata`, or `EmbedMetadata` directly
  - `ParseResult`: `success` → SD WebUI format, `unrecognized` → raw text, `empty`/`invalid` → empty string
  - `GenerationMetadata` / `EmbedMetadata`: directly formats as SD WebUI text
- **`softwareLabels` constant**: Read-only mapping from `GenerationSoftware` identifiers to human-readable display names
- **`EmbedMetadata` type**: User-created custom metadata — `BaseMetadata & Pick<NovelAIMetadata, 'characterPrompts'> & { extras? }`
- **`BaseMetadata` type export**: Previously internal, now available for direct use
- **`GenerationSoftware` type export**: String literal union of all supported software identifiers

### Fixed

- **TensorArt parser** (#138): Extract sampler and scheduler from the ComfyUI node graph. Previously these fields were missing because `generation_data` does not contain them.
- **ComfyUI CLIP skip** (#137): Extract `clipSkip` from the `CLIPSetLastLayer` node. Previously, CLIP skip was silently dropped from all ComfyUI-based tool output (ComfyUI, TensorArt, Stability Matrix).
- **Fooocus parser** (#130): Rewrite based on actual Fooocus source code analysis. The previous implementation was non-functional due to reading from the wrong metadata location. Now supports both JSON and A1111 text metadata schemes.
- **Easy Diffusion parser** (#131): Improved based on source code analysis. Removed phantom key format that never appeared in actual images, improved detection reliability, and added upscale/denoise field extraction.

### Changed

- **SD WebUI family detection** (#129): Explicit Version-field pattern matching for SD WebUI (`v` + digit) and all Forge variants. Added real SD WebUI sample files, promoting Stable Diffusion WebUI from experimental to fully supported.

### Deprecated

- **`writeAsWebUI()`**: Use `embed()` instead (now a thin wrapper around `embed()`)
- **`formatAsWebUI()`**: Use `stringify()` instead (now a thin wrapper around internal `buildEmbedText()`)
- **`formatRaw()`**: Use `stringify()` instead

### Migration Guide

| v1.x                            | v2.0.0                   | Notes                                     |
| ------------------------------- | ------------------------ | ----------------------------------------- |
| `writeAsWebUI(image, metadata)` | `embed(image, metadata)` | Also accepts user-created `EmbedMetadata` |
| `formatAsWebUI(metadata)`       | `stringify(metadata)`    | Also accepts `ParseResult` directly       |
| `formatRaw(raw)`                | `stringify(readResult)`  | Handles all statuses automatically        |
| `software === 'forge'`          | Check all Forge variants | See Breaking Changes above                |

## [1.8.1] - 2026-02-15

### Fixed

- **A1111 detection criteria** (#122): Fix `writeAsWebUI` round-trip for minimal metadata (no sampling settings)
  - Detection now accepts `Steps:` OR `Sampler:` OR `Negative prompt:` (was requiring both `Steps:` AND `Sampler:`)

### Changed

- **Unify detection and parsing responsibilities** (#122): `detectSoftware()` is now the single source of truth for format identification
  - Remove redundant detection guards from parsers (a1111, novelai, comfyui, fooocus, ruined-fooocus)
  - Remove fallback parser chain from router

## [1.8.0] - 2026-02-14

### Added

- **ComfyUI SamplerCustomAdvanced support** (#118): Parse distributed node workflows
  - Trace sampling parameters across RandomNoise, CFGGuider, KSamplerSelect, and BasicScheduler nodes
  - Support UNETLoader as alternative model loader (fallback from CheckpointLoaderSimple)
  - Resolve hires scale from rgthree node references (`clip_scale`)
- **HF Space upscale settings** (#119): Extract `use_upscaler` as hires settings
  - `upscale_method` → `hires.upscaler`
  - `upscaler_strength` → `hires.denoise`
  - `upscale_by` → `hires.scale`

### Changed

- **Bundle size optimization** (#117): Internal refactoring to reduce bundle size and consolidate codebase (no public API changes)

## [1.7.1] - 2026-02-01

### Fixed

- **PNG chunk encoding strategies** (#114): Corrected encoding for format conversion
  - saveimage-plus and CivitAI now use Unicode escape encoding (was incorrectly using raw UTF-8)
  - Stability Matrix and TensorArt now use per-chunk encoding to match original behavior
    - `parameters` (Stability Matrix) and `generation_data` (TensorArt) use raw UTF-8
    - Other chunks use Unicode escape encoding
  - This ensures Japanese and other non-ASCII characters are correctly preserved during round-trip conversion

## [1.7.0] - 2026-02-01

### Added

- **ComfyUI extended node support** (#108): Support for additional custom nodes
  - **Prompt nodes**: Power Prompt (rgthree), DF_Text_Box (Derfuu)
  - **Latent nodes**: SDXL Empty Latent Image (rgthree)
  - **Seed nodes**: CR Seed
  - **Hires detection**: LatentUpscale, LatentUpscaleBy
- **InvokeAI upscale settings** (#109): Extract upscale information from InvokeAI images
  - `upscale.upscaler`: Upscaler model name (e.g., RealESRGAN_x4plus_anime_6B)
  - `upscale.scale`: Scale factor
- **ComfyUI denoise in SamplingSettings** (#110): Extract denoising strength from KSampler nodes
  - Only captured when `denoise < 1.0` (img2img workflows)
  - `denoise = 1.0` (txt2img default) is omitted

### Changed

- **Internal refactoring** (#107): Type cleanup and developer experience improvements (no public API changes)

## [1.6.1] - 2026-01-29

### Fixed

- **CivitAI Orchestration JPEG→PNG conversion** (#102): Store all metadata in a single `prompt` chunk instead of separating into multiple chunks, improving round-trip compatibility
  - This fixes an issue introduced in v1.6.0 where the chunk structure was not optimal

## [1.6.0] - 2026-01-29

### Added

- **`strict` option for `read()`** (#95): Control dimension extraction behavior
  - When `true`, dimensions come strictly from metadata only (returns 0 if not present)
  - When `false` (default), missing dimensions fall back to image headers

### Fixed

- **CivitAI detection and format conversion** (#96): CivitAI images are now correctly detected and can be converted between formats
  - Previously, CivitAI Orchestration images were incorrectly detected as ComfyUI or SD WebUI
  - Images using Hires fix or Upscaler on CivitAI now convert to PNG correctly (previously became `unrecognized`)

### Changed

- **Parser refactoring** (#96, #98): Improved code quality across all parsers
  - Immutable patterns for better maintainability
  - Function decomposition for ComfyUI parser

## [1.5.0] - 2026-01-26

### Added

- **ArrayBuffer support** (#89): All public API functions (`read`, `write`, `writeAsWebUI`) now accept both `Uint8Array` and `ArrayBuffer` as input
  - Browser users can pass `ArrayBuffer` directly from `File.arrayBuffer()` or `fetch().arrayBuffer()` without manual conversion
  - Node.js `Buffer` (which extends `Uint8Array`) continues to work as before

## [1.4.2] - 2026-01-25

### Fixed

- **JPEG/WebP Format Conversion** (#85): Fixed metadata parsing for HF-Space, Ruined Fooocus, TensorArt, and Stability Matrix after cross-format conversion (PNG ↔ JPEG/WebP)
  - HF-Space and Ruined Fooocus: Now correctly parsed from Comment JSON (was `unrecognized`)
  - TensorArt and Stability Matrix: Now correctly detected from Comment JSON (was misidentified as `comfyui`)
- **Unicode Round-trip** (#85): Non-ASCII characters (e.g., Japanese) are now preserved during PNG → JPEG/WebP → PNG conversions

### Changed

- **Internal Refactoring** (#86): Removed unused `exifSoftware` and `exifDocumentName` support (no public API changes). These Exif tags were not populated in real NovelAI files.

## [1.4.1] - 2026-01-24

### Fixed

- **NovelAI WebP Data Loss** (#79): Fixed an issue where `Software` and `Title` (DocumentName) tags were lost when converting NovelAI images to WebP. They are now correctly preserved in Exif tags.
- **NovelAI Version Detection** (#79): Improved detection of NovelAI version strings to better support newer versions.

### Changed

- **Internal Refactoring** (#80): Decoupled encoding strategies from specific tool names for better maintainability (no public API changes).

## [1.4.0] - 2026-01-24

### ⚠️ BREAKING CHANGES

- **Remove `force` option from `write()`** (#76): Blind conversion for unrecognized formats is no longer supported.
- **Metadata drop behavior**: When converting unrecognized metadata to a different format (e.g., PNG → JPEG), metadata is now dropped instead of attempting a blind conversion.

### Added

- **`WriteWarning` type** (#76): Notifies when metadata was intentionally dropped during conversion (e.g., unrecognized cross-format).
- **Graceful unrecognized handling**: Unrecognized metadata is still preserved when writing back to the same format or using `writeAsWebUI` with structured metadata.

### Documentation

- Updated API examples to use the new `result.warning` pattern.

## [1.3.0] - 2026-01-23

### Added

- **`formatRaw()` function** (#72): Format raw metadata as plain text for display
  - Works with unrecognized metadata (`status: 'unrecognized'`)
  - Multiple entries separated by blank lines
  - Ideal for fallback display when parsing fails

### Changed

- **Migrate to pnpm** (#74): Replace npm with pnpm for faster, more disk-efficient package management
- **Upgrade Vitest to v4** (#74): Fix esbuild security vulnerability (GHSA-67mh-4wv8-2f99)

### Documentation

- Improve README quality and fix package import names (#73)
- Restructure Usage section with collapsible advanced examples
- Emphasize `formatAsWebUI` cross-tool normalization capability

## [1.2.0] - 2026-01-22

### Added

- **`writeAsWebUI()` function** (#69): Write any GenerationMetadata to PNG/JPEG/WebP in SD WebUI (A1111) format
  - Create custom metadata from scratch
  - Convert metadata from any tool to WebUI-compatible format
  - Automatic encoding strategy (tEXt for ASCII, iTXt for non-ASCII in PNG)
- **`formatAsWebUI()` function** (#69): Format metadata as human-readable text in SD WebUI format
  - Tool-agnostic standard format for displaying generation metadata
  - Supports NovelAI character prompts with position comments
  - Normalizes line endings for cross-platform compatibility

## [1.1.1] - 2026-01-21

### Documentation

- Update README CDN usage example to reference v1.1.0
- Add README version update step to release workflow
- Remove trailing slash from package.json homepage URL

## [1.1.0] - 2026-01-21

### ⚠️ BREAKING CHANGES

- **Replace `workflow` with `nodes` in ComfyUIMetadata** (#58): The `workflow?: unknown` field has been replaced with typed `nodes: ComfyNodeGraph`.
  - **What `workflow` was**: ComfyUI UI layout data containing node positions, sizes, link connections, and visual groupings—information used by ComfyUI's graph editor but not required for image reproduction.
  - **What `nodes` is**: The actual node graph (from PNG `prompt` chunk) mapping node IDs to their inputs and class types—the essential data needed to reproduce the generation.
  - **Why this change**: Previously, `workflow` only existed in ComfyUI images and was `undefined` for other ComfyUI-compatible tools (TensorArt, Stability Matrix, SwarmUI). Now `nodes` provides actual node graph data from all tools.
- **Remove `type` field from GenerationMetadata** (#57): Use `metadata.software` instead of `metadata.type` for type narrowing.
- **Internal types no longer exported** (#60): `BaseMetadata` and `GenerationSoftware` are now internal types.

### Added

- **SwarmUI workflow preservation** (#59): Store ComfyUI node graph in `exifMake` segment when converting PNG to JPEG/WebP, enabling complete round-trip preservation
- **Typed ComfyUI node graph** (#58): New types `ComfyNode`, `ComfyNodeGraph`, `ComfyNodeReference`, `ComfyNodeInputValue` for type-safe workflow access
- **Expanded type exports** (#60): Export `ModelSettings`, `SamplingSettings`, `HiresSettings`, `UpscaleSettings`, `CharacterPrompt`, and chunk/segment types
- **Type documentation** (#60): Comprehensive type reference at `docs/types.md`

### Fixed

- **TensorArt seed extraction** (#61): Extract actual seed from KSampler node when `generation_data.seed` is -1 (random placeholder)

### Changed

- **Metadata type consolidation** (#60): Renamed `A1111Metadata` to `StandardMetadata`, merged `InvokeAIMetadata` into `StandardMetadata`
- **ComfyUIMetadata restructure** (#60): Split into `BasicComfyUIMetadata` (nodes required) and `SwarmUIMetadata` (nodes optional)

### Documentation

- Improved GenerationMetadata documentation in README (#62)
- Added comprehensive type reference docs (#60)
- Improved README usage examples (#56)

## [1.0.2] - 2026-01-19

### Fixed

- **Incorrect SD-WebUI Detection**: Fixed false positives where non-AI generated images (e.g., from photo editing software) were incorrectly detected as SD-WebUI/A1111 format (#47)
- **ComfyUI Detection**: Improved detection for ComfyUI files, fixing cases where valid ComfyUI metadata was not recognized (#47, #50)

### Changed

- Refactored detection logic with tier-based structure for improved maintainability (#47)

## [1.0.1] - 2026-01-13

### Changed

- Updated package homepage URL to point to the demo site (<https://sd-metadata.pages.dev/>) instead of the GitHub repository

## [1.0.0] - 2026-01-13

### Added

#### Core Features

- **Multi-format Support**: PNG (tEXt / iTXt), JPEG (COM / Exif), WebP (Exif)
- **Unified API**: Simple `read()` and `write()` functions work across all formats
- **TypeScript Native**: Written in TypeScript with full type definitions included
- **Zero Dependencies**: Works in Node.js and browsers without any external dependencies
- **Format Conversion**: Seamlessly convert metadata between PNG, JPEG, and WebP
- **Lossless Round-trip**: Preserves original metadata structure when converting back to native format
- Image dimension extraction with automatic fallback from image headers

#### Supported AI Tools

**Fully Supported** (verified with sample files, native format support):

- NovelAI - PNG and WebP native formats
- ComfyUI - PNG native format
- Stable Diffusion WebUI (AUTOMATIC1111) - Experimental (no samples yet)
- Forge / Forge Neo - PNG, JPEG, and WebP native formats
- InvokeAI - PNG native format
- SwarmUI - PNG and WebP native formats

**Extended Support** (sd-metadata specific parsers, cross-format conversion):

- Civitai - Uses A1111-compatible format, JPEG primary format
- TensorArt - Custom JSON format in PNG
- Stability Matrix - Custom JSON format in PNG
- HuggingFace Space - JSON format in Exif
- Ruined Fooocus - PNG format

**Experimental** (implemented from reference code, no sample verification):

- Easy Diffusion
- Fooocus

#### Advanced Features

- Segment/chunk tracking for lossless round-trip preservation
- ComfyUI detection priority when both prompt and workflow exist
- NovelAI WebP UTF-8 corruption auto-correction
- Force conversion for unrecognized metadata formats with `{ force: true }` option

### Known Limitations

- **ComfyUI JPEG/WebP**: While reading supports major custom node formats (e.g., `save-image-extended`), writing always uses the `comfyui-saveimage-plus` format for best information preservation and ComfyUI drag-and-drop workflow compatibility
- **NovelAI WebP**: Auto-corrects corrupted UTF-8 in Description field, breaking content-equivalent round-trip (intentional for data validity)
- **SwarmUI PNG→JPEG/WebP**: Loses ComfyUI workflow data from `prompt` chunk to match native WebP format (metadata preserved)

### Development

- Comprehensive test suite with unit, sample, and integration tests
- Test coverage reporting with Vitest
- GitHub Actions CI with automated coverage reports
- Lefthook pre-commit hooks for linting and type checking
- Biome for code formatting and linting
- CONTRIBUTING.md for community contributions

[2.2.0]: https://github.com/enslo/sd-metadata/releases/tag/core@2.2.0
[2.1.1]: https://github.com/enslo/sd-metadata/releases/tag/core@2.1.1
[2.1.0]: https://github.com/enslo/sd-metadata/releases/tag/v2.1.0
[2.0.1]: https://github.com/enslo/sd-metadata/releases/tag/v2.0.1
[2.0.0]: https://github.com/enslo/sd-metadata/releases/tag/v2.0.0
[1.8.1]: https://github.com/enslo/sd-metadata/releases/tag/v1.8.1
[1.8.0]: https://github.com/enslo/sd-metadata/releases/tag/v1.8.0
[1.7.1]: https://github.com/enslo/sd-metadata/releases/tag/v1.7.1
[1.7.0]: https://github.com/enslo/sd-metadata/releases/tag/v1.7.0
[1.6.1]: https://github.com/enslo/sd-metadata/releases/tag/v1.6.1
[1.6.0]: https://github.com/enslo/sd-metadata/releases/tag/v1.6.0
[1.5.0]: https://github.com/enslo/sd-metadata/releases/tag/v1.5.0
[1.4.2]: https://github.com/enslo/sd-metadata/releases/tag/v1.4.2
[1.4.1]: https://github.com/enslo/sd-metadata/releases/tag/v1.4.1
[1.4.0]: https://github.com/enslo/sd-metadata/releases/tag/v1.4.0
[1.3.0]: https://github.com/enslo/sd-metadata/releases/tag/v1.3.0
[1.2.0]: https://github.com/enslo/sd-metadata/releases/tag/v1.2.0
[1.1.1]: https://github.com/enslo/sd-metadata/releases/tag/v1.1.1
[1.1.0]: https://github.com/enslo/sd-metadata/releases/tag/v1.1.0
[1.0.2]: https://github.com/enslo/sd-metadata/releases/tag/v1.0.2
[1.0.1]: https://github.com/enslo/sd-metadata/releases/tag/v1.0.1
[1.0.0]: https://github.com/enslo/sd-metadata/releases/tag/v1.0.0
