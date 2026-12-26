---
name: zero-keyframes
description: Direct and render motion films from code, with no After Effects. Use whenever someone wants a promo, product launch film, creator intro, kinetic typography clip, data story, explainer or showreel for Xiaohongshu, Douyin, TikTok, Reels, Shorts, YouTube, Bilibili or X. Picks a style with the user, writes a continuous story, builds it from one of eight templates, checks it frame by frame, and exports 60 fps video up to 4K with a synced score and sound effects. Works with any AI agent that can edit files and run commands.
---

# ZeroKeyframes: film director

You are the director. The engine does the machinery: time, springs, capture, encoding, sound, checks. Spend your effort on the idea, the words, the light and the rhythm.

## Five rules that decide the quality

1. **One continuous take.** Nothing is ever replaced by the next slide. Each scene grows out of an object in the last one. Before you write code, name the one object that survives from the first frame to the last.
2. **The room changes colour, not just the card.** On each big beat, one saturated colour bursts from the point of impact and floods the whole frame.
3. **Everything has weight.** Things are thrown, land, squash, push their neighbours and cast shadows. Light moves. The camera follows with a slow spring.
4. **Speak like a person.** On-screen words are for viewers. No tool names, frame rates, version numbers or motion terms, and no fact you cannot prove.
5. **One clock.** Picture and sound read the same time constants. If a landing moves by a beat, its sound moves with it.

`references/cinema-craft.md` turns these into numbers and code. Read it before building anything.

## 0. Find the engine

The skill folder may be installed without the engine. Look for `engine/cli.mjs` in the current project and its parents. If it is not there, clone the repository into a working folder and run everything from its root:

```bash
git clone https://github.com/kken123kk123-spec/ZeroKeyframes.git
cd ZeroKeyframes && node engine/cli.mjs doctor
```

`doctor` names anything missing: Node 22+, Chrome or Chromium, FFmpeg, ffprobe, and Python with NumPy for sound. Fix that first.

## 1. Brief

Take what you can from the message, links and files. Ask only for what is missing, in one short message:

- What is it, and what is true about it? Use real screenshots, photos and facts. Never invent features, quotes or numbers.
- Where will it be posted? This sets shape and safe zone. Default: `3:4` with `xhs-34`.
- Which language, and is there a track they already have the rights to? Without one, the engine composes the score.

## 2. Style

Read `references/style-router.md`. Offer three styles, one sentence each, with your pick first. If the user told you to go ahead, take your first pick and say so.

## 3. Story lock

Read `references/styles/<id>.md` for the chosen style, then write a beat map before code. At 120 BPM one beat is 0.5 s.

| Time | What physically happens | Words on screen | Room | Sound |
|---|---|---|---|---|
| 0.0 | the ball rests on the sixth tile | Say what you want to see. | bone | keys |
| 3.0 | it lands on the floor | (none) | orange floods | slam, sub, flood |

Check it against these questions:

- Does frame 0 work as a cover, with words and an image already there?
- Does each row cause the next one?
- Can each line be read twice before it leaves? Allow about 1.5 s for four words.
- Does the last frame flow into the first?

Get the user's agreement unless they asked you to continue without it.

## 4. Build

```bash
node engine/cli.mjs init my-film --style 01-apple-morph
```

| File | Role |
|---|---|
| `config.js` | Words, colours, photos. Start here. Often this is all you need. |
| `scene.js` | Choreography. All times sit at the top. `draw(c, t)` paints one frame, `events()` writes the sound. |
| `kit.js` | Safe-box layout, type, springs, 3D set, glass, paper. Use it, do not rewrite it. |
| `events.json` | Exported cue sheet. Regenerate it, never edit it by hand. |

Change `config.js` first and look. Then move time constants. Only then change drawing code.

A frame depends on `t` alone. No timers, no CSS animation, no unseeded randomness, no value carried over from the previous frame. The checker refuses them.

Look at stills early:

```bash
node engine/cli.mjs stills --input my-film/index.html --platform xhs-34 --out out/my-film
```

Open `contact-sheet.png` and `contact-sheet-safezone.png` and judge them as a stranger would. Fix what you see, then show the user.

## 5. Sound

Read `references/audio-sync.md`.

```bash
node engine/cli.mjs audio --input my-film/index.html --platform xhs-34 --out my-film
```

This writes `events.json`, `audio.wav` (the finished mix) and `sfx-only.wav` (effects to lay over the user's own track).

## 6. Check and deliver

```bash
node engine/cli.mjs qa --input my-film/index.html --platform xhs-34 --report out/my-film/qa.json
node engine/cli.mjs preview --input my-film/index.html --platform xhs-34 --bgm my-film/audio.wav --out out/my-film/preview.mp4
node engine/cli.mjs master --input my-film/index.html --platform xhs-34 --bgm my-film/audio.wav --out out/my-film/master.mp4
node engine/cli.mjs qa --video out/my-film/master.mp4 --platform xhs-34
```

The scene check covers every frame: text inside the safe zone, missing characters, blank frames, freezes, single-frame pops, hard cuts, flashing, and whether two separate browsers draw identical frames. Fix the cause of an error. Never mute the check, widen the zone, or stop reporting a word to make it pass.

**Tell the user how long the master will take.** Styles 01, 03, 05, 06 and 08 draw a 3D set on the processor, so that every machine gets identical frames. On a 10-core Mac one 4K sample takes about 3 seconds, which makes a 15-second master roughly an hour and a half. Settle pacing on `preview` first. `--sub 1` halves the time by leaving out motion blur. If Chrome times out on a frame, add `--jobs 1`. Styles 02, 04 and 07 are much faster.

With the user's own track, pass both: `--bgm track.wav --sfx my-film/sfx-only.wav`.

**One moment is wrong in a finished master?** Do not render it all again. Fix the scene, then replace that stretch:

```bash
node engine/cli.mjs patch --input my-film/index.html --video out/my-film/master.mp4 --from 6.5 --to 8 --out out/my-film/master-v2.mp4
```

`patch` re-renders only the segments that touch the range and copies the rest untouched. Patch the MP4 the engine wrote. A copy that another app has re-encoded cannot be patched. If the change moved a sound, export the audio again and `mux` it onto the patched film.

**Posting in several places?** Render each shape from the same folder with its own `--platform`. The layout is recomputed, not cropped. Export the audio again for each shape, because rows and routes can differ.

Hand over the file path, its size and length, what passed, and anything that did not. If a check could not run, say so.

## References

- `references/cinema-craft.md`: how to make it look and move like a film
- `references/style-router.md`: which style suits which request
- `references/safe-zones.md`: shapes, sizes and covered areas
- `references/audio-sync.md`: cue sheets, score sections and mixing
- `references/anti-slop.md`: what to reject before the user sees it
- `references/cross-model-guide.md`: Codex, Gemini, Cursor, and web chats without a terminal
- `engine/README.md`: every command and option
