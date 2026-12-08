/**
 * Static-First Triple-Layer Acoustic & Speech Engine for 语影学堂 (Yǔyǐng Academy)
 * - Layer 1 (Primary — 100% Static / GitHub Pages): Pre-generated native macOS Tingting (zh-CN)
 *   AAC (.m4a) clips mapped via `STATIC_AUDIO_MANIFEST`, played via HTML5 Audio with
 *   `preservesPitch = true` so 0.75x / 1.0x playback is crisp, instant, and zero-backend.
 * - Layer 2 (Dev/Preview Dynamic Fallback): Local Vite `/api/tts` native WAV synthesis for
 *   any ad-hoc text not present in the static manifest.
 * - Layer 3 (Universal Fallback): Hardened Web Speech API (`zh-CN`) with voice pre-warming,
 *   Chrome/macOS `cancel()` race fix, GC utterance retention, and `onstart` watchdog.
 * - Web Audio API Chao F0 Pitch Contour Synthesizer (5-level scale: 1..5)
 * - Subtle acoustic pentatonic UI feedback chimes
 * - Web Speech Recognition (zh-CN) wrapper with feature detection
 */

import { STATIC_AUDIO_MANIFEST } from '../data/staticAudioManifest';

export interface SpeakMandarinOptions {
  rate?: number;
  pitch?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (reason: string) => void;
}

export interface SpeakResult {
  usedSpeechSynthesis: boolean;
  engine?: 'static-audio' | 'api-tts' | 'web-speech' | 'visual-fallback';
  voiceName?: string;
  fallbackMessage?: string;
}

export interface SpeechRecognitionHandle {
  stop: () => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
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
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

type PitchPreservingAudioElement = HTMLAudioElement & {
  preservesPitch?: boolean;
  mozPreservesPitch?: boolean;
  webkitPreservesPitch?: boolean;
};

/* ============================================================================
 * Shared Audio & Playback State
 * ========================================================================== */

let sharedAudioCtx: AudioContext | null = null;
let playbackGen = 0;
let activeAudioEl: HTMLAudioElement | null = null;
let activeAbortController: AbortController | null = null;
let activeUtterance: SpeechSynthesisUtterance | null = null;
let activeTimers: number[] = [];
let activeOnEndCleanup: (() => void) | null = null;

// In-memory LRU objectURL cache for /api/tts WAV clips
const MAX_AUDIO_CACHE = 180;
const ttsUrlCache = new Map<string, { url: string; voiceName: string }>();

// Track /api/tts availability (retry after 60s if previously unavailable)
let apiTtsUnavailableUntil = 0;

// Pre-warm Web Speech voices so getVoices() is populated before first user click
let cachedVoices: SpeechSynthesisVoice[] = [];
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  const refreshVoices = () => {
    try {
      const list = window.speechSynthesis.getVoices();
      if (list.length > 0) cachedVoices = list;
    } catch {
      // Ignore restricted environments
    }
  };
  refreshVoices();
  window.speechSynthesis.onvoiceschanged = refreshVoices;
}

/**
 * Normalizes Mandarin text identically to `scripts/generate-static-audio.mjs`
 * so manifest lookups always match cleanly.
 */
export function normalizeMandarinKey(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

function resolveStaticAudioUrl(filename: string): string {
  const baseUrl = import.meta.env.BASE_URL || '/';
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return `${normalizedBase}audio/${filename}`;
}

function registerTimer(id: number): number {
  activeTimers.push(id);
  return id;
}

function clearAllTimers(): void {
  if (typeof window === 'undefined') return;
  for (const id of activeTimers) {
    window.clearTimeout(id);
  }
  activeTimers = [];
}

function setCachedTtsUrl(key: string, entry: { url: string; voiceName: string }): void {
  if (ttsUrlCache.has(key)) {
    ttsUrlCache.delete(key);
  }
  ttsUrlCache.set(key, entry);
  while (ttsUrlCache.size > MAX_AUDIO_CACHE) {
    const oldestKey = ttsUrlCache.keys().next().value;
    if (oldestKey === undefined) break;
    const evicted = ttsUrlCache.get(oldestKey);
    ttsUrlCache.delete(oldestKey);
    if (evicted) {
      URL.revokeObjectURL(evicted.url);
    }
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {
      // Ignore autoplay block until user gesture
    });
  }
  return sharedAudioCtx;
}

/**
 * Ranks available browser voices so natural Mandarin (zh-CN) voices are picked first.
 */
function selectBestMandarinVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const liveVoices = window.speechSynthesis.getVoices();
  const voices = liveVoices.length > 0 ? liveVoices : cachedVoices;
  if (!voices.length) return null;

  const preferredKeywords = [
    'Tingting',
    'Ting-Ting',
    'Meijia',
    'Xiaoxiao',
    'Yunxi',
    'Google 普通话',
    'Microsoft',
    'Chinese',
  ];

  const zhCnVoices = voices.filter((v) => {
    const lang = v.lang.toLowerCase().replace('_', '-');
    return lang === 'zh-cn' || lang.startsWith('zh-hans') || lang === 'cmn-hans-cn';
  });

  const zhFallbackVoices = voices.filter((v) => {
    const lang = v.lang.toLowerCase().replace('_', '-');
    return (
      lang.startsWith('zh') ||
      lang.startsWith('cmn') ||
      /chinese|mandarin|普通话|tingting|meijia/i.test(v.name)
    );
  });

  const pool = zhCnVoices.length > 0 ? zhCnVoices : zhFallbackVoices;
  if (!pool.length) return null;

  const scored = [...pool].sort((a, b) => {
    const scoreOf = (v: SpeechSynthesisVoice) => {
      let score = 0;
      const lang = v.lang.toLowerCase().replace('_', '-');
      if (lang === 'zh-cn') score += 25;
      else if (lang.startsWith('zh-hans') || lang.startsWith('cmn')) score += 18;
      if (preferredKeywords.some((kw) => v.name.toLowerCase().includes(kw.toLowerCase()))) score += 15;
      if (!v.localService) score += 4;
      return score;
    };
    return scoreOf(b) - scoreOf(a);
  });

  return scored[0] ?? null;
}

/**
 * Check whether browser speech synthesis has a usable engine.
 */
export function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

/**
 * Cleanly stops any active static/TTS HTML5 Audio clip, in-flight `/api/tts` fetch,
 * Web Speech utterance, or visual fallback timer.
 */
export function stopMandarinSpeech(): void {
  playbackGen += 1;
  clearAllTimers();

  if (activeAbortController) {
    activeAbortController.abort();
    activeAbortController = null;
  }

  if (activeAudioEl) {
    try {
      activeAudioEl.onplay = null;
      activeAudioEl.onended = null;
      activeAudioEl.onerror = null;
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
    } catch {
      // Ignore audio element stop errors
    }
    activeAudioEl = null;
  }

  if (activeUtterance) {
    activeUtterance.onstart = null;
    activeUtterance.onend = null;
    activeUtterance.onerror = null;
    activeUtterance = null;
  }

  if (isSpeechSynthesisSupported()) {
    try {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // Ignore speechSynthesis cancel errors
    }
  }

  if (activeOnEndCleanup) {
    const cleanup = activeOnEndCleanup;
    activeOnEndCleanup = null;
    cleanup();
  }
}

/**
 * Internal Layer 3: Hardened Web Speech API fallback (handles Chrome/macOS cancel race & GC).
 */
function speakViaWebSpeechFallback(
  cleanText: string,
  rate: number,
  pitch: number,
  gen: number,
  options: SpeakMandarinOptions,
  finish: () => void,
): void {
  if (gen !== playbackGen) return;

  const runVisualCadence = () => {
    if (gen !== playbackGen) return;
    options.onStart?.();
    const estimatedMs = Math.max(850, Math.min(4500, cleanText.length * (340 / rate)));
    registerTimer(window.setTimeout(finish, estimatedMs));
  };

  if (!isSpeechSynthesisSupported()) {
    runVisualCadence();
    return;
  }

  try {
    const synth = window.speechSynthesis;
    const needsDelay = synth.speaking || synth.pending;
    if (needsDelay) {
      synth.cancel();
    }

    const startSpeak = () => {
      if (gen !== playbackGen) return;
      try {
        synth.resume();
        const utterance = new SpeechSynthesisUtterance(cleanText);
        utterance.lang = 'zh-CN';
        utterance.rate = rate;
        utterance.pitch = pitch;
        utterance.volume = 1;

        const bestVoice = selectBestMandarinVoice();
        if (bestVoice) {
          utterance.voice = bestVoice;
        }

        // Retain reference so Chrome GC cannot kill utterance mid-playback
        activeUtterance = utterance;
        let started = false;

        utterance.onstart = () => {
          if (gen !== playbackGen) return;
          started = true;
          options.onStart?.();
        };

        utterance.onend = () => {
          if (gen !== playbackGen) return;
          finish();
        };

        utterance.onerror = (event) => {
          if (gen !== playbackGen) return;
          if (event.error !== 'interrupted' && event.error !== 'canceled') {
            options.onError?.(`Lỗi tổng hợp giọng nói (${event.error}).`);
          }
          finish();
        };

        // Watchdog: if Chrome silently stalls without firing onstart, trigger visual cadence
        registerTimer(
          window.setTimeout(() => {
            if (gen !== playbackGen || started) return;
            options.onStart?.();
          }, 900),
        );

        // Safety upper bound in case onend never fires
        const safetyMs = Math.max(2600, Math.min(14000, cleanText.length * (720 / rate)));
        registerTimer(window.setTimeout(finish, safetyMs));

        synth.speak(utterance);
      } catch {
        runVisualCadence();
      }
    };

    if (needsDelay) {
      registerTimer(window.setTimeout(startSpeak, 50));
    } else {
      startSpeak();
    }
  } catch {
    runVisualCadence();
  }
}

/**
 * Internal Layer 1: Pre-generated static AAC (.m4a) playback with pitch-preserving speed control.
 */
function tryPlayStaticAudio(
  filename: string,
  cleanText: string,
  rate: number,
  gen: number,
  options: SpeakMandarinOptions,
  finish: () => void,
): Promise<boolean> {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') {
    return Promise.resolve(false);
  }

  return new Promise<boolean>((resolve) => {
    const url = resolveStaticAudioUrl(filename);
    const audio = new Audio(url) as PitchPreservingAudioElement;
    audio.preload = 'auto';
    audio.volume = 1;
    audio.preservesPitch = true;
    audio.mozPreservesPitch = true;
    audio.webkitPreservesPitch = true;
    audio.playbackRate = rate;

    activeAudioEl = audio;
    let settled = false;
    let started = false;

    const markStarted = () => {
      if (gen !== playbackGen || started) return;
      started = true;
      options.onStart?.();
      if (!settled) {
        settled = true;
        resolve(true);
      }
    };

    audio.onplay = markStarted;
    audio.onended = () => {
      if (gen !== playbackGen) return;
      finish();
    };
    audio.onerror = () => {
      if (gen !== playbackGen) {
        if (!settled) {
          settled = true;
          resolve(true);
        }
        return;
      }
      if (!started && !settled) {
        // Static file failed to load before starting -> allow Layer 2 / Layer 3 fallback
        settled = true;
        activeAudioEl = null;
        resolve(false);
      } else {
        finish();
      }
    };

    const safetyMs = Math.max(4000, Math.min(20000, cleanText.length * (950 / rate)));
    registerTimer(window.setTimeout(finish, safetyMs));

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          if (gen !== playbackGen) {
            audio.pause();
            if (!settled) {
              settled = true;
              resolve(true);
            }
            return;
          }
          // Re-apply playbackRate after play() for Safari consistency
          audio.playbackRate = rate;
          markStarted();
        })
        .catch(() => {
          if (gen !== playbackGen) {
            if (!settled) {
              settled = true;
              resolve(true);
            }
            return;
          }
          if (!settled) {
            settled = true;
            activeAudioEl = null;
            resolve(false);
          }
        });
    } else {
      markStarted();
    }
  });
}

/**
 * Internal Layer 2: Local Vite `/api/tts` WAV playback via HTML5 Audio with objectURL cache.
 */
async function tryPlayApiTts(
  cleanText: string,
  rate: number,
  gen: number,
  options: SpeakMandarinOptions,
  finish: () => void,
): Promise<boolean> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined' || typeof Audio === 'undefined') {
    return false;
  }
  if (Date.now() < apiTtsUnavailableUntil) {
    return false;
  }

  const normalizedRate = Number(rate.toFixed(2));
  const cacheKey = `${normalizedRate}:${cleanText}`;

  try {
    let cached = ttsUrlCache.get(cacheKey);
    if (!cached) {
      const controller = new AbortController();
      activeAbortController = controller;

      const endpoint = `/api/tts?text=${encodeURIComponent(cleanText)}&rate=${encodeURIComponent(String(normalizedRate))}`;
      const res = await fetch(endpoint, { signal: controller.signal });

      if (gen !== playbackGen) return true; // Stopped by newer call; do not fall back

      if (!res.ok) {
        if (res.status === 404 || res.status === 503) {
          apiTtsUnavailableUntil = Date.now() + 60_000;
        }
        return false;
      }

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('audio/')) {
        apiTtsUnavailableUntil = Date.now() + 60_000;
        return false;
      }

      const blob = await res.blob();
      if (gen !== playbackGen) return true;
      if (blob.size < 44) return false;

      const voiceHeader = res.headers.get('x-tts-voice');
      const voiceName = voiceHeader ? decodeURIComponent(voiceHeader) : 'Tingting (zh-CN)';
      const url = URL.createObjectURL(blob);
      cached = { url, voiceName };
      setCachedTtsUrl(cacheKey, cached);
    }

    if (gen !== playbackGen) return true;

    const audio = new Audio(cached.url);
    audio.preload = 'auto';
    audio.volume = 1;
    activeAudioEl = audio;

    let started = false;
    const markStarted = () => {
      if (gen !== playbackGen || started) return;
      started = true;
      options.onStart?.();
    };

    audio.onplay = markStarted;
    audio.onended = () => {
      if (gen !== playbackGen) return;
      finish();
    };
    audio.onerror = () => {
      if (gen !== playbackGen) return;
      finish();
    };

    const safetyMs = Math.max(4000, Math.min(20000, cleanText.length * (900 / rate)));
    registerTimer(window.setTimeout(finish, safetyMs));

    await audio.play();
    if (gen !== playbackGen) {
      audio.pause();
      return true;
    }
    markStarted();
    return true;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return true; // Intentionally canceled
    }
    return false;
  }
}

/**
 * Speaks Simplified Mandarin Chinese.
 * Priority 1: Static pre-generated Tingting (.m4a) clip from `STATIC_AUDIO_MANIFEST` (zero backend).
 * Priority 2: Local Vite `/api/tts` WAV synthesis (dev/preview fallback for ad-hoc strings).
 * Priority 3: Hardened Web Speech API (`zh-CN`) or visual cadence fallback.
 */
export function speakMandarin(
  text: string,
  rateOrOptions: number | SpeakMandarinOptions = 0.92,
  extraOptions?: Omit<SpeakMandarinOptions, 'rate'>,
): SpeakResult {
  const options: SpeakMandarinOptions =
    typeof rateOrOptions === 'number'
      ? { rate: rateOrOptions, ...extraOptions }
      : rateOrOptions;

  const rate = Math.min(1.4, Math.max(0.55, options.rate ?? 0.92));
  const pitch = options.pitch ?? 1.0;

  stopMandarinSpeech();

  const cleanText = normalizeMandarinKey(text);
  if (!cleanText) {
    options.onEnd?.();
    return { usedSpeechSynthesis: false, engine: 'visual-fallback' };
  }

  const gen = ++playbackGen;
  let ended = false;

  const finish = () => {
    if (ended) return;
    ended = true;
    if (gen === playbackGen) {
      clearAllTimers();
      activeAudioEl = null;
      activeAbortController = null;
      if (activeUtterance) {
        activeUtterance.onstart = null;
        activeUtterance.onend = null;
        activeUtterance.onerror = null;
        activeUtterance = null;
      }
      activeOnEndCleanup = null;
    }
    options.onEnd?.();
  };

  activeOnEndCleanup = finish;

  const staticFilename = STATIC_AUDIO_MANIFEST[cleanText];
  if (staticFilename) {
    void tryPlayStaticAudio(staticFilename, cleanText, rate, gen, options, finish).then((handled) => {
      if (handled || gen !== playbackGen || ended) return;
      // Fallback to /api/tts -> Web Speech if static clip could not play
      void tryPlayApiTts(cleanText, rate, gen, options, finish).then((apiHandled) => {
        if (!apiHandled && gen === playbackGen && !ended) {
          speakViaWebSpeechFallback(cleanText, rate, pitch, gen, options, finish);
        }
      });
    });

    return {
      usedSpeechSynthesis: true,
      engine: 'static-audio',
      voiceName: 'Tingting (zh-CN · Static AAC)',
    };
  }

  const useApi = Date.now() >= apiTtsUnavailableUntil;
  if (useApi) {
    void tryPlayApiTts(cleanText, rate, gen, options, finish).then((handled) => {
      if (!handled && gen === playbackGen && !ended) {
        speakViaWebSpeechFallback(cleanText, rate, pitch, gen, options, finish);
      }
    });
    return {
      usedSpeechSynthesis: true,
      engine: 'api-tts',
      voiceName: 'Tingting (zh-CN · Native WAV)',
    };
  }

  speakViaWebSpeechFallback(cleanText, rate, pitch, gen, options, finish);
  const bestVoice = selectBestMandarinVoice();
  return {
    usedSpeechSynthesis: isSpeechSynthesisSupported(),
    engine: isSpeechSynthesisSupported() ? 'web-speech' : 'visual-fallback',
    voiceName: bestVoice?.name,
  };
}

/**
 * Maps Chao 5-level tone pitch scale (1 = lowest, 5 = highest) to an ergonomic
 * Mandarin F0 fundamental frequency (Hz) modeled around a warm mezzo/tenor pitch range.
 * 1 -> ~150 Hz, 2 -> ~182 Hz, 3 -> ~220 Hz, 4 -> ~265 Hz, 5 -> ~320 Hz (log-spaced).
 */
function chaoLevelToHz(level: number): number {
  const clamped = Math.min(5.2, Math.max(0.8, level));
  const baseHz = 150;
  const semitones = (clamped - 1) * 3.28;
  return baseHz * Math.pow(2, semitones / 12);
}

/**
 * Synthesizes a smooth, acoustic Mandarin F0 pitch contour using Web Audio API.
 * Accepts either 1D Chao pitch arrays (e.g. [5, 5], [3, 5], [2, 1, 4], [5, 1])
 * or normalized [x, pitch] tuples from ToneInfo.chaoPoints.
 */
export function playToneContour(
  chaoPoints: number[] | [number, number][],
  durationMs = 540,
): void {
  const ctx = getAudioContext();
  if (!ctx || !chaoPoints.length) return;

  const now = ctx.currentTime + 0.02;
  const durationSec = Math.max(0.18, Math.min(1.6, durationMs / 1000));

  const points: [number, number][] = Array.isArray(chaoPoints[0])
    ? (chaoPoints as [number, number][])
    : (chaoPoints as number[]).map((pitch, idx, arr) => [
        arr.length === 1 ? 0.5 : idx / (arr.length - 1),
        pitch,
      ]);

  const sorted = [...points].sort((a, b) => a[0] - b[0]);

  const oscMain = ctx.createOscillator();
  const oscHarmonic = ctx.createOscillator();
  const harmonicGain = ctx.createGain();
  const masterGain = ctx.createGain();
  const filter = ctx.createBiquadFilter();

  oscMain.type = 'triangle';
  oscHarmonic.type = 'sine';
  harmonicGain.gain.value = 0.22;

  filter.type = 'lowpass';
  filter.frequency.value = 1150;
  filter.Q.value = 0.9;

  masterGain.gain.setValueAtTime(0.0001, now);
  masterGain.gain.linearRampToValueAtTime(0.24, now + 0.045);
  masterGain.gain.setValueAtTime(0.22, now + Math.max(0.06, durationSec - 0.09));
  masterGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  const startFreq = chaoLevelToHz(sorted[0][1]);
  oscMain.frequency.setValueAtTime(startFreq, now);
  oscHarmonic.frequency.setValueAtTime(startFreq * 2, now);

  if (sorted.length === 1) {
    const endTime = now + Math.min(durationSec, 0.22);
    oscMain.frequency.setValueAtTime(startFreq, endTime);
    oscHarmonic.frequency.setValueAtTime(startFreq * 2, endTime);
  } else {
    for (let i = 1; i < sorted.length; i += 1) {
      const [xNorm, chaoPitch] = sorted[i];
      const t = now + Math.min(1, Math.max(0.02, xNorm)) * durationSec;
      const targetFreq = chaoLevelToHz(chaoPitch);
      oscMain.frequency.exponentialRampToValueAtTime(targetFreq, t);
      oscHarmonic.frequency.exponentialRampToValueAtTime(targetFreq * 2, t);
    }
  }

  oscMain.connect(filter);
  oscHarmonic.connect(harmonicGain);
  harmonicGain.connect(filter);
  filter.connect(masterGain);
  masterGain.connect(ctx.destination);

  oscMain.start(now);
  oscHarmonic.start(now);
  oscMain.stop(now + durationSec + 0.04);
  oscHarmonic.stop(now + durationSec + 0.04);
}

/**
 * Plays subtle, pleasant acoustic chimes inspired by pentatonic Chinese chime bells (编钟).
 */
export function playUiChime(type: 'correct' | 'wrong' | 'complete'): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + 0.01;

  const playNote = (freq: number, offsetSec: number, durSec: number, gainPeak: number) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + offsetSec);

    gain.gain.setValueAtTime(0.0001, now + offsetSec);
    gain.gain.linearRampToValueAtTime(gainPeak, now + offsetSec + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + offsetSec + durSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + offsetSec);
    osc.stop(now + offsetSec + durSec + 0.03);
  };

  if (type === 'correct') {
    playNote(587.33, 0, 0.24, 0.14);
    playNote(880.0, 0.08, 0.34, 0.15);
  } else if (type === 'wrong') {
    playNote(261.63, 0, 0.18, 0.12);
    playNote(233.08, 0.09, 0.24, 0.1);
  } else {
    playNote(587.33, 0, 0.28, 0.12);
    playNote(659.25, 0.09, 0.28, 0.12);
    playNote(880.0, 0.18, 0.34, 0.14);
    playNote(1174.66, 0.28, 0.55, 0.16);
  }
}

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/**
 * Returns true if browser supports Web Speech Recognition API.
 */
export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

/**
 * Starts Mandarin (zh-CN) speech recognition for interactive speaking practice.
 * Returns a handle with `.stop()` to cancel early, or null if unsupported.
 */
export function startSpeechRecognition(
  onResult: (transcript: string, isFinal: boolean, confidence: number) => void,
  onError?: (errorMessage: string) => void,
  onEnd?: () => void,
): SpeechRecognitionHandle | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    onError?.(
      'Trình duyệt hiện tại chưa hỗ trợ nhận diện giọng nói Web Speech (khuyên dùng Chrome hoặc Edge).',
    );
    return null;
  }

  try {
    const recognition = new Ctor();
    recognition.lang = 'zh-CN';
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      let transcript = '';
      let isFinal = false;
      let confidence = 0.85;

      for (let i = 0; i < event.results.length; i += 1) {
        const res = event.results[i];
        if (res && res[0]) {
          transcript += res[0].transcript;
          confidence = res[0].confidence || confidence;
          if (res.isFinal) isFinal = true;
        }
      }

      if (transcript.trim()) {
        onResult(transcript.trim(), isFinal, confidence);
      }
    };

    recognition.onerror = (event) => {
      const errorMap: Record<string, string> = {
        'not-allowed': 'Chưa cấp quyền micro. Hãy cho phép micro trên trình duyệt để luyện nói.',
        'no-speech': 'Chưa thu được giọng nói tiếng Trung. Hãy thử nói rõ và gần micro hơn.',
        'audio-capture': 'Không tìm thấy thiết bị micro khả dụng.',
        network: 'Cần kết nối mạng để dịch vụ nhận diện giọng nói trình duyệt hoạt động.',
        aborted: 'Đã dừng ghi âm.',
      };
      onError?.(errorMap[event.error] ?? `Lỗi nhận diện giọng nói: ${event.error}`);
    };

    recognition.onend = () => {
      onEnd?.();
    };

    recognition.start();

    return {
      stop: () => {
        try {
          recognition.stop();
        } catch {
          // Ignore double-stop
        }
      },
    };
  } catch {
    onError?.('Không thể khởi động bộ nhận diện giọng nói.');
    return null;
  }
}
