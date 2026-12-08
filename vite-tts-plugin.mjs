import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFile, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const PREFERRED_VOICES = [
  'Tingting',
  'Meijia',
  'Eddy (Chinese (China mainland))',
  'Shelley (Chinese (China mainland))',
];

const MAX_CACHE_ENTRIES = 200;
const audioCache = new Map();
const inFlight = new Map();
let resolvedVoice = undefined; // undefined = untested, null = unavailable, string = working voice

function cacheSet(key, buffer) {
  if (audioCache.has(key)) {
    audioCache.delete(key);
  }
  audioCache.set(key, buffer);
  while (audioCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = audioCache.keys().next().value;
    if (oldestKey !== undefined) {
      audioCache.delete(oldestKey);
    } else {
      break;
    }
  }
}

async function synthesizeWithVoice(voice, wpm, text) {
  const tmpPath = join(tmpdir(), `yuying-tts-${randomUUID()}.wav`);
  try {
    await execFileAsync(
      '/usr/bin/say',
      [
        '-v',
        voice,
        '-r',
        String(wpm),
        '--file-format=WAVE',
        '--data-format=LEI16@22050',
        '-o',
        tmpPath,
        '--',
        text,
      ],
      { timeout: 10000 },
    );
    const bytes = await readFile(tmpPath);
    if (!bytes || bytes.length < 44) {
      throw new Error('Synthesized WAV was empty');
    }
    return bytes;
  } finally {
    await unlink(tmpPath).catch(() => {
      // Ignore cleanup errors
    });
  }
}

async function synthesizeMandarinWav(text, rate) {
  if (resolvedVoice === null) {
    throw new Error('Native macOS Mandarin TTS voice unavailable');
  }

  const clampedRate = Number.isFinite(rate) ? Math.min(1.4, Math.max(0.55, rate)) : 0.92;
  const wpm = Math.round(Math.min(240, Math.max(95, clampedRate * 175)));
  const cacheKey = `${wpm}:${text}`;

  const cached = audioCache.get(cacheKey);
  if (cached) {
    // Refresh LRU position
    cacheSet(cacheKey, cached);
    return { buffer: cached, voice: resolvedVoice ?? PREFERRED_VOICES[0] };
  }

  const existing = inFlight.get(cacheKey);
  if (existing) {
    return existing;
  }

  const job = (async () => {
    const candidates = resolvedVoice ? [resolvedVoice] : PREFERRED_VOICES;
    let lastError = null;

    for (const voice of candidates) {
      try {
        const buffer = await synthesizeWithVoice(voice, wpm, text);
        resolvedVoice = voice;
        cacheSet(cacheKey, buffer);
        return { buffer, voice };
      } catch (err) {
        lastError = err;
      }
    }

    resolvedVoice = null;
    throw lastError ?? new Error('Failed to synthesize Mandarin audio');
  })();

  inFlight.set(cacheKey, job);
  try {
    return await job;
  } finally {
    inFlight.delete(cacheKey);
  }
}

function attachTtsMiddleware(middlewares) {
  middlewares.use(async (req, res, next) => {
    const rawUrl = req.url || '';
    if (!rawUrl.startsWith('/api/tts')) {
      return next();
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.statusCode = 405;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: 'Method not allowed' }));
      return;
    }

    try {
      const parsed = new URL(rawUrl, 'http://localhost');
      const text = (parsed.searchParams.get('text') || '').trim().slice(0, 240);
      const rateParam = parsed.searchParams.get('rate');
      const rate = rateParam ? Number.parseFloat(rateParam) : 0.92;

      if (!text) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ error: 'Missing text query parameter' }));
        return;
      }

      const { buffer, voice } = await synthesizeMandarinWav(text, rate);

      res.statusCode = 200;
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Content-Length', String(buffer.length));
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.setHeader('X-TTS-Voice', encodeURIComponent(voice));
      if (req.method === 'HEAD') {
        res.end();
      } else {
        res.end(buffer);
      }
    } catch (err) {
      res.statusCode = 503;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(
        JSON.stringify({
          error: 'TTS unavailable',
          detail: err instanceof Error ? err.message : 'Unknown error',
        }),
      );
    }
  });
}

/**
 * Vite plugin providing GET /api/tts?text=...&rate=... in both dev and preview servers.
 */
export function mandarinTtsPlugin() {
  return {
    name: 'yuying-mandarin-tts',
    configureServer(server) {
      attachTtsMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachTtsMiddleware(server.middlewares);
    },
  };
}
