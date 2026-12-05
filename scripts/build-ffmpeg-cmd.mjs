#!/usr/bin/env node
// Print a ready-to-run FFmpeg command from a clip plan JSON file.
import fs from 'node:fs';
import { buildFfmpegArgs } from '../src/ffmpeg_builder.js';

const [planPath, inputPath = 'stream.mp4', outputPath = 'clip_vertical.mp4'] = process.argv.slice(2);
if (!planPath) {
  console.error('Usage: node scripts/build-ffmpeg-cmd.mjs <clip_plan.json> [input.mp4] [output.mp4]');
  process.exit(1);
}

const plan = JSON.parse(fs.readFileSync(planPath, 'utf8'));
const args = buildFfmpegArgs(inputPath, outputPath, plan);
console.log(['ffmpeg', ...args.map((a) => (/\s/.test(a) ? `"${a}"` : a))].join(' '));
