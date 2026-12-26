# ZeroKeyframes — Master Architecture Blueprint

> **Mission:** Enable any content creator—using **any** AI coding agent (Claude Code, Codex, Cursor, Antigravity, Windsurf, OpenCode) and **any** frontier or mid-tier LLM (Claude, GPT/Astra, Gemini, DeepSeek, Qwen)—to generate studio-grade 4K 60fps code-rendered motion graphics with **zero After Effects and zero manual keyframes**.

---

## 1. Core Design Philosophy (Why It Works Across Models)

Most prompt collections fail on non-Opus models because asking an LLM to write 1,000+ lines of closed-form spring physics, chromatic liquid-glass SVG filters, CJK font loading, headless browser frame piping, and FFmpeg `tmix` from scratch leads to broken scripts or generic slideshows.

**ZeroKeyframes solves this with a 2-layer architecture:**

1. **The Brain (`skills/zero-keyframes/`)** — Standardized Agent Skill (`SKILL.md` + style router + 8 original style specs + platform safe zones + anti-slop guardrails). Handles requirement intake, automatic style recommendation, beat-grid storyboarding, and visual QA review.
2. **The Muscle (`engine/`)** — Pre-tested, MIT-licensed deterministic motion engine & CLI renderer. The AI only writes concise, high-level scene composition code using proven primitives (`spring`, `morph`, `kineticText`, `cursor`, `liquidGlass`, `chart`, `safeZone`) while the engine handles timing, physics, fonts, CDP/Playwright capture, QA linting, and 4K FFmpeg encoding.

---

## 2. Repository Structure

```text
ZeroKeyframes/
├── README.md                          # English primary showcase (GIF gallery, 30s quickstart, cross-model benchmarks)
├── README.zh-CN.md                    # Chinese showcase tailored for Xiaohongshu / Bilibili / Douyin creators
├── LICENSE                            # MIT
├── package.json                       # CLI scripts + zero-friction setup
├── ARCHITECTURE.md                    # This master blueprint
├── CODEX_TASKS.md                     # Step-by-step build tickets for Codex execution
│
├── skills/
│   └── zero-keyframes/
│       ├── SKILL.md                   # Entry point (compatible with `npx skills add` & all major agents)
│       └── references/
│           ├── style-router.md        # Automatic requirement-to-style recommendation matrix
│           ├── safe-zones.md          # Exact safe-zone specs (XHS 3:4, XHS 9:16, Douyin/Reels 9:16, X 1:1, YT/Bili 16:9)
│           ├── anti-slop.md           # Hard visual guardrails & banned AI cliches
│           ├── audio-sync.md          # 120 BPM beat-grid alignment, Mixkit/Pixabay sourcing, -14 LUFS loudnorm
│           └── styles/
│               ├── 01-apple-morph.md
│               ├── 02-street-kinetic.md
│               ├── 03-dark-keynote.md
│               ├── 04-editorial-explainer.md
│               ├── 05-product-hero.md
│               ├── 06-data-story.md
│               ├── 07-handcrafted-zine.md
│               └── 08-reel-bento.md
│
├── engine/
│   ├── core/
│   │   ├── clock.js                   # Deterministic `seek(t)` contract, BPM/beat/bar helpers, seeded PRNG
│   │   ├── springs.js                 # Analytical closed-form damped spring & multi-target spring summation
│   │   ├── camera.js                  # Orthographic smooth zoom/pan rig (no will-change blur)
│   │   ├── fonts.js                   # Reliable Latin + CJK font loader (local macOS SFNS/PingFang + Noto Sans SC fallback)
│   │   ├── safezone.js                # `?safezone=1` overlay component for XHS / Douyin / Reels / X / YouTube
│   │   └── primitives.js              # Masked kinetic text, morph box, liquid glass lens, cursor, bezier chart, print-offset flash
│   ├── render.mjs                     # Unified renderer (Playwright OR zero-npm native Chrome CDP fallback + FFmpeg auto-discovery)
│   ├── qa.mjs                         # Automated QA (12-frame contact sheet, frame-diff spike check, blank/clip detection)
│   └── cli.mjs                        # `npx zerokeyframes init|stills|preview|master|qa`
│
├── templates/                         # 8 runnable minimal starter scenes (1 per flagship style)
│   ├── 01-apple-morph/
│   ├── 02-street-kinetic/
│   ├── 03-dark-keynote/
│   ├── 04-editorial-explainer/
│   ├── 05-product-hero/
│   ├── 06-data-story/
│   ├── 07-handcrafted-zine/
│   └── 08-reel-bento/
│
└── assets/
    └── demos/                         # Compressed WebP/GIF previews for README showcase matrix
```

---

## 3. The 8 Flagship Creator Styles (Original & Purpose-Built)

| # | Style ID | Visual Signature | Best Creator Use Cases | Key Engine Primitives |
|---|---|---|---|---|
| 1 | `01-apple-morph` | Warm off-white / obsidian, one continuous morphing shape, chromatic liquid glass, real cursor clicks/drags | App/AI tool reviews, software demos, luxury brand openers | `morphBox`, `liquidGlass`, `cursorPath`, `multiSpring` |
| 2 | `02-street-kinetic` | Pitch black + acid lime / vermilion, ultra-bold kinetic type, mask wipes, 3px print-offset impact frames | Hot takes, creator hooks, opinion reels, zero-footage intros | `kineticText`, `glyphScramble`, `maskWipe`, `printOffset` |
| 3 | `03-dark-keynote` | Studio dark mode, 2.5D tilted cards, glowing accent curves, crisp mono labels & terminal typing | Tech/AI launches, hardware/gadget showcases, dev tools | `tiltCard`, `terminalType`, `bezierCurve`, `counterTick` |
| 4 | `04-editorial-explainer` | Paper-white Swiss grid, highlighter strokes, numbered step nodes connecting via curved arrows (Vox-inspired) | Knowledge explainers, tutorials, business teardowns, recipes | `paperGrid`, `stepGraph`, `markerHighlight`, `calloutPin` |
| 5 | `05-product-hero` | Gallery whitespace, real product photos / vertical clips in 3D carousels, crisp zoom callouts | E-commerce products, physical goods, photography & food vlogs | `mediaFrame`, `carousel3D`, `tagReveal`, `splitCompare` |
| 6 | `06-data-story` | High-contrast animated racing bars, multi-series curves, side-by-side comparison cards, source footnotes | Benchmarks, top-N rankings, annual recaps, industry reports | `racingBars`, `sparkline`, `statCard`, `compareSplit` |
| 7 | `07-handcrafted-zine` | Paper grain texture, SVG stroke-dashoffset handwriting, cutout sticker pops, warm muted palette | Personal vlogs, book notes, storytelling, lifestyle chapters | `paperTexture`, `handwritingStroke`, `cutoutSticker` |
| 8 | `08-reel-bento` | Fast-paced 2x2 / 3x3 origami bento unfolding, beat-synced camera punch-ins over live mini-scenes | Portfolio showreels, multi-feature promos, channel trailers | `bentoGrid`, `cameraPunch`, `liveTile`, `loopTransition` |

---

## 4. Skill Interactive State Machine (`SKILL.md` Workflow)

When a user triggers ZeroKeyframes in **any** AI agent (e.g., *"Help me make a promo video for my Xiaohongshu account"*):

1. **Phase 1 — Intake & Diagnosis (Max 4 short questions, infer defaults first)**
   - What are we showcasing? (URL, local folder, product photos/clips, or plain idea)
   - Target platform & aspect ratio? (`Xiaohongshu 3:4` default for CN creators, `Douyin/Reels/Shorts 9:16`, `X/IG 1:1`, `Bilibili/YouTube 16:9`)
   - Target duration & language? (`15s` / `30s` / `60s`; `EN` / `ZH` / `Bilingual`)
   - Audio preference? (Local royalty-free track path OR silent + timestamped `sfx-cues.md`)

2. **Phase 2 — Automatic Style Recommendation (The Core Magic)**
   - Consult `references/style-router.md` based on the creator's topic, available assets (no UI/footage? recommend `02-street-kinetic` or `04-editorial-explainer`; has app/website? recommend `01-apple-morph` or `03-dark-keynote`; has product clips? recommend `05-product-hero` or `08-reel-bento`).
   - Present **Top 3 matched styles** with 1-sentence visual previews, palette suggestions, and why each fits. Let the user pick 1 (or mix 2).

3. **Phase 3 — Beat Map & Copy Lock (Before Writing Animation Code)**
   - Output a clean timestamped beat map (120 BPM default) + exact on-screen copy list.
   - Enforce `anti-slop.md` (zero invented claims/numbers, max words per beat for mobile legibility, seamless loop option).
   - Wait for user confirmation.

4. **Phase 4 — Build & Preflight Contact Sheet (`stills` + `qa`)**
   - Scaffold scene using `engine/core/*` primitives so timing is 100% pure `window.seek(t)`.
   - Run `render.mjs --mode stills` → outputs `contact-sheet.png` + `contact-sheet-safezone.png`.
   - Run `qa.mjs` → flags font fallback, text clipping, overlap, or luminance pops.
   - Present contact sheet to user for visual sign-off.

5. **Phase 5 — Fast Preview → 4K 60fps Master**
   - Render `preview` (`1080p @ 30fps`) → user confirms pacing.
   - Render `master` (`4K @ 60fps`, 2–4 subframes `tmix` motion blur, `H.264 High / CRF 14 / yuv420p / +faststart`, optional `-14 LUFS` audio mux).

---

## 5. Engineering Standards (Lessons Verified on macOS)

- **Zero-npm resilience:** `engine/render.mjs` supports Playwright when installed **and** automatically falls back to direct local Chromium CDP pipe (`~/Library/Caches/ms-playwright`, `/Applications/Google Chrome.app`, etc.) with single-process sandbox fallback when needed.
- **FFmpeg auto-discovery:** Checks `PATH`, `~/.local/bin/ffmpeg`, `/opt/homebrew/bin/ffmpeg`, `/usr/local/bin/ffmpeg`, and Playwright's bundled `ffmpeg` cache.
- **Font guarantee:** Never rely on `-apple-system` alone in headless Chromium (falls back to serif on macOS). Auto-resolve system SF / PingFang / Noto Sans SC or local WOFF2/TTF files and gate on `await document.fonts.ready`.
- **Safe-zone baked in:** Every template supports `?safezone=1&platform=xhs-34|xhs-916|douyin|reels|x`.
- **Originality & Attribution:** 100% original code, templates, and style specs authored under MIT license, with an explicit `Credits & Inspirations` section in `README.md` thanking the X motion-design community pioneers.
