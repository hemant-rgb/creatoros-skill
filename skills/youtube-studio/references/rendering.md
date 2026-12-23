# Timeline and local rendering

The portable unit is one UTF-8 JSON file plus the local media it names. For a quick proof, the following project needs no media.

```json
{
  "title": "How a cube turns",
  "format": "short",
  "series": "SHAPE STUDY",
  "tones": true,
  "scenes": [
    {"kind":"shape","solid":"cube","seconds":4,"headline":"Watch the corner","from":[0,0,0],"to":[-35.264,45,0],"caption":"Three faces come into view."}
  ]
}
```

## Schema

Use only the fields below. Examples live under `examples/` alongside the renderer. Times use seconds and round to frames at the selected profile.

| Project field | Meaning |
| --- | --- |
| `title`, `format`, `scenes` | Required. Title up to 100 characters, format `short`, `wide` or `square`, 1–80 shots, up to 180 seconds total per cut |
| `series`, `accent`, `description` | Optional running header up to 32 characters, hex color such as `#ffba58`, description up to 4,000 characters |
| `cover` | Optional cover time within the cut for CLI export. In the browser, scrub to the chosen frame |
| `voice`, `music`, `tones` | Optional local WAV, MP3 or M4A voice and music filenames. Use `"tones":true` for a quiet original motif instead of music. The voice starts at zero. Align it first. Short tracks end naturally, long music is trimmed and overlong speech is rejected |

Every shot needs `kind`, `seconds` (0.5–30) and `headline` (up to 70 characters). Optionally supply `label` (32) and `caption` (125). These are ceilings. Use short copy. A headline has two lines and a caption has two or three. A literal JSON `\n` can force a line break in a headline. Each caption becomes one burned-in line or phrase and one SRT cue spanning the shot. Split shots for finer timing.

| Kind | Additional fields |
| --- | --- |
| `type` | Required `text` up to 40 characters. A short question or number works best |
| `bars` | Required `bars` such as `[["Draft A",6],["Draft B",1]]`. One to five pairs of label up to 20 characters and value from 0 to 1 billion. Bars share a zero baseline and scale to the largest value |
| `shape` | Optional `solid` of `cube`, `pyramid` or `octahedron`. Set `from` and `to` as [pitch, yaw, roll] degrees between −1440 and 1440. `shadow` shows a silhouette. `trace` reveals its vertices. Use booleans |
| `image` | Required `file` such as `"desk.jpg"`. Supports JPEG, PNG and WebP. Use `fit` set to `contain` (default) or `cover` to crop the media panel |
| `clip` | CLI only. Local `file` ending in .mp4, .mov or .webm, optional `offset` in seconds and same `fit` choices. Clip must span the shot. Its original audio is muted |

Use simple filenames alongside the JSON. No paths, URLs, symlinks or playlist references. Use trusted, correctly oriented, square-pixel inputs. Export low-resolution proxies for large originals. Fonts and supported codecs depend on the machine.

## Run a draft

Resolve these commands from the installed skill folder. Use absolute filenames for projects elsewhere. Use a new directory for each revision. Do not copy private material into the public skill repository.

```sh
node render.cjs init my-edit.json
node render.cjs check my-edit.json draft
node render.cjs render my-edit.json cut-01 draft
```

`init` writes an example only when the file is absent. Edit it before making your own cut. `check` needs only Node.js. It checks the schema, files, estimated storage and current filesystem free space. The renderer checks again on the output filesystem and uses FFprobe for media checks. Use `node render.cjs render PROJECT NEW_FOLDER PROFILE LIMIT_MB OTHER_USED_MB` for custom limits. The last two values default to 512 and 0. For a 1,000 MB budget with 350 MB of dedicated storage already used outside this cut's media, pass `draft 1000 350`. Count existing dependencies, caches and exports yourself. This is a per-job estimate, not device-wide monitoring.

| Profile | Wide | Vertical | Square | FPS |
| --- | --- | --- | --- | --- |
| draft | 640×360 | 360×640 | 360×360 | 15 |
| hd | 1280×720 | 720×1280 | 720×720 | 24 |
| full | 1920×1080 | 1080×1920 | 1080×1080 | 30 |

No CLI dependencies available? Open `studio.html` with `studio.js` and `engine.js` beside it. Paste the JSON, attach any matching media and apply edits. Preview a draft. Record with the tab active, save the completed file and check playback. Browser recording may drop frames. It supports draft and HD, images and audio, with 64 MB each for attachments and recording, 12.5 megapixels per image and 24 megapixels total. Watch memory on mobile. If the web view blocks local scripts, file downloads or capture, save the project for another device.

## Verify

Inspect `review.jpg` with the frame indices in `report.json`. Check any transitions not sampled. Verify the MP4 and audio independently. For example, run `ffprobe -v error -show_streams -show_format cut-01/draft.mp4`. Report what you saw or heard separately from metadata. The tool creates a JPG cover, optional captions, report and plain-text draft. It cannot certify quality or rights. An interrupted render can leave partial files. Preserve the source, use a new output folder and only remove confirmed disposable files from your own failed run.

For longer videos, make each chapter a separate project using the same profile, aspect, fonts and audio layout. Review chapters individually. Assemble verified chapter exports in a local editor and retime the final captions against the assembled cut. The 180-second limit is a resource choice for this renderer.
