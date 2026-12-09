#!/usr/bin/env node
/**
 * Pre-generates static Mandarin (zh_CN Tingting) AAC (.m4a) audio clips
 * for every playable utterance across 语影学堂 (Yǔyǐng Academy) so GitHub Pages
 * serves instant, studio-clear native pronunciation with zero backend required.
 *
 * Usage: npm run generate:audio
 */

import { execFile } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readdir, readFile, stat, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { createServer } from 'vite';

const execFileAsync = promisify(execFile);

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = resolve(__dirname, '..');
const AUDIO_DIR = join(PROJECT_ROOT, 'public', 'audio');
const MANIFEST_PATH = join(PROJECT_ROOT, 'src', 'data', 'staticAudioManifest.ts');

const PREFERRED_VOICES = [
  'Tingting',
  'Meijia',
  'Eddy (Chinese (China mainland))',
  'Shelley (Chinese (China mainland))',
];

const SAY_RATE_WPM = 168; // Crisp, natural Putonghua speed (client adjusts 0.75x/1.0x with preservesPitch)
const CONCURRENCY = 8;

export function normalizeMandarinKey(text) {
  return String(text ?? '')
    .trim()
    .replace(/\s+/g, ' ');
}

function hashText(normalized) {
  return createHash('sha1').update(normalized, 'utf8').digest('hex').slice(0, 12);
}

function addText(set, value) {
  if (typeof value !== 'string') return;
  const clean = normalizeMandarinKey(value);
  // Only include non-empty strings containing at least one CJK character
  if (clean && /[\u4e00-\u9fff]/.test(clean)) {
    set.add(clean);
  }
}

async function collectAllPlayableTexts() {
  const texts = new Set();

  // 1. Navbar audio diagnostic sample
  addText(texts, '你好，欢迎来到语影学堂');

  // 2. Hero live tones (CinematicHero.tsx)
  for (const ch of ['妈', '麻', '马', '骂', '吗']) {
    addText(texts, ch);
  }

  // 3. Extract contrastive examples from AcademicFrameworkView.tsx (`correctZh: '...'`)
  const frameworkSrc = await readFile(
    join(PROJECT_ROOT, 'src', 'components', 'AcademicFrameworkView.tsx'),
    'utf8',
  );
  for (const m of frameworkSrc.matchAll(/correctZh:\s*'([^']+)'/g)) {
    addText(texts, m[1]);
  }
  for (const m of frameworkSrc.matchAll(/correctZh:\s*"([^"]+)"/g)) {
    addText(texts, m[1]);
  }

  // 4. Load all structured TypeScript data modules cleanly via Vite SSR loader
  const vite = await createServer({
    root: PROJECT_ROOT,
    logLevel: 'silent',
    server: { middlewareMode: true },
  });

  try {
    const curriculum = await vite.ssrLoadModule('/src/data/curriculum.ts');
    const phonetics = await vite.ssrLoadModule('/src/data/phonetics.ts');
    const phrases = await vite.ssrLoadModule('/src/data/phrases.ts');
    const dialogues = await vite.ssrLoadModule('/src/data/dialogues.ts');
    const cinemaMedia = await vite.ssrLoadModule('/src/data/cinemaMedia.ts');
    const vocabulary = await vite.ssrLoadModule('/src/data/vocabulary.ts');
    let lessons = null;
    try {
      lessons = await vite.ssrLoadModule('/src/data/lessons.ts');
    } catch {
      lessons = null;
    }

    // Curriculum stages & grammar patterns
    for (const stage of curriculum.CURRICULUM_STAGES ?? []) {
      for (const m of stage.canDoMilestones ?? []) {
        addText(texts, m.sampleZh);
      }
    }
    for (const gram of curriculum.GRAMMAR_PATTERNS ?? []) {
      for (const ex of gram.examples ?? []) {
        addText(texts, ex.hanzi);
      }
    }

    // Phonetics: tones, sandhi, phonemes, quiz
    for (const tone of phonetics.TONE_LIST ?? []) {
      addText(texts, tone.example?.hanzi);
      for (const ex of tone.extraExamples ?? []) {
        addText(texts, ex.hanzi);
      }
    }
    for (const rule of phonetics.TONE_SANDHI_RULES ?? []) {
      for (const ex of rule.examples ?? []) {
        addText(texts, ex.hanzi);
      }
    }
    for (const ph of phonetics.PHONEME_LIST ?? []) {
      addText(texts, ph.sampleWord?.hanzi);
      addText(texts, ph.minimalPair?.a?.hanzi);
      addText(texts, ph.minimalPair?.b?.hanzi);
    }
    for (const q of phonetics.TONE_QUIZ_ITEMS ?? []) {
      addText(texts, q.audioTextZh);
      addText(texts, q.hanzi);
    }
    for (const item of phonetics.PINYIN_CHART_DATA ?? []) {
      addText(texts, item.sampleHanzi);
    }

    // Guided Course Lessons (A0–A1 HSKK mini prompts & sample answers)
    for (const lesson of lessons?.GUIDED_LESSONS ?? []) {
      const prompt = lesson.step4Output?.hskkPrompt;
      if (prompt) {
        addText(texts, prompt.promptZh);
        addText(texts, prompt.sampleAnswerZh);
      }
    }

    // Basic Everyday Phrases
    for (const p of phrases.BASIC_PHRASES ?? []) {
      addText(texts, p.hanzi);
    }

    // Interactive Dialogue Scenes (turns, glosses, branching choices)
    for (const scene of dialogues.DIALOGUE_SCENES ?? []) {
      for (const turn of scene.turns ?? []) {
        addText(texts, turn.hanzi);
        for (const g of turn.glosses ?? []) {
          addText(texts, g.hanzi);
        }
        for (const c of turn.userChoices ?? []) {
          addText(texts, c.hanzi);
        }
      }
    }

    // Iconic Movies & Mandarin Songs (lines, glosses, cloze words, real-life bridges)
    for (const item of cinemaMedia.CINEMA_MEDIA_ITEMS ?? []) {
      for (const line of item.lines ?? []) {
        addText(texts, line.hanzi);
        for (const g of line.glosses ?? []) {
          addText(texts, g.hanzi);
        }
        addText(texts, line.clozeWord?.hanzi);
      }
      for (const bridge of item.realLifeBridges ?? []) {
        addText(texts, bridge.expressionZh);
        addText(texts, bridge.exampleZh);
      }
    }

    // Vocabulary SRS Cards & Syntax Exercises
    for (const card of vocabulary.VOCAB_CARDS ?? []) {
      addText(texts, card.hanzi);
      addText(texts, card.exampleZh);
    }
    for (const ex of vocabulary.SYNTAX_EXERCISES ?? []) {
      addText(texts, ex.correctSentenceZh);
      for (const tok of ex.tokens ?? []) {
        addText(texts, tok.hanzi);
      }
    }
  } finally {
    await vite.close();
  }

  return Array.from(texts).sort((a, b) => a.localeCompare(b, 'zh-Hans'));
}

async function detectVoice() {
  for (const voice of PREFERRED_VOICES) {
    const tmpAiff = join(tmpdir(), `yuying-probe-${randomUUID()}.aiff`);
    try {
      await execFileAsync('/usr/bin/say', ['-v', voice, '-o', tmpAiff, '--', '你好'], {
        timeout: 8000,
      });
      await unlink(tmpAiff).catch(() => {});
      return voice;
    } catch {
      await unlink(tmpAiff).catch(() => {});
    }
  }
  throw new Error('No macOS Mandarin TTS voice found (expected Tingting / Meijia).');
}

async function synthesizeM4a(voice, text, outPath) {
  const tmpAiff = join(tmpdir(), `yuying-gen-${randomUUID()}.aiff`);
  try {
    await execFileAsync(
      '/usr/bin/say',
      ['-v', voice, '-r', String(SAY_RATE_WPM), '-o', tmpAiff, '--', text],
      { timeout: 15000 },
    );
    await execFileAsync(
      '/usr/bin/afconvert',
      ['-f', 'm4af', '-d', 'aac', '-b', '48000', tmpAiff, outPath],
      { timeout: 15000 },
    );
  } finally {
    await unlink(tmpAiff).catch(() => {});
  }
}

async function fileExistsNonEmpty(filePath) {
  try {
    const info = await stat(filePath);
    return info.isFile() && info.size > 512;
  } catch {
    return false;
  }
}

async function main() {
  const t0 = Date.now();
  await mkdir(AUDIO_DIR, { recursive: true });

  console.log('Extracting all playable Mandarin texts across src/...');
  const uniqueTexts = await collectAllPlayableTexts();
  console.log(`Found ${uniqueTexts.length} unique Mandarin utterances.`);

  const voice = await detectVoice();
  console.log(`Using macOS Mandarin voice: ${voice} (${SAY_RATE_WPM} wpm -> AAC 48kbps .m4a)`);

  const entries = uniqueTexts.map((text) => {
    const filename = `${hashText(text)}.m4a`;
    return { text, filename, outPath: join(AUDIO_DIR, filename) };
  });

  // Check collisions (astronomically unlikely with 12-char SHA-1, but verify!)
  const seenFiles = new Map();
  for (const e of entries) {
    if (seenFiles.has(e.filename)) {
      throw new Error(`Hash collision for "${e.text}" and "${seenFiles.get(e.filename)}"`);
    }
    seenFiles.set(e.filename, e.text);
  }

  let generatedCount = 0;
  let skippedCount = 0;
  let cursor = 0;

  async function worker() {
    while (cursor < entries.length) {
      const idx = cursor;
      cursor += 1;
      const item = entries[idx];
      if (await fileExistsNonEmpty(item.outPath)) {
        skippedCount += 1;
        continue;
      }
      await synthesizeM4a(voice, item.text, item.outPath);
      generatedCount += 1;
      const done = generatedCount + skippedCount;
      if (done % 50 === 0 || done === entries.length) {
        console.log(`Progress: ${done}/${entries.length} (${generatedCount} new, ${skippedCount} cached)`);
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  // Remove any stale orphaned audio files not in current manifest
  const activeSet = new Set(entries.map((e) => e.filename));
  const diskFiles = await readdir(AUDIO_DIR);
  let prunedCount = 0;
  for (const f of diskFiles) {
    if (f.endsWith('.m4a') && !activeSet.has(f)) {
      await unlink(join(AUDIO_DIR, f)).catch(() => {});
      prunedCount += 1;
    }
  }

  // Compute total size
  let totalBytes = 0;
  for (const e of entries) {
    const info = await stat(e.outPath);
    totalBytes += info.size;
  }

  // Generate src/data/staticAudioManifest.ts
  const lines = [
    '/**',
    ' * Auto-generated static Mandarin audio manifest (Tingting zh_CN · AAC 48kbps .m4a).',
    ' * Regenerate via: npm run generate:audio',
    ' */',
    '',
    'export const STATIC_AUDIO_MANIFEST: Record<string, string> = {',
    ...entries.map((e) => `  ${JSON.stringify(e.text)}: ${JSON.stringify(e.filename)},`),
    '};',
    '',
  ];
  await writeFile(MANIFEST_PATH, lines.join('\n'), 'utf8');

  const elapsedSec = ((Date.now() - t0) / 1000).toFixed(1);
  const totalMb = (totalBytes / (1024 * 1024)).toFixed(2);
  console.log(
    `Done in ${elapsedSec}s: ${entries.length} clips (${generatedCount} generated, ${skippedCount} reused, ${prunedCount} pruned) | Total size: ${totalMb} MB`,
  );
}

main().catch((err) => {
  console.error('Failed to generate static audio:', err);
  process.exit(1);
});
