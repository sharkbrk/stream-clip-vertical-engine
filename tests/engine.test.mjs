import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DEFAULT_FORMAT_SPEC, validateClipPlan } from '../src/format.js';
import { buildFfmpegArgs, buildFilterGraph } from '../src/ffmpeg_builder.js';
import { buildGrokClipPlannerPayload } from '../scripts/grok-clip-planner.mjs';

const samplePlan = JSON.parse(fs.readFileSync(new URL('../examples/sample_clip_plan.json', import.meta.url), 'utf8'));

test('sample clip plan passes format and HUD callout validation', () => {
  const res = validateClipPlan(samplePlan, DEFAULT_FORMAT_SPEC);
  assert.equal(res.valid, true, res.errors.join('; '));
});

test('validateClipPlan rejects clips outside 30-90s or HUD cards outside 2-4s', () => {
  const bad = {
    ...samplePlan,
    endSec: samplePlan.startSec + 12,
    hudCallouts: [{ label: 'TOO LONG', startSec: 121, endSec: 130, crop: { x: 0, y: 0, w: 100, h: 100 } }],
  };
  const res = validateClipPlan(bad);
  assert.equal(res.valid, false);
  assert.ok(res.errors.length >= 2);
});

test('buildFilterGraph creates 40/60 split screen, seam title, and timed HUD overlay', () => {
  const { filterComplex, layout } = buildFilterGraph(samplePlan);
  assert.equal(layout.width, 1080);
  assert.equal(layout.height, 1920);
  assert.equal(layout.webcamHeight, 768);
  assert.equal(layout.gameplayHeight, 1152);
  assert.match(filterComplex, /vstack=inputs=2/);
  assert.match(filterComplex, /between\(t,14\.00,17\.50\)/);
});

test('buildFfmpegArgs includes loudnorm audio normalization and 30fps output', () => {
  const args = buildFfmpegArgs('live.mp4', 'out.mp4', samplePlan);
  assert.ok(args.includes('-filter_complex'));
  assert.ok(args.includes('loudnorm=I=-14:TP=-1.5:LRA=11'));
  assert.equal(args[args.indexOf('-r') + 1], '30');
});

test('Grok clip planner builds valid JSON-mode xAI request payload', () => {
  const payload = buildGrokClipPlannerPayload('[02:00] Look at the top-left warning!', 'grok-3-mini');
  assert.equal(payload.model, 'grok-3-mini');
  assert.equal(payload.response_format.type, 'json_object');
  assert.equal(payload.messages.length, 2);
});
