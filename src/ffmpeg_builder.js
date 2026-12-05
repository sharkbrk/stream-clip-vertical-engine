// Deterministic FFmpeg filter_complex builder for 16:9 livestream -> 9:16 vertical clips.
// Splits facecam (top 40%) and gameplay (bottom 60%), supports letterbox fallback for wide scenes,
// seam title banner, and timed 2-4s HUD callout cards for details cropped out of 9:16.

import { DEFAULT_FORMAT_SPEC, validateClipPlan } from './format.js';

function escapeDrawtext(text) {
  return String(text)
    .replace(/\\/g, '\\\\')
    .replace(/:/g, '\\:')
    .replace(/'/g, "\\'");
}

export function buildFilterGraph(plan, options = {}) {
  const spec = options.spec || DEFAULT_FORMAT_SPEC;
  const check = validateClipPlan(plan, spec);
  if (!check.valid) {
    throw new Error(`Invalid clip plan: ${check.errors.join(' ')}`);
  }

  const W = spec.frame.width;
  const H = spec.frame.height;
  const camH = Math.round(H * spec.layout.webcamTopRatio);
  const gameH = H - camH;

  const cam = plan.webcamBox || { x: 1460, y: 740, w: 420, h: 300 };
  const filters = [];

  filters.push(
    `[0:v]crop=${cam.w}:${cam.h}:${cam.x}:${cam.y},scale=${W}:${camH}:force_original_aspect_ratio=increase,crop=${W}:${camH}[cam]`,
  );

  if (plan.wideFallback) {
    filters.push(
      `[0:v]scale=${W}:${gameH}:force_original_aspect_ratio=decrease,pad=${W}:${gameH}:(ow-iw)/2:(oh-ih)/2:black[game]`,
    );
  } else {
    filters.push(
      `[0:v]scale=${W}:${gameH}:force_original_aspect_ratio=increase,crop=${W}:${gameH}[game]`,
    );
  }

  filters.push(`[cam][game]vstack=inputs=2[base]`);

  let current = 'base';

  const safeTitle = escapeDrawtext(plan.title.toUpperCase());
  filters.push(
    `[${current}]drawbox=x=80:y=${camH - 36}:w=${W - 160}:h=72:color=black@0.88:t=fill,`
    + `drawtext=text='${safeTitle}':fontcolor=white:fontsize=34:x=(w-text_w)/2:y=${camH - 16}[titled]`,
  );
  current = 'titled';

  const callouts = Array.isArray(plan.hudCallouts) ? plan.hudCallouts : [];
  callouts.forEach((card, idx) => {
    const relStart = Math.max(0, Number(card.startSec) - Number(plan.startSec)).toFixed(2);
    const relEnd = Math.max(0, Number(card.endSec) - Number(plan.startSec)).toFixed(2);
    const cardW = 680;
    const cardH = 220;
    const tag = `hud${idx}`;
    const next = `v_hud${idx}`;
    const c = card.crop;
    const label = escapeDrawtext(card.label.toUpperCase());

    filters.push(
      `[0:v]crop=${c.w}:${c.h}:${c.x}:${c.y},scale=${cardW}:${cardH}:force_original_aspect_ratio=decrease,`
      + `pad=${cardW}:${cardH}:(ow-iw)/2:(oh-ih)/2:color=#111318,drawbox=x=0:y=0:w=iw:h=ih:color=#FFD60A:t=4,`
      + `drawtext=text='${label}':fontcolor=#FFD60A:fontsize=22:x=16:y=12[${tag}]`,
    );
    filters.push(
      `[${current}][${tag}]overlay=x=(W-w)/2:y=${camH + 64}:enable='between(t,${relStart},${relEnd})'[${next}]`,
    );
    current = next;
  });

  if (plan.credit) {
    const safeCredit = escapeDrawtext(plan.credit);
    filters.push(
      `[${current}]drawtext=text='${safeCredit}':fontcolor=white@0.8:fontsize=24:x=w-text_w-36:y=h-64[vout]`,
    );
    current = 'vout';
  }

  return {
    filterComplex: filters.join(';'),
    outputVideoLabel: `[${current}]`,
    layout: { width: W, height: H, webcamHeight: camH, gameplayHeight: gameH },
  };
}

export function buildFfmpegArgs(inputPath, outputPath, plan, options = {}) {
  const spec = options.spec || DEFAULT_FORMAT_SPEC;
  const { filterComplex, outputVideoLabel } = buildFilterGraph(plan, { spec });
  const duration = (Number(plan.endSec) - Number(plan.startSec)).toFixed(2);

  const args = [
    '-y',
    '-ss', String(plan.startSec),
    '-t', duration,
    '-i', inputPath,
    '-filter_complex', filterComplex,
    '-map', outputVideoLabel,
    '-map', '0:a?',
    '-r', String(spec.frame.fps),
    '-c:v', spec.frame.videoCodec,
    '-pix_fmt', 'yuv420p',
    '-c:a', spec.frame.audioCodec,
  ];

  if (spec.frame.loudnorm) {
    args.push('-af', 'loudnorm=I=-14:TP=-1.5:LRA=11');
  }

  args.push(outputPath);
  return args;
}
