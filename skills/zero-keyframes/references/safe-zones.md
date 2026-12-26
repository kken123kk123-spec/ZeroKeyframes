# Shapes and safe zones

Every app lays its own buttons and captions over your film. The safe box is what stays visible.

| Post on | `--platform` | Shape | Preview | Master | Covered: top / bottom / left / right |
|---|---|---|---|---|---|
| Xiaohongshu feed | `xhs-34` | 3:4 | 1080 × 1440 | 2160 × 2880 | 10 / 18 / 6 / 14% |
| Xiaohongshu full screen | `xhs-916` | 9:16 | 1080 × 1920 | 2160 × 3840 | 12 / 22 / 6 / 16% |
| Douyin, TikTok | `douyin` | 9:16 | 1080 × 1920 | 2160 × 3840 | 12 / 22 / 6 / 16% |
| Reels, Shorts | `reels-916` | 9:16 | 1080 × 1920 | 2160 × 3840 | 14 / 20 / 6 / 14% |
| YouTube, Bilibili | `yt-169` | 16:9 | 1920 × 1080 | 3840 × 2160 | 6 / 12 / 6 / 6% |
| X, wide | `x-169` | 16:9 | 1920 × 1080 | 3840 × 2160 | 6 / 10 / 6 / 6% |
| X, LinkedIn, square | `x-square` | 1:1 | 1080 × 1080 | 1440 × 1440 | 6 / 10 / 6 / 6% |

`--platform` sets the shape too. Use it in every command, so layout, guides and checks agree.

## Rules

- **Words inside, picture to the edge.** Every readable word stays in the box on every frame, including while it enters and leaves. Colour, light and objects may run off the frame.
- **Lay out from the box.** `kit.js` gives you `SAFE.l`, `SAFE.t`, `SAFE.r`, `SAFE.b`, `SAFE.cx`, `SAFE.w`, `SAFE.h` and the size unit `U`.
- **Recompose for landscape.** When `WIDE` is true, put words left and picture right.
- **Move the ground, not the words.** For wipes and page turns, reveal text that is already in its final place. Sliding text crosses the edge.
- **Leave slack for motion.** A headline that fills the box exactly will leave it when the camera shakes.

## Check

```bash
node engine/cli.mjs stills --input my-film/index.html --platform xhs-34 --out out/my-film
node engine/cli.mjs qa --input my-film/index.html --platform xhs-34
```

`stills` draws 12 frames twice, clean and with the covered areas in red. `qa` measures the text on all frames and prints the word, the time and the position of anything outside.

It can only measure words that are reported. `say()`, `txt()` and `typed()` report by themselves. If you draw letters another way, call `report()`. The option `texture: true` is only for type used as pattern, such as printed tape: never use it on something people should read.
