# Sound

Sound is half of the weight. The engine composes a score and performs every effect from one cue sheet, and the sheet comes from the same constants as the picture.

## How it fits together

```js
const T = { send: 2.5, land: 3.0 };                       // the picture reads T
events: () => cues({ duration: 15, bpm: 120, seed: 11,    // the sound reads T too
  sections: [{ t: 0, style: 'ambient', root: 55 }, { t: 3, style: 'pulse', root: 55 }, { t: 7, style: 'build', root: 49 }, { t: 8, style: 'drop', root: 55 }],
}, (add) => {
  add(T.send, 'click', 0.9, { pan: 0.4 });
  add(T.land, 'slam', 1); add(T.land, 'sub', 0.9); add(T.land, 'flood', 0.7, { dur: 1.1 });
})
```

```bash
node engine/cli.mjs audio --input my-film/index.html --platform xhs-34 --out my-film
node engine/cli.mjs qa --audio my-film/audio.wav
```

`audio.wav` is the finished mix. `sfx-only.wav` holds effects alone. Every template ships an `events.json` for `xhs-34`. After changing words, times or shape, export again.

## Score sections

| Style | Feels like | Use it for |
|---|---|---|
| `ambient` | air, no drums | opening, night, last seconds before the loop |
| `pulse` | light steady beat | explaining, steps, dialogue |
| `build` | rising tension | the bar or two before the reveal |
| `drop` | full drums | the reveal, once or twice per film |
| `break` | drums out | a held breath before the last line |

Give a section a new `root` (25 to 440 Hz) to change the harmony. A step down for the build and back up for the drop works well: 55, 49, 55. Put each section on the frame where the room changes colour.

## Effects

| Family | Types |
|---|---|
| Fingers and small parts | `key` `type` `space` `enter` `cap` `click` `tick` `tap` `latch` `flap` |
| Impacts | `sub` `thud` `kick` `slam` `stamp` `hit` `land` |
| Movement, set `dur` | `whoosh` `riser` `liquid` `fill` `trace` `slide` `flood` `pen` `marker` `rip` `paper` |
| Tuned | `pop` `glass` `coil` `ripple` |

Each cue takes `t`, `type`, level `g` (0.3 quiet, 1 full), pitch `p` (1 is normal), `pan` and `to` from −1 to 1, and `dur` for movements.

## Mixing rules

- **Big hits are chords.** Layer a low `sub`, a middle `thud`, `cap` or `stamp`, and something bright such as `glass`.
- **Phones have no bass.** Every important hit needs a middle layer. QA measures this and rejects a mix that disappears on a phone speaker.
- **Save the loudest for two or three moments.** If everything slams, nothing does.
- **Movement starts early and ends on the hit.** A `whoosh` of 0.5 s begins 0.5 s before the landing.
- **Follow the picture.** Pan from the object's side of the frame. Raise the pitch with height or count.
- **Vary repeats.** Shift pitch by ±8% and level by ±20% across keystrokes.
- **Leave quiet.** A beat of near silence before the reveal is worth more than another riser.

## Using someone's own track

Ask for a file they may use, cut to the film's length, with its downbeat at 0. Match `bpm` to it.

```bash
node engine/cli.mjs master --input my-film/index.html --platform xhs-34 --bgm track.wav --sfx my-film/sfx-only.wav --out out/film.mp4
```

To add sound to a finished film: `mux --video film.mp4 --bgm track.wav --sfx sfx-only.wav --out film-sound.mp4`. The picture is copied, not encoded again. The mix is brought to −14 LUFS with peaks at or below −1 dBTP.

Many apps attach trending sounds when posting. For those, also deliver a silent master.
