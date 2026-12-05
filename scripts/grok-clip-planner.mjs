#!/usr/bin/env node
// Use xAI Grok API to analyze a livestream transcript and propose a validated 9:16 clip plan
// complete with peak reaction timestamp and timed 2-4s HUD callout cards.

import fs from 'node:fs';
import { DEFAULT_FORMAT_SPEC, validateClipPlan } from '../src/format.js';

const SYSTEM_PROMPT = `You are a vertical gaming-clip director for 16:9 livestreams converted to 9:16 Shorts/Reels.
Given a timestamped transcript, select the single strongest self-contained clip (39-53s sweet spot, strictly 30-90s).
Also identify moments where the streamer mentions an on-screen HUD alert, mission prompt, or tiny UI detail that would be cropped out in 9:16, and emit a 2-4s hudCallout card for each.

Return ONLY valid JSON matching this schema:
{
  "title": "Short punchy hook title (max 5 words)",
  "startSec": 120,
  "endSec": 165,
  "peakReactionSec": 148,
  "wideFallback": false,
  "credit": "@channel_name",
  "webcamBox": { "x": 1460, "y": 740, "w": 420, "h": 300 },
  "hudCallouts": [
    {
      "label": "HUD ALERT",
      "startSec": 135,
      "endSec": 138,
      "crop": { "x": 40, "y": 40, "w": 460, "h": 150 }
    }
  ]
}`;

export function buildGrokClipPlannerPayload(transcriptText, model = process.env.XAI_MODEL || 'grok-3-mini') {
  return {
    model,
    temperature: 0.25,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: `Livestream transcript:\n${transcriptText}` },
    ],
  };
}

async function main() {
  const transcriptPath = process.argv[2];
  if (!transcriptPath) {
    console.error('Usage: XAI_API_KEY=... node scripts/grok-clip-planner.mjs <transcript.txt>');
    process.exit(1);
  }
  const apiKey = process.env.XAI_API_KEY;
  if (!apiKey) {
    console.error('Missing XAI_API_KEY environment variable.');
    process.exit(1);
  }

  const transcriptText = fs.readFileSync(transcriptPath, 'utf8');
  const endpoint = process.env.XAI_BASE_URL || 'https://api.x.ai/v1/chat/completions';
  const payload = buildGrokClipPlannerPayload(transcriptText);

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    console.error(`Grok API error (${res.status}): ${await res.text()}`);
    process.exit(1);
  }

  const data = await res.json();
  const plan = JSON.parse(data.choices?.[0]?.message?.content || '{}');
  const check = validateClipPlan(plan, DEFAULT_FORMAT_SPEC);
  if (!check.valid) {
    console.error('Grok clip plan failed validation:', check.errors);
    process.exit(1);
  }

  console.log(JSON.stringify(plan, null, 2));
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('grok-clip-planner.mjs')) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
