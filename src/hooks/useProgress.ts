import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LearnerProgress, PinyinDisplayMode, SrsCardState, SrsRating } from '../types/learning';
import { getProgressStorageKey, GUEST_PROGRESS_STORAGE_KEY } from '../utils/authStorage';

export const PROGRESS_STORAGE_KEY = GUEST_PROGRESS_STORAGE_KEY;

const DAY_MS = 24 * 60 * 60 * 1000;

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createInitialProgress(): LearnerProgress {
  return {
    completedScenes: [],
    masteredPhonemes: [],
    masteredPhrases: [],
    completedMediaIds: [],
    completedLessons: [],
    lessonStepProgress: {},
    pinyinMode: 'full',
    pronunciationScores: {},
    srsCards: {},
    completedSyntaxIds: [],
    toneQuizBestScore: 0,
    xp: 0,
    streakDays: 1,
    lastActiveDate: getTodayIsoDate(),
  };
}

export function createDemoProgress(): LearnerProgress {
  const now = Date.now();
  return {
    completedScenes: ['scene-beijing-hutong', 'scene-chengdu-teahouse'],
    masteredPhonemes: [
      'ph-b',
      'ph-p',
      'ph-zh',
      'ph-ch',
      'ph-sh',
      'ph-r',
      'ph-j',
      'ph-q',
      'ph-x',
      'ph-u-umlaut',
    ],
    masteredPhrases: ['phr-gr-1', 'phr-gr-2', 'phr-gr-3', 'phr-gr-4', 'phr-po-1'],
    completedMediaIds: ['media-movie-huayang', 'media-song-yueliang'],
    completedLessons: ['lesson-0-1', 'lesson-0-2'],
    lessonStepProgress: {
      'lesson-0-1': [1, 2, 3, 4],
      'lesson-0-2': [1, 2, 3, 4],
      'lesson-0-3': [1, 2],
    },
    pinyinMode: 'full',
    pronunciationScores: {
      'voc-nin': 91,
      'voc-cha': 86,
      'phr-gr-1': 94,
      'phr-gr-2': 82,
    },
    srsCards: {
      'voc-nin': {
        cardId: 'voc-nin',
        ease: 2.6,
        interval: 4,
        repetitions: 2,
        nextReview: now + 4 * DAY_MS,
        lastRating: 'good',
      },
      'voc-lvyou': {
        cardId: 'voc-lvyou',
        ease: 2.75,
        interval: 7,
        repetitions: 3,
        nextReview: now + 7 * DAY_MS,
        lastRating: 'easy',
      },
      'voc-cha': {
        cardId: 'voc-cha',
        ease: 2.65,
        interval: 5,
        repetitions: 2,
        nextReview: now + 5 * DAY_MS,
        lastRating: 'good',
      },
      'voc-xiguan': {
        cardId: 'voc-xiguan',
        ease: 2.3,
        interval: 1,
        repetitions: 1,
        nextReview: now - 1000,
        lastRating: 'again',
      },
      'voc-saoma': {
        cardId: 'voc-saoma',
        ease: 2.5,
        interval: 1,
        repetitions: 1,
        nextReview: now + 2 * DAY_MS,
        lastRating: 'good',
      },
    },
    completedSyntaxIds: ['syn-ex-1', 'syn-ex-2', 'syn-ex-3', 'syn-ex-4'],
    toneQuizBestScore: 85,
    xp: 480,
    streakDays: 5,
    lastActiveDate: getTodayIsoDate(),
  };
}

function sanitizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(new Set(value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)));
}

function sanitizeNumberMap(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (typeof v === 'number' && Number.isFinite(v)) {
      out[k] = Math.max(0, Math.min(100, Math.round(v)));
    }
  }
  return out;
}

function sanitizeLessonStepProgress(value: unknown): Record<string, number[]> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: Record<string, number[]> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (!Array.isArray(v)) continue;
    const validSteps = Array.from(
      new Set(
        v.filter(
          (step): step is number =>
            typeof step === 'number' && Number.isInteger(step) && step >= 1 && step <= 4,
        ),
      ),
    ).sort((a, b) => a - b);
    if (validSteps.length > 0) {
      out[k] = validSteps;
    }
  }
  return out;
}

function sanitizePinyinMode(value: unknown): PinyinDisplayMode {
  if (value === 'full' || value === 'hover' || value === 'hidden') return value;
  return 'full';
}

function sanitizeSrsCards(value: unknown): Record<string, SrsCardState> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: Record<string, SrsCardState> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (!v || typeof v !== 'object') continue;
    const c = v as Partial<SrsCardState>;
    if (typeof c.ease === 'number' && typeof c.interval === 'number' && typeof c.nextReview === 'number') {
      out[k] = {
        cardId: typeof c.cardId === 'string' ? c.cardId : k,
        ease: Math.max(1.3, Math.min(3.5, c.ease)),
        interval: Math.max(0, Math.round(c.interval)),
        repetitions: typeof c.repetitions === 'number' ? Math.max(0, Math.round(c.repetitions)) : 0,
        nextReview: c.nextReview,
        lastRating: c.lastRating === 'again' || c.lastRating === 'good' || c.lastRating === 'easy' ? c.lastRating : undefined,
      };
    }
  }
  return out;
}

/**
 * Strictly validates and migrates any stored or imported LearnerProgress payload.
 */
export function sanitizeProgress(raw: unknown): LearnerProgress {
  const base = createInitialProgress();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return base;
  }
  const parsed = raw as Partial<LearnerProgress>;
  const today = getTodayIsoDate();

  let streakDays = typeof parsed.streakDays === 'number' && Number.isFinite(parsed.streakDays)
    ? Math.max(1, Math.round(parsed.streakDays))
    : 1;

  if (typeof parsed.lastActiveDate === 'string' && parsed.lastActiveDate && parsed.lastActiveDate !== today) {
    const prevTime = new Date(parsed.lastActiveDate).getTime();
    const todayTime = new Date(today).getTime();
    if (Number.isFinite(prevTime) && Number.isFinite(todayTime)) {
      const diffDays = Math.round((todayTime - prevTime) / DAY_MS);
      if (diffDays === 1) {
        streakDays += 1;
      } else if (diffDays > 1) {
        streakDays = 1;
      }
    }
  }

  return {
    completedScenes: sanitizeStringArray(parsed.completedScenes),
    masteredPhonemes: sanitizeStringArray(parsed.masteredPhonemes),
    masteredPhrases: sanitizeStringArray(parsed.masteredPhrases),
    completedMediaIds: sanitizeStringArray(parsed.completedMediaIds),
    completedLessons: sanitizeStringArray(parsed.completedLessons),
    lessonStepProgress: sanitizeLessonStepProgress(parsed.lessonStepProgress),
    pinyinMode: sanitizePinyinMode(parsed.pinyinMode),
    pronunciationScores: sanitizeNumberMap(parsed.pronunciationScores),
    srsCards: sanitizeSrsCards(parsed.srsCards),
    completedSyntaxIds: sanitizeStringArray(parsed.completedSyntaxIds),
    toneQuizBestScore:
      typeof parsed.toneQuizBestScore === 'number' && Number.isFinite(parsed.toneQuizBestScore)
        ? Math.max(0, Math.min(100, Math.round(parsed.toneQuizBestScore)))
        : 0,
    xp:
      typeof parsed.xp === 'number' && Number.isFinite(parsed.xp)
        ? Math.max(0, Math.round(parsed.xp))
        : 0,
    streakDays,
    lastActiveDate: today,
  };
}

function loadStoredProgress(storageKey: string): LearnerProgress {
  if (typeof window === 'undefined') return createInitialProgress();
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return createInitialProgress();
    return sanitizeProgress(JSON.parse(raw));
  } catch {
    return createInitialProgress();
  }
}

/**
 * Pure SM-2-lite scheduler for spaced repetition vocabulary flashcards.
 */
export function computeNextSrsState(
  cardId: string,
  prev: SrsCardState | undefined,
  rating: SrsRating,
  nowMs = Date.now(),
): SrsCardState {
  const ease = prev?.ease ?? 2.5;
  const interval = prev?.interval ?? 0;
  const repetitions = prev?.repetitions ?? 0;

  if (rating === 'again') {
    return {
      cardId,
      ease: Math.max(1.3, Number((ease - 0.2).toFixed(2))),
      interval: 0,
      repetitions: 0,
      nextReview: nowMs + 10 * 60 * 1000,
      lastRating: 'again',
    };
  }

  if (rating === 'good') {
    const nextReps = repetitions + 1;
    const nextInterval =
      nextReps === 1 ? 1 : nextReps === 2 ? 4 : Math.max(1, Math.round(interval * ease));
    return {
      cardId,
      ease,
      interval: nextInterval,
      repetitions: nextReps,
      nextReview: nowMs + nextInterval * DAY_MS,
      lastRating: 'good',
    };
  }

  // rating === 'easy'
  const nextEase = Math.min(3.0, Number((ease + 0.15).toFixed(2)));
  const nextReps = repetitions + 1;
  const nextInterval =
    nextReps === 1 ? 4 : nextReps === 2 ? 7 : Math.max(4, Math.round(interval * nextEase * 1.25));
  return {
    cardId,
    ease: nextEase,
    interval: nextInterval,
    repetitions: nextReps,
    nextReview: nowMs + nextInterval * DAY_MS,
    lastRating: 'easy',
  };
}

export interface UseProgressReturn {
  progress: LearnerProgress;
  levelInfo: {
    level: number;
    titleVi: string;
    titleZh: string;
    currentLevelXp: number;
    nextLevelXp: number;
    percent: number;
  };
  markSceneComplete: (sceneId: string) => void;
  toggleMasteredPhoneme: (phonemeId: string) => void;
  toggleMasteredPhrase: (phraseId: string) => void;
  markMediaComplete: (mediaId: string) => void;
  setPinyinMode: (mode: PinyinDisplayMode) => void;
  markLessonStepComplete: (lessonId: string, step: 1 | 2 | 3 | 4) => void;
  completeLesson: (
    lessonId: string,
    unlockedVocabIds: string[],
  ) => { isFirstCompletion: boolean; newlySeededCount: number; xpAwarded: number };
  recordPronunciationScore: (itemId: string, score: number) => { isNewBest: boolean; xpAwarded: number };
  rateSrsCard: (cardId: string, rating: SrsRating) => SrsCardState;
  markSyntaxComplete: (exerciseId: string) => void;
  recordToneQuizScore: (scorePercent: number) => void;
  awardXp: (amount: number) => void;
  isCardDue: (cardId: string) => boolean;
  getDueCardCount: (allCardIds: string[]) => number;
  importProgress: (next: LearnerProgress) => void;
  loadDemoProgress: () => void;
  resetProgress: () => void;
}

const RANK_LADDER = [
  { minXp: 0, level: 1, titleVi: 'Nhập Môn Thanh Điệu', titleZh: '初探声韵' },
  { minXp: 150, level: 2, titleVi: 'Học Đồ Hồ Đồng', titleZh: '胡同问路' },
  { minXp: 350, level: 3, titleVi: 'Trà Quán Đối Thoại', titleZh: '茶馆清谈' },
  { minXp: 650, level: 4, titleVi: 'Hành Giả Cao Tốc', titleZh: '行者通途' },
  { minXp: 1000, level: 5, titleVi: 'Hán Ngữ Điện Ảnh Gia', titleZh: '语影通达' },
];

interface ScopedProgressState {
  key: string;
  data: LearnerProgress;
}

export function useProgress(userId?: string | null): UseProgressReturn {
  const storageKey = getProgressStorageKey(userId);
  const storageKeyRef = useRef<string>(storageKey);
  storageKeyRef.current = storageKey;

  const [scoped, setScoped] = useState<ScopedProgressState>(() => ({
    key: storageKey,
    data: loadStoredProgress(storageKey),
  }));

  // On user switch, immediately show the target user's stored progress (zero stale flash, zero cross-user write)
  const progress = scoped.key === storageKey ? scoped.data : loadStoredProgress(storageKey);

  const progressRef = useRef<LearnerProgress>(progress);
  progressRef.current = progress;

  // Sync React state whenever active storageKey changes (login / logout / switch user)
  useEffect(() => {
    setScoped((prev) => {
      if (prev.key === storageKey) return prev;
      const loaded = loadStoredProgress(storageKey);
      progressRef.current = loaded;
      return { key: storageKey, data: loaded };
    });
  }, [storageKey]);

  // Persist strictly to scoped.key ONLY when scoped.key matches active storageKey
  useEffect(() => {
    if (scoped.key !== storageKey) return;
    try {
      window.localStorage.setItem(scoped.key, JSON.stringify(scoped.data));
    } catch {
      // Ignore storage quota issues in restricted browsers
    }
  }, [scoped, storageKey]);

  const updateCurrentProgress = useCallback(
    (updater: (prev: LearnerProgress) => LearnerProgress) => {
      const activeKey = storageKeyRef.current;
      setScoped((prev) => {
        const baseData = prev.key === activeKey ? prev.data : loadStoredProgress(activeKey);
        const nextData = updater(baseData);
        progressRef.current = nextData;
        return { key: activeKey, data: nextData };
      });
    },
    [],
  );

  const markSceneComplete = useCallback(
    (sceneId: string) => {
      updateCurrentProgress((prev) => {
        if (prev.completedScenes.includes(sceneId)) return prev;
        return {
          ...prev,
          completedScenes: [...prev.completedScenes, sceneId],
          xp: prev.xp + 90,
          lastActiveDate: getTodayIsoDate(),
        };
      });
    },
    [updateCurrentProgress],
  );

  const toggleMasteredPhoneme = useCallback(
    (phonemeId: string) => {
      updateCurrentProgress((prev) => {
        const exists = prev.masteredPhonemes.includes(phonemeId);
        return {
          ...prev,
          masteredPhonemes: exists
            ? prev.masteredPhonemes.filter((id) => id !== phonemeId)
            : [...prev.masteredPhonemes, phonemeId],
          xp: exists ? Math.max(0, prev.xp - 15) : prev.xp + 20,
          lastActiveDate: getTodayIsoDate(),
        };
      });
    },
    [updateCurrentProgress],
  );

  const toggleMasteredPhrase = useCallback(
    (phraseId: string) => {
      updateCurrentProgress((prev) => {
        const exists = prev.masteredPhrases.includes(phraseId);
        return {
          ...prev,
          masteredPhrases: exists
            ? prev.masteredPhrases.filter((id) => id !== phraseId)
            : [...prev.masteredPhrases, phraseId],
          xp: exists ? Math.max(0, prev.xp - 10) : prev.xp + 15,
          lastActiveDate: getTodayIsoDate(),
        };
      });
    },
    [updateCurrentProgress],
  );

  const markMediaComplete = useCallback(
    (mediaId: string) => {
      updateCurrentProgress((prev) => {
        if (prev.completedMediaIds.includes(mediaId)) return prev;
        return {
          ...prev,
          completedMediaIds: [...prev.completedMediaIds, mediaId],
          xp: prev.xp + 75,
          lastActiveDate: getTodayIsoDate(),
        };
      });
    },
    [updateCurrentProgress],
  );

  const setPinyinMode = useCallback(
    (mode: PinyinDisplayMode) => {
      updateCurrentProgress((prev) => {
        if (prev.pinyinMode === mode) return prev;
        return {
          ...prev,
          pinyinMode: mode,
        };
      });
    },
    [updateCurrentProgress],
  );

  const markLessonStepComplete = useCallback(
    (lessonId: string, step: 1 | 2 | 3 | 4) => {
      if (!lessonId) return;
      updateCurrentProgress((prev) => {
        const existing = prev.lessonStepProgress[lessonId] ?? [];
        if (existing.includes(step)) return prev;
        const nextSteps = [...existing, step].sort((a, b) => a - b);
        return {
          ...prev,
          lessonStepProgress: {
            ...prev.lessonStepProgress,
            [lessonId]: nextSteps,
          },
          xp: prev.xp + 15,
          lastActiveDate: getTodayIsoDate(),
        };
      });
    },
    [updateCurrentProgress],
  );

  const completeLesson = useCallback(
    (
      lessonId: string,
      unlockedVocabIds: string[],
    ): { isFirstCompletion: boolean; newlySeededCount: number; xpAwarded: number } => {
      if (!lessonId) {
        return { isFirstCompletion: false, newlySeededCount: 0, xpAwarded: 0 };
      }

      const now = Date.now();
      const snapshot = progressRef.current;
      const isFirstCompletion = !snapshot.completedLessons.includes(lessonId);
      const xpAwarded = isFirstCompletion ? 120 : 0;

      const nextSrsCards: Record<string, SrsCardState> = { ...snapshot.srsCards };
      let newlySeededCount = 0;
      for (const vocabId of unlockedVocabIds) {
        if (vocabId && !nextSrsCards[vocabId]) {
          nextSrsCards[vocabId] = {
            cardId: vocabId,
            ease: 2.5,
            interval: 0,
            repetitions: 0,
            nextReview: now,
          };
          newlySeededCount += 1;
        }
      }

      const nextCompletedLessons = isFirstCompletion
        ? [...snapshot.completedLessons, lessonId]
        : snapshot.completedLessons;

      progressRef.current = {
        ...snapshot,
        completedLessons: nextCompletedLessons,
        lessonStepProgress: {
          ...snapshot.lessonStepProgress,
          [lessonId]: [1, 2, 3, 4],
        },
        srsCards: nextSrsCards,
        xp: snapshot.xp + xpAwarded,
        lastActiveDate: getTodayIsoDate(),
      };

      updateCurrentProgress((prev) => {
        const mergedSrs: Record<string, SrsCardState> = { ...prev.srsCards };
        for (const vocabId of unlockedVocabIds) {
          if (vocabId && !mergedSrs[vocabId]) {
            mergedSrs[vocabId] = {
              cardId: vocabId,
              ease: 2.5,
              interval: 0,
              repetitions: 0,
              nextReview: now,
            };
          }
        }
        const alreadyDone = prev.completedLessons.includes(lessonId);
        return {
          ...prev,
          completedLessons: alreadyDone ? prev.completedLessons : [...prev.completedLessons, lessonId],
          lessonStepProgress: {
            ...prev.lessonStepProgress,
            [lessonId]: [1, 2, 3, 4],
          },
          srsCards: mergedSrs,
          xp: prev.xp + (alreadyDone ? 0 : 120),
          lastActiveDate: getTodayIsoDate(),
        };
      });

      return { isFirstCompletion, newlySeededCount, xpAwarded };
    },
    [updateCurrentProgress],
  );

  const recordPronunciationScore = useCallback(
    (itemId: string, score: number): { isNewBest: boolean; xpAwarded: number } => {
      const cleanScore = Math.max(0, Math.min(100, Math.round(score)));
      if (!itemId || cleanScore <= 0) {
        return { isNewBest: false, xpAwarded: 0 };
      }

      const prevBest = progressRef.current.pronunciationScores[itemId] ?? 0;
      const isNewBest = cleanScore > prevBest;
      const nextBest = Math.max(prevBest, cleanScore);

      let xpAwarded = 0;
      if (cleanScore >= 85) {
        xpAwarded = isNewBest ? 25 : 8;
      } else if (cleanScore >= 70) {
        xpAwarded = isNewBest ? 15 : 5;
      } else if (cleanScore >= 50) {
        xpAwarded = isNewBest ? 8 : 2;
      }

      progressRef.current = {
        ...progressRef.current,
        pronunciationScores: {
          ...progressRef.current.pronunciationScores,
          [itemId]: nextBest,
        },
        xp: progressRef.current.xp + xpAwarded,
      };

      updateCurrentProgress((prev) => ({
        ...prev,
        pronunciationScores: {
          ...prev.pronunciationScores,
          [itemId]: Math.max(prev.pronunciationScores[itemId] ?? 0, cleanScore),
        },
        xp: prev.xp + xpAwarded,
        lastActiveDate: getTodayIsoDate(),
      }));

      return { isNewBest, xpAwarded };
    },
    [updateCurrentProgress],
  );

  const rateSrsCard = useCallback(
    (cardId: string, rating: SrsRating): SrsCardState => {
      const prevCard = progressRef.current.srsCards[cardId];
      const nextState = computeNextSrsState(cardId, prevCard, rating);
      const xpGain = rating === 'easy' ? 18 : rating === 'good' ? 12 : 4;

      progressRef.current = {
        ...progressRef.current,
        srsCards: {
          ...progressRef.current.srsCards,
          [cardId]: nextState,
        },
      };

      updateCurrentProgress((prev) => ({
        ...prev,
        srsCards: {
          ...prev.srsCards,
          [cardId]: nextState,
        },
        xp: prev.xp + xpGain,
        lastActiveDate: getTodayIsoDate(),
      }));

      return nextState;
    },
    [updateCurrentProgress],
  );

  const markSyntaxComplete = useCallback(
    (exerciseId: string) => {
      updateCurrentProgress((prev) => {
        if (prev.completedSyntaxIds.includes(exerciseId)) return prev;
        return {
          ...prev,
          completedSyntaxIds: [...prev.completedSyntaxIds, exerciseId],
          xp: prev.xp + 35,
          lastActiveDate: getTodayIsoDate(),
        };
      });
    },
    [updateCurrentProgress],
  );

  const recordToneQuizScore = useCallback(
    (scorePercent: number) => {
      const cleanScore = Math.max(0, Math.min(100, Math.round(scorePercent)));
      updateCurrentProgress((prev) => {
        const improved = cleanScore > prev.toneQuizBestScore;
        return {
          ...prev,
          toneQuizBestScore: Math.max(prev.toneQuizBestScore, cleanScore),
          xp: prev.xp + (improved ? 50 : 20),
          lastActiveDate: getTodayIsoDate(),
        };
      });
    },
    [updateCurrentProgress],
  );

  const awardXp = useCallback(
    (amount: number) => {
      if (amount <= 0) return;
      updateCurrentProgress((prev) => ({
        ...prev,
        xp: prev.xp + amount,
        lastActiveDate: getTodayIsoDate(),
      }));
    },
    [updateCurrentProgress],
  );

  const isCardDue = useCallback(
    (cardId: string) => {
      const state = progress.srsCards[cardId];
      if (!state) return true;
      return Date.now() >= state.nextReview;
    },
    [progress.srsCards],
  );

  const getDueCardCount = useCallback(
    (allCardIds: string[]) => allCardIds.filter((id) => isCardDue(id)).length,
    [isCardDue],
  );

  const importProgress = useCallback(
    (next: LearnerProgress) => {
      const sanitized = sanitizeProgress(next);
      updateCurrentProgress(() => sanitized);
    },
    [updateCurrentProgress],
  );

  const loadDemoProgress = useCallback(() => {
    updateCurrentProgress(() => createDemoProgress());
  }, [updateCurrentProgress]);

  const resetProgress = useCallback(() => {
    updateCurrentProgress(() => createInitialProgress());
  }, [updateCurrentProgress]);

  const levelInfo = useMemo(() => {
    let idx = 0;
    for (let i = 0; i < RANK_LADDER.length; i += 1) {
      if (progress.xp >= RANK_LADDER[i].minXp) {
        idx = i;
      }
    }
    const current = RANK_LADDER[idx];
    const next = RANK_LADDER[idx + 1];
    if (!next) {
      return {
        level: current.level,
        titleVi: current.titleVi,
        titleZh: current.titleZh,
        currentLevelXp: progress.xp,
        nextLevelXp: current.minXp,
        percent: 100,
      };
    }
    const span = next.minXp - current.minXp;
    const earned = progress.xp - current.minXp;
    return {
      level: current.level,
      titleVi: current.titleVi,
      titleZh: current.titleZh,
      currentLevelXp: progress.xp,
      nextLevelXp: next.minXp,
      percent: Math.min(100, Math.max(0, Math.round((earned / span) * 100))),
    };
  }, [progress.xp]);

  return {
    progress,
    levelInfo,
    markSceneComplete,
    toggleMasteredPhoneme,
    toggleMasteredPhrase,
    markMediaComplete,
    setPinyinMode,
    markLessonStepComplete,
    completeLesson,
    recordPronunciationScore,
    rateSrsCard,
    markSyntaxComplete,
    recordToneQuizScore,
    awardXp,
    isCardDue,
    getDueCardCount,
    importProgress,
    loadDemoProgress,
    resetProgress,
  };
}
