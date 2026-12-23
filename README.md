# CreatorOS · YouTube Studio

**Give your coding assistant a topic, a few references and a viewer to write for. Get an editable video project you can preview, revise and render locally.**

This standalone skill works from an empty folder. You don't need CreatorOS, a channel login, an API key or a particular AI model. Use the model available in your assistant, or try the built-in example without an assistant. The quality of the story and visual direction depends on your model, brief, references and footage.

[Download the repository ZIP](https://github.com/hemant-rgb/creatoros-skill/archive/refs/heads/main.zip) · [Read the skill](skills/youtube-studio/SKILL.md) · [See the timeline format](skills/youtube-studio/references/rendering.md) · [Explore the seven influences](docs/influences.md)

## Try it in a minute

1. Download and extract the ZIP. Open `skills/youtube-studio/studio.html` in a browser with the two JavaScript files beside it. There is no build step.
2. Press **Play**. The example rotates a cube until its shadow becomes a regular hexagon. Click a shot to jump to it. Switch between vertical, wide and square.
3. Change the headline or colors in the storyboard and press **Apply edits**. Or open [the vertical editing exercise](skills/youtube-studio/examples/short.json) from the extracted folder.
4. Choose **Record video**, keep the tab active, then **Save video**. Save the JSON separately for future edits. Scrub to a frame to save a cover. You can also export captions.

If your browser cannot record, use the optional MP4 renderer below. If your device only supports chat, ask for the script, shot list and JSON, then move the project to a compatible device.

## Install in an AI assistant

Copy the **entire** [youtube-studio folder](skills/youtube-studio) into one of these locations. Keep the folder name. Start a new session in the target project. Review the instructions and scripts before granting execution access.

| Assistant | In one workspace | For your user account | Try |
| --- | --- | --- | --- |
| [Codex](https://developers.openai.com/codex/skills/) | `.agents/skills/youtube-studio/` | `~/.agents/skills/youtube-studio/` | `$youtube-studio` |
| [Claude Code](https://code.claude.com/docs/en/skills) | `.claude/skills/youtube-studio/` | `~/.claude/skills/youtube-studio/` | `/youtube-studio` |
| [Google Antigravity](https://antigravity.google/docs/skills/) | `.agents/skills/youtube-studio/` | `~/.agents/skills/youtube-studio/` | Ask it to use the youtube-studio skill |

Codex and Antigravity can share the same copy. On Windows, `~` means your user folder. For other assistants, supply [SKILL.md](skills/youtube-studio/SKILL.md) and the [timeline guide](skills/youtube-studio/references/rendering.md) as context. A text model can write the project. Rendering requires a capable browser or permission to run the local tools.

### Give it a brief

```text
Use youtube-studio to make a 25-second vertical Short for new photographers.
Show how cropping the same photograph changes the story. Use my two local
images, street-wide.jpg and street-detail.jpg. Start with the detail and
pull back for the reveal. Write short English captions and a voice script.
Keep it offline. Render a draft if possible, check it at phone size and
give me the editable timeline, a cover and three accurate titles.
```

No assets yet? Try “Make a 15-second geometry puzzle using only the built-in solids. Let viewers guess the outline before revealing it.” For a longer video, ask for an outline, then make and review one chapter at a time.

Helpful inputs include the audience, spoken language, duration, source links, assets you can use and what you like about each reference. The [production playbook](skills/youtube-studio/references/production.md) covers tutorials, interviews, essays, data stories, original art direction, critique and YouTube packaging.

## System requirements

| Mode | Requirements | What you get |
| --- | --- | --- |
| Planning | Any assistant that can read instructions and write JSON | Ideas, research notes, script, edit decisions, timed storyboard and metadata |
| Local studio | Browser that allows local JavaScript and Canvas 2D. Web Audio for audio, canvas capture and MediaRecorder for recording | Preview, 360p or 720p recording in a supported WebM or MP4 format, JPG and SRT |
| Local MP4 | Node.js 20+, npm, FFmpeg and FFprobe on PATH, libx264 and AAC encoders, a supported native canvas package | Frame-based H.264 MP4 up to 1080p, clip inserts, cover, review sheet, report and draft text |

No dedicated GPU or local language model is required for the included renderer. Start with **draft** on a low-memory device. Browser capture depends on codec support and may drop frames. Mobile file access, embedded web views, system fonts and hardware vary. Keep original media separate and use smaller proxies if needed. There is no guaranteed minimum RAM that works for every asset.

## Optional MP4 export

From a fresh copy of the repository, run the following in a terminal. The first command after changing directories downloads the pinned canvas dependency and its platform binary through npm. Skip it if you only need the browser studio.

```sh
cd skills/youtube-studio
npm ci --ignore-scripts --no-audit --no-fund
node render.cjs check examples/cube.json draft
node render.cjs render examples/cube.json cut-01 draft
```

Open `cut-01/draft.mp4` and `cut-01/review.jpg`. Look at the frame indices in `report.json`. The example also generates `captions.srt`, `cover.jpg` and `draft.txt`. Use a new folder for every revision. After review, replace `draft` with `hd` or `full`. The output filename stays `draft.mp4` because publication always belongs to you.

### What the renderer supports

- **Motion graphics** with titles, numeric comparisons and original 3D cube, pyramid or octahedron geometry. The shadow example projects actual rotated vertices. Custom characters and cinematic environments need separate artwork, footage or a dedicated 3D tool.
- **Local assets** with JPG, PNG and WebP images. The CLI also supports muted inserts from compatible MP4, MOV and WebM clips. Add your own aligned WAV, MP3 or M4A voiceover and music, or use the built-in synthesized motif. There is no bundled speech model or automatic transcription.
- **Timing** with one caption per shot, burned into the video and exported to SRT. The limit is 80 shots and 180 seconds per sequence. Assemble longer projects in chapters. See [media, profiles and limits](skills/youtube-studio/references/rendering.md).

## Guardrails

**Local by default.** The renderer makes no AI calls and has no publishing integration. The skill instructs the assistant to avoid new charges, preserve originals, check sources and rights, flag realistic synthetic content and leave upload and publication to a human. Your selected assistant may still process prompts remotely or charge for model use. Keep confidential material out of unapproved services.

**Bounded work.** Browser attachments and recordings each have a 64 MB cap. The CLI defaults to a 512 MB job budget, counts named inputs and estimated output, warns at 75%, blocks at 90% and reserves 256 MB of free disk. Set a smaller limit when needed. There is a 30,000 MB ceiling. Supply usage outside the current inputs explicitly. These checks cannot account for unrelated programs or enforce model billing.

**Review before use.** Read the [YouTube disclosure guidance](https://support.google.com/youtube/answer/14328491?hl=en) and [channel monetization policies](https://support.google.com/youtube/answer/1311392?hl=en). The tool cannot clear rights, certify accuracy or guarantee performance. Judge the actual cut, sound and thumbnail yourself.

## Check the skill

From the repository root, run `node --test tests/studio.test.cjs` with Node.js 20+ for the dependency-free tests. The two example projects are also useful smoke tests. The original project-continuation prompt remains in [the first revision](https://github.com/hemant-rgb/creatoros-skill/tree/14f7c22936e44a8281d623ffcb5532bd51a6ce4c). New users should install `youtube-studio`.
