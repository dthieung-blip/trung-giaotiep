import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Circle,
  Coffee,
  Eye,
  EyeOff,
  Hand,
  HeartHandshake,
  MessageCircle,
  Mic,
  Search,
  ShoppingBag,
  Shuffle,
  Sparkles,
  TrainFront,
  Utensils,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import type {
  AppSection,
  BasicPhrase,
  NavigationPayload,
  PhraseCategory,
  PinyinDisplayMode,
  ToneNumber,
} from '../../types/learning';
import type { UseProgressReturn } from '../../hooks/useProgress';
import {
  playUiChime,
  speakMandarin,
  stopMandarinSpeech,
} from '../../utils/audioEngine';
import { BASIC_PHRASES, PHRASE_CATEGORIES } from '../../data/phrases';
import { CinemaFrameOrnament, InkWashDivider } from '../CinemaArt';
import { PronunciationRecorder, PronunciationScoreBadge } from './PronunciationRecorder';

export interface BasicPhrasesStudioProps {
  progressApi: UseProgressReturn;
  initialCategoryId?: string;
  onNavigate?: (section: AppSection, payload?: NavigationPayload) => void;
}

type StudioMode = 'browse' | 'drill';
type DrillStyle = 'listen-first' | 'vi-to-zh' | 'hanzi-only';

const TONE_COLOR_CLASS: Record<ToneNumber, string> = {
  1: 'text-tone-1',
  2: 'text-tone-2',
  3: 'text-tone-3',
  4: 'text-tone-4',
  5: 'text-tone-5',
};

const REGISTER_LABEL: Record<BasicPhrase['register'], { label: string; style: string }> = {
  polite: {
    label: 'Lịch sự',
    style: 'border-lantern-400/35 bg-lantern-400/12 text-lantern-300',
  },
  casual: {
    label: 'Thân mật',
    style: 'border-jade-400/35 bg-jade-400/12 text-jade-300',
  },
  neutral: {
    label: 'Phổ thông',
    style: 'border-paper-200/15 bg-ink-900/70 text-paper-300',
  },
};

const CATEGORY_ICON_MAP: Record<PhraseCategory['iconKey'], React.ComponentType<{ className?: string }>> = {
  greeting: Hand,
  polite: HeartHandshake,
  dining: Utensils,
  travel: TrainFront,
  shopping: ShoppingBag,
  daily: Coffee,
};

const CATEGORY_ACCENT_ACTIVE: Record<PhraseCategory['accentColor'], string> = {
  vermilion: 'border-vermilion-400/70 bg-vermilion-500/18 text-paper-50 shadow-vermilion',
  lantern: 'border-lantern-400/70 bg-lantern-400/18 text-paper-50 shadow-lantern',
  jade: 'border-jade-400/70 bg-jade-400/18 text-paper-50 shadow-jade',
  cobalt: 'border-tone-4/70 bg-tone-4/18 text-paper-50',
};

/**
 * Detects Mandarin tone (1..5) from a single Pinyin token's tone diacritic.
 */
function detectSyllableTone(token: string): ToneNumber {
  if (/[āēīōūǖĀĒĪŌŪǕ]/.test(token)) return 1;
  if (/[áéíóúǘÁÉÍÓÚǗ]/.test(token)) return 2;
  if (/[ǎěǐǒǔǚǍĚǏǑǓǙ]/.test(token)) return 3;
  if (/[àèìòùǜÀÈÌÒÙǛ]/.test(token)) return 4;
  return 5;
}

const ToneColoredPinyin: React.FC<{ pinyin: string; className?: string }> = ({
  pinyin,
  className = '',
}) => {
  const parts = useMemo(() => pinyin.split(/(\s+)/), [pinyin]);
  return (
    <span className={`font-mono ${className}`}>
      {parts.map((part, idx) => {
        if (/^\s+$/.test(part)) {
          return <React.Fragment key={idx}>{part}</React.Fragment>;
        }
        const tone = detectSyllableTone(part);
        return (
          <span key={idx} className={TONE_COLOR_CLASS[tone]}>
            {part}
          </span>
        );
      })}
    </span>
  );
};

function normalizeSearch(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

export const BasicPhrasesStudio: React.FC<BasicPhrasesStudioProps> = ({
  progressApi,
  initialCategoryId,
  onNavigate,
}) => {
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(() => {
    if (
      initialCategoryId &&
      PHRASE_CATEGORIES.some((cat) => cat.id === initialCategoryId)
    ) {
      return initialCategoryId;
    }
    return 'all';
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyUnmastered, setOnlyUnmastered] = useState(false);
  const [mode, setMode] = useState<StudioMode>('browse');
  const [speakingTag, setSpeakingTag] = useState<string | null>(null);
  const [expandedNotes, setExpandedNotes] = useState<Record<string, boolean>>({});
  const [activeRecorderPhraseId, setActiveRecorderPhraseId] = useState<string | null>(null);
  const [showDrillRecorder, setShowDrillRecorder] = useState(false);
  const [peekedPinyinIds, setPeekedPinyinIds] = useState<Record<string, boolean>>({});

  const pinyinMode: PinyinDisplayMode = progressApi.progress.pinyinMode;

  /* Flash Drill State */
  const [drillStyle, setDrillStyle] = useState<DrillStyle>('listen-first');
  const [drillOrder, setDrillOrder] = useState<string[]>([]);
  const [drillIndex, setDrillIndex] = useState(0);
  const [drillRevealed, setDrillRevealed] = useState(false);

  /* Sync external initialCategoryId prop cleanly */
  useEffect(() => {
    if (!initialCategoryId) return;
    if (
      initialCategoryId === 'all' ||
      PHRASE_CATEGORIES.some((cat) => cat.id === initialCategoryId)
    ) {
      stopMandarinSpeech();
      setSpeakingTag(null);
      setSelectedCategoryId(initialCategoryId);
      setDrillIndex(0);
      setDrillRevealed(false);
    }
  }, [initialCategoryId]);

  /* Stop speech on unmount */
  useEffect(() => {
    return () => {
      stopMandarinSpeech();
    };
  }, []);

  const masteredSet = useMemo(
    () => new Set(progressApi.progress.masteredPhrases),
    [progressApi.progress.masteredPhrases],
  );

  const totalPhrasesCount = BASIC_PHRASES.length;
  const totalMasteredCount = useMemo(
    () => BASIC_PHRASES.filter((p) => masteredSet.has(p.id)).length,
    [masteredSet],
  );
  const masteryPercent = totalPhrasesCount
    ? Math.round((totalMasteredCount / totalPhrasesCount) * 100)
    : 0;

  const filteredPhrases = useMemo(() => {
    const q = normalizeSearch(searchQuery);
    return BASIC_PHRASES.filter((phrase) => {
      if (selectedCategoryId !== 'all' && phrase.categoryId !== selectedCategoryId) {
        return false;
      }
      if (onlyUnmastered && masteredSet.has(phrase.id)) {
        return false;
      }
      if (!q) return true;
      const rawLower = searchQuery.toLowerCase().trim();
      return (
        phrase.hanzi.includes(rawLower) ||
        normalizeSearch(phrase.pinyin).includes(q) ||
        normalizeSearch(phrase.vietnamese).includes(q)
      );
    });
  }, [selectedCategoryId, onlyUnmastered, masteredSet, searchQuery]);

  /* Keep Flash Drill deck synchronized with current filtered list */
  useEffect(() => {
    setDrillOrder(filteredPhrases.map((p) => p.id));
    setDrillIndex(0);
    setDrillRevealed(false);
  }, [selectedCategoryId, onlyUnmastered, searchQuery, filteredPhrases.length]);

  const drillDeck: BasicPhrase[] = useMemo(() => {
    const byId = new Map(filteredPhrases.map((p) => [p.id, p]));
    const ordered = drillOrder
      .map((id) => byId.get(id))
      .filter((item): item is BasicPhrase => Boolean(item));
    return ordered.length > 0 ? ordered : filteredPhrases;
  }, [drillOrder, filteredPhrases]);

  const currentDrillPhrase = drillDeck[Math.min(drillIndex, Math.max(0, drillDeck.length - 1))];

  const handleSpeak = useCallback((text: string, tag: string, rate: 1.0 | 0.75) => {
    setSpeakingTag(tag);
    speakMandarin(text, {
      rate,
      onStart: () => setSpeakingTag(tag),
      onEnd: () => setSpeakingTag((cur) => (cur === tag ? null : cur)),
      onError: () => setSpeakingTag((cur) => (cur === tag ? null : cur)),
    });
  }, []);

  const handleToggleMastered = useCallback(
    (phraseId: string) => {
      const wasMastered = masteredSet.has(phraseId);
      if (!wasMastered) {
        playUiChime('correct');
      }
      progressApi.toggleMasteredPhrase(phraseId);
    },
    [masteredSet, progressApi],
  );

  const toggleNote = (phraseId: string) => {
    setExpandedNotes((prev) => ({
      ...prev,
      [phraseId]: !prev[phraseId],
    }));
  };

  const handleShuffleDrill = () => {
    stopMandarinSpeech();
    setSpeakingTag(null);
    const ids = filteredPhrases.map((p) => p.id);
    for (let i = ids.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    setDrillOrder(ids);
    setDrillIndex(0);
    setDrillRevealed(false);
  };

  const handleStepDrill = (delta: number) => {
    if (!drillDeck.length) return;
    stopMandarinSpeech();
    setSpeakingTag(null);
    setDrillIndex((prev) => (prev + delta + drillDeck.length) % drillDeck.length);
    setDrillRevealed(false);
  };

  const activeCategory = useMemo(
    () => PHRASE_CATEGORIES.find((c) => c.id === selectedCategoryId) ?? null,
    [selectedCategoryId],
  );

  return (
    <section className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6 lg:px-8">
      {/* Compact Airy Header */}
      <div className="mb-7 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <span className="font-mono text-xs uppercase tracking-[0.18em] text-lantern-300">
            日常交际 · Giao Tiếp Cơ Bản – Phổ Thông
          </span>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-paper-100 sm:text-4xl">
            Mẫu Câu Giao Tiếp Đời Thực
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-paper-400">
            Chạm để nghe phát âm chuẩn Bắc Kinh ở tốc độ tự nhiên hoặc chậm, đánh dấu câu đã thuộc và bật chế độ phản xạ nhanh.
          </p>
        </div>

        {/* Mastery Bar + Mode Switch */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="surface-lacquer flex items-center gap-3.5 rounded-xl px-4 py-2.5">
            <div>
              <div className="text-[11px] text-paper-400">Tiến độ giao tiếp</div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-jade-300">
                Đã thuộc {totalMasteredCount}/{totalPhrasesCount} câu
              </div>
            </div>
            <div className="h-2 w-24 overflow-hidden rounded-full bg-ink-950">
              <div
                className="h-full rounded-full bg-gradient-to-r from-jade-500 to-lantern-400 transition-all duration-500"
                style={{ width: `${masteryPercent}%` }}
              />
            </div>
          </div>

          <div className="inline-flex self-start rounded-xl border border-paper-200/12 bg-ink-900 p-1 sm:self-auto">
            <button
              type="button"
              onClick={() => {
                stopMandarinSpeech();
                setSpeakingTag(null);
                setMode('browse');
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all ${
                mode === 'browse'
                  ? 'bg-ink-700 text-paper-50'
                  : 'text-paper-400 hover:text-paper-200'
              }`}
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>Danh sách</span>
            </button>
            <button
              type="button"
              onClick={() => {
                stopMandarinSpeech();
                setSpeakingTag(null);
                setMode('drill');
                setDrillRevealed(false);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all ${
                mode === 'drill'
                  ? 'bg-vermilion-500 text-paper-50 shadow-vermilion'
                  : 'text-paper-400 hover:text-paper-200'
              }`}
            >
              <Zap className="h-3.5 w-3.5" />
              <span>Luyện phản xạ nhanh</span>
            </button>
          </div>
        </div>
      </div>

      {/* Category Filter Pills + Search Bar */}
      <div className="mb-7 space-y-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              stopMandarinSpeech();
              setSpeakingTag(null);
              setSelectedCategoryId('all');
            }}
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all ${
              selectedCategoryId === 'all'
                ? 'border-lantern-400/70 bg-lantern-400/15 text-paper-50 shadow-lantern'
                : 'border-paper-200/10 bg-ink-850/80 text-paper-300 hover:border-paper-200/25 hover:text-paper-100'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-lantern-300" />
            <span>Tất cả</span>
            <span className="font-mono text-[11px] text-paper-400">
              {totalMasteredCount}/{totalPhrasesCount}
            </span>
          </button>

          {PHRASE_CATEGORIES.map((cat) => {
            const Icon = CATEGORY_ICON_MAP[cat.iconKey] ?? MessageCircle;
            const isSelected = selectedCategoryId === cat.id;
            const catItems = BASIC_PHRASES.filter((p) => p.categoryId === cat.id);
            const catDone = catItems.filter((p) => masteredSet.has(p.id)).length;

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  stopMandarinSpeech();
                  setSpeakingTag(null);
                  setSelectedCategoryId(cat.id);
                }}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all ${
                  isSelected
                    ? CATEGORY_ACCENT_ACTIVE[cat.accentColor]
                    : 'border-paper-200/10 bg-ink-850/80 text-paper-300 hover:border-paper-200/25 hover:text-paper-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0 opacity-85" />
                <span>{cat.titleVi}</span>
                <span className="font-hanzi text-[11px] opacity-75">{cat.titleZh}</span>
                <span
                  className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] ${
                    catDone === catItems.length && catItems.length > 0
                      ? 'bg-jade-500/25 text-jade-300'
                      : 'bg-ink-950/60 text-paper-400'
                  }`}
                >
                  {catDone}/{catItems.length}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search & Unmastered Filter Row */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-paper-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo Hán tự, Pinyin hoặc nghĩa tiếng Việt..."
              className="w-full rounded-xl border border-paper-200/12 bg-ink-900/90 py-2.5 pl-10 pr-9 text-sm text-paper-100 placeholder:text-paper-500 focus:border-lantern-400/60 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Xóa tìm kiếm"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-paper-400 hover:text-paper-100"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            {/* 3-Level Pinyin Fading Switcher */}
            <div
              className="inline-flex items-center rounded-xl border border-paper-200/12 bg-ink-900 p-0.5"
              role="group"
              aria-label="Chế độ hiển thị Pinyin"
            >
              {(
                [
                  { id: 'full' as const, label: 'Đủ Pinyin' },
                  { id: 'hover' as const, label: 'Chạm xem' },
                  { id: 'hidden' as const, label: 'Thuần Hán' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    progressApi.setPinyinMode(opt.id);
                    setPeekedPinyinIds({});
                  }}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-all ${
                    pinyinMode === opt.id
                      ? 'bg-lantern-400 text-ink-950'
                      : 'text-paper-400 hover:text-paper-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setOnlyUnmastered((v) => !v)}
              className={`rounded-xl border px-3.5 py-2 font-semibold transition-all ${
                onlyUnmastered
                  ? 'border-jade-400/60 bg-jade-400/15 text-jade-300'
                  : 'border-paper-200/10 bg-ink-850/80 text-paper-300 hover:border-paper-200/25'
              }`}
            >
              {onlyUnmastered ? 'Đang lọc: Chưa thuộc' : 'Chưa thuộc'}
            </button>

            <span className="font-mono text-paper-400">
              {filteredPhrases.length} câu
            </span>
          </div>
        </div>
      </div>

      {/* Active Category Subtle Strip (only when a specific category is selected) */}
      {activeCategory && mode === 'browse' && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-paper-200/10 bg-ink-900/60 px-4 py-3 text-xs">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <span className="font-hanzi text-base font-bold text-lantern-300">
              {activeCategory.titleZh}
            </span>
            <span className="font-semibold text-paper-100">{activeCategory.titleVi}</span>
            <span className="text-paper-400">— {activeCategory.subtitleVi}</span>
          </div>
          <span className="font-mono text-[11px] text-paper-400">
            {activeCategory.pinyinTitle}
          </span>
        </div>
      )}

      {/* ====================================================================
       * EMPTY STATE
       * ==================================================================== */}
      {filteredPhrases.length === 0 ? (
        <div className="surface-lacquer rounded-2xl p-10 text-center">
          <p className="text-base font-semibold text-paper-100">
            Không tìm thấy mẫu câu phù hợp.
          </p>
          <p className="mt-1 text-xs text-paper-400">
            Thử đổi từ khóa hoặc tắt bộ lọc “Chưa thuộc”.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setOnlyUnmastered(false);
              setSelectedCategoryId('all');
            }}
            className="mt-4 rounded-xl bg-lantern-400 px-4 py-2 text-xs font-semibold text-ink-950 hover:bg-lantern-300"
          >
            Xem tất cả mẫu câu
          </button>
        </div>
      ) : mode === 'browse' ? (
        /* ==================================================================
         * MODE 1: ULTRA-CLEAN SPACIOUS PHRASE CARDS
         * ================================================================== */
        <div className="grid gap-4 md:grid-cols-2 animate-fade-in-up">
          {filteredPhrases.map((phrase) => {
            const isMastered = masteredSet.has(phrase.id);
            const isSpeakingNormal = speakingTag === `phrase-${phrase.id}-1`;
            const isSpeakingSlow = speakingTag === `phrase-${phrase.id}-075`;
            const hasExtraNote = Boolean(
              phrase.literalVi || phrase.sandhiNote || phrase.usageTip,
            );
            const noteOpen = Boolean(expandedNotes[phrase.id]);
            const regMeta = REGISTER_LABEL[phrase.register];

            return (
              <article
                key={phrase.id}
                className={`surface-lacquer flex flex-col justify-between rounded-2xl p-5 transition-all ${
                  isMastered
                    ? 'border-jade-400/35'
                    : 'hover:border-lantern-400/35'
                }`}
              >
                <div>
                  {/* Quiet Top Metadata + Mastery Check */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-ink-950/75 px-2 py-0.5 font-mono text-[10px] font-semibold text-paper-300">
                        {phrase.hskLevel}
                      </span>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-medium ${regMeta.style}`}
                      >
                        {regMeta.label}
                      </span>
                      <PronunciationScoreBadge
                        score={progressApi.progress.pronunciationScores[phrase.id]}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleMastered(phrase.id)}
                      aria-label={isMastered ? 'Bỏ đánh dấu đã thuộc' : 'Đánh dấu đã thuộc'}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all ${
                        isMastered
                          ? 'border-jade-400/55 bg-jade-400/18 text-jade-300'
                          : 'border-paper-200/12 bg-ink-900/70 text-paper-400 hover:border-jade-400/40 hover:text-paper-200'
                      }`}
                    >
                      {isMastered ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <Circle className="h-3.5 w-3.5" />
                      )}
                      <span>{isMastered ? 'Đã thuộc' : 'Đánh dấu'}</span>
                    </button>
                  </div>

                  {/* Core Trio: Large Hanzi + Color-Coded Pinyin + Crisp Vietnamese */}
                  <button
                    type="button"
                    onClick={() => handleSpeak(phrase.hanzi, `phrase-${phrase.id}-1`, 1.0)}
                    className="mt-3.5 block w-full text-left group"
                  >
                    <div className="font-hanzi text-2xl font-bold leading-snug tracking-wide text-paper-50 transition-colors group-hover:text-lantern-300 sm:text-3xl">
                      {phrase.hanzi}
                    </div>
                  </button>

                  {pinyinMode === 'full' && (
                    <div className="mt-1.5 text-sm font-semibold sm:text-base">
                      <ToneColoredPinyin pinyin={phrase.pinyin} />
                    </div>
                  )}

                  {pinyinMode === 'hover' && (
                    <button
                      type="button"
                      onClick={() =>
                        setPeekedPinyinIds((prev) => ({
                          ...prev,
                          [phrase.id]: !prev[phrase.id],
                        }))
                      }
                      className="group/py mt-1.5 inline-flex items-center gap-2 rounded-lg border border-paper-200/10 bg-ink-900/70 px-2.5 py-1 text-left text-sm font-semibold transition-all hover:border-lantern-400/40"
                      title="Chạm hoặc di chuột để xem Pinyin"
                    >
                      <span
                        className={`transition-all duration-200 ${
                          peekedPinyinIds[phrase.id]
                            ? 'blur-0 opacity-100'
                            : 'blur-[4px] opacity-65 group-hover/py:blur-0 group-hover/py:opacity-100'
                        }`}
                      >
                        <ToneColoredPinyin pinyin={phrase.pinyin} />
                      </span>
                      {!peekedPinyinIds[phrase.id] && (
                        <span className="font-mono text-[10px] text-paper-400 group-hover/py:hidden">
                          Chạm xem
                        </span>
                      )}
                    </button>
                  )}

                  <p className="mt-2 text-sm font-medium text-paper-200">
                    {phrase.vietnamese}
                  </p>
                </div>

                {/* Collapsible Note Drawer (Collapsed by default) */}
                {hasExtraNote && noteOpen && (
                  <div className="mt-4 space-y-2 rounded-xl border border-paper-200/10 bg-ink-950/75 p-3.5 text-xs leading-relaxed text-paper-200">
                    {phrase.literalVi && (
                      <div>
                        <span className="font-mono text-[10px] uppercase tracking-wider text-paper-400">
                          Nghĩa từng chữ:{' '}
                        </span>
                        <span className="text-paper-200">{phrase.literalVi}</span>
                      </div>
                    )}
                    {phrase.sandhiNote && (
                      <div className="text-lantern-300">
                        <span className="font-mono text-[10px] uppercase tracking-wider">
                          Biến điệu:{' '}
                        </span>
                        <span className="text-paper-200">{phrase.sandhiNote}</span>
                      </div>
                    )}
                    {phrase.usageTip && (
                      <div className="text-jade-300">
                        <span className="font-mono text-[10px] uppercase tracking-wider">
                          Lưu ý giao tiếp:{' '}
                        </span>
                        <span className="text-paper-200">{phrase.usageTip}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Tactile 1-Tap Audio Footer + Mic Recorder Toggle + Collapsible Note */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-paper-200/10 pt-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSpeak(phrase.hanzi, `phrase-${phrase.id}-1`, 1.0)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold text-paper-50 transition-all active:scale-[0.98] ${
                        isSpeakingNormal
                          ? 'bg-vermilion-400 ring-2 ring-lantern-300/60'
                          : 'bg-vermilion-500 hover:bg-vermilion-400'
                      }`}
                    >
                      <Volume2
                        className={`h-3.5 w-3.5 ${isSpeakingNormal ? 'animate-pulse' : ''}`}
                      />
                      <span>Nghe (1.0x)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSpeak(phrase.hanzi, `phrase-${phrase.id}-075`, 0.75)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all active:scale-[0.98] ${
                        isSpeakingSlow
                          ? 'border-jade-400/70 bg-jade-400/20 text-jade-300'
                          : 'border-paper-200/15 bg-ink-900/80 text-paper-200 hover:border-paper-200/35'
                      }`}
                    >
                      <Volume2
                        className={`h-3.5 w-3.5 ${isSpeakingSlow ? 'animate-pulse' : ''}`}
                      />
                      <span>Chậm (0.75x)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setActiveRecorderPhraseId((cur) => (cur === phrase.id ? null : phrase.id))
                      }
                      aria-expanded={activeRecorderPhraseId === phrase.id}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-all ${
                        activeRecorderPhraseId === phrase.id
                          ? 'border-lantern-400 bg-lantern-400/20 text-lantern-300'
                          : 'border-paper-200/15 bg-ink-900/80 text-paper-200 hover:border-lantern-400/50 hover:text-lantern-300'
                      }`}
                      title="Ghi âm & chấm điểm phát âm"
                    >
                      <Mic className="h-3.5 w-3.5" />
                      <span>Chấm %</span>
                    </button>
                  </div>

                  {hasExtraNote && (
                    <button
                      type="button"
                      onClick={() => toggleNote(phrase.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-paper-400 transition-colors hover:text-lantern-300"
                    >
                      <span>Cấu trúc &amp; Lưu ý</span>
                      {noteOpen ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}
                </div>

                {activeRecorderPhraseId === phrase.id && (
                  <PronunciationRecorder
                    compact
                    className="mt-3.5"
                    target={{
                      id: phrase.id,
                      hanzi: phrase.hanzi,
                      pinyin: phrase.pinyin,
                      toneNumbers: phrase.toneNumbers,
                      vietnamese: phrase.vietnamese,
                    }}
                    progressApi={progressApi}
                    onClose={() => setActiveRecorderPhraseId(null)}
                  />
                )}
              </article>
            );
          })}
        </div>
      ) : (
        /* ==================================================================
         * MODE 2: FLASH DRILL (LUYỆN PHẢN XẠ NHANH)
         * ================================================================== */
        currentDrillPhrase && (
          <div className="mx-auto max-w-3xl space-y-5 animate-fade-in-up">
            {/* Drill Mode Selector + Shuffle */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: 'listen-first', label: 'Nghe trước (Ẩn chữ)' },
                    { id: 'vi-to-zh', label: 'Nhìn Việt → Nói Trung' },
                    { id: 'hanzi-only', label: 'Đọc Hán tự → Đoán nghĩa' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setDrillStyle(opt.id);
                      setDrillRevealed(false);
                    }}
                    className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all ${
                      drillStyle === opt.id
                        ? 'border-lantern-400/65 bg-lantern-400/15 text-lantern-300'
                        : 'border-paper-200/10 bg-ink-850 text-paper-300 hover:border-paper-200/25'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleShuffleDrill}
                className="inline-flex items-center gap-1.5 rounded-xl border border-paper-200/15 bg-ink-900 px-3.5 py-2 text-xs font-semibold text-paper-200 hover:border-lantern-400/50"
              >
                <Shuffle className="h-3.5 w-3.5 text-lantern-300" />
                <span>Xáo trộn</span>
              </button>
            </div>

            {/* Interactive Flash Card Stage */}
            <div className="cinema-frame relative overflow-hidden rounded-2xl px-6 pb-7 pt-11 sm:px-8 sm:pt-12">
              <CinemaFrameOrnament
                accent="gold"
                labelLeft={`FLASH DRILL · ${Math.min(drillIndex + 1, drillDeck.length)} / ${drillDeck.length}`}
                labelRight={currentDrillPhrase.hskLevel}
              />

              {/* Progress Strip */}
              <div className="mb-6 h-1.5 overflow-hidden rounded-full bg-ink-900">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-vermilion-500 to-lantern-400 transition-all duration-300"
                  style={{
                    width: `${Math.round(((drillIndex + 1) / drillDeck.length) * 100)}%`,
                  }}
                />
              </div>

              {/* Prompt Face */}
              <div className="flex min-h-[190px] flex-col items-center justify-center rounded-2xl border border-paper-200/10 bg-ink-950/85 px-6 py-8 text-center">
                {drillStyle === 'listen-first' && !drillRevealed && (
                  <>
                    <div className="mb-3 font-mono text-xs uppercase tracking-widest text-lantern-300">
                      Nghe câu mẫu &amp; nhắc lại trước khi lật
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleSpeak(currentDrillPhrase.hanzi, `drill-main-${currentDrillPhrase.id}`, 1.0)
                      }
                      className="inline-flex items-center gap-2.5 rounded-2xl bg-vermilion-500 px-6 py-3.5 text-base font-semibold text-paper-50 shadow-vermilion transition-all hover:bg-vermilion-400 active:scale-[0.98]"
                    >
                      <Volume2
                        className={`h-5 w-5 ${
                          speakingTag === `drill-main-${currentDrillPhrase.id}` ? 'animate-pulse' : ''
                        }`}
                      />
                      <span>Nghe phát âm mẫu</span>
                    </button>
                  </>
                )}

                {drillStyle === 'vi-to-zh' && !drillRevealed && (
                  <>
                    <div className="mb-2 font-mono text-xs uppercase tracking-widest text-lantern-300">
                      Bạn sẽ nói câu này bằng tiếng Trung thế nào?
                    </div>
                    <div className="font-display text-2xl font-bold text-paper-50 sm:text-3xl">
                      “{currentDrillPhrase.vietnamese}”
                    </div>
                    <span className="mt-3 rounded-md border border-paper-200/12 bg-ink-900 px-2.5 py-1 text-xs text-paper-400">
                      Sắc thái: {REGISTER_LABEL[currentDrillPhrase.register].label}
                    </span>
                  </>
                )}

                {drillStyle === 'hanzi-only' && !drillRevealed && (
                  <>
                    <div className="mb-2 font-mono text-xs uppercase tracking-widest text-lantern-300">
                      Đọc to câu Hán tự &amp; nhớ nghĩa tiếng Việt
                    </div>
                    <div className="font-hanzi text-4xl font-bold text-paper-50 sm:text-5xl">
                      {currentDrillPhrase.hanzi}
                    </div>
                  </>
                )}

                {/* Revealed Answer Face */}
                {drillRevealed && (
                  <div className="space-y-3 animate-fade-in-up">
                    <div className="font-hanzi text-4xl font-bold tracking-wide text-paper-50 sm:text-5xl">
                      {currentDrillPhrase.hanzi}
                    </div>
                    <div className="text-lg font-semibold sm:text-xl">
                      <ToneColoredPinyin pinyin={currentDrillPhrase.pinyin} />
                    </div>
                    <div className="text-base font-medium text-paper-200 sm:text-lg">
                      “{currentDrillPhrase.vietnamese}”
                    </div>
                    {(currentDrillPhrase.sandhiNote || currentDrillPhrase.usageTip) && (
                      <div className="mx-auto mt-3 max-w-lg rounded-xl border border-paper-200/10 bg-ink-900/80 px-4 py-2.5 text-xs text-paper-300">
                        {currentDrillPhrase.sandhiNote && (
                          <p>
                            <strong className="text-lantern-300">Biến điệu: </strong>
                            {currentDrillPhrase.sandhiNote}
                          </p>
                        )}
                        {currentDrillPhrase.usageTip && (
                          <p className={currentDrillPhrase.sandhiNote ? 'mt-1' : ''}>
                            <strong className="text-jade-300">Mẹo: </strong>
                            {currentDrillPhrase.usageTip}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Drill Action Deck */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleSpeak(currentDrillPhrase.hanzi, `drill-1-${currentDrillPhrase.id}`, 1.0)
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-vermilion-500 px-4 py-2.5 text-xs font-semibold text-paper-50 shadow-vermilion hover:bg-vermilion-400"
                  >
                    <Volume2
                      className={`h-4 w-4 ${
                        speakingTag === `drill-1-${currentDrillPhrase.id}` ? 'animate-pulse' : ''
                      }`}
                    />
                    <span>Nghe (1.0x)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleSpeak(currentDrillPhrase.hanzi, `drill-075-${currentDrillPhrase.id}`, 0.75)
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-paper-200/15 bg-ink-900 px-3.5 py-2.5 text-xs font-semibold text-paper-200 hover:border-paper-200/35"
                  >
                    <span>Chậm (0.75x)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDrillRecorder((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-all ${
                      showDrillRecorder
                        ? 'border-lantern-400 bg-lantern-400/20 text-lantern-300'
                        : 'border-paper-200/15 bg-ink-900 text-paper-200 hover:border-lantern-400/50'
                    }`}
                  >
                    <Mic className="h-3.5 w-3.5" />
                    <span>Ghi âm &amp; Chấm %</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDrillRevealed((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-lantern-400/55 bg-lantern-400/15 px-4 py-2.5 text-xs font-semibold text-lantern-300 hover:bg-lantern-400/25"
                  >
                    {drillRevealed ? (
                      <>
                        <EyeOff className="h-4 w-4" />
                        <span>Ẩn đáp án</span>
                      </>
                    ) : (
                      <>
                        <Eye className="h-4 w-4" />
                        <span>Lật xem đáp án</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleToggleMastered(currentDrillPhrase.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-semibold transition-all ${
                      masteredSet.has(currentDrillPhrase.id)
                        ? 'border-jade-400 bg-jade-400/20 text-jade-300'
                        : 'border-paper-200/15 bg-ink-900 text-paper-200 hover:border-jade-400/50'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>
                      {masteredSet.has(currentDrillPhrase.id) ? 'Đã thuộc' : 'Đánh dấu thuộc'}
                    </span>
                  </button>
                </div>
              </div>

              {showDrillRecorder && (
                <PronunciationRecorder
                  compact
                  className="mt-4"
                  target={{
                    id: currentDrillPhrase.id,
                    hanzi: currentDrillPhrase.hanzi,
                    pinyin: currentDrillPhrase.pinyin,
                    toneNumbers: currentDrillPhrase.toneNumbers,
                    vietnamese: currentDrillPhrase.vietnamese,
                  }}
                  progressApi={progressApi}
                  onClose={() => setShowDrillRecorder(false)}
                />
              )}

              {/* Prev / Next Navigation */}
              <div className="mt-5 flex items-center justify-between border-t border-paper-200/10 pt-4">
                <button
                  type="button"
                  onClick={() => handleStepDrill(-1)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-paper-200/15 bg-ink-900 px-4 py-2 text-xs font-semibold text-paper-200 hover:border-paper-200/35"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Câu trước</span>
                </button>

                <span className="font-mono text-xs text-paper-400">
                  {drillIndex + 1} / {drillDeck.length}
                </span>

                <button
                  type="button"
                  onClick={() => handleStepDrill(1)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-lantern-400 px-4 py-2 text-xs font-semibold text-ink-950 hover:bg-lantern-300"
                >
                  <span>Câu tiếp theo</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )
      )}

      {/* Next Step Bridge */}
      <InkWashDivider
        labelZh="学以致用"
        labelVi="Thực chiến trong Rạp Phim & Nhạc Hoa"
        className="mt-12"
      />

      {onNavigate && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('cinema', { cinemaMode: 'movies' })}
            className="inline-flex items-center gap-2 rounded-xl bg-vermilion-500 px-5 py-2.5 text-xs font-semibold text-paper-50 shadow-vermilion hover:bg-vermilion-400"
          >
            <span>Luyện qua Thoại Phim &amp; Nhạc Hoa</span>
            <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('phonetics', { phoneticsTab: 'tones' })}
            className="inline-flex items-center gap-2 rounded-xl border border-paper-200/15 bg-ink-850 px-5 py-2.5 text-xs font-semibold text-paper-200 hover:border-lantern-400/45"
          >
            <span>Chuẩn hóa Thanh điệu (4+1)</span>
          </button>
        </div>
      )}
    </section>
  );
};

export default BasicPhrasesStudio;
