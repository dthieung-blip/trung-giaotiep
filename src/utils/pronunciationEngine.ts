/**
 * Real Microphone Pronunciation Recording, Client-Side F₀ DSP & zh-CN ASR Engine
 * 语影学堂 (Yǔyǐng Academy)
 *
 * Zero random/fake scores:
 * - Captures real microphone audio via MediaRecorder (playable Blob) + raw Float32 PCM via AudioContext
 * - Extracts fundamental frequency F₀ (80–450 Hz) via YIN difference / CMND algorithm with parabolic refinement
 * - Maps speaker F₀ (in semitones) to normalized Chao 1–5 tone scale (24-point contour)
 * - Runs parallel Web Speech API (`zh-CN`, maxAlternatives: 5) when supported
 * - Computes honest weighted overallScore (0–100%) + tailored Vietnamese linguist feedback
 */

import type {
  PronunciationResult,
  PronunciationTarget,
  PronunciationTier,
  ToneNumber,
} from '../types/learning';

/* ============================================================================
 * Public Types
 * ========================================================================== */

export interface PcmAnalysis {
  hasVoice: boolean;
  voicedDurationMs: number;
  durationMs: number;
  clarityScore: number;
  medianF0Hz: number | null;
  userContour: [number, number][];
}

export interface AsrScoreDetail {
  score: number;
  bestTranscript: string;
}

export interface EvaluateBuffersInput {
  target: PronunciationTarget;
  samples: Float32Array;
  sampleRate: number;
  asrHypotheses?: string[];
  audioUrl?: string | null;
  durationMsOverride?: number;
}

export interface PronunciationSessionCallbacks {
  onLevel?: (rms01: number) => void;
  onInterimTranscript?: (transcript: string) => void;
  onError?: (errorMessage: string) => void;
  maxDurationMs?: number;
}

export interface PronunciationSessionHandle {
  stop: () => Promise<PronunciationResult>;
  cancel: () => void;
}

/* ============================================================================
 * Internal Browser SpeechRecognition Typing
 * ========================================================================== */

interface SpeechRecognitionAltLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechRecognitionAltLike;
}

interface SpeechRecognitionEventLike extends Event {
  readonly results: {
    readonly length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike extends Event {
  readonly error: string;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/**
 * Returns true if browser exposes microphone capture API (`navigator.mediaDevices.getUserMedia`).
 */
export function isMicrophoneSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices) &&
    typeof navigator.mediaDevices.getUserMedia === 'function'
  );
}

/* ============================================================================
 * 1. Tone Number Parsing & Target Chao Contour Generation
 * ========================================================================== */

const TONE1_MARKS = /[āēīōūǖĀĒĪŌŪǕ]/;
const TONE2_MARKS = /[áéíóúǘÁÉÍÓÚǗ]/;
const TONE3_MARKS = /[ǎěǐǒǔǚǍĚǏǑǓǙ]/;
const TONE4_MARKS = /[àèìòùǜÀÈÌÒÙǛ]/;

/**
 * Parses surface Mandarin tones (1..5) from `toneNumbers` (respecting sandhi annotations
 * like `"3(→2) 3"` or `"3(->2)-4"`), falling back to Pinyin tone diacritics if omitted.
 */
export function parseSurfaceTones(toneNumbers?: string, pinyin?: string): ToneNumber[] {
  if (toneNumbers && toneNumbers.trim()) {
    // Replace sandhi notation "3(→2)" or "3(->2)" with the surface tone "2"
    const surfaceString = toneNumbers.replace(/[1-5]\s*\(\s*(?:→|->)\s*([1-5])\s*\)/g, '$1');
    const matches = surfaceString.match(/[1-5]/g);
    if (matches && matches.length > 0) {
      return matches.map((d) => Number(d) as ToneNumber);
    }
  }

  if (pinyin && pinyin.trim()) {
    const syllables = pinyin
      .split(/[\s,，.。!?！？;；·'"/()-]+/)
      .map((s) => s.trim())
      .filter((s) => /[a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]/.test(s));

    if (syllables.length > 0) {
      return syllables.map((syl): ToneNumber => {
        if (TONE1_MARKS.test(syl)) return 1;
        if (TONE2_MARKS.test(syl)) return 2;
        if (TONE3_MARKS.test(syl)) return 3;
        if (TONE4_MARKS.test(syl)) return 4;
        return 5;
      });
    }
  }

  return [1];
}

function getCanonicalToneCurve(tone: ToneNumber, isFinalSyllable: boolean): number[] {
  switch (tone) {
    case 1:
      return [5.0, 5.0, 5.0, 5.0];
    case 2:
      return [2.8, 3.3, 4.2, 5.0];
    case 3:
      // Full dipping 214 when isolated/final; Half-third 21 when followed by another syllable
      return isFinalSyllable ? [2.2, 1.15, 1.55, 3.8] : [2.2, 1.4, 1.15, 1.1];
    case 4:
      return [5.0, 4.1, 2.4, 1.1];
    case 5:
    default:
      return [3.1, 2.7, 2.5];
  }
}

function samplePiecewiseLinear(points: [number, number][], x: number): number {
  if (points.length === 0) return 3.0;
  if (points.length === 1 || x <= points[0][0]) return points[0][1];
  const last = points[points.length - 1];
  if (x >= last[0]) return last[1];

  for (let i = 0; i < points.length - 1; i += 1) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    if (x >= x0 && x <= x1) {
      const span = x1 - x0;
      if (span <= 1e-6) return y0;
      const t = (x - x0) / span;
      return y0 + (y1 - y0) * t;
    }
  }
  return last[1];
}

export function resampleContour(
  points: [number, number][],
  numPoints = 24,
): [number, number][] {
  if (points.length === 0) {
    return Array.from({ length: numPoints }, (_, i) => [
      Number((i / Math.max(1, numPoints - 1)).toFixed(4)),
      3.0,
    ]);
  }
  const sorted = [...points].sort((a, b) => a[0] - b[0]);
  return Array.from({ length: numPoints }, (_, i) => {
    const x = numPoints === 1 ? 0.5 : i / (numPoints - 1);
    const y = samplePiecewiseLinear(sorted, x);
    return [Number(x.toFixed(4)), Number(Math.min(5, Math.max(1, y)).toFixed(3))];
  });
}

/**
 * Generates a normalized 24-point Chao 1–5 target pitch contour for single or multi-syllable Mandarin phrases.
 */
export function buildTargetContourFromToneNumbers(
  toneNumbers?: string,
  pinyin?: string,
  numPoints = 24,
): [number, number][] {
  const tones = parseSurfaceTones(toneNumbers, pinyin);
  const count = tones.length;
  const raw: [number, number][] = [];

  for (let s = 0; s < count; s += 1) {
    const isFinal = s === count - 1;
    const curve = getCanonicalToneCurve(tones[s], isFinal);
    const segStart = s / count;
    const segEnd = (s + 1) / count;
    const innerPad = count > 1 ? (segEnd - segStart) * 0.06 : 0;
    const xStart = segStart + innerPad;
    const xEnd = segEnd - innerPad;

    for (let k = 0; k < curve.length; k += 1) {
      const frac = curve.length === 1 ? 0.5 : k / (curve.length - 1);
      const x = xStart + frac * (xEnd - xStart);
      raw.push([x, curve[k]]);
    }
  }

  return resampleContour(raw, numPoints);
}

/* ============================================================================
 * 2. Pure TypeScript YIN F₀ Pitch Extraction & Chao 1–5 Normalization
 * ========================================================================== */

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function percentile(sortedAsc: number[], p: number): number {
  if (sortedAsc.length === 0) return 0;
  const idx = clamp(p, 0, 1) * (sortedAsc.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sortedAsc[lo];
  const frac = idx - lo;
  return sortedAsc[lo] * (1 - frac) + sortedAsc[hi] * frac;
}

function median3(values: number[]): number[] {
  if (values.length < 3) return [...values];
  const out = new Array<number>(values.length);
  out[0] = values[0];
  out[values.length - 1] = values[values.length - 1];
  for (let i = 1; i < values.length - 1; i += 1) {
    const a = values[i - 1];
    const b = values[i];
    const c = values[i + 1];
    out[i] = a + b + c - Math.min(a, b, c) - Math.max(a, b, c);
  }
  return out;
}

/**
 * Estimates F₀ (Hz) and YIN aperiodicity (0 = pure periodic, 1 = noise) on a single PCM frame.
 */
function yinEstimateFrame(
  samples: Float32Array,
  offset: number,
  frameSize: number,
  sampleRate: number,
  tauMin: number,
  tauMax: number,
): { f0: number | null; cmnd: number } {
  const half = Math.min(Math.floor(frameSize / 2), samples.length - offset - tauMax);
  if (half <= tauMin + 2) {
    return { f0: null, cmnd: 1 };
  }

  const diff = new Float32Array(tauMax + 1);
  const cmnd = new Float32Array(tauMax + 1);
  cmnd[0] = 1;

  let runningSum = 0;
  for (let tau = 1; tau <= tauMax; tau += 1) {
    let sum = 0;
    for (let j = 0; j < half; j += 1) {
      const delta = samples[offset + j] - samples[offset + j + tau];
      sum += delta * delta;
    }
    diff[tau] = sum;
    runningSum += sum;
    cmnd[tau] = runningSum > 1e-12 ? (sum * tau) / runningSum : 1;
  }

  // First local minimum below strict threshold 0.18
  const strictThreshold = 0.18;
  let bestTau = -1;
  for (let tau = tauMin; tau < tauMax; tau += 1) {
    if (cmnd[tau] < strictThreshold) {
      while (tau + 1 < tauMax && cmnd[tau + 1] < cmnd[tau]) {
        tau += 1;
      }
      bestTau = tau;
      break;
    }
  }

  // Fallback to global minimum in [tauMin..tauMax] if reasonably periodic (< 0.34)
  if (bestTau === -1) {
    let minVal = 0.34;
    for (let tau = tauMin; tau <= tauMax; tau += 1) {
      if (cmnd[tau] < minVal) {
        minVal = cmnd[tau];
        bestTau = tau;
      }
    }
  }

  if (bestTau === -1) {
    return { f0: null, cmnd: 1 };
  }

  // Parabolic interpolation around bestTau for sub-sample frequency precision
  let refinedTau = bestTau;
  if (bestTau > tauMin && bestTau < tauMax) {
    const s0 = cmnd[bestTau - 1];
    const s1 = cmnd[bestTau];
    const s2 = cmnd[bestTau + 1];
    const denom = 2 * (s0 - 2 * s1 + s2);
    if (Math.abs(denom) > 1e-9) {
      const shift = clamp((s0 - s2) / denom, -0.5, 0.5);
      refinedTau = bestTau + shift;
    }
  }

  const f0 = sampleRate / refinedTau;
  if (!Number.isFinite(f0) || f0 < 80 || f0 > 450) {
    return { f0: null, cmnd: 1 };
  }

  return { f0, cmnd: cmnd[bestTau] };
}

/**
 * Extracts speaker-normalized Chao 1–5 pitch contour and voice clarity directly from Float32 PCM audio.
 */
export function extractChaoContourFromPcm(
  samples: Float32Array,
  sampleRate: number,
  numPoints = 24,
): PcmAnalysis {
  const safeRate = sampleRate > 0 ? sampleRate : 44100;
  const durationMs = Math.round((samples.length / safeRate) * 1000);

  if (samples.length < Math.round(safeRate * 0.12)) {
    return {
      hasVoice: false,
      voicedDurationMs: 0,
      durationMs,
      clarityScore: 0,
      medianF0Hz: null,
      userContour: [],
    };
  }

  // Downsample to ~16 kHz if sampleRate > 24 kHz for snappy real-time YIN speed
  let pcm = samples;
  let rate = safeRate;
  if (safeRate > 24000) {
    const stride = Math.max(2, Math.round(safeRate / 16000));
    const downLen = Math.floor(samples.length / stride);
    const down = new Float32Array(downLen);
    for (let i = 0; i < downLen; i += 1) {
      down[i] = samples[i * stride];
    }
    pcm = down;
    rate = safeRate / stride;
  }

  const frameSize = clamp(Math.round(rate * 0.032), 256, 1024);
  const hopSize = clamp(Math.round(rate * 0.01), 64, 512);
  const tauMin = Math.max(2, Math.floor(rate / 450));
  const tauMax = Math.min(Math.floor(frameSize / 2) - 2, Math.ceil(rate / 80));

  if (pcm.length < frameSize + hopSize || tauMax <= tauMin + 2) {
    return {
      hasVoice: false,
      voicedDurationMs: 0,
      durationMs,
      clarityScore: 0,
      medianF0Hz: null,
      userContour: [],
    };
  }

  // First pass: per-frame RMS to establish adaptive speech gate
  const frameOffsets: number[] = [];
  const frameRms: number[] = [];
  let peakRms = 0;

  for (let offset = 0; offset + frameSize <= pcm.length; offset += hopSize) {
    let energy = 0;
    for (let j = 0; j < frameSize; j += 1) {
      const v = pcm[offset + j];
      energy += v * v;
    }
    const rms = Math.sqrt(energy / frameSize);
    frameOffsets.push(offset);
    frameRms.push(rms);
    if (rms > peakRms) peakRms = rms;
  }

  const rmsFloor = Math.max(0.008, peakRms * 0.14);

  // Second pass: YIN F₀ extraction on energetic frames
  const voiced: { frameIdx: number; f0: number; cmnd: number; rms: number }[] = [];
  for (let i = 0; i < frameOffsets.length; i += 1) {
    if (frameRms[i] < rmsFloor) continue;
    const { f0, cmnd } = yinEstimateFrame(
      pcm,
      frameOffsets[i],
      frameSize,
      rate,
      tauMin,
      tauMax,
    );
    if (f0 !== null && cmnd < 0.32) {
      voiced.push({ frameIdx: i, f0, cmnd, rms: frameRms[i] });
    }
  }

  const hopMs = (hopSize / rate) * 1000;
  const voicedDurationMs = Math.round(voiced.length * hopMs);
  const hasVoice = voiced.length >= 6 && voicedDurationMs >= 150 && peakRms >= 0.012;

  if (!hasVoice) {
    return {
      hasVoice: false,
      voicedDurationMs,
      durationMs,
      clarityScore: 0,
      medianF0Hz: null,
      userContour: [],
    };
  }

  // Smooth octave/pitch glitches with 3-point median filter
  const smoothedF0 = median3(voiced.map((v) => v.f0));
  const semitones = smoothedF0.map((f) => 12 * Math.log2(f / 100));
  const sortedSt = [...semitones].sort((a, b) => a - b);
  const sortedF0 = [...smoothedF0].sort((a, b) => a - b);

  const p10 = percentile(sortedSt, 0.1);
  const p90 = percentile(sortedSt, 0.9);
  const medianSt = percentile(sortedSt, 0.5);
  const medianF0Hz = Number(percentile(sortedF0, 0.5).toFixed(1));
  const span = p90 - p10;

  // Smoothly blend flat-level anchor (for steady Tone 1 [55]) with speaker p10..p90 range
  // so constant-pitch tones do not amplify ±1 Hz jitter into false 1..5 swings.
  const flatAnchorChao = clamp(1.2 + ((medianSt - 5.5) / 13.5) * 3.65, 1.5, 4.9);
  const dynamicWeight = clamp((span - 1.4) / 2.6, 0, 1);
  const effectiveSpan = Math.max(span, 5.5);

  const firstFrame = voiced[0].frameIdx;
  const lastFrame = voiced[voiced.length - 1].frameIdx;
  const frameSpan = Math.max(1, lastFrame - firstFrame);

  const rawPoints: [number, number][] = voiced.map((item, idx) => {
    const x = (item.frameIdx - firstFrame) / frameSpan;
    const st = semitones[idx];
    const flatChao = clamp(flatAnchorChao + (st - medianSt) / 2.8, 1.0, 5.0);
    const dynChao = clamp(1.2 + ((st - p10) / effectiveSpan) * 3.6, 1.0, 5.0);
    const chao = flatChao * (1 - dynamicWeight) + dynChao * dynamicWeight;
    return [x, chao];
  });

  // Clarity score (0..100) from periodicity (1 - cmnd) + clean speech energy
  const avgPeriodicity =
    voiced.reduce((acc, v) => acc + clamp(1 - v.cmnd / 0.35, 0, 1), 0) / voiced.length;
  const energyFactor = clamp((peakRms - 0.01) / 0.09, 0.35, 1);
  const clarityScore = Math.round(clamp((avgPeriodicity * 0.72 + energyFactor * 0.28) * 100, 15, 100));

  return {
    hasVoice: true,
    voicedDurationMs,
    durationMs,
    clarityScore,
    medianF0Hz,
    userContour: resampleContour(rawPoints, numPoints),
  };
}

/* ============================================================================
 * 3. Tone Contour & ASR Transcript Scoring (Pure Testable Math)
 * ========================================================================== */

/**
 * Compares user Chao 1–5 contour against target Chao contour (0–100%).
 * Combines shape correlation + slope direction agreement + Chao level MAE.
 */
export function scoreToneContours(
  userContour: [number, number][],
  targetContour: [number, number][],
): number {
  if (userContour.length < 2 || targetContour.length < 2) return 0;

  const N = 24;
  const uPts = resampleContour(userContour, N);
  const tPts = resampleContour(targetContour, N);
  const u = uPts.map((p) => p[1]);
  const t = tPts.map((p) => p[1]);

  let meanU = 0;
  let meanT = 0;
  let maeSum = 0;
  for (let i = 0; i < N; i += 1) {
    meanU += u[i];
    meanT += t[i];
    maeSum += Math.abs(u[i] - t[i]);
  }
  meanU /= N;
  meanT /= N;
  const mae = maeSum / N;
  const levelSim = clamp(1 - mae / 2.6, 0, 1);

  let varU = 0;
  let varT = 0;
  let cov = 0;
  for (let i = 0; i < N; i += 1) {
    const du = u[i] - meanU;
    const dt = t[i] - meanT;
    varU += du * du;
    varT += dt * dt;
    cov += du * dt;
  }
  const stdU = Math.sqrt(varU / N);
  const stdT = Math.sqrt(varT / N);

  let shapeSim = 0;
  if (stdU < 0.25 && stdT < 0.25) {
    // Both contours are level tones (e.g. Tone 1 [55])
    shapeSim = 1.0;
  } else if (stdU < 0.25 || stdT < 0.25) {
    // One contour is flat while the other moves clearly
    const maxStd = Math.max(stdU, stdT);
    shapeSim = clamp(0.45 - maxStd * 0.26, 0.05, 0.45);
  } else {
    const corr = clamp(cov / (Math.sqrt(varU * varT) + 1e-9), -1, 1);
    const corrSim = (corr + 1) / 2;

    // First-derivative slope agreement across coarse 6-segment steps
    const step = 4;
    let slopeMatches = 0;
    let slopeCount = 0;
    for (let i = 0; i + step < N; i += step) {
      const su = u[i + step] - u[i];
      const st = t[i + step] - t[i];
      if (Math.abs(st) < 0.15 && Math.abs(su) < 0.25) {
        slopeMatches += 1;
      } else if (su * st > 0) {
        slopeMatches += 1;
      } else if (Math.abs(su - st) < 0.35) {
        slopeMatches += 0.5;
      }
      slopeCount += 1;
    }
    const slopeSim = slopeCount > 0 ? slopeMatches / slopeCount : corrSim;
    shapeSim = corrSim * 0.68 + slopeSim * 0.32;
  }

  const combined = shapeSim * 0.62 + levelSim * 0.38;
  return Math.round(clamp(combined * 100, 0, 100));
}

// Common Mandarin homophone equivalence groups so ASR orthography quirks do not unfairly zero out accurate speech
const HOMOPHONE_GROUPS = [
  '他她它塌',
  '的得地',
  '在再',
  '做作座坐',
  '那哪呐',
  '吧把爸罢',
  '妈麻马骂吗嘛',
  '是事市室试式',
  '有友又右',
  '一衣医依宜移以已意易亿',
  '不布步部',
  '去趣',
  '来莱',
  '好号豪',
  '想响向象像',
  '谢卸',
  '请问',
  '见件建健剑',
  '明名鸣',
  '今金斤津',
  '天添',
  '时十石实识食',
  '回会惠汇',
  '真珍针',
  '对队',
  '起气汽器',
  '没每美妹',
  '和河何合核',
  '要药耀',
  '看刊',
  '知之只织支枝直值指止纸志至治',
  '道到倒岛导',
  '清青轻情晴请庆',
  '茶查察叉差',
  '风峰蜂丰封疯',
  '月越悦阅',
  '心新辛欣薪',
  '爱碍艾',
  '多都',
  '少烧梢',
  '钱前千浅签',
];

const CHAR_TO_GROUPS = new Map<string, Set<number>>();
HOMOPHONE_GROUPS.forEach((group, groupIdx) => {
  for (const ch of group) {
    let set = CHAR_TO_GROUPS.get(ch);
    if (!set) {
      set = new Set<number>();
      CHAR_TO_GROUPS.set(ch, set);
    }
    set.add(groupIdx);
  }
});

function areNearHomophones(a: string, b: string): boolean {
  const ga = CHAR_TO_GROUPS.get(a);
  const gb = CHAR_TO_GROUPS.get(b);
  if (!ga || !gb) return false;
  for (const idx of ga) {
    if (gb.has(idx)) return true;
  }
  return false;
}

function normalizeChineseText(input: string): string {
  return input
    .replace(/[^\u4e00-\u9fff0-9a-zA-Z]/g, '')
    .toLowerCase()
    .trim();
}

function weightedEditDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;

  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const ca = a[i - 1];
      const cb = b[j - 1];
      let subCost = 1;
      if (ca === cb) {
        subCost = 0;
      } else if (areNearHomophones(ca, cb)) {
        subCost = 0.28; // Same/near syllable spoken accurately, different ASR character choice
      }
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + subCost,
      );
    }
  }
  return dp[m][n];
}

/**
 * Evaluates Mandarin ASR hypotheses against target Hanzi (0–100%), stripping punctuation
 * and giving partial credit for common Mandarin homophone substitutions.
 */
export function scoreAsrTranscript(
  hypotheses: string[],
  targetHanzi: string,
  _targetPinyin?: string,
): AsrScoreDetail {
  const cleanTarget = normalizeChineseText(targetHanzi);
  const validHyps = hypotheses
    .map((h) => h.trim())
    .filter((h) => normalizeChineseText(h).length > 0);

  if (!cleanTarget || validHyps.length === 0) {
    return { score: 0, bestTranscript: '' };
  }

  let bestScore = -1;
  let bestTranscript = validHyps[0];

  for (const hyp of validHyps) {
    const cleanHyp = normalizeChineseText(hyp);
    const maxLen = Math.max(cleanTarget.length, cleanHyp.length);
    const dist = weightedEditDistance(cleanTarget, cleanHyp);
    const editSim = clamp(1 - dist / maxLen, 0, 1);

    // Character containment bonus when learner speaks cleanly inside a slightly longer utterance
    let matchedChars = 0;
    const pool = cleanHyp.split('');
    for (const ch of cleanTarget) {
      const exactIdx = pool.indexOf(ch);
      if (exactIdx !== -1) {
        matchedChars += 1;
        pool.splice(exactIdx, 1);
      } else {
        const homoIdx = pool.findIndex((p) => areNearHomophones(ch, p));
        if (homoIdx !== -1) {
          matchedChars += 0.72;
          pool.splice(homoIdx, 1);
        }
      }
    }
    const recallSim = matchedChars / cleanTarget.length;
    const score = Math.round(clamp((editSim * 0.78 + recallSim * 0.22) * 100, 0, 100));

    if (score > bestScore) {
      bestScore = score;
      bestTranscript = hyp;
    }
  }

  return {
    score: Math.max(0, bestScore),
    bestTranscript,
  };
}

function getTierFromScore(score: number): PronunciationTier {
  if (score >= 85) return 'excellent';
  if (score >= 70) return 'good';
  if (score >= 50) return 'fair';
  return 'retry';
}

function buildFeedbackVi(params: {
  hasVoice: boolean;
  mode: 'asr+f0' | 'f0-only';
  overallScore: number;
  asrScore: number | null;
  toneScore: number;
  recognizedText: string;
}): string {
  const { hasVoice, mode, overallScore, asrScore, toneScore, recognizedText } = params;

  if (!hasVoice) {
    return 'Chưa nghe rõ giọng nói — hãy nói rõ hơn gần micro rồi thử lại.';
  }

  if (mode === 'asr+f0' && asrScore !== null) {
    if (overallScore >= 85) {
      return 'Phát âm rất tự nhiên, cả âm tiết lẫn đường thanh điệu đều sát giọng bản ngữ!';
    }
    if (asrScore >= 80 && toneScore < 70) {
      return 'Âm tiết chuẩn nhưng đường thanh điệu còn lệch — hãy quan sát đường F₀ và kéo rõ cao độ hơn.';
    }
    if (asrScore < 65 && toneScore >= 75) {
      return `Cao độ thanh điệu ổn, nhưng thanh mẫu/vận mẫu nghe gần "${recognizedText}" — hãy nghe lại tốc độ 0.75x.`;
    }
    if (overallScore >= 70) {
      return 'Khá tốt! Lặp lại thêm 1–2 lần để giữ cao độ thanh điệu ổn định hơn.';
    }
    return `Hệ thống nghe thành "${recognizedText}" — hãy nghe mẫu chậm 0.75x rồi đọc dứt khoát từng âm tiết.`;
  }

  // f0-only honest acoustic feedback
  if (overallScore >= 85) {
    return 'Đường cao độ thanh điệu F₀ khớp rất sát mẫu chuẩn (chế độ phân tích âm học F₀).';
  }
  if (overallScore >= 70) {
    return 'Hướng thanh điệu khá sát mẫu — so sánh trực tiếp đường F₀ để chỉnh điểm đầu và cuối mượt hơn.';
  }
  if (overallScore >= 50) {
    return 'Cao độ thanh điệu còn lệch ở một số đoạn — hãy nghe mẫu rồi nhấn rõ độ lên/xuống.';
  }
  return 'Đường thanh điệu khác nhiều so với mẫu — nghe lại âm chuẩn và thử đọc chậm rãi hơn.';
}

/**
 * Pure deterministic scoring entry point (used both by live recording sessions and unit tests).
 */
export function evaluatePronunciationFromBuffers(
  input: EvaluateBuffersInput,
): PronunciationResult {
  const { target, samples, sampleRate, asrHypotheses = [], audioUrl = null, durationMsOverride } = input;
  const targetContour = buildTargetContourFromToneNumbers(target.toneNumbers, target.pinyin, 24);
  const pcm = extractChaoContourFromPcm(samples, sampleRate, 24);
  const durationMs = durationMsOverride ?? pcm.durationMs;

  if (!pcm.hasVoice) {
    return {
      overallScore: 0,
      asrScore: null,
      toneScore: 0,
      clarityScore: 0,
      recognizedText: '',
      targetHanzi: target.hanzi,
      audioUrl,
      durationMs,
      hasVoice: false,
      mode: 'f0-only',
      userContour: [],
      targetContour,
      feedbackVi: 'Chưa nghe rõ giọng nói — hãy nói rõ hơn gần micro rồi thử lại.',
      tier: 'retry',
    };
  }

  const toneScore = scoreToneContours(pcm.userContour, targetContour);
  const nonEmptyHyps = asrHypotheses.filter((h) => normalizeChineseText(h).length > 0);
  const hasAsr = nonEmptyHyps.length > 0;

  let mode: 'asr+f0' | 'f0-only' = 'f0-only';
  let asrScore: number | null = null;
  let recognizedText = '';
  let overallScore = 0;

  if (hasAsr) {
    const asr = scoreAsrTranscript(nonEmptyHyps, target.hanzi, target.pinyin);
    mode = 'asr+f0';
    asrScore = asr.score;
    recognizedText = asr.bestTranscript;
    overallScore = Math.round(clamp(asr.score * 0.6 + toneScore * 0.4, 0, 100));
  } else {
    mode = 'f0-only';
    overallScore = Math.round(clamp(toneScore * 0.8 + pcm.clarityScore * 0.2, 0, 100));
  }

  const tier = getTierFromScore(overallScore);
  const feedbackVi = buildFeedbackVi({
    hasVoice: true,
    mode,
    overallScore,
    asrScore,
    toneScore,
    recognizedText,
  });

  return {
    overallScore,
    asrScore,
    toneScore,
    clarityScore: pcm.clarityScore,
    recognizedText,
    targetHanzi: target.hanzi,
    audioUrl,
    durationMs,
    hasVoice: true,
    mode,
    userContour: pcm.userContour,
    targetContour,
    feedbackVi,
    tier,
  };
}

/* ============================================================================
 * 4. Real Microphone Capture Session (MediaRecorder + Live PCM + Parallel ASR)
 * ========================================================================== */

function concatFloat32Chunks(chunks: Float32Array[]): Float32Array {
  let total = 0;
  for (const c of chunks) total += c.length;
  const merged = new Float32Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.length;
  }
  return merged;
}

function selectRecorderMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  return candidates.find((mime) => MediaRecorder.isTypeSupported(mime));
}

/**
 * Starts a real microphone recording session paired with live PCM capture, RMS level meter,
 * playable MediaRecorder capture, and parallel `zh-CN` SpeechRecognition when supported.
 */
export async function startPronunciationSession(
  target: PronunciationTarget,
  callbacks: PronunciationSessionCallbacks = {},
): Promise<PronunciationSessionHandle> {
  if (!isMicrophoneSupported()) {
    const msg = 'Trình duyệt hiện tại không hỗ trợ ghi âm micro.';
    callbacks.onError?.(msg);
    throw new Error(msg);
  }

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
  } catch (err) {
    const name = err instanceof DOMException ? err.name : '';
    const msg =
      name === 'NotAllowedError' || name === 'PermissionDeniedError'
        ? 'Bạn chưa cấp quyền micro. Hãy mở quyền micro cho trình duyệt rồi thử lại.'
        : name === 'NotFoundError'
          ? 'Không tìm thấy micro khả dụng trên thiết bị.'
          : 'Không thể khởi động micro để ghi âm.';
    callbacks.onError?.(msg);
    throw new Error(msg);
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

  const audioCtx = AudioCtx ? new AudioCtx() : null;
  if (audioCtx && audioCtx.state === 'suspended') {
    await audioCtx.resume().catch(() => {
      // Ignore resume error
    });
  }

  const pcmChunks: Float32Array[] = [];
  let sampleRate = audioCtx?.sampleRate ?? 44100;
  let sourceNode: MediaStreamAudioSourceNode | null = null;
  let analyserNode: AnalyserNode | null = null;
  let processorNode: ScriptProcessorNode | null = null;
  let silentGain: GainNode | null = null;
  let rafId: number | null = null;

  if (audioCtx) {
    sourceNode = audioCtx.createMediaStreamSource(stream);
    analyserNode = audioCtx.createAnalyser();
    analyserNode.fftSize = 1024;
    sourceNode.connect(analyserNode);

    // Direct codec-independent Float32 PCM capture routed into a 0-gain sink (zero echo)
    if (typeof audioCtx.createScriptProcessor === 'function') {
      processorNode = audioCtx.createScriptProcessor(2048, 1, 1);
      silentGain = audioCtx.createGain();
      silentGain.gain.value = 0;

      processorNode.onaudioprocess = (event) => {
        const input = event.inputBuffer.getChannelData(0);
        if (input && input.length > 0) {
          pcmChunks.push(new Float32Array(input));
        }
      };

      sourceNode.connect(processorNode);
      processorNode.connect(silentGain);
      silentGain.connect(audioCtx.destination);
    }

    const levelData = new Float32Array(analyserNode.fftSize);
    const pumpLevel = () => {
      if (!analyserNode) return;
      analyserNode.getFloatTimeDomainData(levelData);
      let sumSq = 0;
      for (let i = 0; i < levelData.length; i += 1) {
        sumSq += levelData[i] * levelData[i];
      }
      const rms = Math.sqrt(sumSq / levelData.length);
      const scaled = clamp(rms * 4.5, 0, 1);
      callbacks.onLevel?.(scaled);
      rafId = window.requestAnimationFrame(pumpLevel);
    };
    rafId = window.requestAnimationFrame(pumpLevel);
  }

  // Playable MediaRecorder capture
  const mediaChunks: Blob[] = [];
  let recorder: MediaRecorder | null = null;
  let recorderStoppedPromise: Promise<Blob | null> = Promise.resolve(null);

  if (typeof MediaRecorder !== 'undefined') {
    try {
      const mimeType = selectRecorderMimeType();
      recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          mediaChunks.push(ev.data);
        }
      };
      recorderStoppedPromise = new Promise<Blob | null>((resolve) => {
        if (!recorder) {
          resolve(null);
          return;
        }
        recorder.onstop = () => {
          if (mediaChunks.length === 0) {
            resolve(null);
          } else {
            resolve(new Blob(mediaChunks, { type: recorder?.mimeType || 'audio/webm' }));
          }
        };
        recorder.onerror = () => resolve(null);
      });
      recorder.start(120);
    } catch {
      recorder = null;
    }
  }

  // Parallel zh-CN SpeechRecognition (best-effort; degrades cleanly to F0-only if unavailable)
  const asrHypotheses: string[] = [];
  let recognition: SpeechRecognitionInstanceLike | null = null;
  let asrEndResolve: (() => void) | null = null;
  let asrEnded = false;

  const RecCtor = getSpeechRecognitionCtor();
  if (RecCtor) {
    try {
      recognition = new RecCtor();
      recognition.lang = 'zh-CN';
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 5;

      recognition.onresult = (event) => {
        let interimDisplay = '';
        const latestAlts: string[] = [];

        for (let i = 0; i < event.results.length; i += 1) {
          const result = event.results[i];
          if (!result || result.length === 0) continue;
          if (result[0]?.transcript) {
            interimDisplay += result[0].transcript;
          }
          if (result.isFinal) {
            for (let a = 0; a < result.length; a += 1) {
              const altText = result[a]?.transcript?.trim();
              if (altText) latestAlts.push(altText);
            }
          }
        }

        if (interimDisplay.trim()) {
          callbacks.onInterimTranscript?.(interimDisplay.trim());
          // Always keep the strongest live concatenation as fallback hypothesis
          asrHypotheses.push(interimDisplay.trim());
        }
        for (const alt of latestAlts) {
          asrHypotheses.push(alt);
        }
      };

      recognition.onerror = () => {
        // ASR failure is non-fatal — F0 DSP scoring still runs seamlessly
      };

      recognition.onend = () => {
        asrEnded = true;
        asrEndResolve?.();
      };

      recognition.start();
    } catch {
      recognition = null;
      asrEnded = true;
    }
  } else {
    asrEnded = true;
  }

  const startedAt = Date.now();
  let finalized = false;

  const cleanupResources = () => {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    callbacks.onLevel?.(0);

    try {
      processorNode?.disconnect();
      analyserNode?.disconnect();
      sourceNode?.disconnect();
      silentGain?.disconnect();
    } catch {
      // Ignore disconnect errors
    }
    processorNode = null;
    analyserNode = null;
    sourceNode = null;
    silentGain = null;

    // ALWAYS stop all microphone tracks so browser recording dot turns off immediately
    stream.getTracks().forEach((track) => {
      try {
        track.stop();
      } catch {
        // Ignore
      }
    });

    if (audioCtx && audioCtx.state !== 'closed') {
      void audioCtx.close().catch(() => {
        // Ignore
      });
    }
  };

  const stop = async (): Promise<PronunciationResult> => {
    if (finalized) {
      return evaluatePronunciationFromBuffers({
        target,
        samples: new Float32Array(0),
        sampleRate,
      });
    }
    finalized = true;
    const durationMs = Math.max(0, Date.now() - startedAt);

    // Stop MediaRecorder cleanly before tearing down tracks
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        // Ignore
      }
    }

    // Stop SpeechRecognition and wait briefly (up to 350ms) for final transcript flush
    if (recognition && !asrEnded) {
      const waitForAsr = new Promise<void>((resolve) => {
        asrEndResolve = resolve;
        window.setTimeout(resolve, 350);
      });
      try {
        recognition.stop();
      } catch {
        // Ignore
      }
      await waitForAsr;
    }

    cleanupResources();

    const audioBlob = await Promise.race<Blob | null>([
      recorderStoppedPromise,
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 500)),
    ]);

    const audioUrl = audioBlob ? URL.createObjectURL(audioBlob) : null;

    // Assemble PCM buffer (prefer direct PCM; fallback to decodeAudioData from Blob)
    let samples = concatFloat32Chunks(pcmChunks);
    if (samples.length < 512 && audioBlob && AudioCtx) {
      try {
        const decodeCtx = new AudioCtx();
        const arrayBuf = await audioBlob.arrayBuffer();
        const decoded = await decodeCtx.decodeAudioData(arrayBuf);
        samples = new Float32Array(decoded.getChannelData(0));
        sampleRate = decoded.sampleRate;
        await decodeCtx.close().catch(() => {});
      } catch {
        // Keep whatever PCM we have
      }
    }

    // Deduplicate ASR hypotheses
    const uniqueHyps = Array.from(new Set(asrHypotheses.map((s) => s.trim()).filter(Boolean)));

    return evaluatePronunciationFromBuffers({
      target,
      samples,
      sampleRate,
      asrHypotheses: uniqueHyps,
      audioUrl,
      durationMsOverride: durationMs,
    });
  };

  const cancel = () => {
    if (finalized) return;
    finalized = true;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        // Ignore
      }
    }
    if (recognition) {
      try {
        recognition.abort();
      } catch {
        // Ignore
      }
    }
    cleanupResources();
  };

  return { stop, cancel };
}
