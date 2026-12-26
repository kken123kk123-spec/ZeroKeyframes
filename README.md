<div align="center">

# ZeroKeyframes

**0 Keyframes · 0 After Effects · One Agent Skill · Any AI → 4K 60fps Motion Cinema with Synced Audio**

An open-source **Agent Skill + zero-dependency deterministic 4K rendering & procedural audio engine** that turns **Claude Code, Codex, DeepSeek, Cursor, Gemini, Antigravity, or plain web chats** into a studio-grade motion director.

**English** · [简体中文](README.zh-CN.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-black.svg)](LICENSE)
[![Node.js >= 22](https://img.shields.io/badge/Node.js-%3E%3D22-339933.svg)](package.json)
[![Zero npm dependencies](https://img.shields.io/badge/Core_Engine-0_npm_deps-FF4D1C.svg)](engine/)
[![Tests: 43/43 passing](https://img.shields.io/badge/Tests-43%2F43_passing-2563EB.svg)](test/)

</div>

---

## Real 4K 60fps Films Built with ZeroKeyframes (No Claude Required)

Every clip below was rendered **100% from deterministic code** with **0 After Effects** and **real synced audio**—verified across **Claude, Codex, and DeepSeek**:

<table>
  <tr>
    <td align="center" width="33%" valign="top">
      <img src="assets/demos/hero-flagship.webp" width="100%" alt="Claude Opus 5.6 54s 4K 60fps Flagship Launch Film"><br>
      <strong>Flagship 54s Launch Film</strong><br>
      <sub><code>Claude Code (Opus 5.6)</code> · 4K 60fps</sub><br>
      <sub>Refractive 3D glass, sunset keycap ocean, all 8 styles &amp; 444-cue procedural score</sub>
    </td>
    <td align="center" width="33%" valign="top">
      <img src="assets/demos/proof-codex.webp" width="100%" alt="Codex No-Claude 4K 60fps Proof"><br>
      <strong>No-Claude Proof · "Soundwave"</strong><br>
      <sub><code>Codex (GPT-6.3 Astra)</code> · 4K 60fps</sub><br>
      <sub>Built with ZERO Claude: custom WebGL2 ferrofluid waves, glass droplet &amp; synced drop</sub>
    </td>
    <td align="center" width="33%" valign="top">
      <img src="assets/demos/proof-deepseek.webp" width="100%" alt="DeepSeek No-Claude Proof"><br>
      <strong>No-Claude Proof · "Walk into Film"</strong><br>
      <sub><code>DeepSeek (V41-Flash)</code> · 4K 60fps</sub><br>
      <sub>Built with a fast, low-cost domestic model using ZeroKeyframes' torn-paper cinema kit</sub>
    </td>
  </tr>
</table>

---

## Why ZeroKeyframes?

Code-rendered motion videos went viral because code gives you **razor-sharp typography, real physics, exact frame determinism, and zero AI video warping**.

The catch: most creators **don't have Claude Code**, and pasting a generic prompt into another AI produces flat slideshows, off-screen text, silent clips, or broken renders.

**ZeroKeyframes bridges the model gap with a 3-layer studio stack:**

1. **Director Brain (`skills/zero-keyframes/`)** — Tell any AI your idea in plain English or Chinese. The skill diagnoses your subject, recommends the **Top 3 matching visual styles**, locks a beat map, enforces physical-world continuity & anti-slop rules, and keeps all essential copy inside platform safe zones.
2. **Opus-Crafted Cinema Kit (`templates/`)** — 8 rebuilt 15-second continuous-take motion templates powered by a shared analytic 3D/glass/paper toolkit (`kit.js`) and clean `config.js` customization. Even lightweight models like DeepSeek produce razor-sharp 4K cinema by composing on real craft primitives.
3. **Zero-Dependency Production Engine (`engine/`)** — Built with **zero npm runtime dependencies**:
   - **Parallel multi-worker 4K 60fps rendering** (`2160×2880`, `2160×3840`, `3840×2160`, H.264 High, BT.709 `yuv420p`)
   - **Lossless surgical `patch`** — fix a 3-second glitch and splice it bit-for-bit into an existing 4K master in minutes instead of re-rendering the whole film
   - **Procedural beat-synced audio engine (`engine/audio.py`)** — 32 micro-SFX + 5 sectioned musical styles driven by `events.json`, mastered to `-14 LUFS` / `<= -1 dBTP` with mobile-speaker punch + clean `sfx-only.wav` stem for lossless `--bgm` swaps
   - **Strict frame-by-frame QA (`engine/qa.mjs`)** — catches non-determinism across dual browsers, single-frame pops, hard cuts, blank frames, flashing, missing CJK/Latin glyphs, and mobile safe-zone violations

---

## 8 Flagship Creator Styles

All 8 demos below were generated directly from `templates/` (`3:4` Xiaohongshu ratio, 0 After Effects, QA-verified across `3:4`, `9:16`, and `16:9`):

<table>
  <tr>
    <td align="center" width="25%" valign="top">
      <a href="templates/01-apple-morph/"><img src="assets/demos/01-apple-morph.webp" width="100%" alt="01 Apple Minimal Morph"></a><br>
      <strong>01 · Apple Minimal Morph</strong><br>
      <sub>App demos, AI tool reviews, liquid-glass openers</sub><br>
      <a href="skills/zero-keyframes/references/styles/01-apple-morph.md">Spec</a> · <a href="templates/01-apple-morph/">Template</a>
    </td>
    <td align="center" width="25%" valign="top">
      <a href="templates/02-street-kinetic/"><img src="assets/demos/02-street-kinetic.webp" width="100%" alt="02 Street Poster Kinetic"></a><br>
      <strong>02 · Street Poster Kinetic</strong><br>
      <sub>Creator hooks, hot takes, zero-footage intros</sub><br>
      <a href="skills/zero-keyframes/references/styles/02-street-kinetic.md">Spec</a> · <a href="templates/02-street-kinetic/">Template</a>
    </td>
    <td align="center" width="25%" valign="top">
      <a href="templates/03-dark-keynote/"><img src="assets/demos/03-dark-keynote.webp" width="100%" alt="03 Dark Tech Keynote"></a><br>
      <strong>03 · Dark Tech Keynote</strong><br>
      <sub>Tech launches, AI benchmarks, dev products</sub><br>
      <a href="skills/zero-keyframes/references/styles/03-dark-keynote.md">Spec</a> · <a href="templates/03-dark-keynote/">Template</a>
    </td>
    <td align="center" width="25%" valign="top">
      <a href="templates/04-editorial-explainer/"><img src="assets/demos/04-editorial-explainer.webp" width="100%" alt="04 Editorial Explainer"></a><br>
      <strong>04 · Editorial Explainer</strong><br>
      <sub>Knowledge explainers, tutorials, step-by-step</sub><br>
      <a href="skills/zero-keyframes/references/styles/04-editorial-explainer.md">Spec</a> · <a href="templates/04-editorial-explainer/">Template</a>
    </td>
  </tr>
  <tr>
    <td align="center" width="25%" valign="top">
      <a href="templates/05-product-hero/"><img src="assets/demos/05-product-hero.webp" width="100%" alt="05 Product Hero Gallery"></a><br>
      <strong>05 · Product Hero Gallery</strong><br>
      <sub>E-commerce goods, physical products, photo/food</sub><br>
      <a href="skills/zero-keyframes/references/styles/05-product-hero.md">Spec</a> · <a href="templates/05-product-hero/">Template</a>
    </td>
    <td align="center" width="25%" valign="top">
      <a href="templates/06-data-story/"><img src="assets/demos/06-data-story.webp" width="100%" alt="06 Animated Data Story"></a><br>
      <strong>06 · Animated Data Story</strong><br>
      <sub>Top-N rankings, comparisons, annual recaps</sub><br>
      <a href="skills/zero-keyframes/references/styles/06-data-story.md">Spec</a> · <a href="templates/06-data-story/">Template</a>
    </td>
    <td align="center" width="25%" valign="top">
      <a href="templates/07-handcrafted-zine/"><img src="assets/demos/07-handcrafted-zine.webp" width="100%" alt="07 Handcrafted Zine"></a><br>
      <strong>07 · Handcrafted Zine</strong><br>
      <sub>Vlog chapters, essays, warm storytelling</sub><br>
      <a href="skills/zero-keyframes/references/styles/07-handcrafted-zine.md">Spec</a> · <a href="templates/07-handcrafted-zine/">Template</a>
    </td>
    <td align="center" width="25%" valign="top">
      <a href="templates/08-reel-bento/"><img src="assets/demos/08-reel-bento.webp" width="100%" alt="08 Fast Bento Showreel"></a><br>
      <strong>08 · Fast Bento Showreel</strong><br>
      <sub>Portfolios, multi-feature promos, trailers</sub><br>
      <a href="skills/zero-keyframes/references/styles/08-reel-bento.md">Spec</a> · <a href="templates/08-reel-bento/">Template</a>
    </td>
  </tr>
</table>

---

## 30-Second Quick Start

### Route A — With Any Coding Agent (Claude Code, Codex, Cursor, Antigravity, DeepSeek Harness)

Install as an Agent Skill:

```bash
npx skills add kken123kk123-spec/ZeroKeyframes
```

Or clone directly (zero `npm install` needed):

```bash
git clone https://github.com/kken123kk123-spec/ZeroKeyframes.git
cd ZeroKeyframes && node engine/cli.mjs doctor
```

Then just ask your AI in plain language:

> *"Read `skills/zero-keyframes/SKILL.md` and make a 15-second Xiaohongshu (`xhs-34`) promo for my product. Offer me 3 styles first, inspect the contact sheets, generate synced audio, pass QA, and render 4K."*

### Route B — Plain Web Chat (ChatGPT / DeepSeek / Gemini / Kimi — No Coding Agent Needed!)

1. Initialize a template locally:
   ```bash
   node engine/cli.mjs init my-film --style 07-handcrafted-zine
   ```
2. Copy `my-film/config.js` into any web chat using the prompt in [cross-model-guide.md](skills/zero-keyframes/references/cross-model-guide.md) and paste the returned `config.js` back.
3. Run 4 commands to inspect stills, compose synced sound, verify QA, and export 4K 60fps:
   ```bash
   node engine/cli.mjs stills --input my-film/index.html --platform xhs-34 --out out/my-film
   node engine/cli.mjs audio  --input my-film/index.html --platform xhs-34 --out my-film
   node engine/cli.mjs qa     --input my-film/index.html --platform xhs-34
   node engine/cli.mjs master --input my-film/index.html --platform xhs-34 --bgm my-film/audio.wav --out out/my-film-4k.mp4
   ```

### Surgical Patch & Custom BGM Swap (Zero Re-Render!)

```bash
# Fix only seconds 6.5–8.0 of a finished 4K master (copies every other packet bit-for-bit!)
node engine/cli.mjs patch --input my-film/index.html --video out/my-film-4k.mp4 --from 6.5 --to 8.0 --out out/my-film-4k-v2.mp4

# Swap in your own licensed music under the clean procedural SFX stem (no video re-encode!)
node engine/cli.mjs mux --video out/my-film-4k.mp4 --bgm your-track.mp3 --sfx my-film/sfx-only.wav --out out/my-film-custom-bgm.mp4
```

---

## Which Model Shines Where? (Honest Cross-Model Guide)

| Model | Sweet Spot with ZeroKeyframes |
|---|---|
| **Claude Code (Opus 5.6)** | Bespoke 3D WebGL2 worlds, character choreography, multi-style flagship reels (all 8 styles) |
| **Codex (GPT-6.3 Astra)** | Custom WebGL2 fluid/optical shaders, Dark Keynote (`03`), Apple Morph (`01`), Data Story (`06`) |
| **DeepSeek / Gemini / Kimi / Web Chats** | Customizing our Opus-crafted `kit.js` templates (`07` Zine, `02` Street Kinetic, `04` Editorial, `06` Data Story) → razor-sharp 4K 60fps with zero flat-slide drift |

---

## Built-In Platform Safe Zones & 4K Presets

| Platform | Flag | 4K Master Resolution | Protected Occlusion Bands |
|---|---|---|---|
| **Xiaohongshu 3:4 (Default)** | `--platform xhs-34` | `2160×2880` · 60fps | Top 10% · Bottom 18% · Right 14% |
| **Douyin / TikTok / Reels / Shorts** | `--platform reels-916` | `2160×3840` · 60fps | Top 14% · Bottom 20–22% · Right 16% |
| **YouTube / Bilibili / X Landscape** | `--platform yt-169` | `3840×2160` · 60fps | Clean 6%–12% broadcast margin |

---

## Architecture & Testing

See [engine/README.md](engine/README.md) and [ARCHITECTURE.md](ARCHITECTURE.md) for the complete command reference and architecture:

- `skills/zero-keyframes/SKILL.md` — Model-agnostic film director skill + `cinema-craft.md`, `style-router.md`, `audio-sync.md`, `anti-slop.md`, `cross-model-guide.md`, and 8 style specs
- `templates/01-apple-morph/` … `08-reel-bento/` — 8 continuous-take cinema templates (`config.js` + `scene.js` + shared 41 KB `kit.js` + `events.json`)
- `engine/` — Zero-dependency Chromium CDP driver, parallel segmented 4K renderer, lossless `patch`, `--bgm` `mux`, procedural `audio.py`, and full-frame motion/safe-zone/audio QA

Run the full automated suite (43 tests + repo integrity check):

```bash
npm test && npm run verify
```

## License

[MIT](LICENSE)
