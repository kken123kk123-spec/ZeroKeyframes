# Rendering and delivery

Use Node.js 22+, Chrome or Chromium, and a full FFmpeg installation with ffprobe, libx264, PNG, loudnorm and alimiter. Procedural audio also needs Python 3.9+ and NumPy 1.20+. No npm installation is needed. Run commands from the repository root, or use the installed `zerokeyframes` executable in place of `node engine/cli.mjs`.

```sh
node engine/cli.mjs doctor
node engine/cli.mjs list-styles
node engine/cli.mjs init my-film --style 01-apple-morph
node engine/cli.mjs stills --input my-film/index.html --platform yt-169 --out out
node engine/cli.mjs qa --dir out/stills_clean
node engine/cli.mjs audio --events my-film/events.json --out out
node engine/cli.mjs preview --input my-film/index.html --platform yt-169 --bgm out/audio.wav --out out/review.mp4
node engine/cli.mjs master --input my-film/index.html --aspect 16:9 --platform yt-169 --jobs 2 --ss 1.25 --sub 2 --out out/picture.mp4
node engine/cli.mjs mux --video out/picture.mp4 --bgm out/audio.wav --out out/film.mp4
node engine/cli.mjs qa --input my-film/index.html --video out/film.mp4 --fps 60 --width 3840 --height 2160 --report out/qa.json
```

Edit `my-film/config.js` and the starter `events.json` before rendering. The starter sheet supplies four score sections and leaves effects empty for the editor. `init` only writes to a new directory. Stills produce two sets of twelve PNGs and matching clean and safe-zone contact sheets. The render and audit commands emit JSON on stdout. Progress goes to stderr unless `--quiet` is set. A failed check returns exit code 1.

If discovery fails, set `ZEROKEYFRAMES_CHROME`, `FFMPEG_PATH`, `FFPROBE_PATH` or `PYTHON_PATH` to an executable. The driver can use existing Playwright browser caches without Playwright itself. `doctor` reports the chosen paths and checks a live CDP screenshot, encoder and filter availability, ffprobe, Python and NumPy. Its `renderReady` field is separate from the Python check. Use the same Chromium, FFmpeg build and installed fonts across workers and revisions. Serve only trusted local films.

## Picture and timing

| Aspect | Preview at 30 fps | Master at 60 fps | Platform IDs |
| --- | --- | --- | --- |
| 16:9 | 1920×1080 | 3840×2160 | `yt-169`, `x-169`, `youtube` |
| 9:16 | 1080×1920 | 2160×3840 | `reels-916`, `reels`, `xhs-916`, `douyin` |
| 3:4 | 1080×1440 | 2160×2880 | `xhs-34` |
| 1:1 | 1080×1080 | 1440×1440 | `x-square` |

With neither flag the legacy default is 3:4. `--platform` infers the aspect unless `--aspect` is explicit. For UHD choose 16:9 or 9:16. `--duration` overrides `window.ZK.duration`, which defaults to 15 seconds. Set the same duration on a separate cue sheet. Each timeline contains `round(duration × fps)` frames.

The browser loads the film from a loopback server with `render=1`, `aspect`, `platform` and `ss` query parameters. Import shared modules from `/engine/core/index.js`. Provide `window.seek(seconds)` and optionally a `window.ready` promise. Seek must set all visual state from absolute time, including the camera, content of canvases, video frames and seeded randomness. Await asynchronous media inside seek. Stop any review player while rendering.

* `--jobs` controls concurrent isolated browsers and encoders. Auto selects up to three based on memory, CPU and segment count. Start with one or two on a memory-constrained host.
* `--ss` scales the browser backing pixels from 1× to 4× without changing CSS layout. Video is downsampled with Lanczos. Stills keep supersampled dimensions. Canvas and WebGL scenes must supply enough backing resolution for the extra pixels.
* `--sub` or `--subframes` selects 1–16 PNG samples per frame. Master uses two by default. For frame `f` and sample `s`, the time is `(f + 0.5 × s / sub) / fps`. FFmpeg averages each complete half-frame shutter interval independently.
* Masters use H.264 High, CRF 14, yuv420p, limited-range BT.709 and fast start. Previews use CRF 18. Both have closed, independently decodable segments without B frames. This keeps presentation and decoding timestamps equal at edit points.

## Repair a shot

```sh
node engine/cli.mjs patch --video out/film.mp4 --input my-film/index.html --from 4.15 --to 4.6 --out out/fixed.mp4
node engine/cli.mjs qa --input my-film/index.html --video out/fixed.mp4 --report out/fixed-qa.json
```

`--segment` sets the target duration when rendering, rounded to whole frames. The default is two seconds. The example regenerates [4, 6) seconds, includes frame 240 and excludes frame 360 at 60 fps. A request ending on a boundary leaves the next segment untouched. The JSON result includes the effective range and frame count. Set `--jobs` independently for repairs.

Keep the original engine MP4 with its comment metadata. The renderer embeds dimensions, clock, segment size and sampling settings so a patch needs no sidecar or segment cache. A patch checks the retained tail's keyframe and encoder compatibility, then copies unmodified H.264 packets and the entire original audio stream. It writes a separate MP4 and only replaces its destination after verification. The operation still needs disk space and I/O for the output file. A transcoded film or a file stripped of its settings cannot be patched safely. To change a cue, regenerate the sound and run `mux` separately.

## Cue sheets and mastering

```json
{
  "duration": 8,
  "bpm": 120,
  "seed": 20,
  "sections": [
    { "t": 0, "style": "ambient", "root": 110 },
    { "t": 2, "style": "build" },
    { "t": 4, "style": "drop", "drums": true, "gain": 0.9 },
    { "t": 6, "style": "break" }
  ],
  "events": [
    { "t": 0.5, "type": "click", "g": 0.7 },
    { "t": 3.5, "type": "whoosh", "dur": 0.5, "pan": -1, "to": 1 },
    { "t": 4, "type": "sub", "p": 1.1 }
  ]
}
```

`audio --input film.html` calls `window.ZK.events()` and exports `events.json` to the output folder. Return a sheet object or a bare array. A bare array can use `{"t":0,"type":"mark","n":"intro"}` to start a section. For a pre-exported array, supply `--duration` and `--bpm` if the defaults differ. The CLI also accepts `--seed`. All cue times are seconds. Gain and pitch are linear multipliers. Pan ranges from −1 to +1. Sections can use `ambient`, `pulse`, `build`, `drop` or `break`. Each section restarts the beat grid. Run `python3 engine/audio.py --help` for the full voice list.

The generator wraps tails at the loop boundary and writes stereo 48 kHz PCM. `audio.wav` contains the full mix. `sfx-only.wav` contains the effects at matching gain and may be silent. With `"score": false` the effects alone must be dense enough to meet programme loudness. To pair effects with a separate local track, use the stem once.

```sh
node engine/cli.mjs mux --video out/picture.mp4 --bgm music.wav --sfx out/sfx-only.wav --gain 0.55 --audio-codec aac --out out/mobile.mp4
```

Mux loops or trims the music to the picture, plays effects once, uses a 4× oversampled limiter and remeasures the encoded result. It copies video packets without re-encoding. Standalone `mux` defaults to lossless ALAC for the mastered mix. For broader playback compatibility choose AAC at 320 kb/s, the default when attaching audio during preview or master. Normalization changes audio levels. A short external track must already loop cleanly.

## Reading QA results

* `--input` lints local scene code and compares full PNG hashes at up to 12 timestamps on warm and independent cold Chromium instances in different orders. It inspects text bounds and rendered Latin and CJK glyphs across every frame. Preview dimensions and 60 fps are used when no video or overrides are supplied.
* DOM and SVG text are measured via browser ranges. Mark nonessential text with `data-zk-decorative`. A 2D canvas can use intercepted text drawing. For rasterized or WebGL text, expose `window.ZK.ledger` with `on` and `rows`, refresh rows on every seek, and set `ZK.W` and `ZK.H` to the design dimensions. A row has `s`, `x0`, `y0`, `x1`, `y1` and optionally `font`.
* `--video` checks stream fields, frame count, timing and embedded audio when present. Motion is measured on every frame at 96×96 RGB. With both HTML and video, the engine checks scene text at delivery resolution and analyzes motion on the decoded film. Video alone cannot verify source determinism or text layout.
* Motion flags include blank frames, one-second freezes, isolated pops, abrupt cuts and repeated large-area brightness or red changes. These are screening heuristics. Review flagged times, including intentional cuts and fades. Flash screening does not certify photosensitivity safety.
* `--audio` checks the full mix at −14 ± 0.3 LUFS and ≤ −1 dBTP, duration, a loop seam below 0.03 full scale and mono midrange energy above −15 dB relative to stereo. Sub-400 ms loops are repeated for metering. `--stem` or the filename `sfx-only.wav` exempts an isolated stem from programme loudness and mobile balance thresholds.
* `--dir` checks PNG structure, dimensions and excessive duplication. Reviewing both sheets still matters. A passing stills check cannot rule out a one-frame glitch.

Run `npm test` for the live renderer, audio and QA tests and `npm run verify` for repository integrity. Tests use temporary output folders.
