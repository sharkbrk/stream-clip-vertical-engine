// Canonical 9:16 vertical gaming-clip layout specification (1080x1920 @ 30fps).
// Designed for automated livestream editing pipelines built with Grok Bot + FFmpeg.

export const DEFAULT_FORMAT_SPEC = {
  frame: {
    width: 1080,
    height: 1920,
    fps: 30,
    videoCodec: 'libx264',
    audioCodec: 'aac',
    loudnorm: true,
  },
  durationSeconds: {
    min: 30,
    max: 90,
    sweetSpot: { min: 39, max: 53 },
  },
  layout: {
    webcamTopRatio: 0.4,
    gameplayBottomRatio: 0.6,
    maskEmbeddedWebcamInGameplay: true,
    wideFallbackMode: 'letterbox',
    avoidTopLeftCorner: true,
  },
  titleBar: {
    anchor: 'seam',
    textColor: '#FFFFFF',
    backgroundColor: '#000000',
  },
  captions: {
    wordsPerChunk: { min: 2, max: 3 },
    uppercase: true,
    outline: true,
    activeWordColor: '#FFD60A',
    fontFamily: 'Montserrat ExtraBold',
  },
  hudCalloutCard: {
    minDurationSeconds: 2,
    maxDurationSeconds: 4,
    purpose: 'Surface small or cropped-out 16:9 game HUD notices/alerts inside 9:16 vertical clips.',
  },
  guardrails: [
    'no-extra-digital-zoom-on-clip',
    'no-decorative-frame-border',
    'no-oversized-watermark',
    'preserve-original-stream-music',
    'persistent-channel-credit',
  ],
};

export function validateClipPlan(plan, spec = DEFAULT_FORMAT_SPEC) {
  const errors = [];
  if (!plan || typeof plan !== 'object') {
    return { valid: false, errors: ['Clip plan must be an object.'] };
  }

  const duration = Number(plan.endSec) - Number(plan.startSec);
  if (!Number.isFinite(duration) || duration <= 0) {
    errors.push('endSec must be greater than startSec.');
  } else if (duration < spec.durationSeconds.min || duration > spec.durationSeconds.max) {
    errors.push(
      `Clip duration (${duration.toFixed(1)}s) must be between ${spec.durationSeconds.min}s and ${spec.durationSeconds.max}s.`,
    );
  }

  if (typeof plan.title !== 'string' || !plan.title.trim()) {
    errors.push('title must be a non-empty string.');
  }

  if (plan.peakReactionSec !== undefined) {
    const peak = Number(plan.peakReactionSec);
    if (!Number.isFinite(peak) || peak < plan.startSec || peak > plan.endSec) {
      errors.push('peakReactionSec must fall within [startSec, endSec].');
    }
  }

  if (Array.isArray(plan.hudCallouts)) {
    for (const [i, card] of plan.hudCallouts.entries()) {
      const cardDur = Number(card.endSec) - Number(card.startSec);
      if (
        !Number.isFinite(cardDur)
        || cardDur < spec.hudCalloutCard.minDurationSeconds
        || cardDur > spec.hudCalloutCard.maxDurationSeconds
      ) {
        errors.push(
          `hudCallouts[${i}] duration (${cardDur}s) must be between ${spec.hudCalloutCard.minDurationSeconds}s and ${spec.hudCalloutCard.maxDurationSeconds}s.`,
        );
      }
      if (!card.label || typeof card.label !== 'string') {
        errors.push(`hudCallouts[${i}] requires a non-empty label.`);
      }
      if (!card.crop || typeof card.crop.w !== 'number' || typeof card.crop.h !== 'number') {
        errors.push(`hudCallouts[${i}] requires a numeric source crop box {x, y, w, h}.`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}
