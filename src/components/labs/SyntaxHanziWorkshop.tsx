import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eraser,
  Eye,
  EyeOff,
  FlipHorizontal2,
  Layers,
  Lightbulb,
  Mic,
  PenTool,
  Puzzle,
  RotateCcw,
  Shuffle,
  Sparkles,
  Undo2,
  Volume2,
  XCircle,
} from 'lucide-react';
import type {
  AppSection,
  NavigationPayload,
  PinyinDisplayMode,
  SrsRating,
  SyntaxExercise,
  SyntaxToken,
  VocabCard,
  VocabTopicTag,
} from '../../types/learning';
import type { UseProgressReturn } from '../../hooks/useProgress';
import {
  playUiChime,
  speakMandarin,
  stopMandarinSpeech,
} from '../../utils/audioEngine';
import { GUIDED_LESSONS } from '../../data/lessons';
import { SYNTAX_EXERCISES, VOCAB_CARDS } from '../../data/vocabulary';
import { CinemaFrameOrnament, InkWashDivider, VermilionSeal } from '../CinemaArt';
import { PronunciationRecorder, PronunciationScoreBadge } from './PronunciationRecorder';

export type WorkshopSubTab = 'syntax' | 'srs' | 'inkpad';

export interface SyntaxHanziWorkshopProps {
  progressApi: UseProgressReturn;
  initialTab?: WorkshopSubTab;
  initialSceneFilter?: string;
  initialTopicFilter?: VocabTopicTag | 'all';
  initialLessonFilter?: string;
  onNavigate?: (section: AppSection, payload?: NavigationPayload) => void;
}

const VOCAB_TOPIC_OPTIONS: { id: VocabTopicTag | 'all'; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'greeting', label: 'Chào hỏi' },
  { id: 'dining', label: 'Ẩm thực' },
  { id: 'travel', label: 'Du lịch' },
  { id: 'shopping', label: 'Mua sắm' },
  { id: 'social', label: 'Giao lưu' },
  { id: 'lifestyle', label: 'Nghệ thuật & Tài chính' },
  { id: 'core', label: 'Cốt lõi' },
];

/* ============================================================================
 * Deterministic Shuffle Utility (never starts already in correctOrder)
 * ========================================================================== */

function shuffleTokens(tokens: SyntaxToken[], correctOrder: string[], salt = 0): SyntaxToken[] {
  const arr = [...tokens];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const seed = (i * 31 + salt * 17 + arr[i].id.charCodeAt(0) * 13) % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[seed];
    arr[seed] = tmp;
  }
  const sameAsAnswer =
    arr.length === correctOrder.length &&
    arr.every((tok, idx) => tok.id === correctOrder[idx]);
  if (sameAsAnswer && arr.length > 1) {
    const first = arr.shift()!;
    arr.push(first);
  }
  return arr;
}

/* ============================================================================
 * Ink Stroke Data Types for Tianzige Canvas
 * ========================================================================== */

interface InkPoint {
  x: number;
  y: number;
  width: number;
}

type InkStroke = InkPoint[];

const ROLE_LABEL_MAP: Record<string, { label: string; style: string }> = {
  semantic: {
    label: 'Biểu nghĩa',
    style: 'border-jade-400/45 bg-jade-400/15 text-jade-300',
  },
  phonetic: {
    label: 'Biểu âm',
    style: 'border-lantern-400/45 bg-lantern-400/15 text-lantern-300',
  },
  structural: {
    label: 'Cấu trúc',
    style: 'border-paper-300/30 bg-ink-800 text-paper-300',
  },
};

/* ============================================================================
 * Main Component: SyntaxHanziWorkshop
 * ========================================================================== */

export const SyntaxHanziWorkshop: React.FC<SyntaxHanziWorkshopProps> = ({
  progressApi,
  initialTab = 'srs',
  initialSceneFilter,
  initialTopicFilter = 'all',
  initialLessonFilter,
  onNavigate,
}) => {
  const [activeTab, setActiveTab] = useState<WorkshopSubTab>(initialTab);
  const [speakingTag, setSpeakingTag] = useState<string | null>(null);
  const pinyinMode: PinyinDisplayMode = progressApi.progress.pinyinMode;

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    return () => {
      stopMandarinSpeech();
    };
  }, []);

  const speakText = useCallback((text: string, tag: string, rate = 0.88) => {
    setSpeakingTag(tag);
    speakMandarin(text, {
      rate,
      onStart: () => setSpeakingTag(tag),
      onEnd: () => setSpeakingTag((cur) => (cur === tag ? null : cur)),
      onError: () => setSpeakingTag((cur) => (cur === tag ? null : cur)),
    });
  }, []);

  /* ==========================================================================
   * MODE A: INTERACTIVE SYNTAX LAB STATE
   * ======================================================================== */
  const [syntaxIndex, setSyntaxIndex] = useState(0);
  const [shuffleSalt, setShuffleSalt] = useState(1);
  const [placedTokenIds, setPlacedTokenIds] = useState<string[]>([]);
  const [syntaxResult, setSyntaxResult] = useState<'idle' | 'correct' | 'error'>('idle');
  const [showStructureHint, setShowStructureHint] = useState(false);

  const activeExercise: SyntaxExercise | undefined =
    SYNTAX_EXERCISES[syntaxIndex] ?? SYNTAX_EXERCISES[0];

  const tokenMap = useMemo(() => {
    const map = new Map<string, SyntaxToken>();
    if (activeExercise) {
      for (const tok of activeExercise.tokens) {
        map.set(tok.id, tok);
      }
    }
    return map;
  }, [activeExercise]);

  const shuffledBank = useMemo(() => {
    if (!activeExercise) return [];
    return shuffleTokens(activeExercise.tokens, activeExercise.correctOrder, shuffleSalt);
  }, [activeExercise, shuffleSalt]);

  const availableBankTokens = useMemo(
    () => shuffledBank.filter((tok) => !placedTokenIds.includes(tok.id)),
    [shuffledBank, placedTokenIds],
  );

  const selectSyntaxExercise = (idx: number) => {
    setSyntaxIndex(idx);
    setPlacedTokenIds([]);
    setSyntaxResult('idle');
    setShowStructureHint(false);
    setShuffleSalt((s) => s + 1);
  };

  const handlePlaceToken = (tokenId: string) => {
    setSyntaxResult('idle');
    setPlacedTokenIds((prev) => (prev.includes(tokenId) ? prev : [...prev, tokenId]));
  };

  const handleRemovePlacedToken = (tokenId: string) => {
    setSyntaxResult('idle');
    setPlacedTokenIds((prev) => prev.filter((id) => id !== tokenId));
  };

  const handleMovePlacedToken = (idx: number, direction: -1 | 1) => {
    const target = idx + direction;
    if (target < 0 || target >= placedTokenIds.length) return;
    setSyntaxResult('idle');
    setPlacedTokenIds((prev) => {
      const next = [...prev];
      const temp = next[idx];
      next[idx] = next[target];
      next[target] = temp;
      return next;
    });
  };

  const handleCheckSyntax = () => {
    if (!activeExercise) return;
    const isCorrect =
      placedTokenIds.length === activeExercise.correctOrder.length &&
      placedTokenIds.every((id, idx) => id === activeExercise.correctOrder[idx]);

    if (isCorrect) {
      setSyntaxResult('correct');
      playUiChime('correct');
      progressApi.markSyntaxComplete(activeExercise.id);
      speakText(activeExercise.correctSentenceZh, `syntax-${activeExercise.id}`, 0.9);
    } else {
      setSyntaxResult('error');
      playUiChime('wrong');
    }
  };

  /* ==========================================================================
   * MODE B: SRS FLASHCARDS & RADICAL DECOMPOSITION STATE
   * ======================================================================== */
  const [sceneFilter, setSceneFilter] = useState<string>(initialSceneFilter ?? 'all');
  const [topicFilter, setTopicFilter] = useState<VocabTopicTag | 'all'>(initialTopicFilter);
  const [lessonFilter, setLessonFilter] = useState<string>(initialLessonFilter ?? 'all');
  const [onlyDueCards, setOnlyDueCards] = useState(false);
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showFrontPinyinHint, setShowFrontPinyinHint] = useState(false);
  const [showSrsRecorder, setShowSrsRecorder] = useState(false);
  const [srsToast, setSrsToast] = useState<string | null>(null);

  useEffect(() => {
    if (initialSceneFilter) {
      setSceneFilter(initialSceneFilter);
      setTopicFilter('all');
      setLessonFilter('all');
      setCardIndex(0);
      setIsFlipped(false);
    } else {
      setSceneFilter('all');
    }
  }, [initialSceneFilter]);

  useEffect(() => {
    setTopicFilter(initialTopicFilter);
    setCardIndex(0);
    setIsFlipped(false);
  }, [initialTopicFilter]);

  useEffect(() => {
    if (initialLessonFilter) {
      setLessonFilter(initialLessonFilter);
      setSceneFilter('all');
      setTopicFilter('all');
      setCardIndex(0);
      setIsFlipped(false);
    } else {
      setLessonFilter('all');
    }
  }, [initialLessonFilter]);

  const lessonsWithVocab = useMemo(() => {
    const lessonIdSet = new Set(
      VOCAB_CARDS.map((c) => c.lessonId).filter((id): id is string => Boolean(id)),
    );
    return GUIDED_LESSONS.filter(
      (lesson) =>
        lessonIdSet.has(lesson.id) || lesson.step2Core.vocabIds.length > 0,
    );
  }, []);

  const scopedCards = useMemo(() => {
    const activeLessonObj =
      lessonFilter !== 'all'
        ? GUIDED_LESSONS.find((l) => l.id === lessonFilter)
        : undefined;
    const lessonVocabIds = activeLessonObj
      ? new Set(activeLessonObj.step2Core.vocabIds)
      : null;

    return VOCAB_CARDS.filter((card) => {
      if (sceneFilter !== 'all' && card.sceneId !== sceneFilter) return false;
      if (topicFilter !== 'all' && card.topicTag !== topicFilter) return false;
      if (lessonFilter !== 'all') {
        const matchesLesson =
          card.lessonId === lessonFilter || Boolean(lessonVocabIds?.has(card.id));
        if (!matchesLesson) return false;
      }
      return true;
    });
  }, [sceneFilter, topicFilter, lessonFilter]);

  const dueCountInScope = useMemo(
    () => progressApi.getDueCardCount(scopedCards.map((c) => c.id)),
    [progressApi, scopedCards],
  );

  const visibleCards = useMemo(() => {
    if (!onlyDueCards) return scopedCards;
    const due = scopedCards.filter((c) => progressApi.isCardDue(c.id));
    return due.length > 0 ? due : scopedCards;
  }, [onlyDueCards, scopedCards, progressApi]);

  const activeCard: VocabCard | undefined =
    visibleCards[Math.min(cardIndex, Math.max(0, visibleCards.length - 1))];

  const handleRateCard = (rating: SrsRating) => {
    if (!activeCard) return;
    const nextState = progressApi.rateSrsCard(activeCard.id, rating);
    playUiChime(rating === 'again' ? 'wrong' : 'correct');

    const msg =
      rating === 'again'
        ? `Đã đưa “${activeCard.hanzi}” vào hàng ôn lại sau 10 phút (+4 XP).`
        : `Đã lưu “${activeCard.hanzi}” — ôn lại sau ${nextState.interval} ngày (+${
            rating === 'easy' ? 18 : 12
          } XP).`;
    setSrsToast(msg);
    setIsFlipped(false);
    setShowFrontPinyinHint(false);
    setCardIndex((prev) => (visibleCards.length > 0 ? (prev + 1) % visibleCards.length : 0));
  };

  /* ==========================================================================
   * MODE C: TIANZIGE (田字格) CALLIGRAPHY INK PAD STATE
   * ======================================================================== */
  const [inkCardId, setInkCardId] = useState<string>(VOCAB_CARDS[0]?.id ?? '');
  const [inkCharIndex, setInkCharIndex] = useState(0);
  const [showGhostGuide, setShowGhostGuide] = useState(true);
  const [brushWeight, setBrushWeight] = useState<'fine' | 'medium' | 'bold'>('medium');
  const [strokes, setStrokes] = useState<InkStroke[]>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeStrokeRef = useRef<InkStroke | null>(null);
  const isDrawingRef = useRef(false);
  const lastPointTimeRef = useRef<number>(0);

  const inkCard: VocabCard | undefined = useMemo(
    () => VOCAB_CARDS.find((c) => c.id === inkCardId) ?? VOCAB_CARDS[0],
    [inkCardId],
  );

  const inkCharacters = useMemo(() => {
    if (!inkCard) return ['永'];
    const chars = Array.from(inkCard.hanzi).filter((ch) => /[\u4e00-\u9fff]/.test(ch));
    return chars.length > 0 ? chars : [inkCard.hanzi.charAt(0)];
  }, [inkCard]);

  const activeInkChar = inkCharacters[Math.min(inkCharIndex, inkCharacters.length - 1)] ?? '永';

  const baseBrushRadius = brushWeight === 'fine' ? 5.5 : brushWeight === 'bold' ? 11.5 : 8.5;

  const renderCanvas = useCallback(
    (strokeList: InkStroke[], currentStroke?: InkStroke | null) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = window.devicePixelRatio || 1;
      const displaySize = canvas.clientWidth || 340;
      const targetPx = Math.round(displaySize * dpr);
      if (canvas.width !== targetPx || canvas.height !== targetPx) {
        canvas.width = targetPx;
        canvas.height = targetPx;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Warm Xuan rice-paper base
      const grad = ctx.createLinearGradient(0, 0, displaySize, displaySize);
      grad.addColorStop(0, '#F8F3E8');
      grad.addColorStop(1, '#EFE6D5');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, displaySize, displaySize);

      // Traditional Tianzige (田字格) vermilion borders & guides
      const pad = 12;
      const inner = displaySize - pad * 2;
      const mid = displaySize / 2;

      ctx.strokeStyle = 'rgba(200, 62, 55, 0.52)';
      ctx.lineWidth = 2;
      ctx.strokeRect(pad, pad, inner, inner);

      ctx.save();
      ctx.strokeStyle = 'rgba(200, 62, 55, 0.24)';
      ctx.lineWidth = 1;
      ctx.setLineDash([6, 6]);
      // Cross centerlines
      ctx.beginPath();
      ctx.moveTo(mid, pad);
      ctx.lineTo(mid, displaySize - pad);
      ctx.moveTo(pad, mid);
      ctx.lineTo(displaySize - pad, mid);
      ctx.stroke();

      // Subtle diagonals (Mi-zi-ge assistance)
      ctx.strokeStyle = 'rgba(200, 62, 55, 0.13)';
      ctx.setLineDash([4, 8]);
      ctx.beginPath();
      ctx.moveTo(pad, pad);
      ctx.lineTo(displaySize - pad, displaySize - pad);
      ctx.moveTo(displaySize - pad, pad);
      ctx.lineTo(pad, displaySize - pad);
      ctx.stroke();
      ctx.restore();

      // Optional Ghost Guide Watermark
      if (showGhostGuide) {
        ctx.save();
        ctx.fillStyle = 'rgba(20, 24, 32, 0.13)';
        ctx.font = `600 ${Math.round(inner * 0.74)}px "Noto Serif SC", "Noto Sans SC", serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(activeInkChar, mid, mid + inner * 0.04);
        ctx.restore();
      }

      // Render all sumi ink strokes with variable width
      const drawStroke = (pts: InkStroke) => {
        if (!pts.length) return;
        ctx.fillStyle = '#141820';
        ctx.strokeStyle = '#141820';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        if (pts.length === 1) {
          ctx.beginPath();
          ctx.arc(pts[0].x, pts[0].y, pts[0].width * 0.5, 0, Math.PI * 2);
          ctx.fill();
          return;
        }

        for (let i = 1; i < pts.length; i += 1) {
          const prev = pts[i - 1];
          const curr = pts[i];
          ctx.beginPath();
          ctx.lineWidth = (prev.width + curr.width) * 0.5;
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(curr.x, curr.y);
          ctx.stroke();
        }
      };

      for (const s of strokeList) {
        drawStroke(s);
      }
      if (currentStroke && currentStroke.length) {
        drawStroke(currentStroke);
      }

      ctx.restore();
    },
    [activeInkChar, showGhostGuide],
  );

  useEffect(() => {
    if (activeTab === 'inkpad') {
      renderCanvas(strokes, activeStrokeRef.current);
    }
  }, [activeTab, strokes, renderCanvas]);

  useEffect(() => {
    if (activeTab !== 'inkpad') return;
    const onResize = () => renderCanvas(strokes, activeStrokeRef.current);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [activeTab, strokes, renderCanvas]);

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pos = getPointerPos(e);
    isDrawingRef.current = true;
    lastPointTimeRef.current = performance.now();
    const initialStroke: InkStroke = [{ x: pos.x, y: pos.y, width: baseBrushRadius * 1.15 }];
    activeStrokeRef.current = initialStroke;
    renderCanvas(strokes, initialStroke);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    const pos = getPointerPos(e);
    const pts = activeStrokeRef.current;
    const prev = pts[pts.length - 1];
    const dist = Math.hypot(pos.x - prev.x, pos.y - prev.y);
    if (dist < 1.5) return;

    const now = performance.now();
    const dt = Math.max(8, now - lastPointTimeRef.current);
    const velocity = dist / dt; // px per ms
    lastPointTimeRef.current = now;

    // Slower stroke => thicker ink; faster stroke => tapered brush tip
    const targetWidth = Math.max(
      baseBrushRadius * 0.48,
      Math.min(baseBrushRadius * 1.38, baseBrushRadius * (1.28 - velocity * 0.42)),
    );
    const smoothedWidth = prev.width * 0.65 + targetWidth * 0.35;

    pts.push({ x: pos.x, y: pos.y, width: smoothedWidth });
    renderCanvas(strokes, pts);
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    if (activeStrokeRef.current && activeStrokeRef.current.length > 0) {
      const finished = activeStrokeRef.current;
      activeStrokeRef.current = null;
      setStrokes((prev) => [...prev, finished]);
    }
  };

  const jumpToInkpadForCard = (card: VocabCard) => {
    setInkCardId(card.id);
    setInkCharIndex(0);
    setStrokes([]);
    setActiveTab('inkpad');
  };

  const totalDueAll = progressApi.getDueCardCount(VOCAB_CARDS.map((c) => c.id));
  const completedSyntaxCount = progressApi.progress.completedSyntaxIds.length;

  return (
    <section className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6 lg:px-8">
      {/* Workshop Header */}
      <div className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-jade-400/35 bg-jade-400/12 px-3 py-1 font-mono text-xs uppercase tracking-[0.16em] text-jade-300">
            <Layers className="h-3.5 w-3.5" />
            <span>Xưởng Cú Pháp, Chiết Tự &amp; SRS · 句法与汉字工坊</span>
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-paper-100 sm:text-4xl">
            Lắp Ghép Cú Pháp, Chiết Tự &amp; Thư Pháp
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-paper-300">
            Xóa bỏ lỗi dịch từng từ kiểu tiếng Việt qua bài tập trật tự câu, ghi nhớ sâu chữ Hán
            bằng sơ đồ chiết tự ngữ văn học kết hợp lịch ôn SM-2 và bàn viết bút lông 田字格.
          </p>
        </div>

        <div className="surface-lacquer flex items-center gap-4 rounded-xl px-4 py-3 text-xs">
          <div>
            <div className="font-mono uppercase tracking-wider text-paper-400">Cú pháp đã qua</div>
            <div className="mt-0.5 font-mono text-base font-semibold text-jade-300">
              {completedSyntaxCount}/{SYNTAX_EXERCISES.length}
            </div>
          </div>
          <div className="h-8 w-px bg-paper-200/10" />
          <div>
            <div className="font-mono uppercase tracking-wider text-paper-400">Thẻ SRS đến hạn</div>
            <div className="mt-0.5 font-mono text-base font-semibold text-lantern-300">
              {totalDueAll} thẻ
            </div>
          </div>
        </div>
      </div>

      {/* Mode Switcher Tabs */}
      <div
        role="tablist"
        aria-label="Chế độ Xưởng Cú pháp và Hán tự"
        className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-3"
      >
        {[
          {
            id: 'srs' as const,
            title: 'Thẻ Nhớ Flashcard & SRS',
            sub: `${VOCAB_CARDS.length} thẻ đa chủ đề · Chiết tự · SM-2`,
            badge: `${totalDueAll} đến hạn`,
            icon: BookOpenCheck,
          },
          {
            id: 'syntax' as const,
            title: 'Xưởng Ghép Câu',
            sub: 'Cú pháp đối chiếu Việt–Trung',
            badge: `${completedSyntaxCount}/${SYNTAX_EXERCISES.length}`,
            icon: Puzzle,
          },
          {
            id: 'inkpad' as const,
            title: 'Tập viết (Tự chọn)',
            sub: 'Bàn viết 田字格 · Không bắt buộc',
            badge: `${VOCAB_CARDS.length} chữ mẫu`,
            icon: PenTool,
          },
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
                stopMandarinSpeech();
                setActiveTab(tab.id);
              }}
              className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left transition-all ${
                isActive
                  ? 'border-lantern-400/65 bg-lantern-400/12 shadow-lantern'
                  : 'border-paper-200/10 bg-ink-850/75 hover:border-paper-200/25 hover:bg-ink-800/80'
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`rounded-lg p-2 ${
                    isActive ? 'bg-lantern-400/20 text-lantern-300' : 'bg-ink-900 text-paper-400'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-paper-100">{tab.title}</div>
                  <div className="text-[11px] text-paper-400">{tab.sub}</div>
                </div>
              </div>
              <span className="shrink-0 rounded-md bg-ink-950/80 px-2 py-0.5 font-mono text-[10px] font-semibold text-lantern-300">
                {tab.badge}
              </span>
            </button>
          );
        })}
      </div>

      {/* ====================================================================
       * MODE A: INTERACTIVE SYNTAX LAB (XƯỞNG GHÉP CÂU)
       * ==================================================================== */}
      {activeTab === 'syntax' && activeExercise && (
        <div className="space-y-6 animate-fade-in-up">
          {/* Exercise Selector Strip */}
          <div className="flex flex-wrap items-center gap-2">
            {SYNTAX_EXERCISES.map((ex, idx) => {
              const isCurrent = idx === syntaxIndex;
              const isDone = progressApi.progress.completedSyntaxIds.includes(ex.id);
              return (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => selectSyntaxExercise(idx)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold transition-all ${
                    isCurrent
                      ? 'border-lantern-400 bg-lantern-400/20 text-lantern-300'
                      : isDone
                        ? 'border-jade-400/40 bg-jade-400/10 text-jade-300 hover:border-jade-400/70'
                        : 'border-paper-200/12 bg-ink-850 text-paper-300 hover:border-paper-200/30'
                  }`}
                >
                  <span>Bài {idx + 1}</span>
                  {isDone && <CheckCircle2 className="h-3.5 w-3.5" />}
                </button>
              );
            })}
          </div>

          <div className="cinema-frame relative overflow-hidden rounded-2xl p-6 sm:p-8">
            <CinemaFrameOrnament
              accent="jade"
              labelLeft={`BÀI ${syntaxIndex + 1} / ${SYNTAX_EXERCISES.length} · ${activeExercise.level}`}
              labelRight={activeExercise.grammarPoint}
            />

            {/* Goal Prompt & Vietnamese Calque Trap Warning */}
            <div className="mt-4">
              <div className="font-mono text-xs uppercase tracking-widest text-jade-300">
                Mục tiêu diễn đạt tiếng Việt
              </div>
              <h2 className="mt-1.5 font-display text-2xl font-bold text-paper-50 sm:text-3xl">
                {activeExercise.promptVi}
              </h2>

              <div className="mt-4 flex flex-wrap items-start justify-between gap-3 rounded-xl border border-vermilion-500/35 bg-vermilion-900/20 p-4">
                <div className="flex items-start gap-2.5 text-xs leading-relaxed text-paper-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-vermilion-400" />
                  <div>
                    <span className="font-semibold text-vermilion-400">
                      Cảnh báo bẫy trật tự từ tiếng Việt:{' '}
                    </span>
                    {activeExercise.vietnameseCalqueTrap.replace(/^Bẫy tiếng Việt:\s*/i, '')}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowStructureHint((v) => !v)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-lantern-400/45 bg-lantern-400/10 px-3 py-1.5 text-xs font-semibold text-lantern-300 hover:bg-lantern-400/20"
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  <span>{showStructureHint ? 'Ẩn gợi ý cấu trúc' : 'Xem gợi ý cấu trúc'}</span>
                </button>
              </div>

              {showStructureHint && (
                <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-lantern-400/30 bg-ink-950/80 px-4 py-3">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-lantern-300">
                    Khung trật tự chuẩn:
                  </span>
                  {activeExercise.correctOrder.map((id, idx) => {
                    const tok = tokenMap.get(id);
                    return (
                      <React.Fragment key={`hint-${id}`}>
                        <span className="rounded-md border border-paper-200/15 bg-ink-850 px-2.5 py-1 text-xs font-medium text-paper-100">
                          {tok?.role ?? `Vị trí ${idx + 1}`}
                        </span>
                        {idx < activeExercise.correctOrder.length - 1 && (
                          <ArrowRight className="h-3.5 w-3.5 text-lantern-400/70" />
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Syntactic Construction Slot Zone */}
            <div className="mt-6">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-mono uppercase tracking-wider text-paper-400">
                  Khung lắp ghép câu ({placedTokenIds.length}/{activeExercise.tokens.length} mảnh)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPlacedTokenIds([]);
                      setSyntaxResult('idle');
                    }}
                    className="inline-flex items-center gap-1 text-paper-400 hover:text-paper-200"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Xóa khung</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPlacedTokenIds([]);
                      setSyntaxResult('idle');
                      setShuffleSalt((s) => s + 1);
                    }}
                    className="inline-flex items-center gap-1 text-paper-400 hover:text-lantern-300"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    <span>Trộn lại</span>
                  </button>
                </div>
              </div>

              <div className="flex min-h-[96px] flex-wrap items-center gap-2.5 rounded-2xl border-2 border-dashed border-paper-200/20 bg-ink-950/80 p-4">
                {placedTokenIds.length === 0 ? (
                  <p className="w-full text-center text-sm text-paper-500">
                    Chạm các mảnh từ Hán ngữ ở bên dưới để lắp thành câu đúng trật tự tiếng Trung...
                  </p>
                ) : (
                  placedTokenIds.map((id, idx) => {
                    const tok = tokenMap.get(id);
                    if (!tok) return null;

                    const isAligned =
                      syntaxResult !== 'idle' && activeExercise.correctOrder[idx] === id;
                    const isMisaligned =
                      syntaxResult === 'error' && activeExercise.correctOrder[idx] !== id;

                    return (
                      <div
                        key={`placed-${id}`}
                        className={`group flex items-center gap-1.5 rounded-xl border px-3 py-2 transition-all ${
                          isAligned
                            ? 'border-jade-400 bg-jade-400/18'
                            : isMisaligned
                              ? 'border-vermilion-400 bg-vermilion-500/20 ring-1 ring-vermilion-400/60'
                              : 'border-lantern-400/50 bg-ink-800'
                        }`}
                      >
                        <button
                          type="button"
                          disabled={idx === 0}
                          aria-label="Dịch sang trái"
                          onClick={() => handleMovePlacedToken(idx, -1)}
                          className="rounded p-0.5 text-paper-400 hover:bg-ink-950 hover:text-paper-100 disabled:opacity-25"
                        >
                          <ArrowLeft className="h-3 w-3" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleRemovePlacedToken(id)}
                          className="flex flex-col items-center px-1 text-center"
                          title="Nhấn để trả mảnh này về kho"
                        >
                          <span className="font-hanzi text-xl font-bold text-paper-50">
                            {tok.hanzi}
                          </span>
                          <span className="font-mono text-[11px] text-lantern-300">
                            {tok.pinyin}
                          </span>
                        </button>

                        <button
                          type="button"
                          disabled={idx === placedTokenIds.length - 1}
                          aria-label="Dịch sang phải"
                          onClick={() => handleMovePlacedToken(idx, 1)}
                          className="rounded p-0.5 text-paper-400 hover:bg-ink-950 hover:text-paper-100 disabled:opacity-25"
                        >
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Shuffled Word Tile Bank */}
            <div className="mt-5">
              <div className="mb-2 font-mono text-xs uppercase tracking-wider text-paper-400">
                Kho từ vựng để lắp ghép
              </div>
              <div className="flex flex-wrap gap-2.5">
                {availableBankTokens.map((tok) => (
                  <button
                    key={`bank-${tok.id}`}
                    type="button"
                    onClick={() => handlePlaceToken(tok.id)}
                    className="flex flex-col items-center rounded-xl border border-paper-200/15 bg-ink-850 px-4 py-2.5 text-center transition-all hover:-translate-y-0.5 hover:border-lantern-400/60 hover:bg-ink-800 active:scale-[0.98]"
                  >
                    <span className="font-hanzi text-xl font-bold text-paper-50">{tok.hanzi}</span>
                    <span className="font-mono text-[11px] text-lantern-300">{tok.pinyin}</span>
                    <span className="mt-0.5 text-[10px] text-paper-400">{tok.role}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Check Action Bar */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-paper-200/10 pt-5">
              <button
                type="button"
                disabled={placedTokenIds.length !== activeExercise.tokens.length}
                onClick={handleCheckSyntax}
                className="inline-flex items-center gap-2 rounded-xl bg-vermilion-500 px-6 py-2.5 text-sm font-semibold text-paper-50 shadow-vermilion transition-all hover:bg-vermilion-400 disabled:cursor-not-allowed disabled:bg-ink-700 disabled:text-paper-400 disabled:shadow-none"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Kiểm tra câu</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={syntaxIndex === 0}
                  onClick={() => selectSyntaxExercise(syntaxIndex - 1)}
                  className="rounded-lg border border-paper-200/15 bg-ink-900 px-3 py-2 text-xs text-paper-200 hover:border-paper-200/35 disabled:opacity-40"
                >
                  Bài trước
                </button>
                <button
                  type="button"
                  disabled={syntaxIndex >= SYNTAX_EXERCISES.length - 1}
                  onClick={() => selectSyntaxExercise(syntaxIndex + 1)}
                  className="rounded-lg border border-paper-200/15 bg-ink-900 px-3 py-2 text-xs text-paper-200 hover:border-paper-200/35 disabled:opacity-40"
                >
                  Bài tiếp
                </button>
              </div>
            </div>

            {/* Diagnostic Feedback Box */}
            {syntaxResult === 'correct' && (
              <div className="mt-5 rounded-xl border border-jade-400/50 bg-jade-900/25 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-jade-300">
                    <Sparkles className="h-4 w-4" />
                    <span>Xuất sắc! Trật tự cú pháp chuẩn bản ngữ (+35 XP)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      speakText(activeExercise.correctSentenceZh, `syntax-${activeExercise.id}`)
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-jade-400/40 bg-jade-400/15 px-3 py-1.5 text-xs font-semibold text-jade-300"
                  >
                    <Volume2
                      className={`h-3.5 w-3.5 ${
                        speakingTag === `syntax-${activeExercise.id}` ? 'animate-pulse' : ''
                      }`}
                    />
                    <span>Nghe lại cả câu</span>
                  </button>
                </div>
                <div className="mt-2 font-hanzi text-2xl font-bold text-paper-50">
                  {activeExercise.correctSentenceZh}
                </div>
                <div className="font-mono text-xs text-lantern-300">
                  {activeExercise.correctSentencePinyin}
                </div>
                <p className="mt-3 text-sm leading-relaxed text-paper-200">
                  {activeExercise.explanationVi}
                </p>

                {syntaxIndex < SYNTAX_EXERCISES.length - 1 && (
                  <button
                    type="button"
                    onClick={() => selectSyntaxExercise(syntaxIndex + 1)}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-lantern-400 px-4 py-2 text-xs font-semibold text-ink-950 hover:bg-lantern-300"
                  >
                    <span>Chinh phục bài tiếp theo</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}

            {syntaxResult === 'error' && (
              <div className="mt-5 rounded-xl border border-vermilion-400/55 bg-vermilion-900/25 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-vermilion-400">
                    <XCircle className="h-4 w-4" />
                    <span>Chưa đúng vị trí — các ô viền đỏ đang bị lệch trật tự</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowStructureHint(true)}
                    className="text-xs font-semibold text-lantern-300 underline"
                  >
                    Mở gợi ý khung cấu trúc
                  </button>
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-paper-200">
                  {activeExercise.contrastiveErrorTip}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ====================================================================
       * MODE B: SRS FLASHCARDS & RADICAL BREAKDOWN (THẺ NHỚ & CHIẾT TỰ)
       * ==================================================================== */}
      {activeTab === 'srs' && (
        <div className="space-y-6 animate-fade-in-up">
          {/* Topic + Lesson + Due + Pinyin Fading Filter Bar */}
          <div className="surface-lacquer space-y-4 rounded-2xl p-5">
            <div className="flex flex-wrap items-center gap-2">
              {VOCAB_TOPIC_OPTIONS.map((opt) => {
                const count =
                  opt.id === 'all'
                    ? VOCAB_CARDS.length
                    : VOCAB_CARDS.filter((c) => c.topicTag === opt.id).length;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setTopicFilter(opt.id);
                      setSceneFilter('all');
                      setCardIndex(0);
                      setIsFlipped(false);
                      setShowFrontPinyinHint(false);
                    }}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all ${
                      topicFilter === opt.id && sceneFilter === 'all'
                        ? 'border-lantern-400/65 bg-lantern-400/15 text-lantern-300'
                        : 'border-paper-200/12 bg-ink-900 text-paper-300 hover:border-paper-200/30'
                    }`}
                  >
                    {opt.label} ({count})
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-paper-200/10 pt-3.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  aria-label="Lọc theo bài học"
                  value={lessonFilter}
                  onChange={(e) => {
                    setLessonFilter(e.target.value);
                    setSceneFilter('all');
                    setCardIndex(0);
                    setIsFlipped(false);
                    setShowFrontPinyinHint(false);
                  }}
                  className="rounded-xl border border-paper-200/15 bg-ink-950 px-3 py-1.5 text-xs font-medium text-paper-200 focus:border-lantern-400/60 focus:outline-none"
                >
                  <option value="all">Tất cả bài học ({VOCAB_CARDS.length} thẻ)</option>
                  {lessonsWithVocab.map((lesson) => (
                    <option key={lesson.id} value={lesson.id}>
                      Bài {lesson.code}: {lesson.titleVi}
                    </option>
                  ))}
                </select>

                <span className="rounded-full border border-lantern-400/35 bg-lantern-400/10 px-3 py-1 font-mono text-xs font-semibold text-lantern-300">
                  Đến hạn: {dueCountInScope}
                </span>

                <button
                  type="button"
                  onClick={() => {
                    setOnlyDueCards((v) => !v);
                    setCardIndex(0);
                    setIsFlipped(false);
                  }}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    onlyDueCards
                      ? 'border-jade-400/60 bg-jade-400/15 text-jade-300'
                      : 'border-paper-200/15 bg-ink-900 text-paper-300 hover:border-paper-200/30'
                  }`}
                >
                  {onlyDueCards ? 'Đang lọc: Đến hạn ôn' : 'Đến hạn ôn'}
                </button>
              </div>

              {/* 3-Level Pinyin Fading Switcher */}
              <div
                className="inline-flex items-center rounded-xl border border-paper-200/12 bg-ink-950 p-0.5"
                role="group"
                aria-label="Chế độ Pinyin trên thẻ"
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
                      setShowFrontPinyinHint(false);
                    }}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all ${
                      pinyinMode === opt.id
                        ? 'bg-lantern-400 text-ink-950'
                        : 'text-paper-400 hover:text-paper-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {!activeCard ? (
            <div className="surface-lacquer rounded-2xl p-10 text-center">
              <p className="text-sm font-semibold text-paper-100">
                Chưa có thẻ từ vựng khớp bộ lọc hiện tại.
              </p>
              <button
                type="button"
                onClick={() => {
                  setTopicFilter('all');
                  setLessonFilter('all');
                  setSceneFilter('all');
                  setOnlyDueCards(false);
                }}
                className="mt-4 rounded-xl bg-lantern-400 px-4 py-2 text-xs font-semibold text-ink-950 hover:bg-lantern-300"
              >
                Xem toàn bộ {VOCAB_CARDS.length} thẻ
              </button>
            </div>
          ) : (
            <>

          {srsToast && (
            <div className="flex items-center justify-between rounded-xl border border-jade-400/35 bg-jade-900/25 px-4 py-2.5 text-xs text-jade-300">
              <span>{srsToast}</span>
              <button
                type="button"
                onClick={() => setSrsToast(null)}
                className="text-paper-400 hover:text-paper-100"
              >
                Đóng
              </button>
            </div>
          )}

          {/* Tactile 3D-Flip Editorial Flashcard */}
          <div className="mx-auto max-w-3xl">
            <div className="mb-3 flex items-center justify-between text-xs text-paper-400">
              <span className="font-mono">
                Thẻ {Math.min(cardIndex + 1, visibleCards.length)} / {visibleCards.length} ·{' '}
                {activeCard.hskLevel}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsFlipped(false);
                    setShowFrontPinyinHint(false);
                    setCardIndex((prev) =>
                      visibleCards.length > 0
                        ? (prev - 1 + visibleCards.length) % visibleCards.length
                        : 0,
                    );
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-paper-200/12 bg-ink-850 px-2.5 py-1 text-paper-200 hover:border-paper-200/30"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Trước
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsFlipped(false);
                    setShowFrontPinyinHint(false);
                    setCardIndex((prev) =>
                      visibleCards.length > 0 ? (prev + 1) % visibleCards.length : 0,
                    );
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-paper-200/12 bg-ink-850 px-2.5 py-1 text-paper-200 hover:border-paper-200/30"
                >
                  Sau
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="perspective-1000">
              <div
                className={`preserve-3d relative min-h-[430px] w-full transition-transform duration-500 ${
                  isFlipped ? 'rotate-y-180' : ''
                }`}
              >
                {/* FRONT FACE — Warm Xuan Rice-Paper Calligraphic Editorial Card */}
                <div className="surface-rice-paper backface-hidden absolute inset-0 flex flex-col justify-between rounded-2xl p-6 sm:p-8">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-ink-950/90 px-2.5 py-1 font-mono text-xs font-semibold text-paper-100">
                        {activeCard.hskLevel}
                      </span>
                      <span className="rounded-md border border-ink-950/15 bg-paper-50 px-2.5 py-1 text-xs font-medium text-ink-800">
                        {activeCard.partOfSpeech}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {typeof progressApi.progress.pronunciationScores[activeCard.id] === 'number' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-ink-950/85 px-2.5 py-1 font-mono text-[11px] font-semibold text-lantern-300">
                          <Mic className="h-3 w-3" />
                          <span>{progressApi.progress.pronunciationScores[activeCard.id]}%</span>
                        </span>
                      )}
                      {(() => {
                        const srs = progressApi.progress.srsCards[activeCard.id];
                        const due = progressApi.isCardDue(activeCard.id);
                        return (
                          <span
                            className={`rounded-full px-2.5 py-1 font-mono text-[11px] font-semibold ${
                              !srs
                                ? 'bg-vermilion-500/15 text-vermilion-600'
                                : due
                                  ? 'bg-lantern-500/20 text-lantern-900'
                                  : 'bg-jade-500/15 text-jade-900'
                            }`}
                          >
                            {!srs
                              ? 'Thẻ mới'
                              : due
                                ? 'Đến hạn ôn'
                                : `Lịch ôn: ${srs.interval} ngày`}
                          </span>
                        );
                      })()}
                      <VermilionSeal chars="字" size="sm" />
                    </div>
                  </div>

                  {/* Centerpiece Hanzi */}
                  <div className="my-6 flex flex-col items-center text-center">
                    <div className="font-hanzi text-6xl font-bold tracking-wider text-ink-950 sm:text-7xl">
                      {activeCard.hanzi}
                    </div>

                    {pinyinMode === 'full' && (
                      <div className="mt-3 font-mono text-lg font-semibold text-vermilion-600">
                        {activeCard.pinyin}{' '}
                        <span className="text-sm text-ink-600">({activeCard.ipa})</span>
                      </div>
                    )}

                    {pinyinMode === 'hover' && (
                      <button
                        type="button"
                        onClick={() => setShowFrontPinyinHint((v) => !v)}
                        className="group/fpy mt-3 inline-flex items-center gap-2 rounded-xl border border-ink-950/15 bg-paper-50 px-3.5 py-1.5 font-mono text-base font-semibold text-vermilion-600 transition-all hover:border-vermilion-500/40"
                      >
                        <span
                          className={`transition-all duration-200 ${
                            showFrontPinyinHint
                              ? 'blur-0 opacity-100'
                              : 'blur-[5px] opacity-60 group-hover/fpy:blur-0 group-hover/fpy:opacity-100'
                          }`}
                        >
                          {activeCard.pinyin}
                        </span>
                        {!showFrontPinyinHint && (
                          <span className="text-[11px] font-sans text-ink-600 group-hover/fpy:hidden">
                            Chạm xem Pinyin
                          </span>
                        )}
                      </button>
                    )}

                    {pinyinMode === 'hidden' && showFrontPinyinHint && (
                      <div className="mt-3 font-mono text-lg font-semibold text-vermilion-600">
                        {activeCard.pinyin}{' '}
                        <span className="text-sm text-ink-600">({activeCard.ipa})</span>
                      </div>
                    )}

                    <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => speakText(activeCard.hanzi, `srs-front-${activeCard.id}`, 0.96)}
                        className="inline-flex items-center gap-2 rounded-xl bg-vermilion-500 px-4 py-2 text-xs font-semibold text-paper-50 shadow-sm transition-colors hover:bg-vermilion-600"
                      >
                        <Volume2
                          className={`h-4 w-4 ${
                            speakingTag === `srs-front-${activeCard.id}` ? 'animate-pulse' : ''
                          }`}
                        />
                        <span>Nghe (1.0x)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => speakText(activeCard.hanzi, `srs-front-slow-${activeCard.id}`, 0.72)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-ink-950/20 bg-paper-50 px-3.5 py-2 text-xs font-semibold text-ink-800 hover:bg-paper-200"
                      >
                        <Volume2
                          className={`h-3.5 w-3.5 ${
                            speakingTag === `srs-front-slow-${activeCard.id}` ? 'animate-pulse' : ''
                          }`}
                        />
                        <span>Chậm (0.75x)</span>
                      </button>

                      {pinyinMode === 'hidden' && (
                        <button
                          type="button"
                          onClick={() => setShowFrontPinyinHint((v) => !v)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-ink-950/20 bg-paper-50 px-3.5 py-2 text-xs font-semibold text-ink-800 hover:bg-paper-200"
                        >
                          {showFrontPinyinHint ? (
                            <>
                              <EyeOff className="h-3.5 w-3.5" />
                              <span>Ẩn Pinyin</span>
                            </>
                          ) : (
                            <>
                              <Eye className="h-3.5 w-3.5" />
                              <span>Gợi ý Pinyin</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-ink-950/12 pt-4">
                    <span className="text-xs text-ink-600">
                      Hãy tự nhẩm nghĩa &amp; bộ thủ trước khi lật thẻ
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsFlipped(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-ink-950 px-4 py-2 text-xs font-semibold text-paper-100 transition-colors hover:bg-ink-800"
                    >
                      <FlipHorizontal2 className="h-3.5 w-3.5" />
                      <span>Lật xem Chiết tự &amp; Nghĩa</span>
                    </button>
                  </div>
                </div>

                {/* BACK FACE — Lacquered Academic Radical & Etymology Breakdown */}
                <div className="surface-lacquer backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between overflow-y-auto rounded-2xl p-6 sm:p-7">
                  <div>
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-paper-200/12 pb-4">
                      <div>
                        <div className="flex flex-wrap items-baseline gap-3">
                          <span className="font-hanzi text-3xl font-bold text-paper-50">
                            {activeCard.hanzi}
                          </span>
                          <span className="font-mono text-lg font-semibold text-lantern-300">
                            {activeCard.pinyin}
                          </span>
                          <span className="rounded bg-ink-950 px-2 py-0.5 font-mono text-xs text-paper-300">
                            Thanh {activeCard.toneNumbers}
                          </span>
                          <span className="font-mono text-xs text-jade-300">{activeCard.ipa}</span>
                          <PronunciationScoreBadge
                            score={progressApi.progress.pronunciationScores[activeCard.id]}
                          />
                        </div>
                        <div className="mt-1.5 text-base font-semibold text-paper-100">
                          {activeCard.vietnamese}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            speakText(activeCard.hanzi, `srs-back-${activeCard.id}`, 0.84)
                          }
                          className="rounded-lg border border-lantern-400/40 bg-lantern-400/15 p-2 text-lantern-300 hover:bg-lantern-400/25"
                          title="Nghe phát âm từ vựng"
                        >
                          <Volume2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsFlipped(false)}
                          className="inline-flex items-center gap-1 rounded-lg border border-paper-200/15 bg-ink-900 px-3 py-2 text-xs text-paper-200 hover:border-paper-200/35"
                        >
                          <FlipHorizontal2 className="h-3.5 w-3.5" />
                          <span>Mặt trước</span>
                        </button>
                      </div>
                    </div>

                    {/* Sơ đồ Chiết Tự (Radical Decomposition Cards) */}
                    <div className="mt-4">
                      <div className="mb-2 font-mono text-[11px] uppercase tracking-widest text-lantern-300">
                        Sơ đồ Chiết Tự (Phân tích bộ thủ)
                      </div>
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        {activeCard.radicals.map((rad, idx) => {
                          const roleMeta = rad.role ? ROLE_LABEL_MAP[rad.role] : undefined;
                          return (
                            <div
                              key={`${activeCard.id}-rad-${idx}`}
                              className="flex items-center gap-3 rounded-xl border border-paper-200/12 bg-ink-950/75 p-3"
                            >
                              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-lantern-400/30 bg-lantern-400/10 font-hanzi text-2xl font-bold text-lantern-300">
                                {rad.char}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-xs font-semibold text-paper-100">
                                    {rad.nameVi}
                                  </span>
                                  {roleMeta && (
                                    <span
                                      className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${roleMeta.style}`}
                                    >
                                      {roleMeta.label}
                                    </span>
                                  )}
                                </div>
                                <div className="mt-0.5 text-xs text-paper-400">{rad.meaningVi}</div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Grounded Etymology Note */}
                    <div className="mt-3.5 rounded-xl border border-paper-200/10 bg-ink-900/75 p-3.5 text-xs leading-relaxed text-paper-200">
                      <span className="font-semibold text-jade-300">Ngữ nguyên học: </span>
                      {activeCard.etymologyNote}
                    </div>

                    {/* Interactive Example Sentence */}
                    <div className="mt-3.5 flex items-center justify-between gap-3 rounded-xl border border-lantern-400/25 bg-ink-950/80 px-4 py-3">
                      <div className="min-w-0">
                        <div className="font-hanzi text-base font-bold text-paper-50">
                          {activeCard.exampleZh}
                        </div>
                        <div className="font-mono text-[11px] text-lantern-300">
                          {activeCard.examplePinyin}
                        </div>
                        <div className="mt-0.5 text-xs text-paper-300">{activeCard.exampleVi}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          speakText(activeCard.exampleZh, `srs-ex-${activeCard.id}`, 0.88)
                        }
                        className="shrink-0 rounded-lg bg-vermilion-500/90 p-2.5 text-paper-50 hover:bg-vermilion-400"
                        title="Nghe câu ví dụ"
                      >
                        <Volume2
                          className={`h-4 w-4 ${
                            speakingTag === `srs-ex-${activeCard.id}` ? 'animate-pulse' : ''
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  {/* Quick link to practice writing this card */}
                  <div className="mt-4 flex justify-end">
                    <button
                      type="button"
                      onClick={() => jumpToInkpadForCard(activeCard)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-lantern-300 hover:text-lantern-200"
                    >
                      <PenTool className="h-3.5 w-3.5" />
                      <span>Tập viết “{activeCard.hanzi}” trên Bàn Viết 田字格 →</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Expandable Pronunciation Recording & Scoring Drawer */}
            <div className="mt-4">
              {!showSrsRecorder ? (
                <button
                  type="button"
                  onClick={() => setShowSrsRecorder(true)}
                  className="flex w-full items-center justify-between rounded-2xl border border-lantern-400/30 bg-ink-850/90 px-4 py-3 text-xs font-semibold text-paper-100 transition-all hover:border-lantern-400/60 hover:bg-ink-800"
                >
                  <span className="inline-flex items-center gap-2">
                    <Mic className="h-4 w-4 text-vermilion-400" />
                    <span>Ghi âm &amp; Chấm % phát âm từ “{activeCard.hanzi}”</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <PronunciationScoreBadge
                      score={progressApi.progress.pronunciationScores[activeCard.id]}
                    />
                    <span className="text-lantern-300">Mở micro ▾</span>
                  </div>
                </button>
              ) : (
                <PronunciationRecorder
                  target={{
                    id: activeCard.id,
                    hanzi: activeCard.hanzi,
                    pinyin: activeCard.pinyin,
                    toneNumbers: activeCard.toneNumbers,
                    vietnamese: activeCard.vietnamese,
                  }}
                  progressApi={progressApi}
                  onClose={() => setShowSrsRecorder(false)}
                />
              )}
            </div>

            {/* SM-2 Rating Controls */}
            <div className="mt-5 rounded-2xl border border-paper-200/12 bg-ink-850/90 p-4">
              <div className="mb-3 flex items-center justify-between text-xs">
                <span className="font-mono uppercase tracking-wider text-paper-400">
                  Đánh giá trí nhớ SM-2 (Spaced Repetition)
                </span>
                {!isFlipped && (
                  <span className="text-lantern-300">Lật thẻ trước khi chấm độ nhớ</span>
                )}
              </div>

              <div className="grid grid-cols-3 gap-3">
                <button
                  type="button"
                  disabled={!isFlipped}
                  onClick={() => handleRateCard('again')}
                  className="flex flex-col items-center rounded-xl border border-vermilion-500/45 bg-vermilion-500/15 px-3 py-3 text-center transition-all hover:bg-vermilion-500/25 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span className="text-sm font-semibold text-vermilion-400">Ôn lại ngay</span>
                  <span className="mt-0.5 font-mono text-[10px] text-paper-400">10 phút · +4 XP</span>
                </button>
                <button
                  type="button"
                  disabled={!isFlipped}
                  onClick={() => handleRateCard('good')}
                  className="flex flex-col items-center rounded-xl border border-lantern-400/50 bg-lantern-400/15 px-3 py-3 text-center transition-all hover:bg-lantern-400/25 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span className="text-sm font-semibold text-lantern-300">Nhớ tốt</span>
                  <span className="mt-0.5 font-mono text-[10px] text-paper-400">1–4 ngày · +12 XP</span>
                </button>
                <button
                  type="button"
                  disabled={!isFlipped}
                  onClick={() => handleRateCard('easy')}
                  className="flex flex-col items-center rounded-xl border border-jade-400/50 bg-jade-400/15 px-3 py-3 text-center transition-all hover:bg-jade-400/25 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span className="text-sm font-semibold text-jade-300">Rất dễ</span>
                  <span className="mt-0.5 font-mono text-[10px] text-paper-400">4–7+ ngày · +18 XP</span>
                </button>
              </div>
            </div>
          </div>
            </>
          )}
        </div>
      )}

      {/* ====================================================================
       * MODE C: TIANZIGE (田字格) CALLIGRAPHY INK PAD
       * ==================================================================== */}
      {activeTab === 'inkpad' && inkCard && (
        <div className="grid gap-6 animate-fade-in-up lg:grid-cols-12">
          {/* Left: Character Picker */}
          <div className="surface-lacquer flex flex-col rounded-2xl p-5 lg:col-span-5">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <div className="font-mono text-[11px] uppercase tracking-widest text-lantern-300">
                  Chọn Chữ Hán Tập Viết
                </div>
                <div className="text-xs text-paper-400">
                  Từ kho từ vựng 5 cảnh điện ảnh ({VOCAB_CARDS.length} mục)
                </div>
              </div>
              <VermilionSeal chars="墨" size="sm" />
            </div>

            <div className="grid max-h-[450px] grid-cols-2 gap-2 overflow-y-auto pr-1">
              {VOCAB_CARDS.map((card) => {
                const isSelected = card.id === inkCard.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => {
                      setInkCardId(card.id);
                      setInkCharIndex(0);
                      setStrokes([]);
                    }}
                    className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-all ${
                      isSelected
                        ? 'border-lantern-400/70 bg-lantern-400/15'
                        : 'border-paper-200/10 bg-ink-900/70 hover:border-paper-200/25'
                    }`}
                  >
                    <span className="shrink-0 whitespace-nowrap font-hanzi text-xl font-bold text-paper-50 sm:text-2xl">
                      {card.hanzi}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate font-mono text-xs text-lantern-300">
                        {card.pinyin}
                      </div>
                      <div className="truncate text-[11px] text-paper-400">{card.vietnamese}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Rice-Paper Tianzige Canvas Studio */}
          <div className="cinema-frame relative flex flex-col items-center rounded-2xl p-6 sm:p-8 lg:col-span-7">
            <CinemaFrameOrnament
              accent="vermilion"
              labelLeft="TIANZIGE · 田字格"
              labelRight={`NÉT ĐÃ VẼ: ${strokes.length}`}
            />

            {/* Active Word Info + Multi-Char Selector */}
            <div className="mt-4 flex w-full flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-baseline gap-2.5">
                  <span className="font-hanzi text-2xl font-bold text-paper-50">
                    {inkCard.hanzi}
                  </span>
                  <span className="font-mono text-sm font-semibold text-lantern-300">
                    {inkCard.pinyin}
                  </span>
                  <span className="text-xs text-paper-300">— {inkCard.vietnamese}</span>
                </div>

                {inkCharacters.length > 1 && (
                  <div className="mt-2 flex items-center gap-1.5">
                    <span className="text-[11px] text-paper-400">Chọn từng chữ:</span>
                    {inkCharacters.map((ch, idx) => (
                      <button
                        key={`${inkCard.id}-ch-${idx}`}
                        type="button"
                        onClick={() => {
                          setInkCharIndex(idx);
                          setStrokes([]);
                        }}
                        className={`h-8 w-8 rounded-lg border font-hanzi text-lg font-bold transition-all ${
                          idx === inkCharIndex
                            ? 'border-lantern-400 bg-lantern-400/20 text-lantern-300'
                            : 'border-paper-200/15 bg-ink-900 text-paper-300 hover:border-paper-200/35'
                        }`}
                      >
                        {ch}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => speakText(inkCard.hanzi, `ink-${inkCard.id}`, 0.8)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-vermilion-500 px-4 py-2 text-xs font-semibold text-paper-50 shadow-vermilion hover:bg-vermilion-400"
              >
                <Volume2
                  className={`h-4 w-4 ${
                    speakingTag === `ink-${inkCard.id}` ? 'animate-pulse' : ''
                  }`}
                />
                <span>Nghe đọc</span>
              </button>
            </div>

            {/* Interactive Tianzige HTML5 Canvas */}
            <div className="relative mt-6 w-full max-w-[356px] overflow-hidden rounded-xl shadow-2xl ring-2 ring-lantern-400/35">
              <canvas
                ref={canvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onPointerLeave={handlePointerUp}
                className="block aspect-square w-full cursor-crosshair touch-none select-none"
                aria-label={`Bàn viết chữ Hán ${activeInkChar} trên giấy Điền Tự Cách`}
              />
            </div>

            {/* Canvas Brush & Action Controls */}
            <div className="mt-5 flex w-full max-w-[420px] flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowGhostGuide((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                  showGhostGuide
                    ? 'border-lantern-400/55 bg-lantern-400/15 text-lantern-300'
                    : 'border-paper-200/15 bg-ink-900 text-paper-300'
                }`}
              >
                {showGhostGuide ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                <span>{showGhostGuide ? 'Ẩn chữ mẫu mờ' : 'Hiện chữ mẫu mờ'}</span>
              </button>

              <button
                type="button"
                disabled={strokes.length === 0}
                onClick={() => setStrokes((prev) => prev.slice(0, -1))}
                className="inline-flex items-center gap-1.5 rounded-xl border border-paper-200/15 bg-ink-900 px-3.5 py-2 text-xs font-semibold text-paper-200 hover:border-paper-200/35 disabled:opacity-40"
              >
                <Undo2 className="h-3.5 w-3.5" />
                <span>Hoàn tác</span>
              </button>

              <button
                type="button"
                disabled={strokes.length === 0}
                onClick={() => setStrokes([])}
                className="inline-flex items-center gap-1.5 rounded-xl border border-vermilion-500/40 bg-vermilion-500/12 px-3.5 py-2 text-xs font-semibold text-vermilion-400 hover:bg-vermilion-500/22 disabled:opacity-40"
              >
                <Eraser className="h-3.5 w-3.5" />
                <span>Xóa bảng</span>
              </button>

              <div className="inline-flex rounded-xl border border-paper-200/12 bg-ink-950 p-0.5 text-[11px]">
                {(
                  [
                    { id: 'fine', label: 'Mảnh' },
                    { id: 'medium', label: 'Vừa' },
                    { id: 'bold', label: 'Đậm' },
                  ] as const
                ).map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setBrushWeight(w.id)}
                    className={`rounded-lg px-2.5 py-1 font-semibold transition-colors ${
                      brushWeight === w.id
                        ? 'bg-lantern-400 text-ink-950'
                        : 'text-paper-400 hover:text-paper-200'
                    }`}
                  >
                    {w.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Compact Radical Cue below Canvas */}
            <div className="mt-5 w-full rounded-xl border border-paper-200/10 bg-ink-950/75 px-4 py-3 text-xs text-paper-300">
              <span className="font-semibold text-lantern-300">Chiết tự ghi nhớ: </span>
              {inkCard.radicals.map((r) => `${r.char} (${r.nameVi}: ${r.meaningVi})`).join(' + ')}
              {' · '}
              {inkCard.etymologyNote}
            </div>
          </div>
        </div>
      )}

      <InkWashDivider
        labelZh="温故知新"
        labelVi="Ôn cũ biết mới · Vòng lặp ghi nhớ dài hạn"
        className="mt-14"
      />

      {onNavigate && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-paper-200/10 bg-ink-850/60 px-6 py-4">
          <p className="text-xs text-paper-300">
            Muốn rà soát lại chuẩn đầu ra CEFR A1–B2 hay luyện thêm ngữ âm thanh điệu?
          </p>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('phonetics')}
              className="rounded-lg border border-paper-200/15 px-3.5 py-2 text-xs font-semibold text-paper-200 hover:border-paper-200/35"
            >
              Phòng Ngữ Âm
            </button>
            <button
              type="button"
              onClick={() => onNavigate('roadmap')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-lantern-400/15 px-3.5 py-2 text-xs font-semibold text-lantern-300 hover:bg-lantern-400/25"
            >
              <span>Xem Lộ Trình 4 Giai Đoạn</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
};

export default SyntaxHanziWorkshop;
