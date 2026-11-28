# @enslo/sd-metadata-lite

[![npm version](https://img.shields.io/npm/v/@enslo/sd-metadata-lite.svg)](https://www.npmjs.com/package/@enslo/sd-metadata-lite)
[![license](https://img.shields.io/npm/l/@enslo/sd-metadata-lite.svg)](https://github.com/enslo/sd-metadata/blob/main/LICENSE)

🌐 **[日本語版はこちら](./README.ja.md)**

🔗 **[Live Demo](https://sd-metadata-lite.pages.dev/)**

A lightweight, read-only metadata parser for AI-generated images.
Designed for bookmarklets and userscripts where bundle size matters.

- **Tiny**: **6,177 bytes** minified IIFE build
- **Read-only**: Extracts metadata and returns A1111-format text
- **Zero dependencies**: Works in Node.js and browsers
- **18+ tools**: Supports all major AI image generation tools

> [!TIP]
> Need write support, format conversion, or structured metadata? Use the [full library](../core/README.md) instead.

## Compared with the Full Library

| Feature | `@enslo/sd-metadata` | `@enslo/sd-metadata-lite` |
| ------- | :------------------: | :-----------------------: |
| Read metadata | ✅ | ✅ (A1111-format text only) |
| Write metadata back to an image | ✅ | - |
| Embed custom (user-authored) metadata | ✅ | - |
| Format conversion (PNG/JPEG/WebP) | ✅ | - |
| Tool detection | ✅ | - |
| Structured metadata object | ✅ | - |
| IIFE build (userscript `@require`) | ✅ | ✅ |
| Node.js + Browser | ✅ | ✅ |

Pick lite when the bundle has to stay tiny and A1111-format text is all you need; pick the [full library](../core/README.md) for everything else.

## Installation

```bash
npm install @enslo/sd-metadata-lite
```

## Usage

### ESM

```typescript
import { parse } from '@enslo/sd-metadata-lite';

const response = await fetch(imageUrl);
const data = new Uint8Array(await response.arrayBuffer());
const text = parse(data);

if (text) {
  console.log(text);
  // masterpiece, best quality, 1girl
  // Negative prompt: lowres, bad quality
  // Steps: 20, Sampler: Euler a, CFG scale: 7, Seed: 12345, ...
}
```

### Userscript

Load the IIFE build via `@require`:

```javascript
// ==UserScript==
// @name        My Script
// @namespace   https://example.com
// @require     https://cdn.jsdelivr.net/npm/@enslo/sd-metadata-lite@1.7.0/dist/index.global.js
// ==/UserScript==

const response = await fetch(imageUrl);
const data = new Uint8Array(await response.arrayBuffer());
const text = sdml.parse(data);

if (text) {
  console.log(text);
}
```

> [!TIP]
> Always pin to a specific version in `@require` for stability.

### Bookmarklet

Most sites block external script loading via CSP. Instead, paste the IIFE bundle inline:

1. Copy the contents of `dist/index.global.js` (or download from [npm](https://cdn.jsdelivr.net/npm/@enslo/sd-metadata-lite@1.7.0/dist/index.global.js))
2. Build your bookmarklet with the code inlined:

```javascript
javascript:void(async()=>{/* paste contents of index.global.js here */;/* your code using sdml.parse() */})()
```

Since the IIFE assigns to `var sdml`, calling `sdml.parse()` works immediately after the inlined code.

## API

### `parse(input: Uint8Array | ArrayBuffer): string`

Parses metadata from an image and returns A1111-format text.

**Parameters:**

- `input` - Image file data (PNG, JPEG, or WebP)

**Returns:**

- A1111-format metadata string if metadata is found
- For PNG and JPEG files with no generation parameters, the name of the tool that made the image, from its C2PA Content Credentials (e.g. `ChatGPT`, `Kling AI`, `Grok Imagine`) when present
- Empty string (`""`) if no metadata is found or the format is unrecognized

### Output Format

The output follows the [Stable Diffusion WebUI (A1111)](https://github.com/AUTOMATIC1111/stable-diffusion-webui) text format:

```text
masterpiece, best quality, 1girl
Negative prompt: lowres, bad quality
Steps: 20, Sampler: Euler a, Schedule type: Karras, CFG scale: 7, Seed: 12345, Size: 512x768, Model hash: a1b2c3d4, Model: model.safetensors
```

Prompt and parameter fields are included only when present in the source metadata.

## Supported Tools

Reads PNG, JPEG, and WebP metadata from:

- [Stable Diffusion WebUI (A1111)](https://github.com/AUTOMATIC1111/stable-diffusion-webui)
- [Forge](https://github.com/lllyasviel/stable-diffusion-webui-forge) / [Forge Classic](https://github.com/Haoming02/sd-webui-forge-classic/tree/classic) / [Forge Neo](https://github.com/Haoming02/sd-webui-forge-classic/tree/neo)
- [reForge](https://github.com/Panchovix/stable-diffusion-webui-reForge) / [EasyReforge](https://github.com/Zuntan03/EasyReforge)
- [NovelAI](https://novelai.net/)
- [ComfyUI](https://github.com/comfyanonymous/ComfyUI)
- [SD.Next](https://github.com/vladmandic/automatic)
- [InvokeAI](https://github.com/invoke-ai/InvokeAI)
- [SwarmUI](https://github.com/mcmonkeyprojects/SwarmUI)
- [Stability Matrix](https://github.com/LykosAI/StabilityMatrix)
- [Civitai](https://civitai.com/) (WebP is experimental *)
- [TensorArt](https://tensor.art/)
- [HuggingFace Space](https://huggingface.co/spaces)
- [Ruined Fooocus](https://github.com/runew0lf/RuinedFooocus)
- [Fooocus](https://github.com/lllyasviel/Fooocus)
- [Easy Diffusion](https://github.com/easydiffusion/easydiffusion)

> [!NOTE]
> \* Implemented based on reference code analysis, not verified with actual sample files.

### Content Credentials (C2PA)

PNG and JPEG files from commercial tools that sign their output with [C2PA](https://c2pa.org/) Content Credentials are detected by the tool their manifest names instead of generation parameters:

- OpenAI ChatGPT
- Google Gemini
- xAI Grok Imagine
- Kuaishou Kling AI
- ByteDance Dreamina

For these images `parse()` returns the tool name as the image declares it (e.g. `ChatGPT`, `Kling AI`, `Dreamina/7.5.0`), or the name of the program that signed it when it declares none (Gemini: `Google C2PA Core Generator Library`). Detection is best-effort: the credentials are easily stripped by re-saving or re-uploading, and a present manifest is not cryptographically verified.

## Globals

When loaded via `<script>` tag or userscript `@require`, the IIFE build exposes:

```javascript
window.sdml.parse(input)
```

## Contributing

See [CONTRIBUTING.md](https://github.com/enslo/sd-metadata/blob/main/CONTRIBUTING.md) for guidelines.

## License

MIT
