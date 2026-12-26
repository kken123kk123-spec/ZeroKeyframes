# Use it with any AI

Nothing here depends on one model. The craft lives in the templates, so a smaller model that only edits `config.js` still produces a finished film.

## Which route is yours?

| You use | Route |
|---|---|
| Claude Code, Codex, Gemini CLI, Cursor, Antigravity, Windsurf, OpenCode | A. The agent does everything |
| ChatGPT, DeepSeek, Kimi, Qwen or another web chat | B. The chat writes, you run four commands |

You need Node 22+, Chrome, FFmpeg, and Python with NumPy for sound. `node engine/cli.mjs doctor` tells you what is missing.

## Route A: an agent that can edit files

```bash
git clone https://github.com/kken123kk123-spec/ZeroKeyframes.git
```

Open that folder in your tool and paste:

```text
Read skills/zero-keyframes/SKILL.md and follow it.
Make a 15-second film about: <your subject>
It will be posted on: <Xiaohongshu / Reels / YouTube / ...>
Facts and files you may use: <links, photos, text>
Offer me three styles first. Show me the contact sheet before the final render.
```

- **Codex and GPT:** start in the repository root. Allow the agent to run Node and start Chrome.
- **Gemini CLI and Antigravity:** same prompt. Ask it to open both contact sheets and describe problems before fixing them.
- **Cursor and Windsurf:** add `SKILL.md` and the chosen style file to the context, then use agent mode.
- **Claude Code:** `npx skills add kken123kk123-spec/ZeroKeyframes` also installs the skill. It clones the engine if needed.

## Route B: a web chat without a terminal

1. In a terminal:

   ```bash
   git clone https://github.com/kken123kk123-spec/ZeroKeyframes.git
   cd ZeroKeyframes
   node engine/cli.mjs init my-film --style 07-handcrafted-zine
   ```

2. Open `my-film/config.js`, copy all of it, and paste this into the chat with the file below it:

   ```text
   You are a film director and copywriter. Below is config.js for a 15-second motion film.
   Rewrite only the values, for this subject: <your subject>
   Facts you may use: <your facts>

   Rules:
   - Keep every key, the comments, the quotes and the commas. Return the complete file in one code block.
   - Each line on screen: 2 to 6 words, or 4 to 12 Chinese characters. Plain spoken language.
   - No technical terms. Do not invent facts, numbers or quotes.
   - Colours are 6-digit hex. Neighbouring colours must differ strongly in hue and brightness.
   - Leave photo as '' unless I name a file.
   ```

3. Save the answer as `my-film/config.js`. Then:

   ```bash
   node engine/cli.mjs stills --input my-film/index.html --platform xhs-34 --out out/my-film
   node engine/cli.mjs audio  --input my-film/index.html --platform xhs-34 --out my-film
   node engine/cli.mjs qa     --input my-film/index.html --platform xhs-34
   node engine/cli.mjs master --input my-film/index.html --platform xhs-34 --bgm my-film/audio.wav --out out/my-film.mp4
   ```

4. Look at `out/my-film/contact-sheet.png`. If the chat accepts images, upload it and ask: "Which frame is weakest, and which value in config.js fixes it?"

If a command prints an error, paste the whole message into the chat with your `config.js`. A missing comma or quote is the usual cause.

### Going beyond the config in a web chat

Paste `scene.js` and ask for one change at a time, for example "make the ball land at 4.0 instead of 3.0, and move everything that depends on it". Ask for the complete file back. Do not paste `kit.js` for editing.

## Rules that keep every model on track

Paste these when a model starts to drift:

```text
1. Edit config.js first, scene.js second. Never edit kit.js or engine/.
2. A frame is a pure function of t. No timers, CSS animation, Math.random() or state from earlier frames.
3. All times live in constants at the top of scene.js. draw() and events() both read them.
4. Place things from SAFE and U, never from raw pixels. Readable text goes through say(), txt() or typed().
5. One object survives the whole film. No slide changes.
6. After each edit, run stills and look at the contact sheet before continuing.
7. When QA fails, fix the cause. Do not hide text from the check.
```

| If the model tends to | Say |
|---|---|
| rewrite everything | "Return only the changed lines, with three lines around each." |
| produce flat cards | "Name the object that carries the story. What does it do to the next scene?" |
| write marketing filler | "Say it to a friend in five words." |
| declare success without looking | "Open the contact sheet and list three things you would change." |

## When something does not start

- **Chrome is not found:** install Google Chrome, or set `ZEROKEYFRAMES_CHROME` to a Chrome or Chromium binary.
- **FFmpeg or Python is not found:** install it, or set `FFMPEG_PATH` or `PYTHON_PATH`. Sound also needs `python3 -m pip install numpy`.
- **The agent's sandbox blocks Chrome or local ports:** run the same command in your own terminal, or change the permission in the agent's settings. The engine opens a page on `127.0.0.1` to draw frames.
- **Rendering is slow:** styles 01, 03, 05, 06 and 08 draw a 3D set on the processor. A 15-second 4K master can take an hour and a half or more. Use `preview` for pacing, render the master once, then use `patch`. `--sub 1` halves the time by leaving out motion blur.
- **"Chromium timed out" on a frame:** the machine is overloaded. Close other heavy programs and add `--jobs 1`.
