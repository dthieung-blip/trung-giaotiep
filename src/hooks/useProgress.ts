import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LearnerProgress, SrsCardState, SrsRating } from '../types/learning';

export const PROGRESS_STORAGE_KEY = 'yuying_academy_progress_v1';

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

function loadStoredProgress(): LearnerProgress {
  if (typeof window === 'undefined') return createInitialProgress();
  try {
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return createInitialProgress();
    const parsed = JSON.parse(raw) as Partial<LearnerProgress>;
    const base = createInitialProgress();

    // Update streak if returning on a new day
    const today = getTodayIsoDate();
    let streakDays = typeof parsed.streakDays === 'number' ? Math.max(1, parsed.streakDays) : 1;
    if (parsed.lastActiveDate && parsed.lastActiveDate !== today) {
      const prevTime = new Date(parsed.lastActiveDate).getTime();
      const todayTime = new Date(today).getTime();
      const diffDays = Math.round((todayTime - prevTime) / DAY_MS);
      if (diffDays === 1) {
        streakDays += 1;
      } else if (diffDays > 1) {
        streakDays = 1;
      }
    }

    return {
      completedScenes: Array.isArray(parsed.completedScenes) ? parsed.completedScenes : base.completedScenes,
      masteredPhonemes: Array.isArray(parsed.masteredPhonemes) ? parsed.masteredPhonemes : base.masteredPhonemes,
      masteredPhrases: Array.isArray(parsed.masteredPhrases) ? parsed.masteredPhrases : base.masteredPhrases,
      completedMediaIds: Array.isArray(parsed.completedMediaIds)
        ? parsed.completedMediaIds
        : base.completedMediaIds,
      pronunciationScores:
        parsed.pronunciationScores && typeof parsed.pronunciationScores === 'object'
          ? parsed.pronunciationScores
          : base.pronunciationScores,
      srsCards: parsed.srsCards && typeof parsed.srsCards === 'object' ? parsed.srsCards : base.srsCards,
      completedSyntaxIds: Array.isArray(parsed.completedSyntaxIds)
        ? parsed.completedSyntaxIds
        : base.completedSyntaxIds,
      toneQuizBestScore:
        typeof parsed.toneQuizBestScore === 'number' ? parsed.toneQuizBestScore : base.toneQuizBestScore,
      xp: typeof parsed.xp === 'number' ? parsed.xp : base.xp,
      streakDays,
      lastActiveDate: today,
    };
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
      nextReview: nowMs + 10 * 60 * 1000, // Re-queue in 10 minutes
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
  recordPronunciationScore: (itemId: string, score: number) => { isNewBest: boolean; xpAwarded: number };
  rateSrsCard: (cardId: string, rating: SrsRating) => SrsCardState;
  markSyntaxComplete: (exerciseId: string) => void;
  recordToneQuizScore: (scorePercent: number) => void;
  awardXp: (amount: number) => void;
  isCardDue: (cardId: string) => boolean;
  getDueCardCount: (allCardIds: string[]) => number;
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

export function useProgress(): UseProgressReturn {
  const [progress, setProgress] = useState<LearnerProgress>(() => loadStoredProgress());
  const progressRef = useRef<LearnerProgress>(progress);
  progressRef.current = progress;

  useEffect(() => {
    try {
      window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // Ignore storage quota issues in restricted browsers
    }
  }, [progress]);

  const markSceneComplete = useCallback((sceneId: string) => {
    setProgress((prev) => {
      if (prev.completedScenes.includes(sceneId)) return prev;
      return {
        ...prev,
        completedScenes: [...prev.completedScenes, sceneId],
        xp: prev.xp + 90,
        lastActiveDate: getTodayIsoDate(),
      };
    });
  }, []);

  const toggleMasteredPhoneme = useCallback((phonemeId: string) => {
    setProgress((prev) => {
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
  }, []);

  const toggleMasteredPhrase = useCallback((phraseId: string) => {
    setProgress((prev) => {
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
  }, []);

  const markMediaComplete = useCallback((mediaId: string) => {
    setProgress((prev) => {
      if (prev.completedMediaIds.includes(mediaId)) return prev;
      return {
        ...prev,
        completedMediaIds: [...prev.completedMediaIds, mediaId],
        xp: prev.xp + 75,
        lastActiveDate: getTodayIsoDate(),
      };
    });
  }, []);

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

      setProgress((prev) => ({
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
    [],
  );

  const rateSrsCard = useCallback((cardId: string, rating: SrsRating): SrsCardState => {
    const prevCard = progressRef.current.srsCards[cardId];
    const nextState = computeNextSrsState(cardId, prevCard, rating);
    const xpGain = rating === 'easy' ? 18 : rating === 'good' ? 12 : 4;

    // Keep ref in sync immediately so back-to-back ratings in the same tick see nextState
    progressRef.current = {
      ...progressRef.current,
      srsCards: {
        ...progressRef.current.srsCards,
        [cardId]: nextState,
      },
    };

    setProgress((prev) => ({
      ...prev,
      srsCards: {
        ...prev.srsCards,
        [cardId]: nextState,
      },
      xp: prev.xp + xpGain,
      lastActiveDate: getTodayIsoDate(),
    }));

    return nextState;
  }, []);

  const markSyntaxComplete = useCallback((exerciseId: string) => {
    setProgress((prev) => {
      if (prev.completedSyntaxIds.includes(exerciseId)) return prev;
      return {
        ...prev,
        completedSyntaxIds: [...prev.completedSyntaxIds, exerciseId],
        xp: prev.xp + 35,
        lastActiveDate: getTodayIsoDate(),
      };
    });
  }, []);

  const recordToneQuizScore = useCallback((scorePercent: number) => {
    const cleanScore = Math.max(0, Math.min(100, Math.round(scorePercent)));
    setProgress((prev) => {
      const improved = cleanScore > prev.toneQuizBestScore;
      return {
        ...prev,
        toneQuizBestScore: Math.max(prev.toneQuizBestScore, cleanScore),
        xp: prev.xp + (improved ? 50 : 20),
        lastActiveDate: getTodayIsoDate(),
      };
    });
  }, []);

  const awardXp = useCallback((amount: number) => {
    if (amount <= 0) return;
    setProgress((prev) => ({
      ...prev,
      xp: prev.xp + amount,
      lastActiveDate: getTodayIsoDate(),
    }));
  }, []);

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

  const loadDemoProgress = useCallback(() => {
    setProgress(createDemoProgress());
  }, []);

  const resetProgress = useCallback(() => {
    setProgress(createInitialProgress());
  }, []);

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
    recordPronunciationScore,
    rateSrsCard,
    markSyntaxComplete,
    recordToneQuizScore,
    awardXp,
    isCardDue,
    getDueCardCount,
    loadDemoProgress,
    resetProgress,
  };
}
