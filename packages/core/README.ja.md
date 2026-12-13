# @enslo/sd-metadata

[![npm version](https://img.shields.io/npm/v/@enslo/sd-metadata.svg)](https://www.npmjs.com/package/@enslo/sd-metadata)
[![npm downloads](https://img.shields.io/npm/dm/@enslo/sd-metadata.svg)](https://www.npmjs.com/package/@enslo/sd-metadata)
[![license](https://img.shields.io/npm/l/@enslo/sd-metadata.svg)](https://github.com/enslo/sd-metadata/blob/main/LICENSE)

🌐 **[English version](./README.md)**

🔗 **[ライブデモ](https://sd-metadata.pages.dev/)**

AI生成画像に埋め込まれたメタデータを読み書きするためのTypeScriptライブラリです。

## 特徴

- **マルチフォーマット対応**: PNG (tEXt / iTXt / eXIf)、JPEG (COM / Exif)、WebP (Exif)、さらに MP4 / MOV、WebM / MKV 動画（読み取りのみ）
- **シンプルAPI**: `parse()`、`write()`、`embed()`、`stringify()` — 4つの関数で画像の全ユースケースをカバー。動画は `parseVideo()` で
- **Stealth PNGInfo の復元**: NovelAI や stealth-pnginfo 拡張がピクセルの最下位ビットに隠したメタデータを、画像ホストに通常のメタデータを剥がされた後でも復元
- **LoRA 対応**: A1111 のタグ、ツールの JSON、ComfyUI のローダーノードから、画像に適用された LoRA を一覧化
- **TypeScriptネイティブ**: TypeScriptで書かれており、型定義を完全同梱
- **ゼロ依存**: Node.jsとブラウザで外部依存なしで動作
- **フォーマット変換**: PNG、JPEG、WebP間でメタデータをシームレスに変換
- **メタデータ保持**: フォーマット変換時に元のメタデータ構造を保持（例：PNG → JPEG → PNG で全データを維持）
- **AI生成元の検出**: 商用AIサービス（OpenAI、Google、xAI、Meta、Kuaishou、ByteDance、Tencent）が自社製と宣言した画像・動画を、C2PA、XMP、中国の AIGC ラベル、署名のマーカーから識別 — 検出のみ、署名検証なし
- **メタデータの削除**: `strip()` が、既知かどうかを問わずすべてのメタデータブロックと、ピクセル内の stealth データを削除

## インストール

```bash
npm install @enslo/sd-metadata
```

## クイックスタート

```typescript
import { parse } from '@enslo/sd-metadata';

// `imageBytes` は Uint8Array または ArrayBuffer（fs、fetch、ファイル入力などから取得）
const result = await parse(imageBytes);
if (result.status === 'success') {
  console.log('Tool:', result.metadata.software); // 'novelai', 'comfyui', ...
  console.log('Prompt:', result.metadata.prompt);
  console.log('Size:', result.metadata.width, 'x', result.metadata.height);
}
```

Node.js、ブラウザ、ユーザースクリプトでの利用方法は[使い方](#使い方)を、その他の結果ステータス（`vendor`、`unrecognized`、`empty`、`invalid`）の扱いは[応用例](#応用例)を参照してください。

## ツールサポート

| ツール | PNG | JPEG | WebP |
| ------ | :---: | :----: | :----: |
| [NovelAI](https://novelai.net/) | ✅ | 🔄️ | ✅ |
| [ComfyUI](https://github.com/comfyanonymous/ComfyUI) * | ✅ | 🔄️ | ✅ |
| [Stable Diffusion WebUI](https://github.com/AUTOMATIC1111/stable-diffusion-webui) | ✅ | ✅ | ✅ |
| [Forge](https://github.com/lllyasviel/stable-diffusion-webui-forge) | ✅ | ✅ | ✅ |
| [Forge Classic](https://github.com/Haoming02/sd-webui-forge-classic/tree/classic) | ✅ | ✅ | ✅ |
| [Forge Neo](https://github.com/Haoming02/sd-webui-forge-classic/tree/neo) | ✅ | ✅ | ✅ |
| [reForge](https://github.com/Panchovix/stable-diffusion-webui-reForge) | ✅ | ✅ | ✅ |
| [EasyReforge](https://github.com/Zuntan03/EasyReforge) | ✅ | ✅ | ✅ |
| [SD.Next](https://github.com/vladmandic/automatic) | ✅ | ✅ | ✅ |
| [InvokeAI](https://github.com/invoke-ai/InvokeAI) | ✅ | 🔄️ | 🔄️ |
| [SwarmUI](https://github.com/mcmonkeyprojects/SwarmUI) * | ✅ | ✅ | ✅ |
| [Civitai](https://civitai.com/) | ✅ | ✅ | ⚠️ |
| [TensorArt](https://tensor.art/) | ✅ | 🔄️ | 🔄️ |
| [Stability Matrix](https://github.com/LykosAI/StabilityMatrix) | ✅ | 🔄️ | 🔄️ |
| [HuggingFace Space](https://huggingface.co/spaces) | ✅ | 🔄️ | 🔄️ |
| [Fooocus](https://github.com/lllyasviel/Fooocus) | ✅ | ✅ | ✅ |
| [Ruined Fooocus](https://github.com/runew0lf/RuinedFooocus) | ✅ | 🔄️ | 🔄️ |
| [Easy Diffusion](https://github.com/easydiffusion/easydiffusion) | ✅ | ✅ | ✅ |
| [Draw Things](https://drawthings.ai/) | ✅ | 🔄️ | 🔄️ |
| [Dezgo](https://dezgo.com/) | ✅ | ✅ | ✅ |
| [KusArt](https://kusart.com/) | ✅ | 🔄️ | 🔄️ |

**凡例:**

- ✅ **完全対応** - ツールがネイティブでサポートするフォーマット。サンプルファイルで検証済み
- 🔄️ **拡張対応** - ツールがネイティブでサポートしないフォーマット。sd-metadataがカスタムフォーマット変換により読み書きを可能に。ネイティブフォーマットへのラウンドトリップ変換に対応
- ⚠️ **実験的** - リファレンスコードやドキュメントの分析により実装。サンプルファイルでの検証は未実施。全てのメタデータフィールドを正しく抽出できない可能性あり

<details>
<summary>拡張対応の例</summary>

- **Stability Matrix**（ネイティブ: PNGのみ）→ sd-metadataがJPEG/WebPをサポート
- **NovelAI**（ネイティブ: PNG、WebP）→ sd-metadataがJPEGをサポート

ネイティブフォーマットから拡張フォーマットに変換し、再度戻す場合（例：PNG → JPEG → PNG）、全てのメタデータが保持されます。

</details>

> [!NOTE]
> \* フォーマット固有の動作があるツール — 下記を参照。

> [!TIP]
> **ツールサポートの拡大にご協力ください！** 実験的な組み合わせ（Civitai の WebP）やサポートされていないツールのサンプル画像を募集しています。これらのAIツールで生成したサンプル画像をお持ちの方は、ぜひご提供ください！詳細は[CONTRIBUTING.md](https://github.com/enslo/sd-metadata/blob/main/CONTRIBUTING.md)を参照してください。

### 動画

`parseVideo()` は MP4 / MOV（QuickTime）と WebM / MKV（Matroska）ファイルを読み取ります。生成メタデータは画像と同じパーサーを通るため、いつものテキストを動画のタグに書き込むツールは、画像と同じ `software` として報告されます。以下のツールのサンプルファイルで検証済みです：

- [ComfyUI](https://github.com/comfyanonymous/ComfyUI) — ビルトインの `SaveVideo` ノードと [VideoHelperSuite](https://github.com/Kosinkadink/ComfyUI-VideoHelperSuite) の `Video Combine`（MP4、WebM、MKV。ProRes の MOV 出力にはメタデータが含まれません）
- [Forge Neo](https://github.com/Haoming02/sd-webui-forge-classic/tree/neo) — Wan 2.2 の動画（MP4、MKV）

動画は読み取り専用です。`write()` と `embed()` は画像を対象とします。[動画ファイル](#動画ファイル)を参照してください。

## フォーマット固有の動作

一部のツールはフォーマット変換時に特定の動作をします：

- **ComfyUI JPEG/WebP**: 読み込みは複数のノードフォーマット（例：ビルトインの `Save Animated WEBP`、`save-image-extended`）に対応しており、同じフォーマットに書き戻すと各ノード独自のタグのまま残ります。PNG からの変換では、常にビルトインの `Save Animated WEBP` ノードの `Make`/`Model` EXIFタグをバイト単位で再現します — ComfyUI自身がWebPのドラッグ＆ドロップで読み取るレイアウトです。`prompt`/`workflow` 以外のPNGチャンク（サードパーティ製保存ノードによる `parameters` など）は破棄します。ノードグラフを書かずに A1111 形式のテキストを書く保存ノード（Save Image (LoraManager)、comfy-image-saver）は、`nodes` が空の `comfyui` として報告され、テキストはそのまま、ワークフローは ImageDescription の `Workflow:` として保持されます。
- **SwarmUI PNG→JPEG/WebP**: ネイティブのSwarmUI JPEG/WebPファイルにはノード情報が含まれません。PNGから変換する際、このライブラリは完全なメタデータ保持のためにComfyUIワークフローを `Make` フィールドに保存します（拡張対応）。

## 使い方

> [!NOTE]
> 例は全てESM構文を使用しています。CommonJS では、ES モジュールを `require()`
> で読み込める Node.js 20.19 以降・22.12 以降なら `require` に置き換えて使えます：
> `const { parse } = require('@enslo/sd-metadata');`

### Node.jsでの使用

```typescript
import { parse, stringify } from '@enslo/sd-metadata';
import { readFileSync } from 'fs';

const imageData = readFileSync('image.png');
const result = await parse(imageData);

if (result.status === 'success') {
  console.log('Tool:', result.metadata.software);       // 'novelai', 'comfyui', etc.
  console.log('Prompt:', result.metadata.prompt);
  console.log('Model:', result.metadata.model?.name);
  console.log('Size:', result.metadata.width, 'x', result.metadata.height);
}

// 読みやすいテキストにフォーマット（任意のstatusで動作）
const text = stringify(result);
if (text) {
  console.log(text);
}
```

### ブラウザでの使用

```typescript
import { parse, softwareLabels } from '@enslo/sd-metadata';

// ファイル入力を処理
const fileInput = document.querySelector('input[type="file"]');
fileInput.addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;

  const arrayBuffer = await file.arrayBuffer();
  const result = await parse(arrayBuffer);

  if (result.status === 'success') {
    document.getElementById('tool').textContent = softwareLabels[result.metadata.software];
    document.getElementById('prompt').textContent = result.metadata.prompt;
    document.getElementById('model').textContent = result.metadata.model?.name || 'N/A';
  }
});
```

### ユーザースクリプトでの使用

ユーザースクリプト（Tampermonkey、Violentmonkeyなど）では、IIFEビルドを `@require` で読み込みます：

```javascript
// ==UserScript==
// @name        My Script
// @namespace   https://example.com
// @require     https://cdn.jsdelivr.net/npm/@enslo/sd-metadata@4.3.0/dist/index.global.js
// ==/UserScript==

const response = await fetch(imageUrl);
const arrayBuffer = await response.arrayBuffer();
const result = await sdMetadata.parse(arrayBuffer);

if (result.status === 'success') {
  console.log('Tool:', result.metadata.software);
  console.log('Prompt:', result.metadata.prompt);
}
```

> [!TIP]
> 安定性のため、`@require` では常に特定のバージョンを指定してください。

## Stealth PNGInfo の復元

NovelAI（標準機能）と [stealth-pnginfo](https://github.com/ashen-sensored/sd_webui_stealth_pnginfo) 系の拡張機能（A1111/Forge、[ComfyUI](https://github.com/catboxanon/comfyui_stealth_pnginfo)）は、生成メタデータのコピーをピクセルの最下位ビットに隠しています。このコピーは画像ホストにメタデータチャンクを剥がされても生き残ります。`parse()` はこれを自動で復元します。読み取り可能なメタデータがない画像に対してのみフォールバックとしてピクセルをスキャンし、復元された結果には `stealth: true` が付きます。提供元を宣言している画像（C2PA マニフェスト付きの ChatGPT / Gemini の PNG）はスキャンしません。これらのサービスは stealth データを書かないためです：

```typescript
import { parse } from '@enslo/sd-metadata';

const result = await parse(strippedImage);
if (result.status === 'success') {
  console.log(result.stealth); // true — ピクセルから復元された
  console.log(result.metadata.prompt);
}
```

- **4つの変種すべて** — アルファ/RGBチャンネル埋め込み × 圧縮/非圧縮 — に対応し、NovelAI の JSON ペイロードも拡張機能のプレーンテキスト（infotext）ペイロードも扱えます。
- **PNG**: ツールが書き出したファイルに加え、別のツールで保存し直された PNG も読み取ります。対象はインターレース、16 ビット、アルファ付きグレースケール（アルファチャンネルへの埋め込みが残ります）です。パレット PNG はスキャンしません。
- **WebP**: ピクセルがロスレスで保存されている部分を読み取ります。NovelAI のロスレス WebP 書き出しと、ロッシー WebP のアルファプレーンです。そのため、アルファチャンネルへの埋め込みはロッシーで保存し直しても残ります。これらのピクセルはライブラリ自身がデコードし、Node.js / Bun / Deno / ブラウザのどこでも同じように、設定なしで動きます。
- **レスキュー**: 復元した結果はそのまま `write()` に渡せ、剥がされたファイルに元ツールのネイティブメタデータが復元されます。[応用例](#応用例)の「剥がされたメタデータのレスキュー」を参照してください。
- **削除**: `strip()` でピクセルから取り除けます。[メタデータの削除](#メタデータの削除)を参照してください。
- **サーバー**: スキャンは画像全体をデコードします（Node.js 24 で 1 メガピクセルの PNG に約 60 ms、同じサイズのロスレス WebP に約 70 ms、4 メガピクセルの PNG に約 200 ms）。展開はヘッダーが宣言するサイズ、ピクセル 256 MiB、ペイロード 16 MiB で打ち切られるので細工ファイルがギガバイト単位を要求することはありませんが、信頼できないアップロードではファイルサイズと寸法を事前に制限してから `parse()` を呼ぶか、復元が不要なら `read()` を使ってください。
- スキャンには `DecompressionStream` が必要です（Node.js 18+、Bun 1.4+、Deno、全モダンブラウザ）。対応していないランタイムでは `parse()` はチャンクベースの読み取りにフォールバックします。stealth データの書き込みは意図的にスコープ外です。

## メタデータの削除

`strip()` は、画像を表示に必要なものだけにします。エントリポイントが分かれているので、読み取りだけのアプリがピクセルを書き換えるコードを読み込むことはありません：

```typescript
import { strip } from '@enslo/sd-metadata/strip';
import { readFileSync, writeFileSync } from 'fs';

const result = await strip(readFileSync('image.png'));
if (result.ok) {
  writeFileSync('clean.png', result.value);
  if (result.warning) {
    console.warn('stealth データが残っている可能性があります:', result.warning);
  }
}
```

- **既知かどうかを問わずすべて削除**: テキストチャンク、EXIF、XMP、コメント、C2PA マニフェスト、ベンダー独自のブロック、画像の終端より後ろのデータ。デコーダが使うもの（画像データ、透過、カラープロファイル、アニメーション）は残ります。EXIF の向き（Orientation）は引き継ぐので、画像が回転してしまうことはありません。
- **Stealth PNGInfo も**: PNG のピクセルと、WebP のロスレスで保存されたピクセルから削除し、`stealthRemoved` が `true` になります。変わるのは埋め込みに使われたビットだけなので見た目は変わりませんが、画像データは圧縮し直されます（インターレース PNG は非インターレースで保存されます）。stealth データのない画像は、画像データがバイト単位でそのまま残ります。JPEG のピクセルには stealth データは残りません。
- **黙って残さない**: stealth データを探せなかった場合（パレット PNG、256 MiB を超えるピクセル、デコードできないピクセルデータ）や削除できなかった場合（`CompressionStream` のないランタイム）も画像は返し、`warning` を付けます。
- **処理時間**: stealth データのある 1 メガピクセルの画像で数百ミリ秒です（PNG で約 350 ms、その大半は再圧縮。ロスレス WebP で約 200 ms）。
- **ESM のみ**: `strip()` は IIFE ビルド（`index.global.js`）には含まれません。

`write(image, { status: 'empty' })` とは別物です。こちらはこのライブラリが書き込むメタデータ（PNG のテキストチャンクと eXIf、JPEG・WebP の EXIF、XMP、コメント）だけを空にし、それ以外のブロックは stealth データも含めてそのまま残します。

## 動画ファイル

`parseVideo()` は MP4 / MOV と WebM / MKV ファイルから生成メタデータを読み取ります。結果のステータスは `parse()` と同じです。`Blob`（ブラウザの `File`、または Node.js の `fs.openAsBlob()`）を渡すと、メタデータを持つバイト範囲だけを読み取るため、大きなファイルでも丸ごと読み込むことはありません：

```typescript
import { parseVideo, stringify } from '@enslo/sd-metadata';
import { openAsBlob } from 'node:fs';

const result = await parseVideo(await openAsBlob('output.mp4')); // または <input> から得た File
if (result.status === 'success') {
  console.log(result.metadata.software); // 'comfyui', 'forge-neo', ...
  console.log(result.metadata.prompt);
  console.log(result.raw.format);        // 'mp4' | 'mov' | 'webm' | 'mkv'
  console.log(result.raw.tags);          // ファイル内のテキストタグ（ファイル順）
}

console.log(stringify(result)); // 画像と同じ A1111 形式のテキスト
```

商用サービスの動画（Google Veo、xAI Grok Imagine、Meta Muse、OpenAI Sora）は `vendor` ステータスで報告されます — [応用例](#応用例)の「AI生成元の検出」を参照してください。動画へのメタデータ書き込みには対応していません。

## 応用例

<details>
<summary>フォーマット変換</summary>

異なる画像フォーマット間でメタデータを変換：

```typescript
import { parse, write } from '@enslo/sd-metadata';

// PNGからメタデータを読み込み
const pngData = readFileSync('comfyui-output.png');
const parseResult = await parse(pngData);

if (parseResult.status === 'success') {
  // PNGをJPEGに変換（お好みの画像処理ライブラリを使用）
  const jpegImageData = convertToJpeg(pngData); // 疑似コード：sharp、canvasなどを使用

  // メタデータをJPEGに埋め込み
  const result = write(jpegImageData, parseResult);

  if (result.ok) {
    writeFileSync('output.jpg', result.value);
    console.log('画像をメタデータ付きでJPEGに変換しました');
  }
}
```

> **Tip:** このライブラリはメタデータの読み書きのみを扱います。実際の画像フォーマット変換（ピクセルのデコード/エンコード）には、[sharp](https://www.npmjs.com/package/sharp)、[jimp](https://www.npmjs.com/package/jimp)、ブラウザCanvas APIなどの画像処理ライブラリを使用してください。

</details>

<details>
<summary>読み込み結果のタイプごとの処理</summary>

```typescript
import { originLabel, parse } from '@enslo/sd-metadata';

const result = await parse(imageData);

switch (result.status) {
  case 'success':
    // メタデータのパース成功
    console.log(`Generated by ${result.metadata.software}`);
    console.log(`Prompt: ${result.metadata.prompt}`);
    break;

  case 'vendor':
    // 商用AIサービスが自社製と宣言した画像 — 下記「AI生成元の検出」を参照
    console.log(`Made by ${originLabel(result)} (unverified)`); // 例："xAI Grok Imagine"
    break;

  case 'unrecognized':
    // メタデータは存在するがフォーマットが認識できない
    console.log('不明なメタデータフォーマット');
    // デバッグ用に生のメタデータにアクセス可能：
    console.log('Raw chunks:', result.raw);
    break;

  case 'empty':
    // メタデータが見つからない
    console.log('この画像にはメタデータがありません');
    break;

  case 'invalid':
    // 破損または無効な画像データ
    console.log('Error:', result.message);
    break;
}
```

</details>

<details>
<summary>未対応メタデータの扱い</summary>

未対応ツールのメタデータを含む画像を扱う場合：

```typescript
import { parse, write } from '@enslo/sd-metadata';

const source = await parse(unknownImage);
// source.status === 'unrecognized'

// ターゲット画像に書き込み
// - 同じフォーマット（例：PNG → PNG）：メタデータそのまま保持
// - 異なるフォーマット（例：PNG → JPEG）：warning付きでメタデータ削除
const result = write(targetImage, source);
if (result.ok) {
  saveFile('output.png', result.value);
  if (result.warning) {
    // クロスフォーマット変換によりメタデータが削除された場合
    console.warn('メタデータが削除されました:', result.warning.reason);
  }
}
```

</details>

<details>
<summary>AI生成元の検出（ベンダー宣言）</summary>

商用AIサービスは、生成パラメータの代わりに「この画像は自社が作った」という宣言 — 署名付きの C2PA "Content Credentials" マニフェスト、XMP パケット内の IPTC DigitalSourceType、中国の AIGC ラベル（GB 45438-2025）、またはベンダー独自の署名 — を埋め込みます。これらのファイルに対して `parse()` と `parseVideo()` は `{ status: 'vendor', info }` を返します：

```typescript
import { originLabel, parse, productLabel, vendorLabels } from '@enslo/sd-metadata';

const result = await parse(imageData);

if (result.status === 'vendor') {
  console.log('Vendor:', vendorLabels[result.info.vendor]); // "OpenAI", "Google", "Kuaishou", ...
  console.log('Service:', productLabel(result.info));       // "GPT Image", "Gemini", "Kling AI", ...
  console.log('Declared in:', result.info.source);          // 'c2pa' | 'xmp' | 'aigc' | 'signature'
  console.log('As written:', result.info.product);          // 例："ChatGPT"、または undefined
  console.log(originLabel(result));                         // "xAI Grok Imagine" — 上の2つを連結したもの
}
```

| ベンダー | サービス | 宣言の形式 | 画像 | 動画 |
| ------ | ------- | ----------- | ------ | ------ |
| OpenAI | GPT Image (ChatGPT)、Sora | C2PA | PNG | MP4 |
| Google | Gemini、Veo | C2PA | PNG、JPEG | MP4 |
| xAI | Grok Imagine | C2PA、署名 | JPEG | MP4 |
| Meta | Muse | XMP | JPEG、WebP | MP4 |
| Kuaishou | Kling AI | C2PA、AIGC ラベル | PNG | — |
| ByteDance | Dreamina | C2PA | JPEG | — |
| Tencent | Yuanbao | AIGC ラベル | PNG | — |

`productLabel()` はサービス名を返します。既知のプロダクト値（`ChatGPT`、`gpt-image` など）はそのサービス名に対応付けられ、プロダクトのない宣言はメディアごとのベンダーの主要サービス（画像：GPT Image、Gemini、Grok Imagine、Muse、Kling AI、Dreamina、Yuanbao。動画：Sora、Veo、それ以外は画像と同じ）にフォールバックします。`Name/1.2.3` の形で宣言されたプロダクトは `Name` と表示します。宣言された値そのものは `info.product` に残ります。

> **検出のみ — 証明にはなりません。** 署名は一切検証しないため、`vendor` の結果は偽造可能で、真正性の証明にはなりません。これらのマーカーはスクリーンショット・再アップロード・再エンコードで簡単に失われるため、`vendor` にならないことも「AI生成ではない」ことの証明にはなりません。

</details>

<details>
<summary>LoRA の読み取り</summary>

`metadata.loras` は画像に影響した LoRA を、ツールが記録した順に一覧化します。LoRA がない場合はフィールド自体が存在しません：

```typescript
import { parse } from '@enslo/sd-metadata';

const result = await parse(imageData);
if (result.status === 'success') {
  for (const lora of result.metadata.loras ?? []) {
    console.log(lora.name);       // ツールが書いたまま：拡張子を除いたファイル名、パス、URN、表示名
    console.log(lora.weight);     // UNet / モデル側の強度（記録されている場合）
    console.log(lora.clipWeight); // テキストエンコーダ側の強度（別々に記録されている場合のみ）
    console.log(lora.hash);       // 書かれたまま（AutoV2、sha256、"blake3:..."）。正規化なし
  }
}
```

一覧の元になるのは、A1111 形式テキストの `<lora:…>` タグと `Lora hashes`、各ツールが JSON に書く LoRA リスト（SwarmUI、InvokeAI、Fooocus、Easy Diffusion、Draw Things、TensorArt、Dezgo、KusArt など）、そして ComfyUI のローダーノードです。ComfyUI ではサンプラーが実際に依存するローダーのみを対象とするため、バイパスされたローダーや未接続のローダーは一覧に含まれません。

</details>

<details>
<summary>剥がされたメタデータのレスキュー</summary>

stealth 復元した結果はそのまま `write()` に渡せます。剥がされたファイルに元ツールのネイティブメタデータが復元されます — 専用APIは不要です：

```typescript
import { parse, write } from '@enslo/sd-metadata';

const rescued = await parse(strippedImage);
if (rescued.status === 'success') {
  const restored = write(strippedImage, rescued);
  if (restored.ok) {
    // restored.value は再び通常のメタデータを持ち、
    // どのツールからも読み取れます。ピクセル内の stealth データはそのまま残ります。
  }
}
```

</details>

<details>
<summary>カスタムメタデータの埋め込み</summary>

A1111フォーマットでカスタムメタデータを作成して埋め込み：

```typescript
import { embed } from '@enslo/sd-metadata';

const metadata = {
  prompt: 'masterpiece, best quality, 1girl',
  negativePrompt: 'lowres, bad quality',
  width: 512,
  height: 768,
  sampling: {
    steps: 20,
    sampler: 'Euler a',
    cfg: 7,
    seed: '12345', // シードは文字列 — 64ビット値を使うツールがあるため
  },
  model: { name: 'model.safetensors' },
  loras: [{ name: 'detail_tweaker', weight: 0.8 }], // <lora:detail_tweaker:0.8> として書き出し
};

// 任意の画像フォーマット（PNG、JPEG、WebP）に書き込み
const result = embed(imageData, metadata);
if (result.ok) {
  writeFileSync('output.png', result.value);
}
```

`extras` で設定行に任意のキーバリューを追加できます：

```typescript
const result = embed(imageData, {
  ...metadata,
  extras: { Version: 'v1.10.0', 'Lora hashes': 'abc123' },
});
```

> **Tip:** extras のキーが構造化フィールド（例：`Steps`）と一致する場合、extras の値が元の位置で構造化フィールドを上書きします。新しいキーは末尾に追加されます。

`EmbedMetadata` はすべての `GenerationMetadata` バリアントのサブセットなので、パース結果のメタデータをそのまま渡せます — `characterPrompts` を持つ NovelAI も含めて：

```typescript
import { parse, embed } from '@enslo/sd-metadata';

const result = await parse(novelaiPng);
if (result.status === 'success') {
  // NovelAI（や他のツール）のメタデータをそのまま利用可能
  const output = embed(blankJpeg, result.metadata);
}
```

</details>

## APIリファレンス

### `parse(input: Uint8Array | ArrayBuffer, options?: ReadOptions): Promise<ParseResult>`

画像ファイルからメタデータを読み込み、パースします。読み取り可能なメタデータがない画像に対しては、追加でピクセルの Stealth PNGInfo をスキャンします（[Stealth PNGInfo の復元](#stealth-pnginfo-の復元)を参照）。スキャンはその場合にのみ実行され、提供元を宣言している画像にも実行されないため、通常のメタデータを持つ画像に追加コストはありません。

**パラメータ:**

- `input` - 画像ファイルデータ（PNG、JPEG、またはWebP）
- `options` - オプションの読み込み設定
  - `strict?: boolean`（デフォルト: `false`）— `true` の場合、寸法（`width` / `height`）はメタデータからのみ取得します。`false` の場合、メタデータに寸法がなければ画像ヘッダーから取得します。
  - `decodePixels?: (data, format) => Promise<RgbaPixels | null>` — **非推奨**: WebP のピクセルは組み込みでデコードされるため不要になりました。組み込みのデコーダがピクセルを得られない WebP に対してのみ呼ばれます。次のメジャーバージョンで削除されます。

**戻り値:**

- `{ status: 'success', metadata, raw, stealth? }` - パース成功
  - `metadata`: 統一されたメタデータオブジェクト（`GenerationMetadata`を参照）
  - `raw`: 元のフォーマット固有のデータ（chunks/segments）
  - `stealth`: メタデータがピクセルLSBから復元された場合に `true`
- `{ status: 'vendor', info }` - 商用AIサービス（OpenAI、Google、Kuaishou など）が自社製と宣言した画像。読み取れる生成パラメータはありません
  - `info`: `VendorInfo` — `vendor`、`product`（宣言されていれば、そのまま）、`source`（`'c2pa' | 'xmp' | 'aigc' | 'signature'`）、`media: 'image'`。検出のみ — 何も検証しません。
- `{ status: 'unrecognized', raw, stealth? }` - 画像にメタデータがあるが既知のAIツールからではない
  - `raw`: 変換用に保持された元のメタデータ
  - `stealth`: 生データがピクセルLSBから復元された場合に `true`
- `{ status: 'empty' }` - 画像にメタデータが見つからない
- `{ status: 'invalid', message? }` - 破損または非対応の画像フォーマット
  - `message`: オプションのエラー説明

### `parseVideo(input: Uint8Array | ArrayBuffer | Blob, options?: VideoReadOptions): Promise<VideoParseResult>`

動画ファイル（MP4 / MOV、WebM / MKV）からメタデータを読み込み、パースします。[動画ファイル](#動画ファイル)を参照してください。

**パラメータ:**

- `input` - 動画ファイルデータ、または `Blob` / `File`。`Blob` は丸ごと読み込まず、メタデータを持つボックスや要素だけを小さな範囲で読み取ります。
- `options` - オプションの読み込み設定
  - `strict?: boolean`（デフォルト: `false`）— `true` の場合、寸法はメタデータからのみ取得します。`false` の場合、メタデータに寸法がなければ動画トラックから取得します。

**戻り値:**

`parse()` と同じステータスです。`RawMetadata` の代わりに `VideoRawMetadata`（`format` とファイルのテキスト `tags`）を持ち、vendor の `info` は `media: 'video'` になります。動画に stealth データはなく、`VideoParseResult` を `write()` に渡すことはできません。

### `read(input: Uint8Array | ArrayBuffer, options?: ReadOptions): ParseResult`

> [!WARNING]
> **非推奨** — 代わりに [`parse()`](#parseinput-uint8array--arraybuffer-options-readoptions-promiseparseresult) を使用してください。`read()` は同期・チャンク限定の読み取りが必要な場合のために残されていますが、Stealth PNGInfo は復元できません。

`parse()` と同一の動作ですが、同期実行で、ピクセルスキャンは行いません。

### `write(input: Uint8Array | ArrayBuffer, metadata: ParseResult): WriteResult`

画像ファイルにメタデータを書き込みます。書き込み先の既存メタデータはマージされず置き換わります。テキストチャンク・EXIF・XMP は `metadata` から作り直されるため、Orientation・DateTime・Make / Model のようなカメラ由来の EXIF は引き継がれません。

**パラメータ:**

- `input` - ターゲット画像ファイルデータ（PNG、JPEG、またはWebP）
- `metadata` - `parse()` から得られた `ParseResult`
  - `status: 'success'` または `'empty'` - 直接書き込み可能。`'empty'` はこのライブラリが書き込むメタデータを空にします。stealth データを含めてすべて削除するには [`strip()`](#stripinput-uint8array--arraybuffer-promisestripresult) を使ってください
  - `status: 'unrecognized'` - 同じフォーマット：そのまま書き込み、異なるフォーマット：warning付きでメタデータ削除
  - stealth 復元された結果もそのまま渡せます — 書き込むと元ツールのネイティブメタデータが復元されます（[応用例](#応用例)の「剥がされたメタデータのレスキュー」を参照）

**戻り値:**

- `{ ok: true, value: Uint8Array, warning?: WriteWarning }` - 書き込み成功
  - `warning` はメタデータの一部または全部を書き込めなかった場合に設定される。`reason` は `'unrecognizedCrossFormat'`（未対応メタデータの別フォーマットへの書き込み）、`'conversionEmpty'`（ツールの変換器が書き込み先フォーマットに収まるものを見つけられなかった）、`'segmentTooLarge'`（65,535 バイト超の JPEG COM / XMP セグメントを省いた。`message` にセグメント名）のいずれか
- `{ ok: false, error: { type, message? } }` - 失敗。`type` は以下のいずれか：
  - `'unsupportedFormat'`: 対象画像がPNG、JPEG、WebP以外の場合
  - `'conversionFailed'`: メタデータ変換に失敗（例：互換性のないフォーマット）
  - `'writeFailed'`: 画像へのメタデータ埋め込みに失敗、または再書き込みが不可能な場合

### `embed(input: Uint8Array | ArrayBuffer, metadata: EmbedMetadata | GenerationMetadata): WriteResult`

SD WebUI (A1111) フォーマットでカスタムメタデータを画像に埋め込みます。`write()` と同じく、書き込み先の既存メタデータ（テキストチャンク・EXIF・XMP）は置き換わります。

**パラメータ:**

- `input` - ターゲット画像ファイルデータ（PNG、JPEG、またはWebP）
- `metadata` - 埋め込む `EmbedMetadata` または `GenerationMetadata`（`extras` で任意のキーバリューを追加可能）

**戻り値:**

- `{ ok: true, value: Uint8Array }` - 書き込み成功（新しい画像データを返す）
- `{ ok: false, error: { type, message? } }` - 失敗。`type` は以下のいずれか：
  - `'unsupportedFormat'`: 対象画像がPNG、JPEG、WebP以外の場合
  - `'writeFailed'`: 画像へのメタデータ埋め込みに失敗

**ユースケース:**

- プログラムで生成した画像にカスタムメタデータを作成
- 他のツールからWebUI互換フォーマットにメタデータを変換
- WebUIで読み取り可能なメタデータを出力するアプリケーションの構築

### `strip(input: Uint8Array | ArrayBuffer): Promise<StripResult>`

`@enslo/sd-metadata/strip` から import します。Stealth PNGInfo を含め、画像からすべてのメタデータを削除します。[メタデータの削除](#メタデータの削除)を参照してください。

**パラメータ:**

- `input` - 画像ファイルデータ（PNG、JPEG、またはWebP）

**戻り値:**

- `{ ok: true, value: Uint8Array, stealthRemoved: boolean, warning?: StripWarning }` - メタデータを削除した画像
  - `stealthRemoved`: stealth データを取り除くためにピクセルを書き換えた場合は `true`
  - `warning` は stealth データが残っている可能性がある場合に設定される。ピクセルを調べられなかった場合は `{ type: 'stealthUnchecked', reason }`（`reason` はパレット PNG なら `'unsupportedLayout'`、ほかに `'imageTooLarge'`、`'undecodable'`）、stealth データは見つかったがランタイムに PNG のピクセルを保存し直す `CompressionStream` がない場合は `{ type: 'stealthRemains' }`
- `{ ok: false, error: { type, message? } }` - 失敗。`type` は以下のいずれか：
  - `'unsupportedFormat'`: 画像がPNG、JPEG、WebP以外の場合
  - `'writeFailed'`: 画像を書き戻せない場合（`message` に理由）

### `stringify(input: ParseResult | VideoParseResult | EmbedMetadata | GenerationMetadata): string`

メタデータを読みやすい文字列に変換します。

**パラメータ:**

- `input` - 以下のいずれか：
  - `parse()` の `ParseResult` または `parseVideo()` の `VideoParseResult` — ステータスに応じて最適な表現を選択
  - `EmbedMetadata` または `GenerationMetadata` — そのまま A1111 テキストにフォーマット

**戻り値:**

- `ParseResult` / `VideoParseResult` の場合:
  - `success` → A1111 形式のテキスト。A1111 テキストを自ら書き出すツール（sd-webui、Forge 系、reForge、SD.Next など）では、ツールが書いた元のテキストをそのまま返すため、ライブラリが扱わないキーも残ります。それ以外のツールではメタデータから LoRA を含めてテキストを再構築します
  - `vendor` → `<ベンダー> <サービス>`（例：`OpenAI GPT Image`）。ベンダー不明の場合はサービス名のみ
  - `unrecognized` → 生のメタデータをプレーンテキストで
  - `empty` / `invalid` → 空文字列
- `EmbedMetadata` / `GenerationMetadata` の場合: A1111 形式のテキスト

**ユースケース:**

- 画像ビューアやギャラリーでの生成パラメータ表示
- メタデータをクリップボードに読みやすいテキストとしてコピー
- パース結果のログ出力やデバッグ
- `EmbedMetadata` の事前プレビュー（埋め込み前の確認用）

### `originLabel(input: ParseResult | VideoParseResult | GenerationMetadata | VendorInfo): string`

ファイルを生成したものの表示名を、1回の呼び出しで返します。`success` の結果ならソフトウェア名（`softwareLabels` と同じ）、`vendor` の結果ならベンダーとそのサービス名（`vendorLabels` と `productLabel()` を連結したもの。ベンダーが不明な場合はサービス名のみ）です。その他のステータスでは空文字列を返します。メタデータやベンダー宣言を単体で渡すこともできます。

```typescript
import { originLabel, parse } from '@enslo/sd-metadata';

const result = await parse(imageData);
console.log(originLabel(result));
// => "NovelAI", "ComfyUI", "OpenAI GPT Image", "xAI Grok Imagine", ... 表示するものがなければ ""
```

### `softwareLabels: Record<GenerationSoftware, string>`

`GenerationSoftware` の識別子から表示用の名前への読み取り専用マッピング。

```typescript
import { softwareLabels } from '@enslo/sd-metadata';

const result = await parse(imageData);
if (result.status === 'success') {
  console.log(softwareLabels[result.metadata.software]);
  // => "NovelAI", "ComfyUI", "Stable Diffusion WebUI", etc.
}
```

### `vendorLabels: Record<Vendor, string>`

`Vendor` の識別子から企業名への読み取り専用マッピング。

```typescript
import { vendorLabels } from '@enslo/sd-metadata';

const result = await parse(imageData);
if (result.status === 'vendor') {
  console.log(vendorLabels[result.info.vendor]);
  // => "OpenAI", "Google", "xAI", "Meta", "Kuaishou", "ByteDance", "Tencent", "Unknown"
}
```

### `productLabel(info: VendorInfo): string`

ベンダーの画像・動画を作ったAIサービスの表示名を返します。既知の宣言値（`ChatGPT`、`gpt-image`、`Grok Imagine` など）はそのサービス名に対応付けられ、プロダクトのない宣言はメディアごとのベンダーの主要サービス（画像：GPT Image、Gemini、Grok Imagine、Muse。動画：Sora、Veo、Grok Imagine、Muse）にフォールバックします。未知のプロダクト値は書かれたまま返します。

```typescript
import { productLabel, vendorLabels } from '@enslo/sd-metadata';

const result = await parse(imageData);
if (result.status === 'vendor') {
  console.log(`${vendorLabels[result.info.vendor]} ${productLabel(result.info)}`);
  // => "OpenAI GPT Image", "Google Gemini", "xAI Grok Imagine", "Meta Muse"
}
```

## 型リファレンス

このセクションでは主要な型の概要を説明します。完全な型定義については[型ドキュメント](./docs/types.ja.md)を参照してください。

### `ParseResult`

`parse()`（および非推奨の `read()`）関数の結果。`status` フィールドで分岐するユニオン型です。`stealth` は結果がピクセルLSB（Stealth PNGInfo）から復元された場合に `parse()` が `true` を設定します。

```typescript
type ParseResult =
  | { status: 'success'; metadata: GenerationMetadata; raw: RawMetadata; stealth?: boolean }
  | { status: 'vendor'; info: VendorInfo }
  | { status: 'unrecognized'; raw: RawMetadata; stealth?: boolean }
  | { status: 'empty' }
  | { status: 'invalid'; message?: string };
```

### `VideoParseResult`

`parseVideo()` の結果。ステータスは `ParseResult` と同じです。`raw` はチャンクやセグメントの代わりに、コンテナのフォーマットとファイルのテキストタグを持ちます。

```typescript
type VideoParseResult =
  | { status: 'success'; metadata: GenerationMetadata; raw: VideoRawMetadata }
  | { status: 'vendor'; info: VendorInfo }
  | { status: 'unrecognized'; raw: VideoRawMetadata }
  | { status: 'empty' }
  | { status: 'invalid'; message?: string };
```

### `GenerationMetadata`

`parse()` と `parseVideo()` が返す統一されたメタデータ構造。`software` フィールドで判別される3つのメタデータ型のユニオン型です：

```typescript
type GenerationMetadata =
  | NovelAIMetadata   // 'novelai' — V4キャラクター配置フィールドを追加
  | ComfyUIMetadata   // 'comfyui' | 'tensorart' | 'stability-matrix' | 'swarmui' — ワークフローグラフ（nodes）を追加
  | StandardMetadata; // 'sd-webui', 'forge', 'invokeai', 'dezgo', ... — 基本フィールドのみ
```

全バリアントが `BaseMetadata` のフィールド — `prompt`、`negativePrompt`、`width`、`height`、オプションの `model` / `sampling` / `hires` / `upscale` 設定、および `loras` リスト — を共有します。ツール固有のフィールドには `software` ディスクリミネータで絞り込んでアクセスします：

```typescript
if (result.status === 'success') {
  const metadata = result.metadata;
  console.log('Prompt:', metadata.prompt);
  console.log('Model:', metadata.model?.name);
  console.log('Seed:', metadata.sampling?.seed); // 文字列

  if (metadata.software === 'novelai') {
    // TypeScriptはこれがNovelAIMetadataであることを認識
    console.log('Character prompts:', metadata.characterPrompts);
  }
}
```

`BaseMetadata`、`EmbedMetadata`、`RawMetadata`、`VendorInfo`、`LoraSettings`、`GenerationSoftware`、各設定型を含む全エクスポート型の完全な定義については、[型ドキュメント](./docs/types.ja.md)を参照してください。

## 開発

開発のセットアップとガイドラインについては、[コントリビューションガイド](https://github.com/enslo/sd-metadata/blob/main/CONTRIBUTING.md)を参照してください。

## ライセンス

MIT
