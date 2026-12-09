import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Ear,
  Film,
  GraduationCap,
  Layers,
  Lock,
  Mic,
  Music,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import type {
  AppSection,
  BasicPhrase,
  CinemaMediaItem,
  DialogueScene,
  GuidedLesson,
  NavigationPayload,
  PhonemeItem,
  PinyinDisplayMode,
  SyntaxExercise,
  SyntaxToken,
  ToneInfo,
  ToneQuizItem,
  ToneSandhiRule,
  VocabCard,
} from '../../types/learning';
import type { UseProgressReturn } from '../../hooks/useProgress';
import {
  playToneContour,
  playUiChime,
  speakMandarin,
  stopMandarinSpeech,
} from '../../utils/audioEngine';
import { GUIDED_LESSONS } from '../../data/lessons';
import {
  PHONEME_LIST,
  TONE_LIST,
  TONE_QUIZ_ITEMS,
  TONE_SANDHI_RULES,
} from '../../data/phonetics';
import { BASIC_PHRASES } from '../../data/phrases';
import { SYNTAX_EXERCISES, VOCAB_CARDS } from '../../data/vocabulary';
import { DIALOGUE_SCENES } from '../../data/dialogues';
import { CINEMA_MEDIA_ITEMS } from '../../data/cinemaMedia';
import {
  CinemaFrameOrnament,
  InkWashDivider,
  SceneBackdrop,
  VermilionSeal,
} from '../CinemaArt';
import { RoadmapView } from '../RoadmapView';
import { PronunciationRecorder, PronunciationScoreBadge } from './PronunciationRecorder';

export interface GuidedCourseStudioProps {
  progressApi: UseProgressReturn;
  initialLessonId?: string;
  initialTab?: 'lessons' | 'roadmap';
  initialGrammarId?: string;
  onNavigate: (section: AppSection, payload?: NavigationPayload) => void;
}

type LessonStep = 1 | 2 | 3 | 4;

const STEP_LABELS: { step: LessonStep; label: string }[] = [
  { step: 1, label: '1. Tai & Miệng' },
  { step: 2, label: '2. Câu lõi' },
  { step: 3, label: '3. Ghép câu' },
  { step: 4, label: '4. Thực chiến & HSKK' },
];

const HSKK_TASK_BADGE: Record<
  GuidedLesson['step4Output']['hskkPrompt']['taskType'],
  string
> = {
  repeat: 'HSKK · Nhại lại câu chuẩn',
  qa: 'HSKK · Hỏi đáp phản xạ',
  'mini-speech': 'HSKK · Nói ngắn có cấu trúc',
};

function shuffleExerciseTokens(
  tokens: SyntaxToken[],
  correctOrder: string[],
  salt = 1,
): SyntaxToken[] {
  const arr = [...tokens];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const seed = (i * 29 + salt * 19 + arr[i].id.charCodeAt(0) * 11) % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[seed];
    arr[seed] = tmp;
  }
  const same =
    arr.length === correctOrder.length &&
    arr.every((tok, idx) => tok.id === correctOrder[idx]);
  if (same && arr.length > 1) {
    const first = arr.shift()!;
    arr.push(first);
  }
  return arr;
}

/* ============================================================================
 * Compact Pinyin Fading Display Helper
 * ========================================================================== */

const FadingPinyin: React.FC<{
  pinyin: string;
  mode: PinyinDisplayMode;
  revealed: boolean;
  onToggleReveal: () => void;
  className?: string;
}> = ({ pinyin, mode, revealed, onToggleReveal, className = '' }) => {
  if (mode === 'hidden') return null;
  if (mode === 'full') {
    return (
      <div className={`font-mono text-xs font-semibold text-lantern-300 sm:text-sm ${className}`}>
        {pinyin}
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={onToggleReveal}
      className={`group/fp inline-flex items-center gap-1.5 rounded-md border border-paper-200/10 bg-ink-900/75 px-2 py-0.5 font-mono text-xs font-semibold text-lantern-300 transition-all hover:border-lantern-400/40 ${className}`}
      title="Chạm hoặc di chuột để xem Pinyin"
    >
      <span
        className={`transition-all duration-200 ${
          revealed
            ? 'blur-0 opacity-100'
            : 'blur-[4px] opacity-60 group-hover/fp:blur-0 group-hover/fp:opacity-100'
        }`}
      >
        {pinyin}
      </span>
      {!revealed && (
        <span className="font-sans text-[10px] text-paper-400 group-hover/fp:hidden">
          Chạm xem
        </span>
      )}
    </button>
  );
};

/* ============================================================================
 * Main Component: GuidedCourseStudio
 * ========================================================================== */

export const GuidedCourseStudio: React.FC<GuidedCourseStudioProps> = ({
  progressApi,
  initialLessonId,
  initialTab = 'lessons',
  initialGrammarId,
  onNavigate,
}) => {
  const [courseTab, setCourseTab] = useState<'lessons' | 'roadmap'>(initialTab);
  const [activeLessonId, setActiveLessonId] = useState<string | null>(() => {
    if (initialLessonId && GUIDED_LESSONS.some((l) => l.id === initialLessonId)) {
      return initialLessonId;
    }
    return null;
  });
  const [activeStep, setActiveStep] = useState<LessonStep>(1);
  const [speakingTag, setSpeakingTag] = useState<string | null>(null);
  const [peekedIds, setPeekedIds] = useState<Record<string, boolean>>({});
  const [activeRecorderKey, setActiveRecorderKey] = useState<string | null>(null);

  /* Step 1 Sandhi view toggle */
  const [sandhiSurfaceMode, setSandhiSurfaceMode] = useState(true);

  /* Step 3 Interactive Syntax + Listening Quiz state */
  const [syntaxIdx, setSyntaxIdx] = useState(0);
  const [placedTokenIds, setPlacedTokenIds] = useState<string[]>([]);
  const [syntaxStatus, setSyntaxStatus] = useState<'idle' | 'correct' | 'error'>('idle');
  const [syntaxSalt, setSyntaxSalt] = useState(1);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});

  /* Step 4 HSKK Sample Answer + Completion Banner state */
  const [showHskkSample, setShowHskkSample] = useState(false);
  const [completionNotice, setCompletionNotice] = useState<{
    lessonCode: string;
    newlySeededCount: number;
    totalVocabCount: number;
    xpAwarded: number;
  } | null>(null);

  const pinyinMode: PinyinDisplayMode = progressApi.progress.pinyinMode;

  /* Clean audio stop on unmount */
  useEffect(() => {
    return () => {
      stopMandarinSpeech();
    };
  }, []);

  /* Sync external initialTab & initialLessonId props */
  useEffect(() => {
    stopMandarinSpeech();
    setSpeakingTag(null);
    setCourseTab(initialTab);
    if (initialTab === 'roadmap') {
      setActiveLessonId(null);
    }
  }, [initialTab]);

  const openLesson = useCallback((lessonId: string) => {
    stopMandarinSpeech();
    setSpeakingTag(null);
    setCourseTab('lessons');
    setActiveLessonId(lessonId);
    setActiveStep(1);
    setActiveRecorderKey(null);
    setPeekedIds({});
    setSyntaxIdx(0);
    setPlacedTokenIds([]);
    setSyntaxStatus('idle');
    setSyntaxSalt(1);
    setQuizAnswers({});
    setShowHskkSample(false);
    setCompletionNotice(null);
  }, []);

  useEffect(() => {
    if (initialLessonId && GUIDED_LESSONS.some((l) => l.id === initialLessonId)) {
      openLesson(initialLessonId);
    }
  }, [initialLessonId, openLesson]);

  const speakSample = useCallback((text: string, tag: string, rate = 0.92) => {
    setSpeakingTag(tag);
    speakMandarin(text, {
      rate,
      onStart: () => setSpeakingTag(tag),
      onEnd: () => setSpeakingTag((cur) => (cur === tag ? null : cur)),
      onError: () => setSpeakingTag((cur) => (cur === tag ? null : cur)),
    });
  }, []);

  const togglePeek = (id: string) => {
    setPeekedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  /* Ordered lessons & progress summary */
  const sortedLessons = useMemo(
    () => [...GUIDED_LESSONS].sort((a, b) => a.order - b.order),
    [],
  );
  const stage0Lessons = useMemo(
    () => sortedLessons.filter((l) => l.stageId === 'stage-0'),
    [sortedLessons],
  );
  const stage1Lessons = useMemo(
    () => sortedLessons.filter((l) => l.stageId === 'stage-1'),
    [sortedLessons],
  );

  const completedLessonSet = useMemo(
    () => new Set(progressApi.progress.completedLessons),
    [progressApi.progress.completedLessons],
  );

  const completedCount = useMemo(
    () => sortedLessons.filter((l) => completedLessonSet.has(l.id)).length,
    [sortedLessons, completedLessonSet],
  );
  const completionPct = sortedLessons.length
    ? Math.round((completedCount / sortedLessons.length) * 100)
    : 0;

  const nextLessonToResume: GuidedLesson | undefined = useMemo(
    () => sortedLessons.find((l) => !completedLessonSet.has(l.id)) ?? sortedLessons[sortedLessons.length - 1],
    [sortedLessons, completedLessonSet],
  );

  const activeLesson: GuidedLesson | undefined = useMemo(
    () => sortedLessons.find((l) => l.id === activeLessonId),
    [sortedLessons, activeLessonId],
  );

  const nextLessonAfterActive: GuidedLesson | null = useMemo(() => {
    if (!activeLesson) return null;
    const idx = sortedLessons.findIndex((l) => l.id === activeLesson.id);
    if (idx < 0 || idx + 1 >= sortedLessons.length) return null;
    return sortedLessons[idx + 1];
  }, [activeLesson, sortedLessons]);

  /* ========================================================================
   * RESOLVED LESSON DATA (100% ID-LINKED)
   * ====================================================================== */
  const lessonTones: ToneInfo[] = useMemo(() => {
    const ids = activeLesson?.step1Phonetics.toneIds ?? [];
    return ids
      .map((tn) => TONE_LIST.find((t) => t.tone === tn))
      .filter((item): item is ToneInfo => Boolean(item));
  }, [activeLesson]);

  const lessonSandhiRules: ToneSandhiRule[] = useMemo(() => {
    const ids = activeLesson?.step1Phonetics.sandhiRuleIds ?? [];
    return ids
      .map((id) => TONE_SANDHI_RULES.find((r) => r.id === id))
      .filter((item): item is ToneSandhiRule => Boolean(item));
  }, [activeLesson]);

  const lessonPhonemes: PhonemeItem[] = useMemo(() => {
    const ids = activeLesson?.step1Phonetics.phonemeIds ?? [];
    return ids
      .map((id) => PHONEME_LIST.find((p) => p.id === id))
      .filter((item): item is PhonemeItem => Boolean(item));
  }, [activeLesson]);

  const lessonPhrases: BasicPhrase[] = useMemo(() => {
    const ids = activeLesson?.step2Core.phraseIds ?? [];
    return ids
      .map((id) => BASIC_PHRASES.find((p) => p.id === id))
      .filter((item): item is BasicPhrase => Boolean(item));
  }, [activeLesson]);

  const lessonVocab: VocabCard[] = useMemo(() => {
    const ids = activeLesson?.step2Core.vocabIds ?? [];
    return ids
      .map((id) => VOCAB_CARDS.find((v) => v.id === id))
      .filter((item): item is VocabCard => Boolean(item));
  }, [activeLesson]);

  const lessonSyntaxList: SyntaxExercise[] = useMemo(() => {
    const ids = activeLesson?.step3Practice.syntaxIds ?? [];
    return ids
      .map((id) => SYNTAX_EXERCISES.find((s) => s.id === id))
      .filter((item): item is SyntaxExercise => Boolean(item));
  }, [activeLesson]);

  const lessonQuizList: ToneQuizItem[] = useMemo(() => {
    const ids = [
      ...(activeLesson?.step3Practice.quizIds ?? []),
      ...(activeLesson?.step1Phonetics.quizIds ?? []),
    ];
    const uniqueIds = Array.from(new Set(ids));
    return uniqueIds
      .map((id) => TONE_QUIZ_ITEMS.find((q) => q.id === id))
      .filter((item): item is ToneQuizItem => Boolean(item));
  }, [activeLesson]);

  const lessonScene: DialogueScene | undefined = useMemo(() => {
    const id = activeLesson?.step4Output.sceneId;
    return id ? DIALOGUE_SCENES.find((s) => s.id === id) : undefined;
  }, [activeLesson]);

  const lessonMedia: CinemaMediaItem | undefined = useMemo(() => {
    const id = activeLesson?.step4Output.mediaId;
    return id ? CINEMA_MEDIA_ITEMS.find((m) => m.id === id) : undefined;
  }, [activeLesson]);

  /* Step 3 active syntax puzzle helpers */
  const currentSyntax: SyntaxExercise | undefined =
    lessonSyntaxList[Math.min(syntaxIdx, Math.max(0, lessonSyntaxList.length - 1))];

  const syntaxTokenMap = useMemo(() => {
    const map = new Map<string, SyntaxToken>();
    if (currentSyntax) {
      for (const tok of currentSyntax.tokens) map.set(tok.id, tok);
    }
    return map;
  }, [currentSyntax]);

  const shuffledSyntaxBank = useMemo(() => {
    if (!currentSyntax) return [];
    return shuffleExerciseTokens(currentSyntax.tokens, currentSyntax.correctOrder, syntaxSalt);
  }, [currentSyntax, syntaxSalt]);

  const availableSyntaxTokens = useMemo(
    () => shuffledSyntaxBank.filter((tok) => !placedTokenIds.includes(tok.id)),
    [shuffledSyntaxBank, placedTokenIds],
  );

  const handleSelectStep = (step: LessonStep) => {
    stopMandarinSpeech();
    setSpeakingTag(null);
    setActiveRecorderKey(null);
    setActiveStep(step);
  };

  const handleAdvanceStep = (current: 1 | 2 | 3) => {
    if (!activeLesson) return;
    progressApi.markLessonStepComplete(activeLesson.id, current);
    playUiChime('correct');
    handleSelectStep((current + 1) as LessonStep);
  };

  const handleCheckStep3Syntax = () => {
    if (!currentSyntax) return;
    const isCorrect =
      placedTokenIds.length === currentSyntax.correctOrder.length &&
      placedTokenIds.every((id, idx) => id === currentSyntax.correctOrder[idx]);
    if (isCorrect) {
      setSyntaxStatus('correct');
      playUiChime('correct');
      progressApi.markSyntaxComplete(currentSyntax.id);
      speakSample(currentSyntax.correctSentenceZh, `course-syn-${currentSyntax.id}`, 0.9);
    } else {
      setSyntaxStatus('error');
      playUiChime('wrong');
    }
  };

  const handleAnswerStep3Quiz = (quiz: ToneQuizItem, optionId: string) => {
    if (quizAnswers[quiz.id]) return;
    setQuizAnswers((prev) => ({ ...prev, [quiz.id]: optionId }));
    if (optionId === quiz.correctOptionId) {
      playUiChime('correct');
      progressApi.awardXp(10);
    } else {
      playUiChime('wrong');
    }
  };

  const handleFinishLesson = () => {
    if (!activeLesson) return;
    progressApi.markLessonStepComplete(activeLesson.id, 4);
    const outcome = progressApi.completeLesson(
      activeLesson.id,
      activeLesson.step2Core.vocabIds,
    );
    playUiChime('complete');
    setCompletionNotice({
      lessonCode: activeLesson.code,
      newlySeededCount: outcome.newlySeededCount,
      totalVocabCount: activeLesson.step2Core.vocabIds.length,
      xpAwarded: outcome.xpAwarded,
    });
  };

  const activeCompletedSteps = activeLesson
    ? progressApi.progress.lessonStepProgress[activeLesson.id] ?? []
    : [];

  return (
    <section className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6 lg:px-8">
      {/* Top Sub-Switcher: Bài học dẫn dắt (A0–A1) | Lộ trình & Ngữ pháp */}
      <div className="mb-7 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="font-mono text-xs uppercase tracking-[0.18em] text-lantern-300">
            精讲课程 · Khóa Học Dẫn Dắt A0–A1
          </span>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-paper-100 sm:text-4xl">
            {courseTab === 'roadmap'
              ? 'Lộ Trình Học Thuật & Ngữ Pháp Cốt Lõi'
              : activeLesson
                ? `Bài ${activeLesson.code}: ${activeLesson.titleVi}`
                : 'Học Từ Số 0 Theo Từng Bước Dẫn Dắt'}
          </h1>
        </div>

        <div
          role="tablist"
          aria-label="Phân khu khóa học"
          className="inline-flex self-start rounded-xl border border-paper-200/12 bg-ink-900 p-1 md:self-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={courseTab === 'lessons'}
            onClick={() => {
              stopMandarinSpeech();
              setCourseTab('lessons');
            }}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all ${
              courseTab === 'lessons'
                ? 'bg-vermilion-500 text-paper-50 shadow-vermilion'
                : 'text-paper-300 hover:text-paper-100'
            }`}
          >
            <GraduationCap className="h-4 w-4" />
            <span>Bài học dẫn dắt (A0–A1)</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={courseTab === 'roadmap'}
            onClick={() => {
              stopMandarinSpeech();
              setCourseTab('roadmap');
              setActiveLessonId(null);
            }}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all ${
              courseTab === 'roadmap'
                ? 'bg-lantern-400 text-ink-950'
                : 'text-paper-300 hover:text-paper-100'
            }`}
          >
            <Compass className="h-4 w-4" />
            <span>Lộ trình &amp; Ngữ pháp</span>
          </button>
        </div>
      </div>

      {/* ====================================================================
       * TAB 2: ROADMAP & CORE GRAMMAR (EMBEDDED ROADMAP VIEW)
       * ==================================================================== */}
      {courseTab === 'roadmap' ? (
        <div className="animate-fade-in-up">
          <RoadmapView
            embedded
            progressApi={progressApi}
            onNavigate={onNavigate}
            initialGrammarId={initialGrammarId}
          />
        </div>
      ) : !activeLesson ? (
        /* ==================================================================
         * TAB 1A: GUIDED COURSE MAP VIEW (A0–A1 + V5 PREVIEW)
         * ================================================================== */
        <div className="space-y-8 animate-fade-in-up">
          {/* Prominent "Hôm nay học tiếp" Resume Banner */}
          {nextLessonToResume && (
            <div className="cinema-frame relative overflow-hidden rounded-2xl px-6 pb-6 pt-11 sm:px-8 sm:pb-7 sm:pt-12">
              <CinemaFrameOrnament
                accent="gold"
                labelLeft="HÔM NAY HỌC TIẾP"
                labelRight={`${completedCount}/${sortedLessons.length} BÀI · ${completionPct}%`}
              />

              <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-md bg-vermilion-500/90 px-2.5 py-0.5 font-mono font-semibold text-paper-50">
                      Bài {nextLessonToResume.code} · {nextLessonToResume.level}
                    </span>
                    <span className="rounded-md border border-paper-200/15 bg-ink-900 px-2.5 py-0.5 font-mono text-lantern-300">
                      {nextLessonToResume.hskTag}
                    </span>
                    <span className="inline-flex items-center gap-1 text-paper-400">
                      <Clock className="h-3.5 w-3.5" />
                      {nextLessonToResume.durationMin} phút
                    </span>
                  </div>

                  <div className="flex flex-wrap items-baseline gap-3">
                    <h2 className="font-display text-2xl font-bold text-paper-50 sm:text-3xl">
                      {completedCount === sortedLessons.length
                        ? 'Bạn đã hoàn thành toàn bộ khóa A0–A1!'
                        : nextLessonToResume.titleVi}
                    </h2>
                    <span className="font-hanzi text-xl text-lantern-300">
                      {nextLessonToResume.titleZh}
                    </span>
                  </div>

                  <p className="max-w-2xl text-sm text-paper-300">
                    {nextLessonToResume.objectiveVi}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => openLesson(nextLessonToResume.id)}
                    className="inline-flex items-center gap-2 rounded-xl bg-vermilion-500 px-6 py-3 text-sm font-semibold text-paper-50 shadow-vermilion transition-all hover:bg-vermilion-400 active:scale-[0.98]"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>
                      {completedCount === 0
                        ? 'Vào học ngay'
                        : completedCount === sortedLessons.length
                          ? 'Ôn lại Mini-HSKK'
                          : `Học tiếp Bài ${nextLessonToResume.code}`}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigate('lab', { workshopTab: 'srs' })}
                    className="inline-flex items-center gap-2 rounded-xl border border-lantern-400/45 bg-lantern-400/12 px-4 py-3 text-xs font-semibold text-lantern-300 hover:bg-lantern-400/22"
                  >
                    <Layers className="h-4 w-4" />
                    <span>Ôn Flashcard SRS</span>
                  </button>
                </div>
              </div>

              {/* A0–A1 Mastery Progress Bar */}
              <div className="mt-5 flex items-center gap-3 border-t border-paper-200/10 pt-4">
                <span className="font-mono text-xs text-paper-400">Tiến độ A0–A1</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-ink-900">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-vermilion-500 via-lantern-400 to-jade-400 transition-all duration-500"
                    style={{ width: `${completionPct}%` }}
                  />
                </div>
                <span className="font-mono text-xs font-semibold text-jade-300">
                  {completedCount}/{sortedLessons.length} bài
                </span>
              </div>
            </div>
          )}

          {/* STAGE 0: 4 A0 LESSONS */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <span className="font-mono text-[11px] uppercase tracking-widest text-vermilion-400">
                  Chặng 0 · Nhập Môn A0 (4 Bài)
                </span>
                <h2 className="mt-0.5 font-display text-xl font-bold text-paper-50">
                  Nền Tảng Thanh Điệu, Biến Điệu &amp; Bảng Pinyin
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('phonetics', { phoneticsTab: 'pinyin' })}
                className="text-xs font-semibold text-lantern-300 hover:underline"
              >
                Mở Bảng Pinyin 56 âm →
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {stage0Lessons.map((lesson) => {
                const isDone = completedLessonSet.has(lesson.id);
                const stepsDone = progressApi.progress.lessonStepProgress[lesson.id] ?? [];
                const isNext = nextLessonToResume?.id === lesson.id && !isDone;
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => openLesson(lesson.id)}
                    className={`surface-lacquer group flex flex-col justify-between rounded-2xl p-5 text-left transition-all ${
                      isDone
                        ? 'border-jade-400/40 hover:border-jade-400/70'
                        : isNext
                          ? 'border-lantern-400/65 shadow-lantern hover:border-lantern-400'
                          : 'hover:border-lantern-400/40'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="rounded-md bg-vermilion-500/20 px-2.5 py-0.5 font-mono text-xs font-bold text-vermilion-400">
                            Bài {lesson.code}
                          </span>
                          <span className="font-mono text-[11px] text-paper-400">
                            {lesson.durationMin} phút
                          </span>
                        </div>
                        {isDone ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-jade-400/18 px-2.5 py-0.5 text-[11px] font-semibold text-jade-300">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Hoàn thành</span>
                          </span>
                        ) : (
                          <span className="font-mono text-[11px] text-lantern-300">
                            {stepsDone.length}/4 bước
                          </span>
                        )}
                      </div>

                      <div className="mt-3 flex flex-wrap items-baseline gap-2.5">
                        <h3 className="text-base font-bold text-paper-50 transition-colors group-hover:text-lantern-300">
                          {lesson.titleVi}
                        </h3>
                        <span className="font-hanzi text-sm text-lantern-300/90">
                          {lesson.titleZh}
                        </span>
                      </div>

                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-paper-400">
                        {lesson.objectiveVi}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-3 border-t border-paper-200/10 pt-3">
                      <div className="flex items-center gap-1.5">
                        {[1, 2, 3, 4].map((st) => (
                          <span
                            key={st}
                            className={`h-1.5 w-6 rounded-full ${
                              isDone || stepsDone.includes(st)
                                ? 'bg-jade-400'
                                : 'bg-paper-200/15'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-lantern-300">
                        <span>{isDone ? 'Ôn lại' : stepsDone.length > 0 ? 'Học tiếp' : 'Bắt đầu'}</span>
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* STAGE 1: 6 A1 LESSONS */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <span className="font-mono text-[11px] uppercase tracking-widest text-lantern-300">
                  Chặng 1 · Sơ Cấp A1 / HSK 1–2 (6 Bài)
                </span>
                <h2 className="mt-0.5 font-display text-xl font-bold text-paper-50">
                  Giao Tiếp Đời Thực, Du Lịch &amp; Mini-HSKK Sơ Cấp
                </h2>
              </div>
              <span className="text-xs text-paper-400">
                Hoàn thành mỗi bài tự động nạp từ vựng vào Flashcard SRS
              </span>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {stage1Lessons.map((lesson) => {
                const isDone = completedLessonSet.has(lesson.id);
                const stepsDone = progressApi.progress.lessonStepProgress[lesson.id] ?? [];
                const isNext = nextLessonToResume?.id === lesson.id && !isDone;
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => openLesson(lesson.id)}
                    className={`surface-lacquer group flex flex-col justify-between rounded-2xl p-5 text-left transition-all ${
                      isDone
                        ? 'border-jade-400/40 hover:border-jade-400/70'
                        : isNext
                          ? 'border-lantern-400/65 shadow-lantern hover:border-lantern-400'
                          : 'hover:border-lantern-400/40'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-md bg-lantern-400/15 px-2.5 py-0.5 font-mono text-xs font-bold text-lantern-300">
                          Bài {lesson.code}
                        </span>
                        {isDone ? (
                          <CheckCircle2 className="h-4 w-4 text-jade-400" />
                        ) : (
                          <span className="font-mono text-[11px] text-paper-400">
                            {stepsDone.length}/4 bước
                          </span>
                        )}
                      </div>

                      <div className="mt-3">
                        <div className="font-hanzi text-base font-bold text-lantern-300">
                          {lesson.titleZh}
                        </div>
                        <h3 className="mt-0.5 text-sm font-bold text-paper-50 transition-colors group-hover:text-lantern-300">
                          {lesson.titleVi}
                        </h3>
                      </div>

                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-paper-400">
                        {lesson.objectiveVi}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-paper-200/10 pt-3">
                      <span className="font-mono text-[11px] text-paper-400">
                        {lesson.step2Core.vocabIds.length} từ · {lesson.durationMin}p
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-lantern-300">
                        <span>{isDone ? 'Ôn lại' : 'Vào học'}</span>
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* UPCOMING PREVIEW BANNERS (STAGE 2 & 3 — V5) */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-paper-200/10 bg-ink-900/60 p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-jade-400/35 bg-jade-400/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-jade-300">
                  <Lock className="h-3 w-3" />
                  Chặng 2 · A2 (Sắp ra mắt V5)
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('cinema', { cinemaMode: 'movies', cinemaLevel: 'A2' })}
                  className="text-xs font-semibold text-jade-300 hover:underline"
                >
                  Xem Phim A2 ngay →
                </button>
              </div>
              <h3 className="mt-3 font-display text-lg font-bold text-paper-100">
                Đời Thường &amp; Kết Bạn Tự Nhiên
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-paper-400">
                Trò chuyện quán cà phê, hẹn gặp bạn bản xứ, kể chuyện du lịch và giao tiếp linh hoạt không cần Pinyin.
              </p>
            </div>

            <div className="rounded-2xl border border-paper-200/10 bg-ink-900/60 p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-tone-4/35 bg-tone-4/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-tone-4">
                  <Lock className="h-3 w-3" />
                  Chặng 3 · B1 (Sắp ra mắt V5)
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('cinema', { cinemaMode: 'movies', cinemaLevel: 'B1' })}
                  className="text-xs font-semibold text-lantern-300 hover:underline"
                >
                  Thưởng thức Phim B1 →
                </button>
              </div>
              <h3 className="mt-3 font-display text-lg font-bold text-paper-100">
                Nghệ Thuật, Tài Chính &amp; Sống Tự Do
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-paper-400">
                Thảo luận triển lãm nghệ thuật, tài chính cá nhân, công việc tự do và giao lưu văn hóa sâu sắc.
              </p>
            </div>
          </div>
        </div>
      ) : (
        /* ==================================================================
         * TAB 1B: 4-STEP GUIDED LESSON PLAYER
         * ================================================================== */
        <div className="space-y-6 animate-fade-in-up">
          {/* Player Top Control Bar */}
          <div className="surface-lacquer space-y-4 rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  stopMandarinSpeech();
                  setActiveLessonId(null);
                  setCompletionNotice(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-paper-200/15 bg-ink-900 px-3.5 py-2 text-xs font-semibold text-paper-200 hover:border-lantern-400/50 hover:text-lantern-300"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Danh sách bài học</span>
              </button>

              {/* 3-Level Pinyin Fading Pill Switcher */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="hidden text-[11px] text-paper-400 sm:inline">Pinyin:</span>
                <div
                  className="inline-flex rounded-xl border border-paper-200/12 bg-ink-950 p-0.5"
                  role="group"
                  aria-label="Chế độ Pinyin Fading"
                >
                  {(
                    [
                      { id: 'full' as const, label: 'Đủ Pinyin' },
                      { id: 'hover' as const, label: 'Ẩn Pinyin' },
                      { id: 'hidden' as const, label: 'Thuần Hán' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        progressApi.setPinyinMode(opt.id);
                        setPeekedIds({});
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
              </div>
            </div>

            <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-paper-200/10 pt-3.5">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded bg-vermilion-500/90 px-2 py-0.5 font-mono font-semibold text-paper-50">
                    Bài {activeLesson.code} · {activeLesson.level}
                  </span>
                  <span className="font-mono text-lantern-300">{activeLesson.hskTag}</span>
                  <span className="font-hanzi text-base text-paper-200">
                    {activeLesson.titleZh}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-paper-300">{activeLesson.objectiveVi}</p>
              </div>
            </div>

            {/* 4-Step Linear Stepper Pills */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {STEP_LABELS.map(({ step, label }) => {
                const isCurrent = activeStep === step;
                const isStepDone =
                  activeCompletedSteps.includes(step) || completedLessonSet.has(activeLesson.id);
                return (
                  <button
                    key={step}
                    type="button"
                    onClick={() => handleSelectStep(step)}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition-all ${
                      isCurrent
                        ? 'border-lantern-400 bg-lantern-400/18 text-paper-50 shadow-lantern'
                        : isStepDone
                          ? 'border-jade-400/40 bg-jade-400/10 text-jade-300 hover:border-jade-400/70'
                          : 'border-paper-200/10 bg-ink-900/75 text-paper-300 hover:border-paper-200/25'
                    }`}
                  >
                    <span className="truncate">{label}</span>
                    {isStepDone && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-jade-400" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* ================================================================
           * STEP 1: TAI & MIỆNG (PHONETICS WARMUP)
           * ================================================================ */}
          {activeStep === 1 && (
            <div className="space-y-5 animate-fade-in-up">
              <div className="rounded-2xl border border-lantern-400/25 bg-ink-900/80 p-5">
                <div className="font-mono text-[11px] uppercase tracking-wider text-lantern-300">
                  Bước 1 · Tai &amp; Miệng
                </div>
                <h2 className="mt-1 font-display text-xl font-bold text-paper-50">
                  {activeLesson.step1Phonetics.titleVi}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-paper-300">
                  {activeLesson.step1Phonetics.focusTipVi}
                </p>
              </div>

              {/* Linked Tones */}
              {lessonTones.length > 0 && (
                <div className="grid gap-3.5 md:grid-cols-2">
                  {lessonTones.map((tone) => {
                    const recKey = `s1-tone-${tone.tone}`;
                    return (
                      <div
                        key={tone.tone}
                        className="surface-lacquer rounded-2xl p-4"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div
                              className="flex h-12 w-12 items-center justify-center rounded-xl border font-hanzi text-2xl font-bold"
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
                                <span className="text-sm font-bold text-paper-50">
                                  {tone.nameVi}
                                </span>
                                <span className="font-mono text-xs text-paper-400">
                                  [{tone.chaoCode}]
                                </span>
                                <PronunciationScoreBadge
                                  score={progressApi.progress.pronunciationScores[`tone-${tone.tone}`]}
                                />
                              </div>
                              <div className="mt-0.5 text-xs text-paper-300">
                                <span className="font-mono font-semibold text-lantern-300">
                                  {tone.example.pinyin}
                                </span>{' '}
                                · {tone.example.meaningVi}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                speakSample(tone.example.hanzi, `l-tone-${tone.tone}`, 0.85)
                              }
                              className="rounded-lg bg-vermilion-500 p-2 text-paper-50 hover:bg-vermilion-400"
                              title="Nghe phát âm"
                            >
                              <Volume2
                                className={`h-4 w-4 ${
                                  speakingTag === `l-tone-${tone.tone}` ? 'animate-pulse' : ''
                                }`}
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                playToneContour(tone.chaoPoints, tone.tone === 3 ? 660 : 540)
                              }
                              className="rounded-lg border border-lantern-400/40 bg-lantern-400/10 p-2 text-lantern-300 hover:bg-lantern-400/20"
                              title="Nghe cao độ F₀"
                            >
                              <Activity className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setActiveRecorderKey((cur) => (cur === recKey ? null : recKey))
                              }
                              className={`rounded-lg border p-2 transition-all ${
                                activeRecorderKey === recKey
                                  ? 'border-jade-400 bg-jade-400/20 text-jade-300'
                                  : 'border-paper-200/15 bg-ink-900 text-paper-300 hover:border-lantern-400/50'
                              }`}
                              title="Ghi âm & Chấm %"
                            >
                              <Mic className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        {activeRecorderKey === recKey && (
                          <PronunciationRecorder
                            compact
                            className="mt-3"
                            target={{
                              id: `tone-${tone.tone}`,
                              hanzi: tone.example.hanzi,
                              pinyin: tone.example.pinyin,
                              toneNumbers: String(tone.tone),
                              vietnamese: tone.example.meaningVi,
                            }}
                            progressApi={progressApi}
                            onClose={() => setActiveRecorderKey(null)}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Linked Sandhi Rules */}
              {lessonSandhiRules.length > 0 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs uppercase tracking-wider text-lantern-300">
                      Quy tắc biến điệu trọng tâm
                    </span>
                    <div className="inline-flex rounded-lg border border-paper-200/15 bg-ink-950 p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setSandhiSurfaceMode(false)}
                        className={`rounded-md px-2.5 py-1 font-semibold ${
                          !sandhiSurfaceMode ? 'bg-ink-700 text-paper-50' : 'text-paper-400'
                        }`}
                      >
                        Dạng gốc
                      </button>
                      <button
                        type="button"
                        onClick={() => setSandhiSurfaceMode(true)}
                        className={`rounded-md px-2.5 py-1 font-semibold ${
                          sandhiSurfaceMode ? 'bg-vermilion-500 text-paper-50' : 'text-paper-400'
                        }`}
                      >
                        Đọc thực tế
                      </button>
                    </div>
                  </div>

                  {lessonSandhiRules.map((rule) => (
                    <div key={rule.id} className="surface-lacquer space-y-3 rounded-2xl p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-baseline gap-2.5">
                          <h3 className="text-base font-bold text-paper-50">{rule.titleVi}</h3>
                          <span className="rounded bg-lantern-400/15 px-2 py-0.5 font-mono text-xs font-semibold text-lantern-300">
                            {rule.formula}
                          </span>
                        </div>
                      </div>
                      <p className="text-xs leading-relaxed text-paper-300">
                        {rule.vietnameseTipVi}
                      </p>
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        {rule.examples.slice(0, 4).map((ex) => (
                          <button
                            key={ex.id}
                            type="button"
                            onClick={() => speakSample(ex.hanzi, `l-san-${ex.id}`, 0.84)}
                            className="flex items-center justify-between rounded-xl border border-paper-200/10 bg-ink-950/75 px-3.5 py-2.5 text-left hover:border-lantern-400/45"
                          >
                            <div>
                              <div className="flex items-baseline gap-2">
                                <span className="font-hanzi text-xl font-bold text-paper-50">
                                  {ex.hanzi}
                                </span>
                                <span className="font-mono text-xs font-semibold text-lantern-300">
                                  {sandhiSurfaceMode ? ex.surfacePinyin : ex.underlyingPinyin}
                                </span>
                              </div>
                              <div className="text-[11px] text-paper-400">{ex.meaningVi}</div>
                            </div>
                            <Volume2
                              className={`h-4 w-4 shrink-0 ${
                                speakingTag === `l-san-${ex.id}`
                                  ? 'animate-pulse text-lantern-300'
                                  : 'text-paper-400'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Linked Phonemes */}
              {lessonPhonemes.length > 0 && (
                <div className="grid gap-3.5 md:grid-cols-2">
                  {lessonPhonemes.map((ph) => {
                    const recKey = `s1-ph-${ph.id}`;
                    return (
                      <div key={ph.id} className="surface-lacquer space-y-3 rounded-2xl p-4">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-baseline gap-2.5">
                            <span className="font-mono text-2xl font-bold text-paper-50">
                              {ph.pinyin}
                            </span>
                            <span className="rounded bg-lantern-400/15 px-2 py-0.5 font-mono text-xs font-semibold text-lantern-300">
                              {ph.ipa}
                            </span>
                            <span className="text-xs text-paper-400">{ph.groupLabelVi}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setActiveRecorderKey((cur) => (cur === recKey ? null : recKey))
                            }
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                              activeRecorderKey === recKey
                                ? 'border-jade-400 bg-jade-400/20 text-jade-300'
                                : 'border-paper-200/15 bg-ink-900 text-paper-200 hover:border-lantern-400/45'
                            }`}
                          >
                            <Mic className="h-3.5 w-3.5" />
                            <span>Chấm %</span>
                          </button>
                        </div>

                        <p className="text-xs leading-relaxed text-paper-300">
                          {ph.articulatoryCueVi}
                        </p>

                        <div className="grid grid-cols-2 gap-2">
                          {[ph.minimalPair.a, ph.minimalPair.b].map((w, idx) => (
                            <button
                              key={`${ph.id}-mp-${idx}`}
                              type="button"
                              onClick={() =>
                                speakSample(w.hanzi, `l-ph-${ph.id}-${idx}`, 0.8)
                              }
                              className="flex items-center justify-between rounded-xl border border-paper-200/10 bg-ink-950/75 px-3 py-2 text-left hover:border-lantern-400/45"
                            >
                              <div>
                                <div className="flex items-baseline gap-1.5">
                                  <span className="font-hanzi text-lg font-bold text-paper-50">
                                    {w.hanzi}
                                  </span>
                                  <span className="font-mono text-xs text-lantern-300">
                                    {w.pinyin}
                                  </span>
                                </div>
                                <div className="text-[10px] text-paper-400">{w.meaningVi}</div>
                              </div>
                              <Volume2 className="h-3.5 w-3.5 text-paper-400" />
                            </button>
                          ))}
                        </div>

                        {activeRecorderKey === recKey && (
                          <PronunciationRecorder
                            compact
                            target={{
                              id: `${ph.id}-a`,
                              hanzi: ph.minimalPair.a.hanzi,
                              pinyin: ph.minimalPair.a.pinyin,
                              vietnamese: ph.minimalPair.a.meaningVi,
                            }}
                            progressApi={progressApi}
                            onClose={() => setActiveRecorderKey(null)}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => handleAdvanceStep(1)}
                  className="inline-flex items-center gap-2 rounded-xl bg-lantern-400 px-5 py-2.5 text-xs font-semibold text-ink-950 hover:bg-lantern-300"
                >
                  <span>Hoàn thành Bước 1 · Sang Câu lõi</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* ================================================================
           * STEP 2: CÂU LÕI (PHRASES + VOCAB + GRAMMAR FORMULA)
           * ================================================================ */}
          {activeStep === 2 && (
            <div className="space-y-6 animate-fade-in-up">
              <div className="rounded-2xl border border-lantern-400/25 bg-ink-900/80 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-mono text-[11px] uppercase tracking-wider text-lantern-300">
                      Bước 2 · Câu Lõi &amp; Từ Vựng Nền
                    </div>
                    <h2 className="mt-1 font-display text-xl font-bold text-paper-50">
                      {activeLesson.step2Core.titleVi}
                    </h2>
                  </div>
                  {activeLesson.step2Core.formulaZh && (
                    <span className="rounded-xl border border-jade-400/40 bg-jade-400/12 px-3.5 py-1.5 font-hanzi text-sm font-semibold text-jade-300">
                      {activeLesson.step2Core.formulaZh}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-paper-300">
                  {activeLesson.step2Core.grammarTipVi}
                </p>
              </div>

              {/* Linked Core Phrases */}
              {lessonPhrases.length > 0 && (
                <div className="space-y-3">
                  <h3 className="font-mono text-xs uppercase tracking-wider text-paper-400">
                    Mẫu câu giao tiếp trọng tâm ({lessonPhrases.length})
                  </h3>
                  <div className="grid gap-3.5 md:grid-cols-2">
                    {lessonPhrases.map((phrase) => {
                      const recKey = `s2-phr-${phrase.id}`;
                      const isMastered = progressApi.progress.masteredPhrases.includes(phrase.id);
                      return (
                        <div
                          key={phrase.id}
                          className="surface-lacquer flex flex-col justify-between rounded-2xl p-4"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="rounded bg-ink-950 px-2 py-0.5 font-mono text-[10px] text-paper-300">
                                  {phrase.hskLevel}
                                </span>
                                <PronunciationScoreBadge
                                  score={progressApi.progress.pronunciationScores[phrase.id]}
                                />
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  if (!isMastered) playUiChime('correct');
                                  progressApi.toggleMasteredPhrase(phrase.id);
                                }}
                                className={`text-[11px] font-semibold ${
                                  isMastered ? 'text-jade-300' : 'text-paper-400 hover:text-paper-200'
                                }`}
                              >
                                {isMastered ? '✓ Đã thuộc' : '+ Đánh dấu thuộc'}
                              </button>
                            </div>

                            <div className="mt-2.5 font-hanzi text-2xl font-bold text-paper-50">
                              {phrase.hanzi}
                            </div>
                            <div className="mt-1">
                              <FadingPinyin
                                pinyin={phrase.pinyin}
                                mode={pinyinMode}
                                revealed={Boolean(peekedIds[phrase.id])}
                                onToggleReveal={() => togglePeek(phrase.id)}
                              />
                            </div>
                            <div className="mt-1.5 text-sm text-paper-200">{phrase.vietnamese}</div>
                          </div>

                          <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-paper-200/10 pt-3">
                            <button
                              type="button"
                              onClick={() => speakSample(phrase.hanzi, `s2p-1-${phrase.id}`, 1.0)}
                              className="inline-flex items-center gap-1 rounded-lg bg-vermilion-500 px-3 py-1.5 text-xs font-semibold text-paper-50 hover:bg-vermilion-400"
                            >
                              <Volume2 className="h-3.5 w-3.5" />
                              <span>1.0x</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => speakSample(phrase.hanzi, `s2p-075-${phrase.id}`, 0.75)}
                              className="rounded-lg border border-paper-200/15 bg-ink-900 px-2.5 py-1.5 text-xs font-semibold text-paper-200 hover:border-paper-200/35"
                            >
                              0.75x
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setActiveRecorderKey((cur) => (cur === recKey ? null : recKey))
                              }
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                                activeRecorderKey === recKey
                                  ? 'border-lantern-400 bg-lantern-400/20 text-lantern-300'
                                  : 'border-paper-200/15 bg-ink-900 text-paper-200 hover:border-lantern-400/50'
                              }`}
                            >
                              <Mic className="h-3.5 w-3.5" />
                              <span>Chấm %</span>
                            </button>
                          </div>

                          {activeRecorderKey === recKey && (
                            <PronunciationRecorder
                              compact
                              className="mt-3"
                              target={{
                                id: phrase.id,
                                hanzi: phrase.hanzi,
                                pinyin: phrase.pinyin,
                                toneNumbers: phrase.toneNumbers,
                                vietnamese: phrase.vietnamese,
                              }}
                              progressApi={progressApi}
                              onClose={() => setActiveRecorderKey(null)}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Linked Core Vocab Cards */}
              {lessonVocab.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-mono text-xs uppercase tracking-wider text-jade-300">
                      Từ vựng tự động nạp vào SRS ({lessonVocab.length})
                    </h3>
                  </div>
                  <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                    {lessonVocab.map((card) => {
                      const recKey = `s2-voc-${card.id}`;
                      return (
                        <div
                          key={card.id}
                          className="surface-lacquer flex flex-col justify-between rounded-2xl p-4"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-hanzi text-2xl font-bold text-paper-50">
                                {card.hanzi}
                              </span>
                              <PronunciationScoreBadge
                                score={progressApi.progress.pronunciationScores[card.id]}
                              />
                            </div>
                            <div className="mt-1">
                              <FadingPinyin
                                pinyin={card.pinyin}
                                mode={pinyinMode}
                                revealed={Boolean(peekedIds[card.id])}
                                onToggleReveal={() => togglePeek(card.id)}
                              />
                            </div>
                            <div className="mt-1 text-sm font-medium text-paper-200">
                              {card.vietnamese}
                            </div>
                            {card.radicals.length > 0 && (
                              <div className="mt-2 text-[11px] text-paper-400">
                                Chiết tự:{' '}
                                {card.radicals.map((r) => `${r.char} (${r.meaningVi})`).join(' + ')}
                              </div>
                            )}
                          </div>

                          <div className="mt-3 flex items-center gap-1.5 border-t border-paper-200/10 pt-2.5">
                            <button
                              type="button"
                              onClick={() => speakSample(card.hanzi, `s2v-1-${card.id}`, 0.92)}
                              className="inline-flex items-center gap-1 rounded-lg bg-vermilion-500/90 px-2.5 py-1 text-xs font-semibold text-paper-50 hover:bg-vermilion-400"
                            >
                              <Volume2 className="h-3.5 w-3.5" />
                              <span>Nghe</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => speakSample(card.hanzi, `s2v-075-${card.id}`, 0.72)}
                              className="rounded-lg border border-paper-200/15 bg-ink-900 px-2 py-1 text-xs text-paper-300"
                            >
                              0.75x
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setActiveRecorderKey((cur) => (cur === recKey ? null : recKey))
                              }
                              className="ml-auto inline-flex items-center gap-1 rounded-lg border border-paper-200/15 bg-ink-900 px-2.5 py-1 text-xs font-semibold text-paper-200 hover:border-lantern-400/50"
                            >
                              <Mic className="h-3 w-3" />
                              <span>Chấm %</span>
                            </button>
                          </div>

                          {activeRecorderKey === recKey && (
                            <PronunciationRecorder
                              compact
                              className="mt-3"
                              target={{
                                id: card.id,
                                hanzi: card.hanzi,
                                pinyin: card.pinyin,
                                toneNumbers: card.toneNumbers,
                                vietnamese: card.vietnamese,
                              }}
                              progressApi={progressApi}
                              onClose={() => setActiveRecorderKey(null)}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => handleSelectStep(1)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-paper-200/15 bg-ink-900 px-4 py-2.5 text-xs font-semibold text-paper-200"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Bước 1</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAdvanceStep(2)}
                  className="inline-flex items-center gap-2 rounded-xl bg-lantern-400 px-5 py-2.5 text-xs font-semibold text-ink-950 hover:bg-lantern-300"
                >
                  <span>Hoàn thành Bước 2 · Sang Ghép câu</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* ================================================================
           * STEP 3: GHÉP CÂU & NGHE PHẢN XẠ
           * ================================================================ */}
          {activeStep === 3 && (
            <div className="space-y-6 animate-fade-in-up">
              <div className="rounded-2xl border border-lantern-400/25 bg-ink-900/80 p-5">
                <div className="font-mono text-[11px] uppercase tracking-wider text-lantern-300">
                  Bước 3 · Luyện Tập Tương Tác
                </div>
                <h2 className="mt-1 font-display text-xl font-bold text-paper-50">
                  {activeLesson.step3Practice.titleVi}
                </h2>
              </div>

              {/* Part A: Interactive Syntax Tile Builder */}
              {currentSyntax && (
                <div className="surface-lacquer space-y-4 rounded-2xl p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {lessonSyntaxList.map((ex, idx) => {
                        const done = progressApi.progress.completedSyntaxIds.includes(ex.id);
                        return (
                          <button
                            key={ex.id}
                            type="button"
                            onClick={() => {
                              setSyntaxIdx(idx);
                              setPlacedTokenIds([]);
                              setSyntaxStatus('idle');
                              setSyntaxSalt((s) => s + 1);
                            }}
                            className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1 font-mono text-xs font-semibold ${
                              idx === syntaxIdx
                                ? 'border-lantern-400 bg-lantern-400/20 text-lantern-300'
                                : done
                                  ? 'border-jade-400/40 bg-jade-400/10 text-jade-300'
                                  : 'border-paper-200/12 bg-ink-900 text-paper-300'
                            }`}
                          >
                            <span>Câu {idx + 1}</span>
                            {done && <CheckCircle2 className="h-3 w-3" />}
                          </button>
                        );
                      })}
                    </div>
                    <span className="font-mono text-xs text-paper-400">
                      {currentSyntax.grammarPoint}
                    </span>
                  </div>

                  <div>
                    <div className="text-xs text-paper-400">Ghép thành câu tiếng Trung chuẩn:</div>
                    <h3 className="mt-1 font-display text-xl font-bold text-paper-50">
                      {currentSyntax.promptVi}
                    </h3>
                  </div>

                  {/* Assembly Slot */}
                  <div className="flex min-h-[82px] flex-wrap items-center gap-2 rounded-2xl border-2 border-dashed border-paper-200/20 bg-ink-950/80 p-3.5">
                    {placedTokenIds.length === 0 ? (
                      <span className="w-full text-center text-xs text-paper-500">
                        Chạm các mảnh từ bên dưới theo đúng trật tự tiếng Trung...
                      </span>
                    ) : (
                      placedTokenIds.map((id, idx) => {
                        const tok = syntaxTokenMap.get(id);
                        if (!tok) return null;
                        const ok = syntaxStatus !== 'idle' && currentSyntax.correctOrder[idx] === id;
                        const bad = syntaxStatus === 'error' && currentSyntax.correctOrder[idx] !== id;
                        return (
                          <button
                            key={`c-placed-${id}`}
                            type="button"
                            onClick={() => {
                              setSyntaxStatus('idle');
                              setPlacedTokenIds((prev) => prev.filter((x) => x !== id));
                            }}
                            className={`flex flex-col items-center rounded-xl border px-3.5 py-2 transition-all ${
                              ok
                                ? 'border-jade-400 bg-jade-400/20'
                                : bad
                                  ? 'border-vermilion-400 bg-vermilion-500/20'
                                  : 'border-lantern-400/50 bg-ink-800'
                            }`}
                          >
                            <span className="font-hanzi text-xl font-bold text-paper-50">
                              {tok.hanzi}
                            </span>
                            {pinyinMode === 'full' && (
                              <span className="font-mono text-[11px] text-lantern-300">
                                {tok.pinyin}
                              </span>
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>

                  {/* Available Bank */}
                  <div className="flex flex-wrap gap-2">
                    {availableSyntaxTokens.map((tok) => (
                      <button
                        key={`c-bank-${tok.id}`}
                        type="button"
                        onClick={() => {
                          setSyntaxStatus('idle');
                          setPlacedTokenIds((prev) => [...prev, tok.id]);
                        }}
                        className="flex flex-col items-center rounded-xl border border-paper-200/15 bg-ink-850 px-3.5 py-2 hover:border-lantern-400/60 hover:bg-ink-800"
                      >
                        <span className="font-hanzi text-xl font-bold text-paper-50">
                          {tok.hanzi}
                        </span>
                        {pinyinMode === 'full' && (
                          <span className="font-mono text-[11px] text-lantern-300">
                            {tok.pinyin}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={placedTokenIds.length !== currentSyntax.tokens.length}
                        onClick={handleCheckStep3Syntax}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-vermilion-500 px-5 py-2 text-xs font-semibold text-paper-50 shadow-vermilion hover:bg-vermilion-400 disabled:opacity-40"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Kiểm tra câu</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPlacedTokenIds([]);
                          setSyntaxStatus('idle');
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-paper-200/15 bg-ink-900 px-3 py-2 text-xs text-paper-300"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Làm lại</span>
                      </button>
                    </div>
                  </div>

                  {syntaxStatus === 'correct' && (
                    <div className="rounded-xl border border-jade-400/45 bg-jade-900/20 p-4 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-jade-300">
                          Chính xác! {currentSyntax.correctSentenceZh} ({currentSyntax.correctSentencePinyin})
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            speakSample(currentSyntax.correctSentenceZh, `s3-ok-${currentSyntax.id}`, 0.9)
                          }
                          className="inline-flex items-center gap-1 text-jade-300 hover:underline"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                          <span>Nghe</span>
                        </button>
                      </div>
                      <p className="mt-1.5 text-paper-200">{currentSyntax.explanationVi}</p>
                    </div>
                  )}

                  {syntaxStatus === 'error' && (
                    <div className="rounded-xl border border-vermilion-400/50 bg-vermilion-900/20 p-3.5 text-xs text-paper-200">
                      <strong className="text-vermilion-400">Gợi ý: </strong>
                      {currentSyntax.contrastiveErrorTip}
                    </div>
                  )}
                </div>
              )}

              {/* Part B: Interactive Tone/Sandhi Listening Check (especially for A0 lessons) */}
              {lessonQuizList.length > 0 && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-lantern-300">
                    <Ear className="h-4 w-4" />
                    <span>Kiểm tra nghe thanh điệu &amp; biến điệu ({lessonQuizList.length} câu)</span>
                  </div>

                  {lessonQuizList.map((quiz, idx) => {
                    const picked = quizAnswers[quiz.id];
                    const isAnswered = Boolean(picked);
                    const isCorrect = picked === quiz.correctOptionId;
                    return (
                      <div key={quiz.id} className="surface-lacquer space-y-3.5 rounded-2xl p-5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="text-sm font-bold text-paper-50">
                            Câu {idx + 1}: {quiz.promptVi}
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                speakSample(quiz.audioTextZh, `s3-qz-${quiz.id}`, 0.86)
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg bg-vermilion-500 px-3.5 py-1.5 text-xs font-semibold text-paper-50 hover:bg-vermilion-400"
                            >
                              <Volume2 className="h-3.5 w-3.5" />
                              <span>Nghe mẫu</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => playToneContour(quiz.chaoContour, 640)}
                              className="inline-flex items-center gap-1 rounded-lg border border-lantern-400/40 bg-lantern-400/10 px-2.5 py-1.5 text-xs font-semibold text-lantern-300"
                            >
                              <Activity className="h-3.5 w-3.5" />
                              <span>F₀</span>
                            </button>
                          </div>
                        </div>

                        <div className="grid gap-2.5 sm:grid-cols-2">
                          {quiz.options.map((opt) => {
                            const isSelectedOpt = picked === opt.id;
                            const isTargetOpt = opt.id === quiz.correctOptionId;
                            let cls =
                              'border-paper-200/12 bg-ink-900/80 hover:border-lantern-400/50';
                            if (isAnswered) {
                              if (isTargetOpt) cls = 'border-jade-400 bg-jade-400/18';
                              else if (isSelectedOpt) cls = 'border-vermilion-400 bg-vermilion-500/18';
                              else cls = 'border-paper-200/10 bg-ink-900/45 opacity-45';
                            }
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                disabled={isAnswered}
                                onClick={() => handleAnswerStep3Quiz(quiz, opt.id)}
                                className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-all ${cls}`}
                              >
                                <div>
                                  <div className="font-mono text-base font-bold text-paper-50">
                                    {opt.pinyin}
                                  </div>
                                  <div className="text-[11px] text-paper-400">{opt.label}</div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="rounded bg-ink-950 px-2 py-0.5 font-mono text-xs text-lantern-300">
                                    {opt.toneDisplay}
                                  </span>
                                  {isAnswered && isTargetOpt && (
                                    <CheckCircle2 className="h-4 w-4 text-jade-400" />
                                  )}
                                  {isAnswered && isSelectedOpt && !isTargetOpt && (
                                    <XCircle className="h-4 w-4 text-vermilion-400" />
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>

                        {isAnswered && (
                          <div className="rounded-xl border border-paper-200/10 bg-ink-950/75 px-3.5 py-2.5 text-xs text-paper-200">
                            <span
                              className={`mr-2 font-semibold ${
                                isCorrect ? 'text-jade-300' : 'text-vermilion-400'
                              }`}
                            >
                              {isCorrect ? 'Đúng (+10 XP)!' : 'Chưa khớp:'}
                            </span>
                            <span className="mr-2 font-hanzi text-base font-bold text-lantern-300">
                              {quiz.hanzi}
                            </span>
                            <span>{quiz.explanationVi}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => handleSelectStep(2)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-paper-200/15 bg-ink-900 px-4 py-2.5 text-xs font-semibold text-paper-200"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Bước 2</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAdvanceStep(3)}
                  className="inline-flex items-center gap-2 rounded-xl bg-lantern-400 px-5 py-2.5 text-xs font-semibold text-ink-950 hover:bg-lantern-300"
                >
                  <span>Hoàn thành Bước 3 · Sang Thực chiến &amp; HSKK</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* ================================================================
           * STEP 4: THỰC CHIẾN (SCENE/MEDIA) + MINI-HSKK OUTPUT + COMPLETE
           * ================================================================ */}
          {activeStep === 4 && (
            <div className="space-y-6 animate-fade-in-up">
              <div className="rounded-2xl border border-lantern-400/25 bg-ink-900/80 p-5">
                <div className="font-mono text-[11px] uppercase tracking-wider text-jade-300">
                  Bước 4 · Thực Chiến &amp; Đầu Ra Nói HSKK
                </div>
                <h2 className="mt-1 font-display text-xl font-bold text-paper-50">
                  {activeLesson.step4Output.titleVi}
                </h2>
              </div>

              {/* Linked Scene OR Movie/Song Excerpt Preview */}
              {lessonScene && (
                <div className="cinema-frame relative overflow-hidden rounded-2xl">
                  <CinemaFrameOrnament
                    accent="gold"
                    labelLeft={`THỰC CẢNH · ${lessonScene.hskTag}`}
                    labelRight={lessonScene.titleZh}
                  />
                  <SceneBackdrop
                    theme={lessonScene.backdropTheme}
                    intensity="stage"
                    scrim
                    className="px-5 pb-6 pt-11 sm:px-6 sm:pt-12"
                  >
                    <div className="flex flex-wrap items-end justify-between gap-3">
                      <div>
                        <div className="text-xs font-semibold text-lantern-300">
                          Hội thoại ứng dụng trong bài
                        </div>
                        <h3 className="mt-0.5 font-display text-xl font-bold text-paper-50">
                          {lessonScene.titleVi} ({lessonScene.titleZh})
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate('cinema', {
                            cinemaMode: 'scenes',
                            sceneId: lessonScene.id,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-lantern-400/50 bg-ink-950/80 px-3.5 py-2 text-xs font-semibold text-lantern-300 hover:bg-ink-900"
                      >
                        <Film className="h-3.5 w-3.5" />
                        <span>Mở toàn bộ cảnh thoại</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mt-4 space-y-2.5">
                      {lessonScene.turns.slice(0, 3).map((turn) => (
                        <div
                          key={turn.id}
                          className="flex items-start justify-between gap-3 rounded-xl border border-paper-200/12 bg-ink-950/85 p-3.5 backdrop-blur-md"
                        >
                          <div className="min-w-0">
                            <span className="text-[11px] font-semibold text-lantern-300">
                              {turn.speaker}
                            </span>
                            <div className="mt-0.5 font-hanzi text-lg font-bold text-paper-50">
                              {turn.hanzi}
                            </div>
                            <FadingPinyin
                              pinyin={turn.pinyin}
                              mode={pinyinMode}
                              revealed={Boolean(peekedIds[turn.id])}
                              onToggleReveal={() => togglePeek(turn.id)}
                              className="mt-0.5"
                            />
                            <div className="mt-1 text-xs text-paper-300">“{turn.vietnamese}”</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => speakSample(turn.hanzi, `s4-sc-${turn.id}`, 0.9)}
                            className="shrink-0 rounded-lg bg-vermilion-500 p-2 text-paper-50 hover:bg-vermilion-400"
                            title="Nghe lời thoại"
                          >
                            <Volume2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </SceneBackdrop>
                </div>
              )}

              {lessonMedia && (
                <div className="cinema-frame relative overflow-hidden rounded-2xl">
                  <CinemaFrameOrnament
                    accent={lessonMedia.type === 'song' ? 'jade' : 'gold'}
                    labelLeft={
                      lessonMedia.type === 'song'
                        ? `NHẠC HOA · ${lessonMedia.level}`
                        : `PHIM KINH ĐIỂN · ${lessonMedia.level}`
                    }
                    labelRight={lessonMedia.titleZh}
                  />
                  <SceneBackdrop
                    theme={lessonMedia.backdropTheme}
                    intensity="stage"
                    scrim
                    className="px-5 pb-6 pt-11 sm:px-6 sm:pt-12"
                  >
                    <div className="flex flex-wrap items-end justify-between gap-3">
                      <div>
                        <div className="text-xs font-semibold text-jade-300">
                          {lessonMedia.creatorOrYear}
                        </div>
                        <h3 className="mt-0.5 font-display text-xl font-bold text-paper-50">
                          {lessonMedia.titleVi} ({lessonMedia.titleZh})
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate('cinema', {
                            cinemaMode: lessonMedia.type === 'song' ? 'songs' : 'movies',
                            mediaItemId: lessonMedia.id,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-lantern-400/50 bg-ink-950/80 px-3.5 py-2 text-xs font-semibold text-lantern-300 hover:bg-ink-900"
                      >
                        {lessonMedia.type === 'song' ? (
                          <Music className="h-3.5 w-3.5" />
                        ) : (
                          <Film className="h-3.5 w-3.5" />
                        )}
                        <span>Mở trích đoạn đầy đủ</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mt-4 space-y-2.5">
                      {lessonMedia.lines.slice(0, 2).map((line) => (
                        <div
                          key={line.id}
                          className="flex items-start justify-between gap-3 rounded-xl border border-paper-200/12 bg-ink-950/85 p-3.5 backdrop-blur-md"
                        >
                          <div className="min-w-0">
                            <div className="font-hanzi text-lg font-bold text-paper-50">
                              {line.hanzi}
                            </div>
                            <FadingPinyin
                              pinyin={line.pinyin}
                              mode={pinyinMode}
                              revealed={Boolean(peekedIds[line.id])}
                              onToggleReveal={() => togglePeek(line.id)}
                              className="mt-0.5"
                            />
                            <div className="mt-1 text-xs text-paper-300">“{line.vietnamese}”</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => speakSample(line.hanzi, `s4-md-${line.id}`, 0.9)}
                            className="shrink-0 rounded-lg bg-vermilion-500 p-2 text-paper-50 hover:bg-vermilion-400"
                            title="Nghe câu mẫu"
                          >
                            <Volume2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </SceneBackdrop>
                </div>
              )}

              {/* HSKK Mini Speaking Challenge */}
              {(() => {
                const hskk = activeLesson.step4Output.hskkPrompt;
                const hskkScoreId = `hskk-${activeLesson.id}`;
                return (
                  <div className="surface-lacquer space-y-4 rounded-2xl border border-vermilion-500/35 p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full border border-vermilion-400/50 bg-vermilion-500/15 px-3 py-1 font-mono text-[11px] font-semibold text-vermilion-400">
                          {HSKK_TASK_BADGE[hskk.taskType]}
                        </span>
                        <PronunciationScoreBadge
                          score={progressApi.progress.pronunciationScores[hskkScoreId]}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => speakSample(hskk.promptZh, `hskk-q-${activeLesson.id}`, 0.88)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-lantern-400/45 bg-lantern-400/12 px-3 py-1.5 text-xs font-semibold text-lantern-300 hover:bg-lantern-400/22"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>Nghe đề bài</span>
                      </button>
                    </div>

                    <p className="text-xs leading-relaxed text-paper-300">{hskk.instructionVi}</p>

                    <div className="rounded-xl border border-paper-200/10 bg-ink-950/75 p-4">
                      <div className="font-hanzi text-xl font-bold text-paper-50">
                        {hskk.promptZh}
                      </div>
                      <FadingPinyin
                        pinyin={hskk.promptPinyin}
                        mode={pinyinMode}
                        revealed={Boolean(peekedIds[`hskk-p-${activeLesson.id}`])}
                        onToggleReveal={() => togglePeek(`hskk-p-${activeLesson.id}`)}
                        className="mt-1"
                      />
                      <div className="mt-1 text-xs text-paper-400">{hskk.promptVi}</div>
                    </div>

                    {/* Collapsible Sample Answer */}
                    <div>
                      <button
                        type="button"
                        onClick={() => setShowHskkSample((v) => !v)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-jade-300 hover:underline"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        <span>Xem câu trả lời mẫu</span>
                        {showHskkSample ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>

                      {showHskkSample && (
                        <div className="mt-2.5 flex items-start justify-between gap-3 rounded-xl border border-jade-400/25 bg-jade-900/20 p-3.5">
                          <div>
                            <div className="font-hanzi text-lg font-bold text-paper-50">
                              {hskk.sampleAnswerZh}
                            </div>
                            <FadingPinyin
                              pinyin={hskk.sampleAnswerPinyin}
                              mode={pinyinMode}
                              revealed={Boolean(peekedIds[`hskk-a-${activeLesson.id}`])}
                              onToggleReveal={() => togglePeek(`hskk-a-${activeLesson.id}`)}
                              className="mt-0.5"
                            />
                            <div className="mt-1 text-xs text-paper-200">{hskk.sampleAnswerVi}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              speakSample(hskk.sampleAnswerZh, `hskk-a-${activeLesson.id}`, 0.88)
                            }
                            className="shrink-0 rounded-lg bg-jade-500 px-3 py-1.5 text-xs font-semibold text-paper-50 hover:bg-jade-400"
                          >
                            Nghe mẫu
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Embedded Real Mic Recorder for HSKK Output */}
                    <PronunciationRecorder
                      target={{
                        id: hskkScoreId,
                        hanzi: hskk.sampleAnswerZh,
                        pinyin: hskk.sampleAnswerPinyin,
                        toneNumbers: hskk.toneNumbers,
                        vietnamese: hskk.sampleAnswerVi,
                      }}
                      progressApi={progressApi}
                    />
                  </div>
                );
              })()}

              {/* Lesson Complete CTA or Jade Confirmation Banner */}
              {completionNotice ? (
                <div className="flex flex-col gap-4 rounded-2xl border border-jade-400/55 bg-gradient-to-r from-jade-900/40 via-ink-850 to-lantern-900/25 p-6 sm:flex-row sm:items-center sm:justify-between animate-fade-in-up">
                  <div className="flex items-center gap-4">
                    <VermilionSeal chars="通关" size="sm" rotate={-4} />
                    <div>
                      <div className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-jade-300">
                        <Award className="h-4 w-4" />
                        <span>
                          Hoàn thành Bài {completionNotice.lessonCode}
                          {completionNotice.xpAwarded > 0
                            ? ` (+${completionNotice.xpAwarded} XP)`
                            : ''}
                        </span>
                      </div>
                      <h3 className="mt-0.5 font-display text-lg font-bold text-paper-50">
                        Đã hoàn thành Bài {completionNotice.lessonCode} &amp; tự động nạp{' '}
                        {completionNotice.newlySeededCount > 0
                          ? completionNotice.newlySeededCount
                          : completionNotice.totalVocabCount}{' '}
                        từ mới vào hàng đợi Flashcard SRS!
                      </h3>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate('lab', { workshopTab: 'srs', lessonId: activeLesson.id })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-lantern-400/55 bg-lantern-400/15 px-4 py-2.5 text-xs font-semibold text-lantern-300 hover:bg-lantern-400/25"
                    >
                      <Layers className="h-3.5 w-3.5" />
                      <span>Ôn Flashcard ngay</span>
                    </button>

                    {nextLessonAfterActive && (
                      <button
                        type="button"
                        onClick={() => openLesson(nextLessonAfterActive.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-vermilion-500 px-4 py-2.5 text-xs font-semibold text-paper-50 shadow-vermilion hover:bg-vermilion-400"
                      >
                        <span>Bài tiếp theo ({nextLessonAfterActive.code})</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => handleSelectStep(3)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-paper-200/15 bg-ink-900 px-4 py-2.5 text-xs font-semibold text-paper-200"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>Bước 3</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleFinishLesson}
                    className="inline-flex items-center gap-2 rounded-xl bg-jade-500 px-6 py-3 text-sm font-semibold text-paper-50 shadow-jade transition-all hover:bg-jade-400 active:scale-[0.98]"
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>
                      {completedLessonSet.has(activeLesson.id)
                        ? `Cập nhật hoàn thành Bài ${activeLesson.code}`
                        : `Hoàn thành Bài học (+120 XP & Nạp ${activeLesson.step2Core.vocabIds.length} thẻ SRS)`}
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <InkWashDivider
        labelZh="循序渐进"
        labelVi="Từng bước vững chắc · Nghe nói đọc hiểu tự nhiên"
        className="mt-12"
      />
    </section>
  );
};

export default GuidedCourseStudio;
