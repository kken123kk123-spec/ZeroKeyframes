# Cinema craft

Rules taken from the ZeroKeyframes launch film and tested again in all eight templates. They hold for any model and any style. Names in `code` come from the `kit.js` inside every template.

## 1. Tell it with one object

A slide show swaps pictures. A film lets one thing cause the next.

- **Choose a carrier.** The templates use one ball in eight materials: lacquer, halftone, ember, ink, product, data marker, paper sun, player piece. Yours can be a cup, a cursor, a letter or the product itself.
- **Link every scene with a physical verb.** Falls into, rolls onto, folds out of, is pushed by, melts into. If the only link you can write is "then we see", redesign it.
- **Transform, never replace.** The prompt bar becomes the dimmer, the dimmer becomes the card, the card becomes the button.
- **End where you began.** The last second returns the carrier, the camera and the colour to their first-frame state.

| Slide thinking | Film thinking |
|---|---|
| Card 2 fades in | The ball lands and the plate under it grows into a tower |
| New background colour | Colour bursts from the landing point and passes the horizon |
| Three bullet points | One pen line draws the three ideas as it travels |
| Logo on white at the end | The pieces hop back to where the film started |

## 2. Flood the room

Give a 15-second film three to five full-frame colours, each owned by one idea. `paint(t, room, washes)` does this in 3D:

```js
const washes = [{ at: 3, x: 0, z: 2.1, c: '#FF4D1C' }, { at: 7, x: 2.2, z: 2.4, c: '#1B2BD6' }, { at: 12.5, x: 0, z: 2.7, c: room }];
studio(c, { cam, blocks, ball, ...paint(t, room, washes) });
```

- The flood starts at the landing, on the beat. It takes about 1.3 s and must pass the horizon, or a ring of the old colour stays behind.
- Words leave before the wave reaches them. The next words arrive once their ground has changed.
- Pick text colour with `inkOn(colour)`. Any brand colour then stays readable.
- In flat styles the same idea is a sheet of paper pulled across, a sun that grows into the sky, or a poster pasted over the last.
- Neighbouring floods should differ in hue and in brightness.

## 3. Build depth, light and material

- **3D set:** `studio()` draws up to 14 rounded blocks and one ball, with soft shadows, contact shading, studio reflections, coloured floor and haze. Print live pictures on block tops with `tops`.
- **Lamp:** give the ball `glow` and it lights everything near it. In a dark scene, let it be the only lamp.
- **Glass:** `glass()` bends what is behind it. Glass over an empty wall is a grey box, so put something colourful there. Use a `tint` near 0.5 under text and near 0.2 without.
- **Paper:** `cut()` gives a pale core edge, a contact shadow and fibre. `torn()` gives a ragged edge. Stack at least four layers and let near ones move more.
- **Print:** offset a second ink plate by a few pixels, shade with halftone dots, and pull letters wider with `fitWord()`, which uses the font's own width axis.
- **Shadows touch.** An object needs a tight dark contact shadow and a wide soft one. Without the first it floats.

## 4. Move with weight

| Use | Spring | Where |
|---|---|---|
| Interface shapes | `SP.apple` | morphs, slides, camera to a new subject |
| Words | `SP.snappy` | word by word, 0.03 to 0.05 s apart |
| Landings, toys | `SPX.bounce` | stacking, popping, paper |
| Fast hits | `SPX.whip` | button presses, lamp flares |
| Camera | `SPX.glide`, `SPX.slow` | anything the viewer should feel, not notice |

- `move(t, start, [time, value, spring], …)` carries one value through many poses without a jump.
- **Prepare, act, react.** Lift or squash before a jump. Start the hit 0.05 s early so it is complete on the beat. Let neighbours answer 0.05 to 0.1 s later, by distance.
- **Throws are arcs.** Use a parabola, `4 * h * p * (1 - p)`, with squash at each end. Never ease a falling object into the floor.
- **Shake is small and short.** `ring()` at 4 to 7 px, gone in a third of a second.
- **Hold with life.** While words are being read, let one quiet thing move: breathing, drifting, turning. Never freeze for a full second.
- **Hands on twelves.** For handmade looks, step the wobble at 12 fps with `onTwelves(t)` and keep the camera at full rate. Keep steps tiny.
- **Nothing large vanishes in one frame.** A flat face that sinks through the floor disappears all at once. Shrink, turn or cover it first.
- **Grain holds still.** Lay one paper or print texture over the finished picture and leave it there. Texture that crawls with every object reads as video noise and makes files heavy.
- **Impulses need an attack.** Multiply a decay by `Math.min(1, (t - at) * 14)`. An instant offset shows as a one-frame pop.

## 5. Set type like a poster

- One thought per scene, two to six words, weight 800, tracking about −0.035.
- `say(c, text, box, t, options)` finds the largest size that fits, wraps any language, brings words in one by one and reports them to the checker.
- A headline takes a third of the safe width at least. Read the contact sheet at thumbnail size: if you cannot read it, neither can the feed.
- Keep moving objects off the words being read. If something passes behind them, move it, sink it or let the words leave first.
- Numbers stand still while they count, close to what they measure.

## 6. Compose from the safe box

Never place anything by frame percentages. Start from `SAFE`, the area no app covers, and scale by `U`.

- Portrait: words at the top of the safe box, picture in the middle, action near the bottom.
- Landscape (`WIDE`): words left, picture right. Recompose, do not crop.
- Pictures, floods and texture run to the edges of the frame. Every readable word stays inside, including while it moves.
- On `xhs-34` the visual centre is `SAFE.cx`, 46% of the width, because icons cover the right.

## 7. Be honest

- Real product, real photos, real numbers. Label a sample as a sample.
- Bars start at zero and stay in proportion. Name the source on screen.
- If a claim needs a number you do not have, show the thing working instead.

## 8. Make it reproducible

- `draw(c, t)` is a pure function. Compute the state at `t` directly, never step towards it.
- Random detail comes from `hash()` or `mulberry32()` with a fixed seed.
- Load photos in `load()` so the first frame waits for them.
- In shaders, write one loop for samples and one for bounces. Repeated calls are expanded at compile time: folding them cut one template's opening time from 7 s to about 1 s.
- Keep shader passes under about 0.7 s a frame at 1080 × 1440 on a software renderer. Many machines render without a graphics card.

## Before you show anyone

1. Is frame 0 a cover someone would tap?
2. Cover the words. Does the story still make sense?
3. Mute it. Can you still feel the beat?
4. Pick any two neighbouring stills. Can you say what caused the change?
5. Does it loop without a bump?
