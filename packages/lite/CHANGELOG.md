# Changelog

All notable changes to `@enslo/sd-metadata-lite` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [1.7.2] - 2026-12-13

Loads with require() Too

### Fixed

- **`require()`** (#376): CommonJS code can load the package on Node.js
  20.19+ and 22.12+; `exports` listed only `import`.

## [1.7.1] - 2026-12-13

Text Kept as Written

### Fixed

- **ImageDescription read as written** (#361): a NovelAI V3 prompt such as
  `artist: wlop, 1girl` is no longer cut at its colon, and leading or
  trailing whitespace is kept, as in core.

### Maintenance

- IIFE bundle size: 6,177 → 6,165 bytes (#361)
- Update development dependencies

## [1.7.0] - 2026-11-28

A Kilobyte Lighter

### Added

- **Tool names for C2PA images** (#354): the name comes from the tool an
  image declares, so Kling AI and Dreamina images are named, and ChatGPT
  images return `ChatGPT` in place of `OpenAI Media Service API`.
- **Size from any `resolution` text** (#356): `1024x1024` and `(1024, 1024)`
  are read in every JSON format, not only Fooocus and HF Space.

### Fixed

- **NovelAI JPEG with a comment segment** (#357): the comment no longer
  replaces the NovelAI metadata.

### Maintenance

- IIFE bundle size: 7,257 → 6,177 bytes (#354, #355, #356, #357, #358)

## [1.6.1] - 2026-11-09

Steady on Unexpected Text

### Fixed

- **No throw or stall on odd text** (#326): non-JSON `parameters`, long NUL
  runs and unusual Fooocus size strings are handled.
- **Seed note** (#337): 1.6.0 overstated it. String seeds keep every digit;
  JSON-number seeds are rounded past 2^53 by `JSON.parse`. No behaviour change.

### Demo Site

- Security headers (#331); read errors shown (#336).

### Maintenance

- IIFE bundle size: 7,259 → 7,257 bytes (#326)
- Update development dependencies (#320)

## [1.6.0] - 2026-11-04

### Added

- **C2PA generator names from JPEG** (#304): the Content Credentials claim
  generator name is read from JPEG APP11 segments as it already was from
  the PNG `caBX` chunk, so Gemini and Grok Imagine JPEGs return a name
  (`Google C2PA Core Generator Library`, `Grok Imagine`) instead of nothing
  or xAI's signature text. A C2PA name now takes precedence over the EXIF
  text fields.
- **PNG `eXIf` chunk** (#288): EXIF stored in a PNG `eXIf` chunk (CivitAI
  downloads) is read like JPEG EXIF, so those PNGs no longer return an empty
  string.
- **NovelAI Diffusion V5** (#309): the auto text block the web client
  appends (`, teXt: …`) is removed from the prompt, img2img strength is
  written as `Denoising strength`, and `Source` fills `Model` and
  `Model hash` for every NovelAI version.
- **Fooocus JSON scheme** (#284): prompts come from `full_prompt` /
  `full_negative_prompt`, the lists Fooocus writes after expanding its
  styles. Both Fooocus metadata schemes are now verified with real samples.

### Fixed

- **64-bit seeds were rounded** (#282, #283): seeds are passed through as
  text, so values beyond `Number.MAX_SAFE_INTEGER` (Fooocus, some ComfyUI
  graphs) keep every digit.
- **Easy Diffusion `clip_skip`** (#285): the boolean Easy Diffusion writes
  (`False` / `True`) is no longer printed as a `Clip skip` value. Easy
  Diffusion is now verified with real samples.

### Maintenance

- IIFE bundle size: 7,003 → 7,259 bytes (+256 bytes uncompressed; #282,
  #283, #284, #285, #288, #304, #309)
- Update development dependencies (#280)

## [1.5.0] - 2026-08-17

### Improved

- **ComfyUI user-prompt extraction** (#261): The flat scanner now falls back
  to `"... (User Prompt)"`-titled primitive nodes when no text node yields a
  prompt literal, recovering the user's input from official enhancer
  templates (e.g. Krea-2 Turbo) whose `CLIPTextEncode` nodes only carry node
  references.

### Maintenance

- IIFE bundle size: 6,934 → 7,003 bytes (+69 bytes uncompressed; #261)
- Update development dependencies (#260)

## [1.4.0] - 2026-07-18

### Added

- **ComfyUI Save Animated WEBP support** (#250): `parse()` now reads the
  workflow/prompt tag layout ComfyUI's official `Save Animated WEBP` node
  writes (EXIF `Make`/`Model`), which previously returned no metadata.

### Maintenance

- IIFE bundle size: 6,911 → 6,934 bytes (+23 bytes uncompressed; #250)
- Update development dependencies (#245, #246, #248)

## [1.3.0] - 2026-06-07

### Added

- **C2PA Content Credentials detection** (#235): For PNG images with no
  recognized generation parameters, `parse()` now falls back to C2PA Content
  Credentials and returns the generator name (e.g. ChatGPT / Gemini exports)
  instead of an empty string. Detection only — the signature is not verified.

### Maintenance

- IIFE bundle size: 6,571 → 6,911 bytes (+340 bytes uncompressed; #235)
- Update development dependencies

## [1.2.0] - 2026-05-30

### Improved

- **ComfyUI metadata parsing** (#219): Recognise `ShowText|pysssss` and
  `PromptStashSaver` nodes in the flat scanner.

### Maintenance

- IIFE bundle size: 6,519 → 6,571 bytes (+52 bytes uncompressed; #219)
- ESM bundle size: ~15.7 KB → ~17.7 KB (+13%); tsdown now preserves JSDoc
  comments by default — does not affect minified CDN or bookmarklet usage (#216)
- Add `index.d.ts.map` (declaration sourcemaps) to the published output (#216)
- Update development dependencies

## [1.1.0] - 2026-02-25

### Improved

- **Hires/upscaler extraction** (#168): Unified hires field extraction in `extractCommon`, improving upscaler metadata output for Fooocus, HF Space, and other JSON-based tools
- IIFE bundle size reduced from 6,525 to 6,519 bytes

## [1.0.0] - 2026-02-24

### Added

- Initial release
- `parse()` function: extract A1111-format metadata text from PNG, JPEG, and WebP images
- IIFE build (`dist/index.global.js`) for userscripts and bookmarklets
- Support for 18+ AI image generation tools

[1.1.0]: https://github.com/enslo/sd-metadata/compare/lite@1.0.0...lite@1.1.0
[1.0.0]: https://github.com/enslo/sd-metadata/releases/tag/lite@1.0.0
