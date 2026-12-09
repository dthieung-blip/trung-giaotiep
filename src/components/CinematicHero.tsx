import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  AudioLines,
  BookOpen,
  Film,
  Layers,
  Play,
  Volume2,
  Waves,
} from 'lucide-react';
import type { AppSection, BackdropTheme, NavigationPayload, ToneNumber } from '../types/learning';
import type { UseProgressReturn } from '../hooks/useProgress';
import { GUIDED_LESSONS } from '../data/lessons';
import { playToneContour, speakMandarin, stopMandarinSpeech } from '../utils/audioEngine';
import {
  BACKDROP_META,
  CinemaFrameOrnament,
  SceneBackdrop,
  VermilionSeal,
} from './CinemaArt';

export interface CinematicHeroProps {
  onNavigate: (section: AppSection, payload?: NavigationPayload) => void;
  progressApi: UseProgressReturn;
}

interface HeroToneSample {
  tone: ToneNumber;
  hanzi: string;
  pinyin: string;
  meaningVi: string;
  toneNameVi: string;
  chaoCode: string;
  chaoPoints: [number, number][];
  audioContour: number[];
  durationMs: number;
  shortTipVi: string;
  colorHex: string;
}

const HERO_TONE_SAMPLES: HeroToneSample[] = [
  {
    tone: 1,
    hanzi: '妈',
    pinyin: 'mā',
    meaningVi: 'mẹ',
    toneNameVi: 'Thanh 1 · Cao phẳng',
    chaoCode: '55',
    chaoPoints: [
      [0.08, 5],
      [0.92, 5],
    ],
    audioContour: [5, 5],
    durationMs: 440,
    shortTipVi: 'Cao, đều, giữ thẳng không tụt cuối.',
    colorHex: '#E05A53',
  },
  {
    tone: 2,
    hanzi: '麻',
    pinyin: 'má',
    meaningVi: 'tê / cây gai',
    toneNameVi: 'Thanh 2 · Lên mượt',
    chaoCode: '35',
    chaoPoints: [
      [0.08, 3],
      [0.45, 3.7],
      [0.92, 5],
    ],
    audioContour: [3, 3.8, 5],
    durationMs: 460,
    shortTipVi: 'Lên liền mạch từ tầm trung, mềm hơn dấu sắc.',
    colorHex: '#DDA74F',
  },
  {
    tone: 3,
    hanzi: '马',
    pinyin: 'mǎ',
    meaningVi: 'con ngựa',
    toneNameVi: 'Thanh 3 · Trầm uốn',
    chaoCode: '214',
    chaoPoints: [
      [0.08, 2.2],
      [0.46, 1.05],
      [0.92, 4.1],
    ],
    audioContour: [2.2, 1.1, 4.0],
    durationMs: 540,
    shortTipVi: 'Hạ trầm sâu; trong câu thường chỉ giữ nửa trầm [21].',
    colorHex: '#4E9A84',
  },
  {
    tone: 4,
    hanzi: '骂',
    pinyin: 'mà',
    meaningVi: 'mắng',
    toneNameVi: 'Thanh 4 · Rơi dứt khoát',
    chaoCode: '51',
    chaoPoints: [
      [0.08, 5],
      [0.52, 2.8],
      [0.92, 1.0],
    ],
    audioContour: [5, 2.6, 1],
    durationMs: 380,
    shortTipVi: 'Khởi cao ngang Thanh 1 rồi rơi nhanh, không tắc họng.',
    colorHex: '#6B9CE8',
  },
  {
    tone: 5,
    hanzi: '吗',
    pinyin: 'ma',
    meaningVi: 'không? (hỏi)',
    toneNameVi: 'Thanh nhẹ · Trung hòa',
    chaoCode: '·',
    chaoPoints: [
      [0.35, 3],
      [0.65, 2.7],
    ],
    audioContour: [2.8],
    durationMs: 200,
    shortTipVi: 'Ngắn, nhẹ, thả lỏng hoàn toàn.',
    colorHex: '#B8B1A5',
  },
];

const HERO_THEMES: BackdropTheme[] = [
  'beijing-hutong',
  'chengdu-teahouse',
  'night-market',
  'highspeed-rail',
  'shanghai-studio',
];

function buildSmoothSvgPath(points: [number, number][], width: number, height: number): string {
  const padX = 24;
  const padY = 18;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const mapped = points.map(([x, chao]) => {
    const px = padX + x * innerW;
    const py = padY + ((5 - chao) / 4) * innerH;
    return [px, py] as [number, number];
  });

  if (mapped.length === 1) {
    const [x, y] = mapped[0];
    return `M ${x - 8} ${y} L ${x + 8} ${y}`;
  }
  if (mapped.length === 2) {
    return `M ${mapped[0][0].toFixed(1)} ${mapped[0][1].toFixed(1)} L ${mapped[1][0].toFixed(1)} ${mapped[1][1].toFixed(1)}`;
  }
  const [p0, p1, p2] = mapped;
  const cx = 2 * p1[0] - 0.5 * (p0[0] + p2[0]);
  const cy = 2 * p1[1] - 0.5 * (p0[1] + p2[1]);
  return `M ${p0[0].toFixed(1)} ${p0[1].toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
}

export const CinematicHero: React.FC<CinematicHeroProps> = ({ onNavigate, progressApi }) => {
  const { progress } = progressApi;
  const [activeTone, setActiveTone] = useState<HeroToneSample>(HERO_TONE_SAMPLES[0]);
  const [isPlayingTone, setIsPlayingTone] = useState(false);
  const [playNonce, setPlayNonce] = useState(0);
  const [backdropTheme, setBackdropTheme] = useState<BackdropTheme>('beijing-hutong');
  const voiceTimerRef = useRef<number | null>(null);

  const completedLessons = progress.completedLessons ?? [];
  const lessonStepProgress = progress.lessonStepProgress ?? {};

  const hasStartedCourse = useMemo(() => {
    if (completedLessons.length > 0) return true;
    return Object.values(lessonStepProgress).some((steps) => Array.isArray(steps) && steps.length > 0);
  }, [completedLessons, lessonStepProgress]);

  const nextLesson = useMemo(
    () => GUIDED_LESSONS.find((lesson) => !completedLessons.includes(lesson.id)) ?? null,
    [completedLessons],
  );

  const hasAnyProgress =
    hasStartedCourse ||
    progress.xp > 0 ||
    progress.completedScenes.length > 0 ||
    progress.masteredPhrases.length > 0 ||
    progress.masteredPhonemes.length > 0;

  useEffect(() => {
    return () => {
      if (voiceTimerRef.current !== null) {
        window.clearTimeout(voiceTimerRef.current);
      }
      stopMandarinSpeech();
    };
  }, []);

  const triggerToneDemo = useCallback((sample: HeroToneSample, mode: 'both' | 'pitch' = 'both') => {
    if (voiceTimerRef.current !== null) {
      window.clearTimeout(voiceTimerRef.current);
      voiceTimerRef.current = null;
    }
    stopMandarinSpeech();

    setActiveTone(sample);
    setPlayNonce((n) => n + 1);
    setIsPlayingTone(true);

    if (mode === 'pitch') {
      playToneContour(sample.audioContour, sample.durationMs);
      voiceTimerRef.current = window.setTimeout(() => setIsPlayingTone(false), sample.durationMs + 100);
      return;
    }

    // Play Chao F0 pitch curve then real Mandarin pronunciation
    playToneContour(sample.audioContour, sample.durationMs);
    voiceTimerRef.current = window.setTimeout(() => {
      speakMandarin(sample.hanzi, {
        rate: 0.85,
        onEnd: () => setIsPlayingTone(false),
        onError: () => setIsPlayingTone(false),
      });
    }, sample.durationMs + 90);
  }, []);

  const handlePrimaryCta = () => {
    if (hasStartedCourse && nextLesson) {
      onNavigate('course', { courseTab: 'lessons', lessonId: nextLesson.id });
      return;
    }
    onNavigate('course', { courseTab: 'lessons' });
  };

  const primaryCtaLabel = !hasStartedCourse
    ? 'Bắt đầu Khóa học A0–A1'
    : nextLesson
      ? `Tiếp tục Bài ${nextLesson.code}`
      : 'Xem Khóa học A0–A1 (10/10)';

  const svgWidth = 340;
  const svgHeight = 132;
  const curvePath = buildSmoothSvgPath(activeTone.chaoPoints, svgWidth, svgHeight);
  const currentMeta = BACKDROP_META[backdropTheme];

  return (
    <section className="relative overflow-hidden border-b border-paper-200/10">
      <SceneBackdrop theme={backdropTheme} intensity="hero" className="min-h-[620px]">
        <CinemaFrameOrnament
          accent="gold"
          labelLeft={currentMeta.labelZh}
          labelRight="A0–A1 · HSK 3.0"
          className="hidden md:block"
        />

        <div className="relative z-20 mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 lg:px-8 lg:pb-24 lg:pt-16">
          {/* Minimal Top Strip: Brand Seal + Subtle Scene Mood Selector */}
          <div className="mb-10 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <VermilionSeal chars="语影" size="md" rotate={-3} />
              <div>
                <p className="font-hanzi text-xl font-bold tracking-[0.2em] text-paper-100">
                  语影学堂
                </p>
                <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-lantern-300/90">
                  Yǔyǐng Academy · Hán Ngữ Điện Ảnh
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 rounded-full border border-paper-200/10 bg-ink-950/70 px-2.5 py-1 backdrop-blur-md">
              {HERO_THEMES.map((t) => {
                const active = t === backdropTheme;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setBackdropTheme(t)}
                    title={BACKDROP_META[t].labelVi}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] transition-colors ${
                      active
                        ? 'bg-lantern-400/20 font-medium text-lantern-300'
                        : 'text-paper-400 hover:text-paper-200'
                    }`}
                  >
                    {BACKDROP_META[t].labelZh}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Spacious Editorial Split */}
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            {/* LEFT: Evocative Headline + 1-Sentence Subtitle + 2 Clean CTAs */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-7"
            >
              <h1 className="font-display text-4xl font-semibold leading-[1.15] text-paper-100 sm:text-5xl lg:text-[3.4rem]">
                Tiếng Trung giao tiếp,{' '}
                <span className="text-gradient-gold italic">từ hơi thở thanh điệu.</span>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-paper-300 sm:text-lg">
                Khóa học dẫn dắt từng bước từ con số 0 đến giao tiếp tự nhiên, kết hợp Bảng Pinyin,
                Flashcard SRS giảm dần Pinyin và 10 tác phẩm phim – nhạc Hoa kinh điển.
              </p>

              {/* 2 Clean Action Buttons */}
              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={handlePrimaryCta}
                  className="group inline-flex items-center gap-2.5 rounded-xl bg-gradient-to-r from-vermilion-500 to-vermilion-600 px-6 py-3.5 text-sm font-semibold text-paper-50 shadow-vermilion transition-all hover:-translate-y-0.5 hover:from-vermilion-400 hover:to-vermilion-500"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>{primaryCtaLabel}</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('phonetics', { phoneticsTab: 'pinyin' })}
                  className="inline-flex items-center gap-2 rounded-xl border border-paper-200/20 bg-ink-950/70 px-5 py-3.5 text-sm font-medium text-paper-200 backdrop-blur-md transition-all hover:border-lantern-400/50 hover:text-lantern-300"
                >
                  <AudioLines className="h-4 w-4 text-lantern-400" />
                  <span>Bảng Pinyin &amp; Ngữ Âm</span>
                </button>
              </div>

              {hasAnyProgress && (
                <p className="mt-4 font-mono text-xs text-paper-400">
                  Tiến độ:{' '}
                  <span className="text-lantern-300">
                    {completedLessons.length}/{GUIDED_LESSONS.length} bài
                  </span>
                  {hasStartedCourse && nextLesson ? ` · Kế tiếp: ${nextLesson.titleVi}` : ''} ·{' '}
                  <span className="text-paper-300">{progress.xp} XP</span>
                </p>
              )}
            </motion.div>

            {/* RIGHT: Ultra-Clean "Thanh Điệu Sống" Interactive Tone Preview */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-5"
            >
              <div className="cinema-frame rounded-2xl p-5 sm:p-6 backdrop-blur-xl">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Waves className="h-4 w-4 text-lantern-400" />
                    <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-lantern-300">
                      Thanh Điệu Sống
                    </span>
                  </div>
                  <span
                    className="rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold"
                    style={{
                      borderColor: `${activeTone.colorHex}55`,
                      backgroundColor: `${activeTone.colorHex}18`,
                      color: activeTone.colorHex,
                    }}
                  >
                    Chao [{activeTone.chaoCode}]
                  </span>
                </div>

                {/* Illuminated Active Tone & Curve */}
                <div className="mt-4 rounded-xl border border-paper-200/10 bg-ink-950/85 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={activeTone.tone}
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -5 }}
                        transition={{ duration: 0.18 }}
                        className="flex items-baseline gap-3"
                      >
                        <span
                          className="font-hanzi text-5xl font-bold leading-none"
                          style={{ color: activeTone.colorHex }}
                        >
                          {activeTone.hanzi}
                        </span>
                        <div>
                          <p className="font-mono text-lg font-semibold text-paper-100">
                            {activeTone.pinyin}
                          </p>
                          <p className="text-xs text-paper-400">{activeTone.meaningVi}</p>
                        </div>
                      </motion.div>
                    </AnimatePresence>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => triggerToneDemo(activeTone, 'pitch')}
                        title="Chỉ nghe đường cao độ F0"
                        className="rounded-lg border border-paper-200/15 bg-ink-900 px-2.5 py-2 font-mono text-[11px] text-paper-300 transition-colors hover:border-lantern-400/50 hover:text-lantern-300"
                      >
                        F0
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerToneDemo(activeTone, 'both')}
                        className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-ink-950 transition-transform active:scale-95"
                        style={{ backgroundColor: activeTone.colorHex }}
                      >
                        <Volume2 className={`h-3.5 w-3.5 ${isPlayingTone ? 'animate-pulse' : ''}`} />
                        <span>Nghe</span>
                      </button>
                    </div>
                  </div>

                  {/* Clean Chao SVG Graph */}
                  <div className="mt-3 rounded-lg bg-ink-900/65 px-1 py-1">
                    <svg
                      viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                      className="h-28 w-full"
                      role="img"
                      aria-label={`Đường cao độ Chao ${activeTone.chaoCode} của ${activeTone.pinyin}`}
                    >
                      <defs>
                        <filter id="hero-tone-glow" x="-20%" y="-20%" width="140%" height="140%">
                          <feGaussianBlur stdDeviation="3.5" result="blur" />
                          <feMerge>
                            <feMergeNode in="blur" />
                            <feMergeNode in="SourceGraphic" />
                          </feMerge>
                        </filter>
                      </defs>

                      {[5, 4, 3, 2, 1].map((lvl) => {
                        const y = 18 + ((5 - lvl) / 4) * (svgHeight - 36);
                        return (
                          <g key={lvl}>
                            <line
                              x1="22"
                              y1={y}
                              x2={svgWidth - 14}
                              y2={y}
                              stroke="#F3EDE2"
                              strokeOpacity={lvl === 5 || lvl === 1 ? '0.14' : '0.07'}
                              strokeDasharray={lvl === 3 ? '4 4' : undefined}
                              strokeWidth="1"
                            />
                            <text
                              x="7"
                              y={y + 3.5}
                              fill="#A9A091"
                              fontSize="9.5"
                              fontFamily="'JetBrains Mono', monospace"
                            >
                              {lvl}
                            </text>
                          </g>
                        );
                      })}

                      <path
                        d={curvePath}
                        fill="none"
                        stroke={activeTone.colorHex}
                        strokeOpacity="0.22"
                        strokeWidth="8"
                        strokeLinecap="round"
                      />

                      <motion.path
                        key={`${activeTone.tone}-${playNonce}`}
                        d={curvePath}
                        pathLength={1}
                        fill="none"
                        stroke={activeTone.colorHex}
                        strokeWidth="3.5"
                        strokeLinecap="round"
                        strokeDasharray="1"
                        filter="url(#hero-tone-glow)"
                        initial={{ strokeDashoffset: 1, opacity: 0.45 }}
                        animate={{ strokeDashoffset: 0, opacity: 1 }}
                        transition={{
                          duration: Math.max(0.32, activeTone.durationMs / 1000),
                          ease: 'easeOut',
                        }}
                      />

                      {activeTone.chaoPoints.map(([x, chao], idx) => {
                        const cx = 24 + x * (svgWidth - 48);
                        const cy = 18 + ((5 - chao) / 4) * (svgHeight - 36);
                        return (
                          <circle
                            key={idx}
                            cx={cx}
                            cy={cy}
                            r="3.8"
                            fill="#0B0D10"
                            stroke={activeTone.colorHex}
                            strokeWidth="2.2"
                          />
                        );
                      })}
                    </svg>
                  </div>

                  {/* Single Crisp 1-Line Caption */}
                  <p className="mt-2.5 text-xs text-paper-300">
                    <span className="font-medium text-paper-100">{activeTone.toneNameVi}:</span>{' '}
                    {activeTone.shortTipVi}
                  </p>
                </div>

                {/* 5 Tactile Tone Buttons */}
                <div className="mt-3.5 grid grid-cols-5 gap-2">
                  {HERO_TONE_SAMPLES.map((sample) => {
                    const isSelected = sample.tone === activeTone.tone;
                    return (
                      <button
                        key={sample.tone}
                        type="button"
                        onClick={() => triggerToneDemo(sample, 'both')}
                        className={`flex flex-col items-center rounded-xl border px-1.5 py-2.5 transition-all ${
                          isSelected
                            ? 'bg-ink-800/95 -translate-y-0.5'
                            : 'border-paper-200/10 bg-ink-950/75 hover:border-paper-200/30 hover:bg-ink-900/80'
                        }`}
                        style={
                          isSelected
                            ? {
                                borderColor: `${sample.colorHex}99`,
                                boxShadow: `0 8px 20px -10px ${sample.colorHex}80`,
                              }
                            : undefined
                        }
                      >
                        <span
                          className="font-hanzi text-xl font-bold"
                          style={{ color: isSelected ? sample.colorHex : '#F3EDE2' }}
                        >
                          {sample.hanzi}
                        </span>
                        <span className="mt-0.5 font-mono text-xs text-paper-200">{sample.pinyin}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          </div>

          {/* 4 Clean, Spacious Quick-Entry Portals */}
          <div className="mt-14 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: <BookOpen className="h-5 w-5 text-vermilion-400" />,
                titleZh: '进阶课程',
                titleVi: 'Khóa học 10 bài (A0–A1)',
                descVi: 'Lộ trình dẫn dắt 4 bước từ con số 0 tới Mini-HSKK.',
                action: () => onNavigate('course', { courseTab: 'lessons' }),
              },
              {
                icon: <Layers className="h-5 w-5 text-jade-300" />,
                titleZh: '字源闪卡',
                titleVi: 'Flashcard 64+ từ & SRS',
                descVi: 'Tự động nạp từ sau mỗi bài, chiết tự & ẩn dần Pinyin.',
                action: () => onNavigate('lab', { workshopTab: 'srs' }),
              },
              {
                icon: <AudioLines className="h-5 w-5 text-lantern-300" />,
                titleZh: '声调拼音',
                titleVi: 'Ngữ âm & Bảng Pinyin',
                descVi: '21 thanh mẫu, 35 vận mẫu, biến điệu & đường cao độ F0.',
                action: () => onNavigate('phonetics', { phoneticsTab: 'pinyin' }),
              },
              {
                icon: <Film className="h-5 w-5 text-[#8AB4F8]" />,
                titleZh: '影视金曲',
                titleVi: '10 Phim & Nhạc kinh điển',
                descVi: 'Học theo cấp A1–B1 qua thoại phim & lời bài hát bất hủ.',
                action: () => onNavigate('cinema', { cinemaMode: 'movies' }),
              },
            ].map((portal) => (
              <button
                key={portal.titleVi}
                type="button"
                onClick={portal.action}
                className="group flex items-start justify-between gap-3 rounded-2xl border border-paper-200/12 bg-ink-950/72 p-4 sm:p-5 text-left backdrop-blur-md transition-all hover:-translate-y-0.5 hover:border-lantern-400/45 hover:bg-ink-900/85"
              >
                <div>
                  <div className="flex items-center gap-2">
                    {portal.icon}
                    <span className="font-hanzi text-xs text-paper-400 group-hover:text-lantern-300 transition-colors">
                      {portal.titleZh}
                    </span>
                  </div>
                  <h2 className="mt-3 text-sm font-semibold text-paper-100 group-hover:text-lantern-300 transition-colors sm:text-[15px]">
                    {portal.titleVi}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-paper-400">{portal.descVi}</p>
                </div>
                <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-paper-500 transition-all group-hover:translate-x-1 group-hover:text-lantern-300" />
              </button>
            ))}
          </div>
        </div>
      </SceneBackdrop>
    </section>
  );
};

export default CinematicHero;
