# Stream Clip Vertical Engine

Automated **16:9 livestream → 9:16 vertical clip** engine originally prototyped with **Grok Bot**. Positions the streamer's webcam and gameplay into a clean mobile split-screen, preserves stream audio with EBU R128 loudness normalization, and pops timed **HUD Callout Cards (2–4 s)** whenever the streamer reacts to small or off-crop game UI notifications that normally disappear in vertical video.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933.svg)](https://nodejs.org/)
[![FFmpeg](https://img.shields.io/badge/FFmpeg-filter__complex-007808.svg)](https://ffmpeg.org/)

## Why This Exists

Standard auto-crop tools turn 16:9 gaming livestreams into cramped 9:16 clips where HUD alerts, minimaps, and mission prompts get sliced off the left/right edges—leaving viewers confused about what the streamer is reacting to. This engine encodes deterministic layout rules (40% top facecam / 60% bottom gameplay, seam title bar, mobile corner safe-zones, letterbox fallback, and 2–4 s HUD callout cards) and pairs them with the **xAI Grok API** to select clips and HUD moments from transcripts.

## Architecture

```mermaid
flowchart LR
    Transcript["Timestamped stream transcript"] --> Grok["xAI Grok API (JSON clip planner)"]
    Grok --> Validator["validateClipPlan() (30-90s, 2-4s HUD cards)"]
    Validator --> Builder["buildFilterGraph() (FFmpeg filter_complex)"]
    Builder --> Render["1080x1920 @ 30fps H.264 + loudnorm"]
```

## Layout Rules (`1080 × 1920`, `30 fps`)

| Zone | Geometry / Rule |
|---|---|
| **Streamer Webcam** | Top **40%** (`1080 × 768`), cropped cleanly from the 16:9 facecam box |
| **Gameplay Feed** | Bottom **60%** (`1080 × 1152`), center-cropped or full-frame letterboxed (`wideFallback: true`) when edge details matter |
| **Seam Title Banner** | Centered directly on the webcam/gameplay seam (white text on black bar) |
| **HUD Callout Cards** | Timed **2–4 s** cropped overlays from the original 16:9 UI whenever the streamer mentions a tiny/cropped game notice |
| **Mobile Safe Zone** | Avoids top-left rounded display corners; persistent credit anchored bottom-right |
| **Audio** | Preserves original stream audio/music with FFmpeg `loudnorm` (`-14 LUFS`) |

## Quickstart

### 1. Run Unit Tests

```bash
npm test
```

### 2. Generate an FFmpeg Command from a Clip Plan

```bash
npm run build-ffmpeg -- examples/sample_clip_plan.json stream.mp4 out_vertical.mp4
```

### 3. Plan a Clip + HUD Callouts with xAI Grok API

```bash
export XAI_API_KEY="xai-..."
npm run plan-clip -- ./transcript.txt > clip_plan.json
```

## License

MIT — see [LICENSE](LICENSE).
