import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  AudioWaveform,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Ear,
  Grid3X3,
  Mic,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  Waves,
  XCircle,
} from 'lucide-react';
import type {
  AppSection,
  NavigationPayload,
  PhonemeItem,
  PinyinChartItem,
  ToneInfo,
  ToneNumber,
  ToneQuizItem,
  ToneSandhiRule,
} from '../../types/learning';
import type { UseProgressReturn } from '../../hooks/useProgress';
import {
  playToneContour,
  playUiChime,
  speakMandarin,
  stopMandarinSpeech,
} from '../../utils/audioEngine';
import {
  PHONEME_LIST as PHONEME_ITEMS,
  PINYIN_CHART_DATA,
  TONE_LIST as TONES,
  TONE_QUIZ_ITEMS,
  TONE_SANDHI_RULES,
} from '../../data/phonetics';
import { CinemaFrameOrnament } from '../CinemaArt';
import { PronunciationRecorder, PronunciationScoreBadge } from './PronunciationRecorder';

export type PhoneticsSubTab = 'tones' | 'sandhi' | 'phonemes' | 'quiz' | 'pinyin';

export interface TonePhoneticsLabProps {
  progressApi: UseProgressReturn;
  initialTab?: PhoneticsSubTab;
  onNavigate?: (section: AppSection, payload?: NavigationPayload) => void;
}

const TONE_META: Record<
  ToneNumber,
  { label: string; badgeClass: string; hex: string }
> = {
  1: {
    label: 'T1',
    badgeClass: 'bg-tone-1/20 text-tone-1 border-tone-1/50',
    hex: '#E05A53',
  },
  2: {
    label: 'T2',
    badgeClass: 'bg-tone-2/20 text-tone-2 border-tone-2/50',
    hex: '#DDA74F',
  },
  3: {
    label: 'T3',
    badgeClass: 'bg-tone-3/20 text-tone-3 border-tone-3/50',
    hex: '#4E9A84',
  },
  4: {
    label: 'T4',
    badgeClass: 'bg-tone-4/20 text-tone-4 border-tone-4/50',
    hex: '#6B9CE8',
  },
  5: {
    label: 'T0',
    badgeClass: 'bg-tone-5/20 text-tone-5 border-tone-5/50',
    hex: '#9CA3AF',
  },
};

/* ============================================================================
 * SVG Geometry Helpers for 5-Level Chao Pitch Chart
 * ========================================================================== */

const CHART_W = 440;
const CHART_H = 248;
const PAD_LEFT = 54;
const PAD_RIGHT = 30;
const PAD_TOP = 24;
const PAD_BOTTOM = 28;

function chaoToSvg(xNorm: number, chaoPitch: number): { x: number; y: number } {
  const usableW = CHART_W - PAD_LEFT - PAD_RIGHT;
  const usableH = CHART_H - PAD_TOP - PAD_BOTTOM;
  const clampedPitch = Math.max(1, Math.min(5, chaoPitch));
  const x = PAD_LEFT + Math.max(0, Math.min(1, xNorm)) * usableW;
  const y = PAD_TOP + ((5 - clampedPitch) / 4) * usableH;
  return { x, y };
}

function buildSmoothPath(points: [number, number][]): string {
  if (!points.length) return '';
  const coords = points.map(([xn, p]) => chaoToSvg(xn, p));
  if (coords.length === 1) {
    const c = coords[0];
    return `M ${c.x - 16} ${c.y} L ${c.x + 16} ${c.y}`;
  }
  if (coords.length === 2) {
    return `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)} L ${coords[1].x.toFixed(1)} ${coords[1].y.toFixed(1)}`;
  }

  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i += 1) {
    const p0 = coords[Math.max(0, i - 1)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(coords.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function sampleContourPoint(
  points: [number, number][],
  progress: number,
): { x: number; y: number; pitch: number } {
  if (!points.length) return { ...chaoToSvg(0.5, 3), pitch: 3 };
  if (points.length === 1) {
    const [xn, p] = points[0];
    return { ...chaoToSvg(xn, p), pitch: p };
  }
  const sorted = [...points].sort((a, b) => a[0] - b[0]);
  const minX = sorted[0][0];
  const maxX = sorted[sorted.length - 1][0];
  const targetX = minX + (maxX - minX) * Math.max(0, Math.min(1, progress));

  for (let i = 0; i < sorted.length - 1; i += 1) {
    const [x1, y1] = sorted[i];
    const [x2, y2] = sorted[i + 1];
    if (targetX >= x1 && targetX <= x2) {
      const span = x2 - x1 || 1;
      const localT = (targetX - x1) / span;
      const pitch = y1 + (y2 - y1) * localT;
      return { ...chaoToSvg(targetX, pitch), pitch };
    }
  }
  const last = sorted[sorted.length - 1];
  return { ...chaoToSvg(last[0], last[1]), pitch: last[1] };
}

/* ============================================================================
 * Mini Inline Contour Sparkline
 * ========================================================================== */

const MiniContourSpark: React.FC<{
  contour: number[];
  colorHex?: string;
  width?: number;
  height?: number;
}> = ({ contour, colorHex = '#DDA74F', width = 92, height = 34 }) => {
  const pathD = useMemo(() => {
    if (!contour.length) return '';
    const padX = 7;
    const padY = 5;
    const innerW = width - padX * 2;
    const innerH = height - padY * 2;
    const pts = contour.map((level, idx) => {
      const x =
        contour.length === 1
          ? width / 2
          : padX + (idx / (contour.length - 1)) * innerW;
      const y = padY + ((5 - Math.max(1, Math.min(5, level))) / 4) * innerH;
      return { x, y };
    });
    if (pts.length === 1) {
      return `M ${pts[0].x - 10} ${pts[0].y} L ${pts[0].x + 10} ${pts[0].y}`;
    }
    return pts
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');
  }, [contour, width, height]);

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="overflow-visible"
      aria-hidden="true"
    >
      {[1, 3, 5].map((lv) => {
        const y = 5 + ((5 - lv) / 4) * (height - 10);
        return (
          <line
            key={lv}
            x1={5}
            x2={width - 5}
            y1={y}
            y2={y}
            stroke="rgba(243,237,226,0.12)"
            strokeDasharray="2 3"
            strokeWidth={1}
          />
        );
      })}
      <path
        d={pathD}
        fill="none"
        stroke={colorHex}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

/* ============================================================================
 * Compact Sagittal Vocal-Tract Articulatory Diagram
 * ========================================================================== */

type ArticulationZone =
  | 'bilabial'
  | 'alveolar'
  | 'retroflex'
  | 'palatal'
  | 'velar'
  | 'rounded-front'
  | 'nasal';

function detectArticulationZone(phoneme: PhonemeItem): ArticulationZone {
  const py = phoneme.pinyin.toLowerCase();
  const place = phoneme.placeOfArticulationVi.toLowerCase();
  if (py.includes('ü') || (py.includes('u') && place.includes('tròn môi'))) {
    return 'rounded-front';
  }
  if (py.includes('ng') || py.includes('an') || py.includes('en') || place.includes('mũi')) {
    return 'nasal';
  }
  if (['b', 'p', 'm', 'f'].some((x) => py.startsWith(x)) || place.includes('môi')) {
    return 'bilabial';
  }
  if (
    ['zh', 'ch', 'sh', 'r'].some((x) => py.startsWith(x)) ||
    place.includes('quặt') ||
    place.includes('uốn')
  ) {
    return 'retroflex';
  }
  if (
    ['j', 'q', 'x'].some((x) => py.startsWith(x)) ||
    place.includes('mặt lưỡi') ||
    place.includes('ngạc')
  ) {
    return 'palatal';
  }
  if (
    ['g', 'k', 'h'].some((x) => py.startsWith(x)) ||
    place.includes('gốc lưỡi') ||
    place.includes('ngạc mềm')
  ) {
    return 'velar';
  }
  return 'alveolar';
}

const ArticulatoryDiagram: React.FC<{ phoneme: PhonemeItem }> = ({ phoneme }) => {
  const zone = detectArticulationZone(phoneme);
  const isAspirated = phoneme.ipa.includes('ʰ');

  const hotspot: Record<ArticulationZone, { cx: number; cy: number; label: string }> = {
    bilabial: { cx: 64, cy: 108, label: 'Hai môi khép / bật hơi' },
    alveolar: { cx: 92, cy: 96, label: 'Đầu lưỡi sau răng cửa' },
    retroflex: { cx: 118, cy: 84, label: 'Đầu lưỡi uốn lên sau lợi' },
    palatal: { cx: 136, cy: 86, label: 'Mặt lưỡi áp sát ngạc cứng' },
    velar: { cx: 168, cy: 98, label: 'Gốc lưỡi chạm ngạc mềm' },
    'rounded-front': { cx: 68, cy: 106, label: 'Môi chu tròn + lưỡi trước' },
    nasal: { cx: 158, cy: 62, label: 'Cộng hưởng khoang mũi' },
  };

  const tonguePath: Record<ArticulationZone, string> = {
    bilabial: 'M 86 138 Q 126 124 166 132 Q 186 138 190 166',
    alveolar: 'M 88 102 Q 120 118 164 130 Q 184 138 188 166',
    retroflex: 'M 116 90 Q 108 118 158 130 Q 182 138 188 166',
    palatal: 'M 88 128 Q 134 90 164 120 Q 184 136 188 166',
    velar: 'M 88 138 Q 134 128 166 102 Q 184 122 188 166',
    'rounded-front': 'M 86 112 Q 122 102 162 126 Q 182 138 188 166',
    nasal: 'M 94 124 Q 136 116 170 112 Q 186 132 188 166',
  };

  const activeSpot = hotspot[zone];

  return (
    <div className="rounded-xl border border-paper-200/10 bg-ink-950/85 p-3">
      <div className="mb-1 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-paper-400">
        <span>Khẩu hình cấu âm</span>
        <span className="text-lantern-300">{isAspirated ? 'Bật hơi [ʰ]' : 'Không bật hơi'}</span>
      </div>
      <svg viewBox="0 0 240 176" className="h-36 w-full" aria-label={`Sơ đồ cấu âm ${phoneme.pinyin}`}>
        <path
          d="M 66 64 Q 112 34 172 48 Q 202 58 206 96"
          fill="none"
          stroke="rgba(243,237,226,0.2)"
          strokeWidth={2}
        />
        <path
          d="M 56 100 Q 74 96 86 92 Q 104 72 142 74 Q 174 76 190 100 L 194 166"
          fill="none"
          stroke="rgba(243,237,226,0.45)"
          strokeWidth={2.5}
          strokeLinecap="round"
        />
        <rect x="78" y="94" width="7" height="10" rx="2" fill="rgba(246,241,231,0.55)" />
        <rect x="78" y="114" width="7" height="10" rx="2" fill="rgba(246,241,231,0.4)" />
        <path
          d={
            zone === 'rounded-front'
              ? 'M 54 96 Q 44 106 54 118 M 62 96 Q 52 106 62 118'
              : 'M 58 96 Q 50 104 58 109 M 58 113 Q 50 120 58 127'
          }
          fill="none"
          stroke={zone === 'bilabial' || zone === 'rounded-front' ? '#DDA74F' : 'rgba(243,237,226,0.45)'}
          strokeWidth={2.5}
          strokeLinecap="round"
        />
        <path
          d={tonguePath[zone]}
          fill="none"
          stroke="#4E9A84"
          strokeWidth={4}
          strokeLinecap="round"
        />
        {isAspirated && (
          <g stroke="#E05A53" strokeWidth={1.8} strokeLinecap="round" opacity={0.9}>
            <path d="M 46 106 L 22 100" strokeDasharray="3 3" />
            <path d="M 46 108 L 18 108" strokeDasharray="4 2" />
            <path d="M 46 110 L 22 116" strokeDasharray="3 3" />
          </g>
        )}
        {zone === 'nasal' && (
          <path
            d="M 176 92 Q 168 60 120 54 Q 90 52 68 62"
            fill="none"
            stroke="#DDA74F"
            strokeWidth={2}
            strokeDasharray="4 4"
          />
        )}
        <circle cx={activeSpot.cx} cy={activeSpot.cy} r={14} fill="rgba(221,167,79,0.18)" />
        <circle cx={activeSpot.cx} cy={activeSpot.cy} r={5.5} fill="#DDA74F" />
        <text x="14" y="164" fill="#A9A091" fontSize="10" fontFamily="Be Vietnam Pro, sans-serif">
          {activeSpot.label}
        </text>
      </svg>
    </div>
  );
};

/* ============================================================================
 * Main Component: TonePhoneticsLab (V2 Streamlined & Audio-First)
 * ========================================================================== */

export const TonePhoneticsLab: React.FC<TonePhoneticsLabProps> = ({
  progressApi,
  initialTab = 'tones',
  onNavigate,
}) => {
  const [activeTab, setActiveTab] = useState<PhoneticsSubTab>(initialTab);

  /* Progressive disclosure toggles (collapsed by default for airy UI) */
  const [showToneAnalysis, setShowToneAnalysis] = useState(false);
  const [showSandhiTheory, setShowSandhiTheory] = useState(false);
  const [expandedSandhiNoteId, setExpandedSandhiNoteId] = useState<string | null>(null);
  const [showPhonemeAnalysis, setShowPhonemeAnalysis] = useState(false);
  const [showToneRecorder, setShowToneRecorder] = useState(false);
  const [phonemeRecordSide, setPhonemeRecordSide] = useState<'a' | 'b' | null>(null);

  /* --- Sub-tab 5: Interactive Pinyin Chart (21 Initials + 35 Finals) --- */
  const [pinyinKindFilter, setPinyinKindFilter] = useState<'all' | 'initial' | 'final'>('all');
  const [selectedPinyinId, setSelectedPinyinId] = useState<string>(
    PINYIN_CHART_DATA[0]?.id ?? '',
  );
  const [showPinyinRecorder, setShowPinyinRecorder] = useState(false);

  /* --- Sub-tab 1: 4+1 Tones & Chao Pitch Canvas state --- */
  const [selectedToneNumber, setSelectedToneNumber] = useState<ToneNumber>(1);
  const [slowSpeech, setSlowSpeech] = useState(false);
  const [speakingTag, setSpeakingTag] = useState<string | null>(null);
  const [playheadProgress, setPlayheadProgress] = useState<number | null>(null);
  const playheadRafRef = useRef<number | null>(null);
  const playheadResetTimerRef = useRef<number | null>(null);

  /* --- Sub-tab 2: Sandhi Transformer state --- */
  const [sandhiMode, setSandhiMode] = useState<'underlying' | 'surface'>('surface');
  const [activeRuleId, setActiveRuleId] = useState<string>(TONE_SANDHI_RULES[0]?.id ?? '');

  /* --- Sub-tab 3: Contrastive Phonemes state --- */
  const [phonemeFilter, setPhonemeFilter] = useState<'all' | 'initial' | 'final'>('all');
  const [selectedPhonemeId, setSelectedPhonemeId] = useState<string>(PHONEME_ITEMS[0]?.id ?? '');
  const pairTimerRef = useRef<number | null>(null);
  const pairGenRef = useRef(0);

  /* --- Sub-tab 4: Tone & Sandhi Quiz state --- */
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [quizCorrectCount, setQuizCorrectCount] = useState(0);
  const [quizStreak, setQuizStreak] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);
  const [showContourHint, setShowContourHint] = useState(false);

  const cancelMinimalPair = useCallback(() => {
    pairGenRef.current += 1;
    if (pairTimerRef.current !== null) {
      window.clearTimeout(pairTimerRef.current);
      pairTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    cancelMinimalPair();
    stopMandarinSpeech();
    setSpeakingTag(null);
    setActiveTab(initialTab);
  }, [initialTab, cancelMinimalPair]);

  useEffect(() => {
    return () => {
      cancelMinimalPair();
      stopMandarinSpeech();
      if (playheadRafRef.current !== null) {
        window.cancelAnimationFrame(playheadRafRef.current);
      }
      if (playheadResetTimerRef.current !== null) {
        window.clearTimeout(playheadResetTimerRef.current);
      }
    };
  }, [cancelMinimalPair]);

  const activeTone: ToneInfo | undefined = useMemo(
    () => TONES.find((t) => t.tone === selectedToneNumber) ?? TONES[0],
    [selectedToneNumber],
  );

  const animatePlayhead = useCallback((durationMs: number) => {
    if (playheadRafRef.current !== null) {
      window.cancelAnimationFrame(playheadRafRef.current);
    }
    if (playheadResetTimerRef.current !== null) {
      window.clearTimeout(playheadResetTimerRef.current);
      playheadResetTimerRef.current = null;
    }
    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = now - start;
      const pct = Math.min(1, elapsed / durationMs);
      setPlayheadProgress(pct);
      if (pct < 1) {
        playheadRafRef.current = window.requestAnimationFrame(tick);
      } else {
        playheadResetTimerRef.current = window.setTimeout(() => {
          setPlayheadProgress(null);
          playheadResetTimerRef.current = null;
        }, 180);
        playheadRafRef.current = null;
      }
    };
    playheadRafRef.current = window.requestAnimationFrame(tick);
  }, []);

  const handlePlayToneContour = useCallback(
    (tone: ToneInfo) => {
      const durationMs = tone.tone === 5 ? 260 : tone.tone === 3 ? 680 : 560;
      playToneContour(tone.chaoPoints, durationMs);
      animatePlayhead(durationMs);
    },
    [animatePlayhead],
  );

  const handleSpeakSample = useCallback(
    (text: string, tag: string, customRate?: number) => {
      cancelMinimalPair();
      const rate = customRate ?? (slowSpeech ? 0.72 : 0.92);
      setSpeakingTag(tag);
      speakMandarin(text, {
        rate,
        onStart: () => setSpeakingTag(tag),
        onEnd: () => setSpeakingTag((cur) => (cur === tag ? null : cur)),
        onError: () => setSpeakingTag((cur) => (cur === tag ? null : cur)),
      });
    },
    [slowSpeech, cancelMinimalPair],
  );

  const activeRule: ToneSandhiRule | undefined = useMemo(
    () => TONE_SANDHI_RULES.find((r) => r.id === activeRuleId) ?? TONE_SANDHI_RULES[0],
    [activeRuleId],
  );

  const filteredPhonemes = useMemo(() => {
    if (phonemeFilter === 'all') return PHONEME_ITEMS;
    return PHONEME_ITEMS.filter((p) => p.category === phonemeFilter);
  }, [phonemeFilter]);

  const selectedPhoneme: PhonemeItem | undefined = useMemo(() => {
    return (
      filteredPhonemes.find((p) => p.id === selectedPhonemeId) ??
      filteredPhonemes[0] ??
      PHONEME_ITEMS[0]
    );
  }, [filteredPhonemes, selectedPhonemeId]);

  const handleCompareMinimalPair = useCallback(
    (phoneme: PhonemeItem) => {
      cancelMinimalPair();
      const myGen = pairGenRef.current;
      setSpeakingTag(`pair-a-${phoneme.id}`);
      speakMandarin(phoneme.minimalPair.a.hanzi, {
        rate: 0.8,
        onEnd: () => {
          if (pairGenRef.current !== myGen) return;
          setSpeakingTag(null);
          pairTimerRef.current = window.setTimeout(() => {
            if (pairGenRef.current !== myGen) return;
            setSpeakingTag(`pair-b-${phoneme.id}`);
            speakMandarin(phoneme.minimalPair.b.hanzi, {
              rate: 0.8,
              onEnd: () => {
                if (pairGenRef.current !== myGen) return;
                setSpeakingTag(null);
              },
            });
          }, 420);
        },
      });
    },
    [cancelMinimalPair],
  );

  const currentQuizItem: ToneQuizItem | undefined = TONE_QUIZ_ITEMS[quizIndex];

  const handleSelectQuizOption = (optionId: string) => {
    if (!currentQuizItem || selectedOptionId !== null) return;
    setSelectedOptionId(optionId);
    const isCorrect = optionId === currentQuizItem.correctOptionId;
    if (isCorrect) {
      playUiChime('correct');
      setQuizCorrectCount((c) => c + 1);
      setQuizStreak((s) => s + 1);
      progressApi.awardXp(12);
    } else {
      playUiChime('wrong');
      setQuizStreak(0);
    }
  };

  const handleNextQuizQuestion = () => {
    if (quizIndex + 1 >= TONE_QUIZ_ITEMS.length) {
      const scorePercent = TONE_QUIZ_ITEMS.length
        ? Math.round((quizCorrectCount / TONE_QUIZ_ITEMS.length) * 100)
        : 0;
      progressApi.recordToneQuizScore(scorePercent);
      playUiChime('complete');
      setQuizFinished(true);
    } else {
      setQuizIndex((i) => i + 1);
      setSelectedOptionId(null);
      setShowContourHint(false);
    }
  };

  const handleRestartQuiz = () => {
    setQuizIndex(0);
    setSelectedOptionId(null);
    setQuizCorrectCount(0);
    setQuizStreak(0);
    setQuizFinished(false);
    setShowContourHint(false);
  };

  const playheadPos = useMemo(() => {
    if (playheadProgress === null || !activeTone) return null;
    return sampleContourPoint(activeTone.chaoPoints, playheadProgress);
  }, [playheadProgress, activeTone]);

  const masteredCount = progressApi.progress.masteredPhonemes.length;
  const totalPhonemes = PHONEME_ITEMS.length;

  const pinyinInitialCount = useMemo(
    () => PINYIN_CHART_DATA.filter((item) => item.kind === 'initial').length,
    [],
  );
  const pinyinFinalCount = useMemo(
    () => PINYIN_CHART_DATA.filter((item) => item.kind === 'final').length,
    [],
  );

  const groupedPinyinChart = useMemo(() => {
    const items =
      pinyinKindFilter === 'all'
        ? PINYIN_CHART_DATA
        : PINYIN_CHART_DATA.filter((item) => item.kind === pinyinKindFilter);

    const groups: { groupVi: string; kind: 'initial' | 'final'; items: PinyinChartItem[] }[] = [];
    const indexByKey = new Map<string, number>();

    for (const item of items) {
      const key = `${item.kind}::${item.groupVi}`;
      const existingIdx = indexByKey.get(key);
      if (existingIdx !== undefined) {
        groups[existingIdx].items.push(item);
      } else {
        indexByKey.set(key, groups.length);
        groups.push({ groupVi: item.groupVi, kind: item.kind, items: [item] });
      }
    }
    return groups;
  }, [pinyinKindFilter]);

  const selectedPinyinItem: PinyinChartItem | undefined = useMemo(
    () =>
      PINYIN_CHART_DATA.find((item) => item.id === selectedPinyinId) ?? PINYIN_CHART_DATA[0],
    [selectedPinyinId],
  );

  return (
    <section className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6 lg:px-8">
      {/* Compact Header */}
      <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="font-mono text-xs uppercase tracking-[0.18em] text-lantern-300">
            声韵实验室 · Ngữ Âm &amp; Thanh Điệu
          </span>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-paper-100 sm:text-4xl">
            Chuẩn Hóa Thanh Điệu &amp; Phát Âm
          </h1>
        </div>

        <div className="surface-lacquer inline-flex items-center gap-4 self-start rounded-xl px-4 py-2.5 text-xs sm:self-auto">
          <div>
            <span className="text-paper-400">Âm vị </span>
            <strong className="font-mono text-jade-300">
              {masteredCount}/{totalPhonemes}
            </strong>
          </div>
          <span className="h-4 w-px bg-paper-200/15" />
          <div>
            <span className="text-paper-400">Thính giác </span>
            <strong className="font-mono text-lantern-300">
              {progressApi.progress.toneQuizBestScore}%
            </strong>
          </div>
        </div>
      </div>

      {/* Sleek Sub-tab Pill Bar */}
      <div
        role="tablist"
        aria-label="Phân khu ngữ âm"
        className="mb-8 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5"
      >
        {[
          { id: 'tones' as const, label: '4+1 Thanh Điệu', icon: Activity },
          { id: 'sandhi' as const, label: 'Máy Biến Điệu', icon: Waves },
          { id: 'phonemes' as const, label: 'Ma Trận Cấu Âm', icon: AudioWaveform },
          { id: 'pinyin' as const, label: 'Bảng Pinyin', icon: Grid3X3 },
          { id: 'quiz' as const, label: 'Thử Thách Nghe', icon: Ear },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              type="button"
              onClick={() => {
                cancelMinimalPair();
                stopMandarinSpeech();
                setSpeakingTag(null);
                setActiveTab(tab.id);
              }}
              className={`flex items-center justify-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-semibold transition-all ${
                isActive
                  ? 'border-lantern-400/65 bg-lantern-400/15 text-paper-50 shadow-lantern'
                  : 'border-paper-200/10 bg-ink-850/75 text-paper-300 hover:border-paper-200/25 hover:text-paper-100'
              }`}
            >
              <Icon className={`h-4 w-4 ${isActive ? 'text-lantern-300' : 'text-paper-400'}`} />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ====================================================================
       * SUB-TAB 1: 4+1 TONES & 5-LEVEL CHAO PITCH CANVAS
       * ==================================================================== */}
      {activeTab === 'tones' && activeTone && (
        <div className="space-y-6 animate-fade-in-up">
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Chao 5-Level Pitch SVG Canvas */}
            <div className="cinema-frame relative overflow-hidden rounded-2xl px-5 pb-6 pt-11 sm:px-6 sm:pt-12 lg:col-span-7">
              <CinemaFrameOrnament
                accent="gold"
                labelLeft="CHAO 5-LEVEL F₀"
                labelRight={`[${activeTone.chaoCode}]`}
              />

              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-baseline gap-2.5">
                  <h2 className="font-display text-2xl font-bold text-paper-50">
                    {activeTone.nameVi}
                  </h2>
                  <span className="font-hanzi text-base text-lantern-300">
                    {activeTone.nameZh}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setSlowSpeech((s) => !s)}
                  className={`rounded-lg border px-3 py-1 font-mono text-xs font-semibold transition-colors ${
                    slowSpeech
                      ? 'border-jade-400/60 bg-jade-400/15 text-jade-300'
                      : 'border-paper-200/15 bg-ink-900/80 text-paper-300 hover:border-paper-200/30'
                  }`}
                >
                  {slowSpeech ? '0.72x Chậm' : '1.0x Chuẩn'}
                </button>
              </div>

              {/* Interactive SVG Chart */}
              <div className="rounded-xl border border-paper-200/10 bg-ink-950/85 p-3">
                <svg
                  viewBox={`0 0 ${CHART_W} ${CHART_H}`}
                  className="h-60 w-full"
                  role="img"
                  aria-label={`Biểu đồ cao độ Chao 5 bậc cho ${activeTone.nameVi}`}
                >
                  <defs>
                    <filter id="tone-glow" x="-30%" y="-30%" width="160%" height="160%">
                      <feGaussianBlur stdDeviation="4.5" result="blur" />
                      <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>
                  </defs>

                  {[5, 4, 3, 2, 1].map((level) => {
                    const { y } = chaoToSvg(0, level);
                    const labels: Record<number, string> = {
                      5: '5 Cao',
                      4: '4',
                      3: '3 Giữa',
                      2: '2',
                      1: '1 Thấp',
                    };
                    return (
                      <g key={level}>
                        <line
                          x1={PAD_LEFT}
                          x2={CHART_W - PAD_RIGHT}
                          y1={y}
                          y2={y}
                          stroke={
                            level === 5 || level === 1
                              ? 'rgba(221,167,79,0.22)'
                              : 'rgba(243,237,226,0.1)'
                          }
                          strokeDasharray={level === 3 ? '4 4' : '2 4'}
                          strokeWidth={1}
                        />
                        <text
                          x={PAD_LEFT - 10}
                          y={y + 4}
                          textAnchor="end"
                          fill="#A9A091"
                          fontSize="11"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {labels[level]}
                        </text>
                      </g>
                    );
                  })}

                  {TONES.filter((t) => t.tone !== activeTone.tone).map((ghost) => (
                    <path
                      key={ghost.tone}
                      d={buildSmoothPath(ghost.chaoPoints)}
                      fill="none"
                      stroke={ghost.colorHex}
                      strokeOpacity={0.16}
                      strokeWidth={2}
                      strokeDasharray={ghost.tone === 5 ? '4 4' : undefined}
                      strokeLinecap="round"
                    />
                  ))}

                  <path
                    d={buildSmoothPath(activeTone.chaoPoints)}
                    fill="none"
                    stroke={activeTone.colorHex}
                    strokeWidth={6}
                    strokeOpacity={0.3}
                    strokeLinecap="round"
                    filter="url(#tone-glow)"
                  />
                  <path
                    d={buildSmoothPath(activeTone.chaoPoints)}
                    fill="none"
                    stroke={activeTone.colorHex}
                    strokeWidth={3.5}
                    strokeDasharray={activeTone.tone === 5 ? '6 5' : undefined}
                    strokeLinecap="round"
                  />

                  {activeTone.chaoPoints.map(([xn, pitch], idx) => {
                    const pt = chaoToSvg(xn, pitch);
                    return (
                      <g key={idx}>
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={5.5}
                          fill="#0B0D10"
                          stroke={activeTone.colorHex}
                          strokeWidth={2.5}
                        />
                        <text
                          x={pt.x}
                          y={pt.y - 11}
                          textAnchor="middle"
                          fill="#F3EDE2"
                          fontSize="11"
                          fontWeight="600"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {pitch}
                        </text>
                      </g>
                    );
                  })}

                  {playheadPos && (
                    <g>
                      <line
                        x1={playheadPos.x}
                        x2={playheadPos.x}
                        y1={PAD_TOP}
                        y2={CHART_H - PAD_BOTTOM}
                        stroke={activeTone.colorHex}
                        strokeOpacity={0.4}
                        strokeDasharray="3 3"
                      />
                      <circle cx={playheadPos.x} cy={playheadPos.y} r={13} fill={activeTone.colorHex} fillOpacity={0.28} />
                      <circle cx={playheadPos.x} cy={playheadPos.y} r={6} fill="#FAF7F2" stroke={activeTone.colorHex} strokeWidth={2.5} />
                    </g>
                  )}
                </svg>
              </div>

              {/* Prominent Tactile Audio Deck */}
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const dur = activeTone.tone === 5 ? 320 : activeTone.tone === 3 ? 720 : 600;
                    animatePlayhead(dur);
                    handleSpeakSample(activeTone.example.hanzi, `tone-main-${activeTone.tone}`);
                  }}
                  className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-paper-50 transition-all active:scale-[0.98] ${
                    speakingTag === `tone-main-${activeTone.tone}`
                      ? 'bg-vermilion-400 ring-2 ring-lantern-300/60'
                      : 'bg-vermilion-500 shadow-vermilion hover:bg-vermilion-400'
                  }`}
                >
                  <Volume2
                    className={`h-4 w-4 ${
                      speakingTag === `tone-main-${activeTone.tone}` ? 'animate-pulse' : ''
                    }`}
                  />
                  <span>
                    {speakingTag === `tone-main-${activeTone.tone}`
                      ? `Đang phát: ${activeTone.example.hanzi} (${activeTone.example.pinyin})`
                      : `Nghe phát âm mẫu (${activeTone.example.hanzi} · ${activeTone.example.pinyin})`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handlePlayToneContour(activeTone)}
                  className="inline-flex items-center gap-2 rounded-xl border border-lantern-400/50 bg-lantern-400/12 px-4 py-2.5 text-sm font-semibold text-lantern-300 transition-all hover:bg-lantern-400/22 active:scale-[0.98]"
                >
                  <Activity className="h-4 w-4" />
                  <span>Nghe cao độ F₀</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowToneRecorder((v) => !v)}
                  className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-all active:scale-[0.98] ${
                    showToneRecorder
                      ? 'border-jade-400 bg-jade-400/18 text-jade-300'
                      : 'border-paper-200/15 bg-ink-900 text-paper-200 hover:border-lantern-400/50 hover:text-lantern-300'
                  }`}
                >
                  <Mic className="h-4 w-4" />
                  <span>Thử đọc &amp; Chấm %</span>
                  <PronunciationScoreBadge
                    score={progressApi.progress.pronunciationScores[`tone-${activeTone.tone}`]}
                  />
                </button>
              </div>
            </div>

            {/* Tone Selector Column */}
            <div className="flex flex-col gap-2.5 lg:col-span-5">
              {TONES.map((tone) => {
                const isSelected = tone.tone === activeTone.tone;
                const isSpeaking = speakingTag === `tone-card-${tone.tone}`;
                return (
                  <button
                    key={tone.tone}
                    type="button"
                    onClick={() => {
                      setSelectedToneNumber(tone.tone);
                      const dur = tone.tone === 5 ? 320 : tone.tone === 3 ? 720 : 600;
                      animatePlayhead(dur);
                      handleSpeakSample(tone.example.hanzi, `tone-card-${tone.tone}`);
                    }}
                    className={`group flex items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left transition-all ${
                      isSelected
                        ? 'border-lantern-400/65 bg-ink-800/95 shadow-card'
                        : 'border-paper-200/10 bg-ink-850/70 hover:border-paper-200/25 hover:bg-ink-800/75'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <div
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border font-hanzi text-2xl font-bold"
                        style={{
                          borderColor: `${tone.colorHex}55`,
                          backgroundColor: `${tone.colorHex}1A`,
                          color: tone.colorHex,
                        }}
                      >
                        {tone.example.hanzi}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-paper-100">
                            {tone.nameVi}
                          </span>
                          <span className="font-mono text-[11px] text-paper-400">
                            [{tone.chaoCode}]
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-xs">
                          <span className="font-mono font-semibold text-lantern-300">
                            {tone.example.pinyin}
                          </span>
                          <span className="text-paper-500">·</span>
                          <span className="text-paper-300">{tone.example.meaningVi}</span>
                        </div>
                      </div>
                    </div>

                    <Volume2
                      className={`h-4 w-4 shrink-0 ${
                        isSpeaking
                          ? 'animate-pulse text-lantern-300'
                          : isSelected
                            ? 'text-lantern-300'
                            : 'text-paper-500 group-hover:text-paper-200'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Expandable Pronunciation Recorder for Active Tone */}
          {showToneRecorder && (
            <PronunciationRecorder
              target={{
                id: `tone-${activeTone.tone}`,
                hanzi: activeTone.example.hanzi,
                pinyin: activeTone.example.pinyin,
                toneNumbers: String(activeTone.tone),
                vietnamese: `${activeTone.nameVi} — ${activeTone.example.meaningVi}`,
              }}
              progressApi={progressApi}
              onClose={() => setShowToneRecorder(false)}
            />
          )}

          {/* Clickable Sample Syllables Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              {
                hanzi: activeTone.example.hanzi,
                pinyin: activeTone.example.pinyin,
                meaningVi: activeTone.example.meaningVi,
              },
              ...(activeTone.extraExamples ?? []),
            ].map((ex, idx) => {
              const tag = `tone-ex-${activeTone.tone}-${idx}`;
              const isPlaying = speakingTag === tag;
              return (
                <button
                  key={`${ex.hanzi}-${idx}`}
                  type="button"
                  onClick={() => handleSpeakSample(ex.hanzi, tag)}
                  className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left transition-all ${
                    isPlaying
                      ? 'border-lantern-400/70 bg-lantern-400/15'
                      : 'border-paper-200/10 bg-ink-850/80 hover:border-paper-200/25'
                  }`}
                >
                  <div>
                    <div className="flex items-baseline gap-2">
                      <span className="font-hanzi text-2xl font-bold text-paper-50">
                        {ex.hanzi}
                      </span>
                      <span className="font-mono text-xs font-semibold text-lantern-300">
                        {ex.pinyin}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-paper-400">{ex.meaningVi}</div>
                  </div>
                  <Volume2
                    className={`h-4 w-4 shrink-0 ${
                      isPlaying ? 'animate-pulse text-lantern-300' : 'text-paper-500'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Progressive Disclosure: Acoustic & Vietnamese Contrast Drawer */}
          <div className="surface-lacquer overflow-hidden rounded-2xl">
            <button
              type="button"
              onClick={() => setShowToneAnalysis((v) => !v)}
              className="flex w-full items-center justify-between px-5 py-4 text-left transition-colors hover:bg-ink-800/40"
            >
              <div className="flex items-center gap-2.5 text-sm font-semibold text-paper-100">
                <Sparkles className="h-4 w-4 text-lantern-300" />
                <span>Phân tích ngữ âm &amp; Đối chiếu Việt–Trung</span>
                <span className="hidden font-mono text-xs font-normal text-paper-400 sm:inline">
                  ({activeTone.pitchNoteIpa})
                </span>
              </div>
              {showToneAnalysis ? (
                <ChevronUp className="h-4 w-4 text-paper-400" />
              ) : (
                <ChevronDown className="h-4 w-4 text-paper-400" />
              )}
            </button>

            {showToneAnalysis && (
              <div className="grid gap-4 border-t border-paper-200/10 p-5 md:grid-cols-2">
                <div>
                  <div className="mb-1.5 font-mono text-[11px] uppercase tracking-wider text-lantern-300">
                    Đường nét âm học
                  </div>
                  <p className="text-sm leading-relaxed text-paper-200">
                    {activeTone.contourDescriptionVi}
                  </p>
                </div>
                <div className="rounded-xl border border-vermilion-500/30 bg-vermilion-900/20 p-4">
                  <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-vermilion-400">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    <span>Bẫy thanh điệu người Việt</span>
                  </div>
                  <p className="text-sm leading-relaxed text-paper-200">
                    {activeTone.vietnameseComparisonVi}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ====================================================================
       * SUB-TAB 2: TONE SANDHI TRANSFORMER (MÁY BIẾN ĐIỆU TƯƠNG TÁC)
       * ==================================================================== */}
      {activeTab === 'sandhi' && activeRule && (
        <div className="space-y-6 animate-fade-in-up">
          {/* Compact Top Control Bar */}
          <div className="surface-lacquer flex flex-col gap-4 rounded-2xl p-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                {TONE_SANDHI_RULES.map((rule) => {
                  const isSelected = rule.id === activeRule.id;
                  return (
                    <button
                      key={rule.id}
                      type="button"
                      onClick={() => {
                        setActiveRuleId(rule.id);
                        setExpandedSandhiNoteId(null);
                      }}
                      className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all ${
                        isSelected
                          ? 'border-lantern-400/65 bg-lantern-400/15 text-lantern-300'
                          : 'border-paper-200/10 bg-ink-900/75 text-paper-300 hover:border-paper-200/25'
                      }`}
                    >
                      <span>{rule.titleVi}</span>
                    </button>
                  );
                })}
              </div>

              {/* Underlying vs Surface Switch */}
              <div className="inline-flex self-start rounded-xl border border-paper-200/15 bg-ink-950 p-1 lg:self-auto">
                <button
                  type="button"
                  onClick={() => setSandhiMode('underlying')}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                    sandhiMode === 'underlying'
                      ? 'bg-ink-700 text-paper-50'
                      : 'text-paper-400 hover:text-paper-200'
                  }`}
                >
                  Dạng Gốc
                </button>
                <button
                  type="button"
                  onClick={() => setSandhiMode('surface')}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                    sandhiMode === 'surface'
                      ? 'bg-vermilion-500 text-paper-50 shadow-vermilion'
                      : 'text-paper-400 hover:text-paper-200'
                  }`}
                >
                  Đọc Thực Tế (Biến Điệu)
                </button>
              </div>
            </div>

            {/* 1-Line Formula + Collapsible Theory Drawer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-paper-200/10 pt-3.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-md bg-lantern-400/15 px-2.5 py-1 font-mono text-xs font-semibold text-lantern-300">
                  {activeRule.formula}
                </span>
                <span className="font-hanzi text-sm text-paper-300">{activeRule.titleZh}</span>
              </div>

              <button
                type="button"
                onClick={() => setShowSandhiTheory((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-paper-300 hover:text-lantern-300"
              >
                <span>Phân tích quy tắc</span>
                {showSandhiTheory ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            {showSandhiTheory && (
              <div className="grid gap-3 pt-1 md:grid-cols-2">
                <p className="rounded-xl bg-ink-950/70 p-3.5 text-xs leading-relaxed text-paper-200">
                  {activeRule.ruleExplanationVi}
                </p>
                <p className="rounded-xl border border-jade-400/25 bg-jade-900/20 p-3.5 text-xs leading-relaxed text-paper-200">
                  <strong className="text-jade-300">Mẹo phản xạ: </strong>
                  {activeRule.vietnameseTipVi}
                </p>
              </div>
            )}
          </div>

          {/* Spacious 2-Column Sandhi Flip Cards */}
          <div className="grid gap-4 md:grid-cols-2">
            {activeRule.examples.map((ex) => {
              const displayedTones =
                sandhiMode === 'surface' ? ex.surfaceTones : ex.underlyingTones;
              const displayedPinyin =
                sandhiMode === 'surface' ? ex.surfacePinyin : ex.underlyingPinyin;
              const isSpeaking = speakingTag === `sandhi-${ex.id}`;
              const noteOpen = expandedSandhiNoteId === ex.id;

              return (
                <div
                  key={ex.id}
                  className="surface-lacquer flex flex-col justify-between rounded-2xl p-5 transition-all hover:border-lantern-400/35"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex items-baseline gap-3">
                        <span className="font-hanzi text-3xl font-bold text-paper-50">
                          {ex.hanzi}
                        </span>
                        <span className="text-sm text-paper-300">{ex.meaningVi}</span>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <span
                          className={`font-mono text-base font-semibold ${
                            sandhiMode === 'surface' ? 'text-lantern-300' : 'text-paper-300'
                          }`}
                        >
                          {displayedPinyin}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {displayedTones.map((tn, idx) => {
                            const mutated =
                              sandhiMode === 'surface' &&
                              ex.underlyingTones[idx] !== ex.surfaceTones[idx];
                            return (
                              <span
                                key={`${ex.id}-t-${idx}`}
                                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold transition-all ${
                                  TONE_META[tn].badgeClass
                                } ${mutated ? 'ring-2 ring-lantern-400/70' : ''}`}
                              >
                                {mutated && (
                                  <span className="text-[10px] opacity-70 line-through">
                                    T{ex.underlyingTones[idx]}
                                  </span>
                                )}
                                <span>{TONE_META[tn].label}</span>
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 rounded-lg border border-paper-200/10 bg-ink-950/75 px-2 py-1.5">
                      <MiniContourSpark contour={ex.surfaceContour} colorHex="#DDA74F" />
                    </div>
                  </div>

                  {noteOpen && (
                    <p className="mt-3 rounded-lg bg-ink-950/70 px-3 py-2 text-xs leading-relaxed text-paper-300">
                      {ex.noteVi}
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-paper-200/10 pt-3.5">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleSpeakSample(ex.hanzi, `sandhi-${ex.id}`, 0.85)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-vermilion-500 px-3.5 py-1.5 text-xs font-semibold text-paper-50 hover:bg-vermilion-400"
                      >
                        <Volume2 className={`h-3.5 w-3.5 ${isSpeaking ? 'animate-pulse' : ''}`} />
                        <span>Nghe mẫu</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => playToneContour(ex.surfaceContour, 740)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-lantern-400/40 bg-lantern-400/10 px-3 py-1.5 text-xs font-medium text-lantern-300 hover:bg-lantern-400/20"
                      >
                        <Activity className="h-3.5 w-3.5" />
                        <span>Cao độ</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setExpandedSandhiNoteId(noteOpen ? null : ex.id)}
                      className="text-[11px] font-medium text-paper-400 hover:text-paper-200"
                    >
                      {noteOpen ? 'Ẩn ghi chú ▴' : 'Giải thích ▾'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ====================================================================
       * SUB-TAB 3: CONTRASTIVE PHONEMES & MINIMAL PAIRS MATRIX
       * ==================================================================== */}
      {activeTab === 'phonemes' && selectedPhoneme && (
        <div className="space-y-6 animate-fade-in-up">
          {/* Clean Filter Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'all' as const, label: `Tất cả (${PHONEME_ITEMS.length})` },
                {
                  id: 'initial' as const,
                  label: `Thanh mẫu (${PHONEME_ITEMS.filter((p) => p.category === 'initial').length})`,
                },
                {
                  id: 'final' as const,
                  label: `Vận mẫu (${PHONEME_ITEMS.filter((p) => p.category === 'final').length})`,
                },
              ].map((flt) => (
                <button
                  key={flt.id}
                  type="button"
                  onClick={() => setPhonemeFilter(flt.id)}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all ${
                    phonemeFilter === flt.id
                      ? 'border-lantern-400/65 bg-lantern-400/15 text-lantern-300'
                      : 'border-paper-200/10 bg-ink-850 text-paper-300 hover:border-paper-200/25'
                  }`}
                >
                  {flt.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2.5 text-xs">
              <span className="font-mono text-jade-300">
                {masteredCount}/{totalPhonemes} đã nắm
              </span>
              <div className="h-2 w-24 overflow-hidden rounded-full bg-ink-900">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-jade-500 to-lantern-400 transition-all duration-500"
                  style={{
                    width: `${totalPhonemes ? Math.round((masteredCount / totalPhonemes) * 100) : 0}%`,
                  }}
                />
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left: Clean Phoneme Matrix */}
            <div className="grid grid-cols-3 content-start gap-2.5 lg:col-span-5">
              {filteredPhonemes.map((item) => {
                const isSelected = item.id === selectedPhoneme.id;
                const isMastered = progressApi.progress.masteredPhonemes.includes(item.id);

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      cancelMinimalPair();
                      stopMandarinSpeech();
                      setSpeakingTag(null);
                      setSelectedPhonemeId(item.id);
                      setPhonemeRecordSide(null);
                    }}
                    className={`flex flex-col items-start rounded-xl border p-3 text-left transition-all ${
                      isSelected
                        ? 'border-lantern-400/70 bg-ink-800 shadow-lantern'
                        : 'border-paper-200/10 bg-ink-850/80 hover:border-paper-200/25'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="font-mono text-xl font-bold text-paper-50">
                        {item.pinyin}
                      </span>
                      {isMastered ? (
                        <CheckCircle2 className="h-4 w-4 text-jade-400" />
                      ) : item.difficulty === 'high' ? (
                        <span className="h-2 w-2 rounded-full bg-vermilion-400" title="Âm dễ nhầm" />
                      ) : null}
                    </div>
                    <span className="mt-0.5 font-mono text-xs text-lantern-300">{item.ipa}</span>
                  </button>
                );
              })}
            </div>

            {/* Right: Audio-First Articulatory Inspector */}
            <div className="surface-lacquer space-y-5 rounded-2xl p-6 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-paper-200/10 pb-4">
                <div className="flex flex-wrap items-baseline gap-3">
                  <span className="font-mono text-4xl font-bold text-paper-50">
                    {selectedPhoneme.pinyin}
                  </span>
                  <span className="rounded-lg border border-lantern-400/40 bg-lantern-400/12 px-2.5 py-0.5 font-mono text-base font-semibold text-lantern-300">
                    {selectedPhoneme.ipa}
                  </span>
                  <span className="text-xs text-paper-400">{selectedPhoneme.groupLabelVi}</span>
                </div>

                {(() => {
                  const isMastered = progressApi.progress.masteredPhonemes.includes(
                    selectedPhoneme.id,
                  );
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        if (!isMastered) playUiChime('correct');
                        progressApi.toggleMasteredPhoneme(selectedPhoneme.id);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all ${
                        isMastered
                          ? 'border-jade-400/60 bg-jade-400/20 text-jade-300'
                          : 'border-paper-200/20 bg-ink-900 text-paper-200 hover:border-jade-400/50'
                      }`}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>{isMastered ? 'Đã nắm' : 'Đánh dấu đã nắm'}</span>
                    </button>
                  );
                })()}
              </div>

              {/* Minimal Pair Audio Duel — Front & Center */}
              <div className="rounded-xl border border-lantern-400/25 bg-ink-950/75 p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs uppercase tracking-wider text-lantern-300">
                    So sánh Cặp Tối Thiểu
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCompareMinimalPair(selectedPhoneme)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-lantern-400 px-3.5 py-1.5 text-xs font-semibold text-ink-950 hover:bg-lantern-300"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>Nghe A → B</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPhonemeRecordSide((cur) => (cur === null ? 'a' : null))
                      }
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all ${
                        phonemeRecordSide !== null
                          ? 'border-jade-400 bg-jade-400/20 text-jade-300'
                          : 'border-paper-200/15 bg-ink-900 text-paper-200 hover:border-lantern-400/50 hover:text-lantern-300'
                      }`}
                    >
                      <Mic className="h-3.5 w-3.5" />
                      <span>Thử đọc &amp; Chấm %</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {(
                    [
                      { key: 'a', word: selectedPhoneme.minimalPair.a },
                      { key: 'b', word: selectedPhoneme.minimalPair.b },
                    ] as const
                  ).map(({ key, word }) => {
                    const tag = `pair-${key}-${selectedPhoneme.id}`;
                    const active = speakingTag === tag;
                    const pairScore =
                      progressApi.progress.pronunciationScores[`${selectedPhoneme.id}-${key}`];
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => handleSpeakSample(word.hanzi, tag, 0.8)}
                        className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left transition-all ${
                          active
                            ? 'border-lantern-400 bg-lantern-400/18'
                            : 'border-paper-200/12 bg-ink-900/90 hover:border-paper-200/30'
                        }`}
                      >
                        <div>
                          <div className="flex flex-wrap items-baseline gap-2">
                            <span className="font-hanzi text-2xl font-bold text-paper-50">
                              {word.hanzi}
                            </span>
                            <span className="font-mono text-sm font-semibold text-lantern-300">
                              {word.pinyin}
                            </span>
                            <PronunciationScoreBadge score={pairScore} />
                          </div>
                          <div className="mt-0.5 text-xs text-paper-400">{word.meaningVi}</div>
                        </div>
                        <Volume2
                          className={`h-4 w-4 shrink-0 ${
                            active ? 'animate-pulse text-lantern-300' : 'text-paper-400'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>

                {phonemeRecordSide !== null && (
                  <div className="mt-3.5 space-y-2.5 border-t border-paper-200/10 pt-3.5">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-paper-400">Chọn từ đọc thử:</span>
                      {(
                        [
                          { side: 'a' as const, word: selectedPhoneme.minimalPair.a },
                          { side: 'b' as const, word: selectedPhoneme.minimalPair.b },
                        ] as const
                      ).map(({ side, word }) => (
                        <button
                          key={side}
                          type="button"
                          onClick={() => setPhonemeRecordSide(side)}
                          className={`rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold transition-all ${
                            phonemeRecordSide === side
                              ? 'border-lantern-400 bg-lantern-400/20 text-lantern-300'
                              : 'border-paper-200/15 bg-ink-900 text-paper-300 hover:border-paper-200/30'
                          }`}
                        >
                          {word.hanzi} ({word.pinyin})
                        </button>
                      ))}
                    </div>

                    {(() => {
                      const activeWord =
                        phonemeRecordSide === 'a'
                          ? selectedPhoneme.minimalPair.a
                          : selectedPhoneme.minimalPair.b;
                      return (
                        <PronunciationRecorder
                          compact
                          target={{
                            id: `${selectedPhoneme.id}-${phonemeRecordSide}`,
                            hanzi: activeWord.hanzi,
                            pinyin: activeWord.pinyin,
                            vietnamese: activeWord.meaningVi,
                          }}
                          progressApi={progressApi}
                          onClose={() => setPhonemeRecordSide(null)}
                        />
                      );
                    })()}
                  </div>
                )}
              </div>

              {/* Compact Visual Diagram + Quick Sample Word */}
              <div className="grid gap-4 sm:grid-cols-2">
                <ArticulatoryDiagram phoneme={selectedPhoneme} />

                <div className="flex flex-col justify-between gap-3 rounded-xl border border-paper-200/10 bg-ink-900/70 p-4">
                  <div className="space-y-1.5">
                    <div className="font-mono text-[11px] uppercase tracking-wider text-jade-300">
                      Vị trí đặt lưỡi &amp; môi
                    </div>
                    <p className="text-xs leading-relaxed text-paper-200">
                      {selectedPhoneme.articulatoryCueVi}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      handleSpeakSample(
                        selectedPhoneme.sampleWord.hanzi,
                        `sample-${selectedPhoneme.id}`,
                        0.8,
                      )
                    }
                    className="inline-flex items-center justify-between rounded-xl bg-vermilion-500/90 px-4 py-2.5 text-left text-paper-50 transition-colors hover:bg-vermilion-400"
                  >
                    <div className="flex items-baseline gap-2">
                      <span className="font-hanzi text-xl font-bold">
                        {selectedPhoneme.sampleWord.hanzi}
                      </span>
                      <span className="font-mono text-xs text-paper-100/90">
                        {selectedPhoneme.sampleWord.pinyin}
                      </span>
                    </div>
                    <Volume2
                      className={`h-4 w-4 ${
                        speakingTag === `sample-${selectedPhoneme.id}` ? 'animate-pulse' : ''
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Collapsible Linguistic Analysis & Vietnamese Trap Drawer */}
              <div className="overflow-hidden rounded-xl border border-paper-200/12 bg-ink-900/60">
                <button
                  type="button"
                  onClick={() => setShowPhonemeAnalysis((v) => !v)}
                  className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-paper-200 hover:bg-ink-800/40"
                >
                  <span className="inline-flex items-center gap-2">
                    <AlertTriangle className="h-3.5 w-3.5 text-vermilion-400" />
                    <span>Phân tích ngữ âm &amp; Bẫy người Việt</span>
                  </span>
                  {showPhonemeAnalysis ? (
                    <ChevronUp className="h-4 w-4 text-paper-400" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-paper-400" />
                  )}
                </button>

                {showPhonemeAnalysis && (
                  <div className="space-y-3 border-t border-paper-200/10 p-4 text-xs leading-relaxed text-paper-200">
                    <div className="flex flex-wrap gap-2 text-[11px]">
                      <span className="rounded-md bg-ink-950/75 px-2.5 py-1 text-paper-300">
                        <strong className="text-paper-100">Vị trí:</strong> {selectedPhoneme.placeOfArticulationVi}
                      </span>
                      <span className="rounded-md bg-ink-950/75 px-2.5 py-1 text-paper-300">
                        <strong className="text-paper-100">Phương thức:</strong> {selectedPhoneme.mannerOfArticulationVi}
                      </span>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <div className="mb-1 font-mono text-[10px] uppercase tracking-wider text-lantern-300">
                          Đối chiếu tiếng Việt
                        </div>
                        <p>{selectedPhoneme.vietnameseContrastVi}</p>
                      </div>
                      <div className="rounded-lg border border-vermilion-500/30 bg-vermilion-900/20 p-3">
                        <div className="mb-1 font-mono text-[10px] uppercase tracking-wider text-vermilion-400">
                          Lỗi thường gặp
                        </div>
                        <p>{selectedPhoneme.commonVietnameseErrorVi}</p>
                      </div>
                    </div>
                    {selectedPhoneme.minimalPair.contrastNoteVi && (
                      <p className="rounded-lg border border-jade-400/20 bg-jade-900/15 px-3 py-2 text-paper-200">
                        <strong className="text-jade-300">Phân biệt cặp tối thiểu: </strong>
                        {selectedPhoneme.minimalPair.contrastNoteVi}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
       * SUB-TAB 4: INTERACTIVE TONE & SANDHI QUIZ
       * ==================================================================== */}
      {activeTab === 'quiz' && (
        <div className="mx-auto max-w-3xl animate-fade-in-up">
          {!quizFinished && currentQuizItem ? (
            <div className="cinema-frame relative overflow-hidden rounded-2xl px-6 pb-7 pt-11 sm:px-8 sm:pt-12">
              <CinemaFrameOrnament
                accent="vermilion"
                labelLeft={`CÂU ${quizIndex + 1} / ${TONE_QUIZ_ITEMS.length}`}
                labelRight={
                  currentQuizItem.mode === 'sandhi-pair' ? 'BIẾN ĐIỆU' : 'THANH ĐƠN'
                }
              />

              <div className="mb-5 flex items-center justify-between gap-4">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-900">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-vermilion-500 to-lantern-400 transition-all duration-300"
                    style={{
                      width: `${((quizIndex + (selectedOptionId ? 1 : 0)) / TONE_QUIZ_ITEMS.length) * 100}%`,
                    }}
                  />
                </div>
                <div className="flex items-center gap-3 font-mono text-xs">
                  <span className="text-jade-300">Đúng: {quizCorrectCount}</span>
                  <span className="text-lantern-300">Chuỗi: {quizStreak}</span>
                </div>
              </div>

              <h2 className="font-display text-xl font-bold text-paper-50 sm:text-2xl">
                {currentQuizItem.promptVi}
              </h2>

              <div className="mt-5 flex flex-wrap items-center gap-3 rounded-xl border border-paper-200/10 bg-ink-950/80 p-4">
                <button
                  type="button"
                  onClick={() =>
                    handleSpeakSample(currentQuizItem.audioTextZh, `quiz-${currentQuizItem.id}`, 0.88)
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-vermilion-500 px-5 py-2.5 text-sm font-semibold text-paper-50 shadow-vermilion hover:bg-vermilion-400"
                >
                  <Volume2
                    className={`h-4 w-4 ${
                      speakingTag === `quiz-${currentQuizItem.id}` ? 'animate-pulse' : ''
                    }`}
                  />
                  <span>Nghe phát âm mẫu</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleSpeakSample(
                      currentQuizItem.audioTextZh,
                      `quiz-slow-${currentQuizItem.id}`,
                      0.68,
                    )
                  }
                  className="rounded-xl border border-paper-200/15 bg-ink-850 px-3.5 py-2.5 text-xs font-semibold text-paper-200 hover:border-paper-200/35"
                >
                  Chậm (0.7x)
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowContourHint(true);
                    playToneContour(currentQuizItem.chaoContour, 680);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-lantern-400/40 bg-lantern-400/10 px-3.5 py-2.5 text-xs font-semibold text-lantern-300 hover:bg-lantern-400/20"
                >
                  <Activity className="h-4 w-4" />
                  <span>Gợi ý F₀</span>
                </button>

                {showContourHint && (
                  <div className="ml-auto rounded-lg border border-lantern-400/25 bg-ink-900 px-2.5 py-1">
                    <MiniContourSpark contour={currentQuizItem.chaoContour} width={84} height={28} />
                  </div>
                )}
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {currentQuizItem.options.map((opt) => {
                  const isAnswered = selectedOptionId !== null;
                  const isSelected = selectedOptionId === opt.id;
                  const isCorrect = opt.id === currentQuizItem.correctOptionId;

                  let cardStyle =
                    'border-paper-200/15 bg-ink-850/80 hover:border-lantern-400/50 hover:bg-ink-800';
                  if (isAnswered) {
                    if (isCorrect) {
                      cardStyle = 'border-jade-400 bg-jade-400/18 text-paper-50';
                    } else if (isSelected && !isCorrect) {
                      cardStyle = 'border-vermilion-400 bg-vermilion-500/18 text-paper-50';
                    } else {
                      cardStyle = 'border-paper-200/10 bg-ink-900/50 opacity-50';
                    }
                  }

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={isAnswered}
                      onClick={() => handleSelectQuizOption(opt.id)}
                      className={`flex items-center justify-between rounded-xl border p-4 text-left transition-all ${cardStyle}`}
                    >
                      <div>
                        <div className="font-mono text-lg font-bold text-paper-50">
                          {opt.pinyin}
                        </div>
                        <div className="mt-0.5 text-xs text-paper-400">{opt.label}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-ink-950/75 px-2 py-0.5 font-mono text-xs text-lantern-300">
                          {opt.toneDisplay}
                        </span>
                        {isAnswered && isCorrect && (
                          <CheckCircle2 className="h-5 w-5 text-jade-400" />
                        )}
                        {isAnswered && isSelected && !isCorrect && (
                          <XCircle className="h-5 w-5 text-vermilion-400" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {selectedOptionId !== null && (
                <div className="mt-5 rounded-xl border border-paper-200/15 bg-ink-900/90 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="font-hanzi text-3xl font-bold text-lantern-300">
                        {currentQuizItem.hanzi}
                      </span>
                      <div
                        className={`text-sm font-semibold ${
                          selectedOptionId === currentQuizItem.correctOptionId
                            ? 'text-jade-300'
                            : 'text-vermilion-400'
                        }`}
                      >
                        {selectedOptionId === currentQuizItem.correctOptionId
                          ? 'Chính xác! (+12 XP)'
                          : 'Chưa khớp — đối chiếu cao độ bên dưới'}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleNextQuizQuestion}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-lantern-400 px-4 py-2 text-xs font-semibold text-ink-950 hover:bg-lantern-300"
                    >
                      <span>
                        {quizIndex + 1 >= TONE_QUIZ_ITEMS.length ? 'Xem kết quả' : 'Câu tiếp'}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-paper-200">
                    {currentQuizItem.explanationVi}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="cinema-frame rounded-2xl p-8 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-lantern-400/50 bg-lantern-400/15 text-lantern-300">
                <Award className="h-7 w-7" />
              </div>
              <h2 className="font-display text-3xl font-bold text-paper-50">
                {TONE_QUIZ_ITEMS.length
                  ? Math.round((quizCorrectCount / TONE_QUIZ_ITEMS.length) * 100)
                  : 0}
                % Chính Xác
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-paper-300">
                {quizCorrectCount}/{TONE_QUIZ_ITEMS.length} câu đúng · Kỷ lục:{' '}
                <strong className="text-lantern-300">
                  {progressApi.progress.toneQuizBestScore}%
                </strong>
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleRestartQuiz}
                  className="inline-flex items-center gap-2 rounded-xl border border-paper-200/20 bg-ink-850 px-5 py-2.5 text-sm font-semibold text-paper-100 hover:border-paper-200/40"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Luyện lại</span>
                </button>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('cinema')}
                    className="inline-flex items-center gap-2 rounded-xl bg-vermilion-500 px-5 py-2.5 text-sm font-semibold text-paper-50 shadow-vermilion hover:bg-vermilion-400"
                  >
                    <span>Vào Rạp Phim &amp; Nhạc</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ====================================================================
       * SUB-TAB 5: INTERACTIVE PINYIN CHART (21 INITIALS + 35 FINALS)
       * ==================================================================== */}
      {activeTab === 'pinyin' && selectedPinyinItem && (
        <div className="space-y-6 animate-fade-in-up">
          {/* Top Filter Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'all' as const, label: `Tất cả (${PINYIN_CHART_DATA.length})` },
                  { id: 'initial' as const, label: `Thanh mẫu (${pinyinInitialCount})` },
                  { id: 'final' as const, label: `Vận mẫu (${pinyinFinalCount})` },
                ] as const
              ).map((flt) => (
                <button
                  key={flt.id}
                  type="button"
                  onClick={() => setPinyinKindFilter(flt.id)}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all ${
                    pinyinKindFilter === flt.id
                      ? 'border-lantern-400/65 bg-lantern-400/15 text-lantern-300'
                      : 'border-paper-200/10 bg-ink-850 text-paper-300 hover:border-paper-200/25'
                  }`}
                >
                  {flt.label}
                </button>
              ))}
            </div>
            <span className="text-xs text-paper-400">
              Chạm từng ô âm để nghe phát âm chuẩn &amp; kiểm tra IPA
            </span>
          </div>

          {/* Selected Pinyin Audio & Articulatory Spotlight Card */}
          <div className="cinema-frame relative overflow-hidden rounded-2xl px-5 pb-5 pt-11 sm:px-6 sm:pt-12">
            <CinemaFrameOrnament
              accent={selectedPinyinItem.kind === 'initial' ? 'gold' : 'jade'}
              labelLeft={
                selectedPinyinItem.kind === 'initial' ? 'THANH MẪU · 声母' : 'VẬN MẪU · 韵母'
              }
              labelRight={selectedPinyinItem.groupVi.toUpperCase()}
            />

            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex h-16 min-w-[68px] items-center justify-center rounded-2xl border border-lantern-400/50 bg-lantern-400/12 px-3 font-mono text-3xl font-bold text-paper-50">
                  {selectedPinyinItem.symbol}
                </div>

                <div>
                  <div className="flex flex-wrap items-baseline gap-2.5">
                    <span className="rounded-md border border-lantern-400/35 bg-ink-900 px-2.5 py-0.5 font-mono text-sm font-semibold text-lantern-300">
                      {selectedPinyinItem.ipa}
                    </span>
                    <span className="font-hanzi text-2xl font-bold text-paper-50">
                      {selectedPinyinItem.sampleHanzi}
                    </span>
                    <span className="font-mono text-sm text-jade-300">
                      {selectedPinyinItem.samplePinyin}
                    </span>
                    <PronunciationScoreBadge
                      score={progressApi.progress.pronunciationScores[selectedPinyinItem.id]}
                    />
                  </div>
                  <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-paper-200 sm:text-sm">
                    {selectedPinyinItem.cueVi}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    handleSpeakSample(
                      selectedPinyinItem.sampleHanzi,
                      `pinyin-spot-${selectedPinyinItem.id}`,
                      0.85,
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-vermilion-500 px-4 py-2 text-xs font-semibold text-paper-50 shadow-vermilion hover:bg-vermilion-400"
                >
                  <Volume2
                    className={`h-4 w-4 ${
                      speakingTag === `pinyin-spot-${selectedPinyinItem.id}` ? 'animate-pulse' : ''
                    }`}
                  />
                  <span>Nghe ({selectedPinyinItem.sampleHanzi})</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleSpeakSample(
                      selectedPinyinItem.sampleHanzi,
                      `pinyin-slow-${selectedPinyinItem.id}`,
                      0.7,
                    )
                  }
                  className="rounded-xl border border-paper-200/15 bg-ink-900 px-3 py-2 text-xs font-semibold text-paper-200 hover:border-paper-200/35"
                >
                  0.75x
                </button>
                <button
                  type="button"
                  onClick={() => setShowPinyinRecorder((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all ${
                    showPinyinRecorder
                      ? 'border-jade-400 bg-jade-400/20 text-jade-300'
                      : 'border-paper-200/15 bg-ink-900 text-paper-200 hover:border-lantern-400/50 hover:text-lantern-300'
                  }`}
                >
                  <Mic className="h-3.5 w-3.5" />
                  <span>Thử đọc &amp; Chấm %</span>
                </button>
              </div>
            </div>

            {showPinyinRecorder && (
              <PronunciationRecorder
                compact
                className="mt-4"
                target={{
                  id: selectedPinyinItem.id,
                  hanzi: selectedPinyinItem.sampleHanzi,
                  pinyin: selectedPinyinItem.samplePinyin,
                  vietnamese: `${selectedPinyinItem.symbol} (${selectedPinyinItem.ipa}) — ${selectedPinyinItem.groupVi}`,
                }}
                progressApi={progressApi}
                onClose={() => setShowPinyinRecorder(false)}
              />
            )}
          </div>

          {/* Grouped Interactive Pinyin Tiles */}
          <div className="space-y-4">
            {groupedPinyinChart.map((group) => (
              <div
                key={`${group.kind}-${group.groupVi}`}
                className="surface-lacquer rounded-2xl p-4 sm:p-5"
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                        group.kind === 'initial'
                          ? 'bg-lantern-400/15 text-lantern-300'
                          : 'bg-jade-400/15 text-jade-300'
                      }`}
                    >
                      {group.kind === 'initial' ? 'Thanh mẫu' : 'Vận mẫu'}
                    </span>
                    <h3 className="text-sm font-semibold text-paper-100">{group.groupVi}</h3>
                  </div>
                  <span className="font-mono text-[11px] text-paper-400">
                    {group.items.length} âm
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-7">
                  {group.items.map((item) => {
                    const isSelected = item.id === selectedPinyinItem.id;
                    const isPlaying = speakingTag === `pinyin-tile-${item.id}`;
                    const best = progressApi.progress.pronunciationScores[item.id];
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSelectedPinyinId(item.id);
                          handleSpeakSample(item.sampleHanzi, `pinyin-tile-${item.id}`, 0.85);
                        }}
                        className={`group flex flex-col items-center justify-between rounded-xl border px-2.5 py-2.5 text-center transition-all active:scale-[0.97] ${
                          isSelected
                            ? 'border-lantern-400 bg-lantern-400/18 shadow-lantern'
                            : 'border-paper-200/10 bg-ink-900/75 hover:border-lantern-400/45 hover:bg-ink-800/90'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between">
                          <span className="font-mono text-[10px] text-paper-400">
                            {item.sampleHanzi}
                          </span>
                          {typeof best === 'number' ? (
                            <span className="font-mono text-[9px] font-semibold text-jade-300">
                              {best}%
                            </span>
                          ) : (
                            <Volume2
                              className={`h-3 w-3 ${
                                isPlaying
                                  ? 'animate-pulse text-lantern-300'
                                  : 'text-paper-500 opacity-60 group-hover:opacity-100'
                              }`}
                            />
                          )}
                        </div>
                        <span className="mt-1 font-mono text-lg font-bold text-paper-50">
                          {item.symbol}
                        </span>
                        <span className="mt-0.5 font-mono text-[10px] text-lantern-300/90">
                          {item.ipa}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};

export default TonePhoneticsLab;
