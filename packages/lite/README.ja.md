# @enslo/sd-metadata-lite

[![npm version](https://img.shields.io/npm/v/@enslo/sd-metadata-lite.svg)](https://www.npmjs.com/package/@enslo/sd-metadata-lite)
[![license](https://img.shields.io/npm/l/@enslo/sd-metadata-lite.svg)](https://github.com/enslo/sd-metadata/blob/main/LICENSE)

🌐 **[English version](./README.md)**

🔗 **[ライブデモ](https://sd-metadata-lite.pages.dev/)**

AI生成画像のメタデータを読み取る軽量パーサーです。
バンドルサイズが重要なブックマークレットやユーザースクリプト向けに設計されています。

- **超軽量**: **6,177 bytes** のminified IIFEビルド
- **読み取り専用**: メタデータを抽出し、A1111形式のテキストで返却
- **ゼロ依存**: Node.jsとブラウザの両方で動作
- **18以上のツール対応**: 主要なAI画像生成ツールをサポート

> [!TIP]
> 書き込み、フォーマット変換、構造化メタデータが必要な場合は[フルライブラリ](../core/README.ja.md)をご利用ください。

## フルライブラリとの比較

| 機能 | `@enslo/sd-metadata` | `@enslo/sd-metadata-lite` |
| ---- | :------------------: | :-----------------------: |
| メタデータ読み取り | ✅ | ✅（A1111形式テキストのみ） |
| 画像へのメタデータ書き戻し | ✅ | - |
| カスタム（ユーザー作成）メタデータの埋め込み | ✅ | - |
| フォーマット変換（PNG/JPEG/WebP） | ✅ | - |
| ツール検知 | ✅ | - |
| 構造化メタデータオブジェクト | ✅ | - |
| IIFEビルド（ユーザースクリプト `@require`） | ✅ | ✅ |
| Node.js + ブラウザ | ✅ | ✅ |

バンドルサイズを最小に抑えたく、A1111形式のテキストだけで足りるなら lite を、それ以外は[フルライブラリ](../core/README.ja.md)をご利用ください。

## インストール

```bash
npm install @enslo/sd-metadata-lite
```

## 使い方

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

### ユーザースクリプト

`@require` でIIFEビルドを読み込みます：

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
> 安定性のため、`@require` では必ず特定のバージョンを指定してください。

### ブックマークレット

多くのサイトではCSPにより外部スクリプトの読み込みがブロックされます。代わりに、IIFEバンドルをインラインで貼り付けてください：

1. `dist/index.global.js` の内容をコピー（または[npm](https://cdn.jsdelivr.net/npm/@enslo/sd-metadata-lite@1.7.0/dist/index.global.js)からダウンロード）
2. コードをインラインでブックマークレットに組み込みます：

```javascript
javascript:void(async()=>{/* index.global.js の内容をここに貼り付け */;/* sdml.parse() を使用するコード */})()
```

IIFEは `var sdml` に代入するため、インラインコードの直後から `sdml.parse()` を呼び出せます。

## API

### `parse(input: Uint8Array | ArrayBuffer): string`

画像からメタデータを解析し、A1111形式のテキストを返します。

**パラメータ:**

- `input` - 画像ファイルデータ（PNG、JPEG、またはWebP）

**戻り値:**

- メタデータが見つかった場合はA1111形式のテキスト
- 生成パラメータを持たないPNG・JPEGでは、C2PA Content Credentialsに記された生成ツール名（例: `ChatGPT`、`Kling AI`、`Grok Imagine`）があればそれを返却
- メタデータが見つからない、またはフォーマットが認識できない場合は空文字列（`""`）

### 出力フォーマット

出力は[Stable Diffusion WebUI (A1111)](https://github.com/AUTOMATIC1111/stable-diffusion-webui)のテキスト形式に準拠します：

```text
masterpiece, best quality, 1girl
Negative prompt: lowres, bad quality
Steps: 20, Sampler: Euler a, Schedule type: Karras, CFG scale: 7, Seed: 12345, Size: 512x768, Model hash: a1b2c3d4, Model: model.safetensors
```

プロンプトや設定値の各フィールドは、画像のメタデータに含まれているものだけが出力されます。

## 対応ツール

PNG、JPEG、WebPのメタデータを読み取り可能：

- [Stable Diffusion WebUI (A1111)](https://github.com/AUTOMATIC1111/stable-diffusion-webui)
- [Forge](https://github.com/lllyasviel/stable-diffusion-webui-forge) / [Forge Classic](https://github.com/Haoming02/sd-webui-forge-classic/tree/classic) / [Forge Neo](https://github.com/Haoming02/sd-webui-forge-classic/tree/neo)
- [reForge](https://github.com/Panchovix/stable-diffusion-webui-reForge) / [EasyReforge](https://github.com/Zuntan03/EasyReforge)
- [NovelAI](https://novelai.net/)
- [ComfyUI](https://github.com/comfyanonymous/ComfyUI)
- [SD.Next](https://github.com/vladmandic/automatic)
- [InvokeAI](https://github.com/invoke-ai/InvokeAI)
- [SwarmUI](https://github.com/mcmonkeyprojects/SwarmUI)
- [Stability Matrix](https://github.com/LykosAI/StabilityMatrix)
- [Civitai](https://civitai.com/)（WebPは実験的 *）
- [TensorArt](https://tensor.art/)
- [HuggingFace Space](https://huggingface.co/spaces)
- [Ruined Fooocus](https://github.com/runew0lf/RuinedFooocus)
- [Fooocus](https://github.com/lllyasviel/Fooocus)
- [Easy Diffusion](https://github.com/easydiffusion/easydiffusion)

> [!NOTE]
> \* リファレンスコードの解析に基づく実装であり、実際のサンプルファイルでは未検証です。

### Content Credentials (C2PA)

[C2PA](https://c2pa.org/) Content Credentialsで署名された商用ツールのPNGとJPEGは、生成パラメータの代わりに、マニフェストに記されたツール名で判別します：

- OpenAI ChatGPT
- Google Gemini
- xAI Grok Imagine
- Kuaishou Kling AI
- ByteDance Dreamina

これらの画像では `parse()` が画像に記されたツール名（例: `ChatGPT`、`Kling AI`、`Dreamina/7.5.0`）を返します。ツール名が記されていない場合は署名したプログラムの名前（Gemini: `Google C2PA Core Generator Library`）を返します。判別はベストエフォートです。Content Credentialsは再保存や再アップロードで簡単に失われ、また存在する場合も署名検証は行いません。

## グローバル変数

`<script>` タグまたはユーザースクリプトの `@require` で読み込んだ場合、IIFEビルドは以下を公開します：

```javascript
window.sdml.parse(input)
```

## コントリビューション

ガイドラインについては[CONTRIBUTING.md](https://github.com/enslo/sd-metadata/blob/main/CONTRIBUTING.md)を参照してください。

## ライセンス

MIT
