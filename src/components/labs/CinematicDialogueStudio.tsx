import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clapperboard,
  Eye,
  Film,
  HelpCircle,
  MapPin,
  MessageSquareQuote,
  Mic,
  MicOff,
  Music,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Users,
  Volume2,
  Wand2,
  XCircle,
} from 'lucide-react';
import type {
  AppSection,
  CinemaMediaItem,
  DialogueChoice,
  DialogueScene,
  DialogueTurn,
  MediaClozeOption,
  MediaLine,
  NavigationPayload,
  ToneNumber,
  WordGloss,
} from '../../types/learning';
import type { UseProgressReturn } from '../../hooks/useProgress';
import {
  isSpeechRecognitionSupported,
  playUiChime,
  speakMandarin,
  startSpeechRecognition,
  stopMandarinSpeech,
  type SpeechRecognitionHandle,
} from '../../utils/audioEngine';
import { DIALOGUE_SCENES } from '../../data/dialogues';
import { CINEMA_MEDIA_ITEMS } from '../../data/cinemaMedia';
import {
  CinemaFrameOrnament,
  InkWashDivider,
  SceneBackdrop,
  VermilionSeal,
} from '../CinemaArt';
import { PronunciationRecorder, PronunciationScoreBadge } from './PronunciationRecorder';

export type CinemaStudioMode = 'movies' | 'songs' | 'scenes';
export type CinemaLevelFilter = 'all' | 'A1' | 'A2' | 'B1';

export interface CinematicDialogueStudioProps {
  progressApi: UseProgressReturn;
  initialSceneId?: string;
  initialMode?: CinemaStudioMode;
  initialMediaId?: string;
  initialLevelFilter?: CinemaLevelFilter;
  onNavigate?: (section: AppSection, payload?: NavigationPayload) => void;
}

const TONE_TEXT_CLASS: Record<ToneNumber, string> = {
  1: 'text-tone-1',
  2: 'text-tone-2',
  3: 'text-tone-3',
  4: 'text-tone-4',
  5: 'text-tone-5',
};

const REGISTER_BADGE_STYLE: Record<DialogueChoice['register'], string> = {
  natural: 'border-jade-400/50 bg-jade-400/18 text-jade-300',
  formal: 'border-lantern-400/50 bg-lantern-400/18 text-lantern-300',
  casual: 'border-tone-4/50 bg-tone-4/18 text-tone-4',
  'awkward-calque': 'border-vermilion-400/60 bg-vermilion-500/20 text-vermilion-400',
};

function stripCjkPunctuation(input: string): string {
  return input
    .replace(/[\s，。！？、；：“”‘’（）().,!?;:\-—~·]/g, '')
    .trim();
}

function computeHanziSimilarity(
  targetZh: string,
  spokenZh: string,
): { percent: number; matchedChars: Set<string>; targetChars: string[] } {
  const cleanTarget = stripCjkPunctuation(targetZh);
  const cleanSpoken = stripCjkPunctuation(spokenZh);
  const targetChars = Array.from(cleanTarget);
  const spokenSet = new Set(Array.from(cleanSpoken));
  const matchedChars = new Set<string>();

  if (!targetChars.length) {
    return { percent: 0, matchedChars, targetChars };
  }

  let hits = 0;
  for (const ch of targetChars) {
    if (spokenSet.has(ch)) {
      hits += 1;
      matchedChars.add(ch);
    }
  }

  return {
    percent: Math.round((hits / targetChars.length) * 100),
    matchedChars,
    targetChars,
  };
}

/**
 * Deterministic Fisher-Yates shuffle keyed by string seed so cloze options
 * stay stable across renders until explicitly reset.
 */
function buildClozeOptions(line: MediaLine, seedOffset: number): MediaClozeOption[] {
  const seen = new Set<string>();
  const list: MediaClozeOption[] = [];
  const candidates: MediaClozeOption[] = [
    {
      hanzi: line.clozeWord.hanzi,
      pinyin: line.clozeWord.pinyin,
      meaningVi: line.clozeWord.meaningVi,
    },
    ...line.clozeWord.distractors,
  ];
  for (const opt of candidates) {
    if (!seen.has(opt.hanzi)) {
      seen.add(opt.hanzi);
      list.push(opt);
    }
  }

  let hash = seedOffset * 2654435761;
  for (let i = 0; i < line.id.length; i += 1) {
    hash = ((hash << 5) - hash + line.id.charCodeAt(i)) | 0;
  }

  const nextRand = () => {
    hash = (Math.imul(hash, 1664525) + 1013904223) | 0;
    return ((hash >>> 0) % 10000) / 10000;
  };

  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRand() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }

  return list;
}

function splitSentenceForCloze(
  sentence: string,
  target: string,
): { before: string; after: string; found: boolean } {
  if (!target) return { before: sentence, after: '', found: false };
  const idx = sentence.indexOf(target);
  if (idx === -1) return { before: sentence, after: '', found: false };
  return {
    before: sentence.slice(0, idx),
    after: sentence.slice(idx + target.length),
    found: true,
  };
}

export const CinematicDialogueStudio: React.FC<CinematicDialogueStudioProps> = ({
  progressApi,
  initialSceneId,
  initialMode,
  initialMediaId,
  initialLevelFilter = 'all',
  onNavigate,
}) => {
  const movieItems = useMemo(
    () => CINEMA_MEDIA_ITEMS.filter((item) => item.type === 'movie'),
    [],
  );
  const songItems = useMemo(
    () => CINEMA_MEDIA_ITEMS.filter((item) => item.type === 'song'),
    [],
  );

  const resolveInitialMode = (): CinemaStudioMode => {
    if (initialMode) return initialMode;
    if (initialMediaId) {
      const found = CINEMA_MEDIA_ITEMS.find((m) => m.id === initialMediaId);
      if (found) return found.type === 'song' ? 'songs' : 'movies';
    }
    if (initialSceneId) return 'scenes';
    return 'movies';
  };

  const [activeMode, setActiveMode] = useState<CinemaStudioMode>(resolveInitialMode);
  const [levelFilter, setLevelFilter] = useState<CinemaLevelFilter>(initialLevelFilter);

  /* ========================================================================
   * SHARED MEDIA PLAYBACK & AUDIO STATE
   * ====================================================================== */
  const [speakingTag, setSpeakingTag] = useState<string | null>(null);
  const [playbackRate, setPlaybackRate] = useState<0.75 | 1.0>(1.0);
  const [showPinyin, setShowPinyin] = useState(true);
  const [showVietnamese, setShowVietnamese] = useState(true);
  const [showGloss, setShowGloss] = useState(true);
  const [showToneColors, setShowToneColors] = useState(true);

  /* ========================================================================
   * MOVIES & SONGS STATE
   * ====================================================================== */
  const [activeMovieId, setActiveMovieId] = useState<string>(() => {
    if (initialMediaId && movieItems.some((m) => m.id === initialMediaId)) {
      return initialMediaId;
    }
    return movieItems[0]?.id ?? '';
  });
  const [activeSongId, setActiveSongId] = useState<string>(() => {
    if (initialMediaId && songItems.some((m) => m.id === initialMediaId)) {
      return initialMediaId;
    }
    return songItems[0]?.id ?? '';
  });
  const [mediaStageTab, setMediaStageTab] = useState<'study' | 'cloze'>('study');
  const [activeMediaLineId, setActiveMediaLineId] = useState<string | null>(null);
  const [isMediaAutoPlaying, setIsMediaAutoPlaying] = useState(false);
  const [expandedLineTips, setExpandedLineTips] = useState<Record<string, boolean>>({});
  const [activeMediaRecorderLineId, setActiveMediaRecorderLineId] = useState<string | null>(null);
  const [showSceneRecorder, setShowSceneRecorder] = useState(false);
  const [selectedMediaGloss, setSelectedMediaGloss] = useState<{
    lineId: string;
    gloss: WordGloss;
  } | null>(null);

  /* Cloze Challenge state keyed by line.id */
  const [clozeAnswers, setClozeAnswers] = useState<Record<string, string>>({});
  const [clozeAwarded, setClozeAwarded] = useState<Record<string, boolean>>({});
  const [clozeSeed, setClozeSeed] = useState(1);

  const mediaPlayGenRef = useRef(0);
  const mediaTimerRef = useRef<number | null>(null);

  /* ========================================================================
   * INTERACTIVE SCENES STATE (Streamlined V2)
   * ====================================================================== */
  const [activeSceneId, setActiveSceneId] = useState<string>(
    initialSceneId && DIALOGUE_SCENES.some((s) => s.id === initialSceneId)
      ? initialSceneId
      : DIALOGUE_SCENES[0]?.id ?? '',
  );
  const [activeTurnIndex, setActiveTurnIndex] = useState(0);
  const [maxUnlockedTurn, setMaxUnlockedTurn] = useState(0);
  const [sceneJustCompleted, setSceneJustCompleted] = useState(false);
  const [showHanzi, setShowHanzi] = useState(true);
  const [showCulturalDrawer, setShowCulturalDrawer] = useState(false);
  const [showTurnNotes, setShowTurnNotes] = useState(false);
  const [lowerSceneTab, setLowerSceneTab] = useState<'shadowing' | 'transcript'>('shadowing');
  const [selectedSceneGloss, setSelectedSceneGloss] = useState<WordGloss | null>(null);
  const [isSceneAutoPlaying, setIsSceneAutoPlaying] = useState(false);
  const scenePlayGenRef = useRef(0);
  const sceneTimerRef = useRef<number | null>(null);

  /* Branching Choice Tracking per Turn */
  const [selectedChoicesByTurn, setSelectedChoicesByTurn] = useState<
    Record<string, DialogueChoice>
  >({});
  const [awardedChoiceTurns, setAwardedChoiceTurns] = useState<Record<string, boolean>>({});

  /* Shadowing / Speech Recognition State */
  const speechRecSupported = useMemo(() => isSpeechRecognitionSupported(), []);
  const [shadowMode, setShadowMode] = useState<'mic' | 'self-check'>(
    speechRecSupported ? 'mic' : 'self-check',
  );
  const [isListening, setIsListening] = useState(false);
  const [spokenTranscript, setSpokenTranscript] = useState('');
  const [speechError, setSpeechError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionHandle | null>(null);

  /* Self-Check Cadence State */
  const [cadenceStep, setCadenceStep] = useState<'idle' | 'listening' | 'repeating' | 'rate'>(
    'idle',
  );
  const [cadenceProgress, setCadenceProgress] = useState(0);
  const [selfCheckFeedback, setSelfCheckFeedback] = useState<string | null>(null);
  const cadenceTimerRef = useRef<number | null>(null);
  const cadenceGenRef = useRef(0);

  /* ========================================================================
   * UNIFIED STOP / CLEANUP GUARD
   * ====================================================================== */
  const stopAllPlayback = useCallback(() => {
    mediaPlayGenRef.current += 1;
    scenePlayGenRef.current += 1;
    cadenceGenRef.current += 1;

    if (mediaTimerRef.current !== null) {
      window.clearTimeout(mediaTimerRef.current);
      mediaTimerRef.current = null;
    }
    if (sceneTimerRef.current !== null) {
      window.clearTimeout(sceneTimerRef.current);
      sceneTimerRef.current = null;
    }
    if (cadenceTimerRef.current !== null) {
      window.clearInterval(cadenceTimerRef.current);
      cadenceTimerRef.current = null;
    }

    setIsMediaAutoPlaying(false);
    setIsSceneAutoPlaying(false);
    setActiveMediaLineId(null);
    stopMandarinSpeech();
    setSpeakingTag(null);

    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setIsListening(false);
  }, []);

  useEffect(() => {
    return () => {
      stopAllPlayback();
    };
  }, [stopAllPlayback]);

  /* ========================================================================
   * PROP SYNCHRONIZATION (initialMode, initialMediaId, initialSceneId)
   * ====================================================================== */
  useEffect(() => {
    if (!initialMode) return;
    stopAllPlayback();
    setActiveMode(initialMode);
  }, [initialMode, stopAllPlayback]);

  useEffect(() => {
    setLevelFilter(initialLevelFilter);
  }, [initialLevelFilter]);

  useEffect(() => {
    if (!initialMediaId) return;
    const found = CINEMA_MEDIA_ITEMS.find((m) => m.id === initialMediaId);
    if (!found) return;
    stopAllPlayback();
    if (found.type === 'song') {
      setActiveSongId(found.id);
      if (!initialMode) setActiveMode('songs');
    } else {
      setActiveMovieId(found.id);
      if (!initialMode) setActiveMode('movies');
    }
    setSelectedMediaGloss(null);
    setExpandedLineTips({});
  }, [initialMediaId, initialMode, stopAllPlayback]);

  const handleSelectScene = useCallback(
    (sceneId: string) => {
      stopAllPlayback();
      setActiveSceneId(sceneId);
      setActiveTurnIndex(0);
      setMaxUnlockedTurn(0);
      setSelectedSceneGloss(null);
      setShowTurnNotes(false);
      setShowSceneRecorder(false);
      setSceneJustCompleted(false);
      setSpokenTranscript('');
      setSpeechError(null);
      setCadenceStep('idle');
      setCadenceProgress(0);
      setSelfCheckFeedback(null);
    },
    [stopAllPlayback],
  );

  useEffect(() => {
    if (initialSceneId && DIALOGUE_SCENES.some((s) => s.id === initialSceneId)) {
      handleSelectScene(initialSceneId);
      if (!initialMode && !initialMediaId) {
        setActiveMode('scenes');
      }
    }
  }, [initialSceneId, initialMode, initialMediaId, handleSelectScene]);

  /* ========================================================================
   * DERIVED ACTIVE ITEMS
   * ====================================================================== */
  const currentMediaList: CinemaMediaItem[] =
    activeMode === 'songs' ? songItems : movieItems;

  const filteredMediaList: CinemaMediaItem[] = useMemo(() => {
    if (levelFilter === 'all') return currentMediaList;
    return currentMediaList.filter((m) => m.level === levelFilter);
  }, [currentMediaList, levelFilter]);

  const recommendedLevels = useMemo(() => {
    const done = progressApi.progress.completedLessons.length;
    if (done >= 9) return new Set(['A2', 'B1']);
    if (done >= 5) return new Set(['A1', 'A2']);
    return new Set(['A1']);
  }, [progressApi.progress.completedLessons.length]);

  const activeMedia: CinemaMediaItem | undefined = useMemo(() => {
    const targetId = activeMode === 'songs' ? activeSongId : activeMovieId;
    const pool = filteredMediaList.length > 0 ? filteredMediaList : currentMediaList;
    return pool.find((m) => m.id === targetId) ?? pool[0];
  }, [activeMode, activeMovieId, activeSongId, filteredMediaList, currentMediaList]);

  const activeScene: DialogueScene | undefined = useMemo(
    () => DIALOGUE_SCENES.find((s) => s.id === activeSceneId) ?? DIALOGUE_SCENES[0],
    [activeSceneId],
  );

  const activeTurn: DialogueTurn | undefined = activeScene?.turns[activeTurnIndex];

  /* ========================================================================
   * SPEECH HELPERS
   * ====================================================================== */
  const speakClip = useCallback(
    (text: string, tag: string, customRate?: number, highlightLineId?: string | null) => {
      mediaPlayGenRef.current += 1;
      scenePlayGenRef.current += 1;
      if (mediaTimerRef.current !== null) {
        window.clearTimeout(mediaTimerRef.current);
        mediaTimerRef.current = null;
      }
      if (sceneTimerRef.current !== null) {
        window.clearTimeout(sceneTimerRef.current);
        sceneTimerRef.current = null;
      }
      setIsMediaAutoPlaying(false);
      setIsSceneAutoPlaying(false);
      setSpeakingTag(tag);
      if (highlightLineId !== undefined) {
        setActiveMediaLineId(highlightLineId);
      }

      speakMandarin(text, {
        rate: customRate ?? playbackRate,
        onStart: () => setSpeakingTag(tag),
        onEnd: () => {
          setSpeakingTag((cur) => (cur === tag ? null : cur));
          if (highlightLineId) {
            setActiveMediaLineId((cur) => (cur === highlightLineId ? null : cur));
          }
        },
        onError: () => {
          setSpeakingTag((cur) => (cur === tag ? null : cur));
          if (highlightLineId) {
            setActiveMediaLineId((cur) => (cur === highlightLineId ? null : cur));
          }
        },
      });
    },
    [playbackRate],
  );

  /* ========================================================================
   * MOVIES & SONGS HANDLERS
   * ====================================================================== */
  const handleSelectMediaItem = (item: CinemaMediaItem) => {
    stopAllPlayback();
    if (item.type === 'song') {
      setActiveSongId(item.id);
    } else {
      setActiveMovieId(item.id);
    }
    setSelectedMediaGloss(null);
    setExpandedLineTips({});
    setActiveMediaRecorderLineId(null);
  };

  const handleToggleMediaAutoPlay = () => {
    if (!activeMedia) return;
    if (isMediaAutoPlaying) {
      stopAllPlayback();
      return;
    }

    stopAllPlayback();
    const myGen = ++mediaPlayGenRef.current;
    setIsMediaAutoPlaying(true);

    const playLineAt = (idx: number) => {
      if (mediaPlayGenRef.current !== myGen || idx >= activeMedia.lines.length) {
        if (mediaPlayGenRef.current === myGen) {
          setIsMediaAutoPlaying(false);
          setActiveMediaLineId(null);
          setSpeakingTag(null);
        }
        return;
      }

      const line = activeMedia.lines[idx];
      setActiveMediaLineId(line.id);
      setSpeakingTag(`media-line-${line.id}`);

      speakMandarin(line.hanzi, {
        rate: playbackRate,
        onEnd: () => {
          if (mediaPlayGenRef.current !== myGen) return;
          mediaTimerRef.current = window.setTimeout(() => {
            if (mediaPlayGenRef.current !== myGen) return;
            playLineAt(idx + 1);
          }, 520);
        },
        onError: () => {
          if (mediaPlayGenRef.current !== myGen) return;
          setIsMediaAutoPlaying(false);
          setActiveMediaLineId(null);
          setSpeakingTag(null);
        },
      });
    };

    playLineAt(0);
  };

  const handlePickCloze = (line: MediaLine, option: MediaClozeOption) => {
    if (clozeAnswers[line.id]) return;
    setClozeAnswers((prev) => ({ ...prev, [line.id]: option.hanzi }));
    const isCorrect = option.hanzi === line.clozeWord.hanzi;
    if (isCorrect) {
      playUiChime('correct');
      if (!clozeAwarded[line.id]) {
        setClozeAwarded((prev) => ({ ...prev, [line.id]: true }));
        progressApi.awardXp(10);
      }
    } else {
      playUiChime('wrong');
    }
    speakClip(option.hanzi, `cloze-opt-${line.id}`, 0.85, line.id);
  };

  const handleResetClozeForActiveMedia = () => {
    if (!activeMedia) return;
    stopAllPlayback();
    setClozeAnswers((prev) => {
      const next = { ...prev };
      for (const line of activeMedia.lines) {
        delete next[line.id];
      }
      return next;
    });
    setClozeSeed((s) => s + 1);
  };

  const handleMarkMediaComplete = (item: CinemaMediaItem) => {
    if (!progressApi.progress.completedMediaIds.includes(item.id)) {
      playUiChime('complete');
      progressApi.markMediaComplete(item.id);
    }
  };

  /* ========================================================================
   * INTERACTIVE SCENES HANDLERS
   * ====================================================================== */
  const goToTurn = useCallback(
    (nextIndex: number) => {
      if (!activeScene) return;
      const clamped = Math.max(0, Math.min(activeScene.turns.length - 1, nextIndex));
      stopAllPlayback();
      setActiveTurnIndex(clamped);
      setMaxUnlockedTurn((prev) => Math.max(prev, clamped));
      setSelectedSceneGloss(null);
      setShowTurnNotes(false);
      setShowSceneRecorder(false);
      setSpokenTranscript('');
      setSpeechError(null);
      setCadenceStep('idle');
      setCadenceProgress(0);
      setSelfCheckFeedback(null);
    },
    [activeScene, stopAllPlayback],
  );

  const handleToggleSceneAutoPlay = () => {
    if (!activeScene) return;
    if (isSceneAutoPlaying) {
      stopAllPlayback();
      return;
    }

    stopAllPlayback();
    const myGen = ++scenePlayGenRef.current;
    setIsSceneAutoPlaying(true);

    const playFrom = (idx: number) => {
      if (scenePlayGenRef.current !== myGen || idx >= activeScene.turns.length) {
        if (scenePlayGenRef.current === myGen) {
          setIsSceneAutoPlaying(false);
          setSpeakingTag(null);
        }
        return;
      }

      const turn = activeScene.turns[idx];
      setActiveTurnIndex(idx);
      setMaxUnlockedTurn((prev) => Math.max(prev, idx));
      setSpeakingTag(`turn-${turn.id}`);

      speakMandarin(turn.hanzi, {
        rate: playbackRate,
        onEnd: () => {
          if (scenePlayGenRef.current !== myGen) return;
          if (turn.userChoices && turn.userChoices.length > 0) {
            setIsSceneAutoPlaying(false);
            setSpeakingTag(null);
            return;
          }
          sceneTimerRef.current = window.setTimeout(() => {
            if (scenePlayGenRef.current === myGen) {
              playFrom(idx + 1);
            }
          }, 480);
        },
        onError: () => {
          if (scenePlayGenRef.current === myGen) {
            setIsSceneAutoPlaying(false);
            setSpeakingTag(null);
          }
        },
      });
    };

    playFrom(activeTurnIndex);
  };

  const handleChooseBranch = (turn: DialogueTurn, choice: DialogueChoice) => {
    setSelectedChoicesByTurn((prev) => ({
      ...prev,
      [turn.id]: choice,
    }));
    speakClip(choice.hanzi, `choice-${choice.id}`, playbackRate);

    if (choice.register === 'awkward-calque') {
      playUiChime('wrong');
    } else {
      playUiChime('correct');
    }

    if (!awardedChoiceTurns[turn.id] && choice.register !== 'awkward-calque') {
      setAwardedChoiceTurns((prev) => ({ ...prev, [turn.id]: true }));
      progressApi.awardXp(15);
    }
  };

  const handleContinueAfterTurn = () => {
    if (!activeScene || !activeTurn) return;
    const chosen = selectedChoicesByTurn[activeTurn.id];

    if (activeTurnIndex >= activeScene.turns.length - 1) {
      progressApi.markSceneComplete(activeScene.id);
      playUiChime('complete');
      setSceneJustCompleted(true);
      return;
    }

    if (chosen?.nextTurnId) {
      const targetIdx = activeScene.turns.findIndex((t) => t.id === chosen.nextTurnId);
      if (targetIdx > activeTurnIndex) {
        goToTurn(targetIdx);
        return;
      }
    }
    goToTurn(activeTurnIndex + 1);
  };

  const handleToggleMicShadowing = () => {
    if (!activeTurn) return;
    if (isListening) {
      recognitionRef.current?.stop();
      recognitionRef.current = null;
      setIsListening(false);
      return;
    }

    stopAllPlayback();
    setSpeechError(null);
    setSpokenTranscript('');
    setIsListening(true);

    const handle = startSpeechRecognition(
      (transcript, isFinal) => {
        setSpokenTranscript(transcript);
        if (isFinal) {
          const sim = computeHanziSimilarity(activeTurn.hanzi, transcript);
          if (sim.percent >= 70) {
            playUiChime('correct');
            progressApi.awardXp(10);
          }
        }
      },
      (errMsg) => {
        setSpeechError(errMsg);
        setIsListening(false);
      },
      () => {
        setIsListening(false);
      },
    );

    if (!handle) {
      setIsListening(false);
      setShadowMode('self-check');
    } else {
      recognitionRef.current = handle;
    }
  };

  const handleStartSelfCheckCadence = () => {
    if (!activeTurn) return;
    stopAllPlayback();
    const myGen = ++cadenceGenRef.current;
    setSelfCheckFeedback(null);
    setCadenceStep('listening');
    setCadenceProgress(0);

    speakMandarin(activeTurn.hanzi, {
      rate: playbackRate,
      onEnd: () => {
        if (cadenceGenRef.current !== myGen) return;
        setCadenceStep('repeating');
        const repeatDurationMs = Math.max(
          2200,
          Math.min(5500, stripCjkPunctuation(activeTurn.hanzi).length * 380),
        );
        const startTime = Date.now();
        cadenceTimerRef.current = window.setInterval(() => {
          if (cadenceGenRef.current !== myGen) {
            if (cadenceTimerRef.current !== null) {
              window.clearInterval(cadenceTimerRef.current);
              cadenceTimerRef.current = null;
            }
            return;
          }
          const pct = Math.min(100, Math.round(((Date.now() - startTime) / repeatDurationMs) * 100));
          setCadenceProgress(pct);
          if (pct >= 100) {
            if (cadenceTimerRef.current !== null) {
              window.clearInterval(cadenceTimerRef.current);
              cadenceTimerRef.current = null;
            }
            setCadenceStep('rate');
          }
        }, 60);
      },
    });
  };

  const similarityReport = useMemo(() => {
    if (!activeTurn || !spokenTranscript) return null;
    return computeHanziSimilarity(activeTurn.hanzi, spokenTranscript);
  }, [activeTurn, spokenTranscript]);

  /* Counts for header & switcher */
  const completedMediaSet = useMemo(
    () => new Set(progressApi.progress.completedMediaIds),
    [progressApi.progress.completedMediaIds],
  );
  const completedMoviesCount = movieItems.filter((m) => completedMediaSet.has(m.id)).length;
  const completedSongsCount = songItems.filter((m) => completedMediaSet.has(m.id)).length;
  const completedScenesCount = progressApi.progress.completedScenes.length;

  /* Active media cloze stats */
  const activeMediaClozeStats = useMemo(() => {
    if (!activeMedia) return { answered: 0, correct: 0, total: 0 };
    let answered = 0;
    let correct = 0;
    for (const line of activeMedia.lines) {
      const pick = clozeAnswers[line.id];
      if (pick) {
        answered += 1;
        if (pick === line.clozeWord.hanzi) correct += 1;
      }
    }
    return { answered, correct, total: activeMedia.lines.length };
  }, [activeMedia, clozeAnswers]);

  const visibleMediaPool = filteredMediaList.length > 0 ? filteredMediaList : currentMediaList;
  const currentMediaIndex = activeMedia
    ? visibleMediaPool.findIndex((m) => m.id === activeMedia.id)
    : -1;
  const nextMediaItem =
    currentMediaIndex >= 0 && currentMediaIndex + 1 < visibleMediaPool.length
      ? visibleMediaPool[currentMediaIndex + 1]
      : null;

  const currentChoice = activeTurn ? selectedChoicesByTurn[activeTurn.id] : undefined;
  const hasChoices = Boolean(activeTurn?.userChoices && activeTurn.userChoices.length > 0);
  const isSceneCompleted = activeScene
    ? progressApi.progress.completedScenes.includes(activeScene.id)
    : false;
  const currentSceneIdx = activeScene
    ? DIALOGUE_SCENES.findIndex((s) => s.id === activeScene.id)
    : -1;
  const nextScene =
    currentSceneIdx >= 0 && currentSceneIdx + 1 < DIALOGUE_SCENES.length
      ? DIALOGUE_SCENES[currentSceneIdx + 1]
      : null;

  return (
    <section className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6 lg:px-8">
      {/* Compact Header */}
      <div className="mb-7 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="font-mono text-xs uppercase tracking-[0.18em] text-vermilion-400">
            影乐剧场 · Rạp Phim, Nhạc Hoa &amp; Đối Thoại
          </span>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-paper-100 sm:text-4xl">
            Học Tiếng Trung Qua Phim, Nhạc &amp; Thực Cảnh
          </h1>
        </div>

        <div className="surface-lacquer inline-flex items-center gap-4 self-start rounded-xl px-4 py-2.5 text-xs md:self-auto">
          <div>
            <span className="text-paper-400">Phim &amp; Nhạc </span>
            <strong className="font-mono text-lantern-300">
              {completedMoviesCount + completedSongsCount}/{CINEMA_MEDIA_ITEMS.length}
            </strong>
          </div>
          <span className="h-4 w-px bg-paper-200/15" />
          <div>
            <span className="text-paper-400">Hội thoại </span>
            <strong className="font-mono text-jade-300">
              {completedScenesCount}/{DIALOGUE_SCENES.length}
            </strong>
          </div>
        </div>
      </div>

      {/* ====================================================================
       * 3-TAB CINEMA SWITCHER
       * ==================================================================== */}
      <div
        role="tablist"
        aria-label="Chế độ Rạp Phim, Nhạc Hoa và Hội Thoại"
        className="mb-7 grid grid-cols-1 gap-2.5 sm:grid-cols-3"
      >
        {(
          [
            {
              id: 'movies' as const,
              label: 'Thoại Phim Kinh Điển',
              count: `${completedMoviesCount}/${movieItems.length}`,
              icon: Film,
              accent: 'border-lantern-400/70 bg-lantern-400/15 text-paper-50 shadow-lantern',
            },
            {
              id: 'songs' as const,
              label: 'Lời Bài Hát Nổi Tiếng',
              count: `${completedSongsCount}/${songItems.length}`,
              icon: Music,
              accent: 'border-jade-400/70 bg-jade-400/15 text-paper-50 shadow-jade',
            },
            {
              id: 'scenes' as const,
              label: 'Hội Thoại Đời Thực',
              count: `${completedScenesCount}/${DIALOGUE_SCENES.length}`,
              icon: Users,
              accent: 'border-vermilion-400/70 bg-vermilion-500/15 text-paper-50 shadow-vermilion',
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeMode === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              type="button"
              onClick={() => {
                stopAllPlayback();
                setActiveMediaRecorderLineId(null);
                setShowSceneRecorder(false);
                setActiveMode(tab.id);
              }}
              className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-semibold transition-all ${
                isActive
                  ? tab.accent
                  : 'border-paper-200/10 bg-ink-850/75 text-paper-300 hover:border-paper-200/25 hover:text-paper-100'
              }`}
            >
              <span className="inline-flex items-center gap-2.5 truncate">
                <Icon className="h-4 w-4 shrink-0 opacity-90" />
                <span className="truncate">{tab.label}</span>
              </span>
              <span className="rounded-md bg-ink-950/65 px-2 py-0.5 font-mono text-[11px] text-paper-300">
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* ====================================================================
       * MODE A & B: THOẠI PHIM KINH ĐIỂN & LỜI BÀI HÁT NỔI TIẾNG
       * ==================================================================== */}
      {(activeMode === 'movies' || activeMode === 'songs') && activeMedia && (
        <div className="space-y-6 animate-fade-in-up">
          {/* Level Filter Strip (Tất cả / A1 / A2 / B1) */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'all' as const, label: `Tất cả (${currentMediaList.length})` },
                  {
                    id: 'A1' as const,
                    label: `A1 · Nhập môn (${currentMediaList.filter((m) => m.level === 'A1').length})`,
                  },
                  {
                    id: 'A2' as const,
                    label: `A2 · Đời thường (${currentMediaList.filter((m) => m.level === 'A2').length})`,
                  },
                  {
                    id: 'B1' as const,
                    label: `B1 · Kinh điển (${currentMediaList.filter((m) => m.level === 'B1').length})`,
                  },
                ] as const
              ).map((flt) => (
                <button
                  key={flt.id}
                  type="button"
                  onClick={() => {
                    stopAllPlayback();
                    setActiveMediaRecorderLineId(null);
                    setLevelFilter(flt.id);
                  }}
                  className={`rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-all ${
                    levelFilter === flt.id
                      ? 'border-lantern-400/65 bg-lantern-400/15 text-lantern-300'
                      : 'border-paper-200/10 bg-ink-850/80 text-paper-300 hover:border-paper-200/25'
                  }`}
                >
                  {flt.label}
                </button>
              ))}
            </div>

            <span className="inline-flex items-center gap-1.5 text-xs text-paper-400">
              <Sparkles className="h-3.5 w-3.5 text-jade-300" />
              <span>
                Đề xuất hiện tại:{' '}
                <strong className="font-mono text-jade-300">
                  {Array.from(recommendedLevels).join(' / ')}
                </strong>
              </span>
            </span>
          </div>

          {/* Media Item Filmstrip Selector */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(filteredMediaList.length > 0 ? filteredMediaList : currentMediaList).map((item) => {
              const isSelected = item.id === activeMedia.id;
              const isDone = completedMediaSet.has(item.id);
              const isRecommended = recommendedLevels.has(item.level);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectMediaItem(item)}
                  className={`group relative overflow-hidden rounded-xl border text-left transition-all duration-200 ${
                    isSelected
                      ? activeMode === 'songs'
                        ? 'border-jade-400/80 ring-1 ring-jade-400/40 shadow-jade'
                        : 'border-lantern-400/80 ring-1 ring-lantern-400/40 shadow-lantern'
                      : 'border-paper-200/10 hover:border-paper-200/30'
                  }`}
                >
                  <SceneBackdrop
                    theme={item.backdropTheme}
                    intensity="card"
                    scrim
                    className="flex h-full min-h-[118px] flex-col justify-between p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded bg-ink-950/75 px-2 py-0.5 font-mono text-[10px] font-semibold text-lantern-300 backdrop-blur-sm">
                          {item.level} · {item.hskTag}
                        </span>
                        {isRecommended && !isDone && (
                          <span className="rounded bg-jade-500/25 px-2 py-0.5 text-[10px] font-semibold text-jade-300 backdrop-blur-sm">
                            Phù hợp trình độ bạn
                          </span>
                        )}
                      </div>
                      {isDone && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-jade-500/25 px-2 py-0.5 text-[10px] font-semibold text-jade-300 backdrop-blur-sm">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>Xong</span>
                        </span>
                      )}
                    </div>

                    <div className="mt-3">
                      <div className="flex items-baseline gap-2">
                        <span className="font-hanzi text-lg font-bold text-paper-50">
                          {item.titleZh}
                        </span>
                        <span className="truncate text-xs font-semibold text-paper-200">
                          {item.titleVi}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-paper-300/90">
                        <span className="truncate">{item.creatorOrYear}</span>
                        <span className="shrink-0 text-lantern-300/90">{item.moodTag}</span>
                      </div>
                    </div>
                  </SceneBackdrop>
                </button>
              );
            })}
          </div>

          {/* Widescreen Media Cinema Stage */}
          <div className="cinema-frame relative overflow-hidden rounded-2xl">
            <CinemaFrameOrnament
              accent={activeMode === 'songs' ? 'jade' : 'gold'}
              labelLeft={
                activeMode === 'songs'
                  ? `MANDOPOP LYRICS · ${activeMedia.hskTag}`
                  : `CINEMA QUOTE · ${activeMedia.hskTag}`
              }
              labelRight={`${activeMedia.lines.length} CÂU · ${activeMedia.level}`}
            />

            <SceneBackdrop
              theme={activeMedia.backdropTheme}
              intensity="stage"
              scrim
              className="px-5 pb-6 pt-11 sm:px-8 sm:pb-8 sm:pt-12"
            >
              {/* Title Row */}
              <div className="flex flex-col gap-3 border-b border-paper-200/15 pb-5 md:flex-row md:items-end md:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`rounded-md px-2.5 py-0.5 font-mono font-semibold text-paper-50 ${
                        activeMode === 'songs' ? 'bg-jade-500/90' : 'bg-vermilion-500/90'
                      }`}
                    >
                      {activeMedia.hskTag}
                    </span>
                    <span className="rounded-md border border-paper-200/20 bg-ink-950/60 px-2.5 py-0.5 text-paper-200">
                      {activeMedia.moodTag}
                    </span>
                    <span className="text-paper-300">{activeMedia.creatorOrYear}</span>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-baseline gap-3">
                    <h2 className="font-display text-2xl font-bold text-paper-50 sm:text-3xl">
                      {activeMedia.titleVi}
                    </h2>
                    <span className="font-hanzi text-xl text-lantern-300">
                      {activeMedia.titleZh}
                    </span>
                    <span className="font-mono text-xs text-paper-400">
                      {activeMedia.pinyinTitle}
                    </span>
                  </div>

                  <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-paper-300">
                    {activeMedia.synopsisVi}
                  </p>
                </div>

                {/* Stage Study vs Cloze Switcher */}
                <div className="inline-flex shrink-0 self-start rounded-xl border border-paper-200/15 bg-ink-950/85 p-1 backdrop-blur-md md:self-auto">
                  <button
                    type="button"
                    onClick={() => {
                      stopAllPlayback();
                      setMediaStageTab('study');
                    }}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                      mediaStageTab === 'study'
                        ? 'bg-lantern-400 text-ink-950'
                        : 'text-paper-300 hover:text-paper-100'
                    }`}
                  >
                    Nghe &amp; Phân tích
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stopAllPlayback();
                      setMediaStageTab('cloze');
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                      mediaStageTab === 'cloze'
                        ? 'bg-vermilion-500 text-paper-50 shadow-vermilion'
                        : 'text-paper-300 hover:text-paper-100'
                    }`}
                  >
                    <HelpCircle className="h-3.5 w-3.5" />
                    <span>Thử thách Điền Từ</span>
                  </button>
                </div>
              </div>

              {/* Compact Control Bar */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-paper-200/12 bg-ink-950/80 px-4 py-3 backdrop-blur-md">
                {mediaStageTab === 'study' ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="mr-1 inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-paper-400">
                      <Eye className="h-3 w-3" />
                      Hiển thị:
                    </span>
                    {[
                      { label: 'Pinyin', active: showPinyin, toggle: () => setShowPinyin((v) => !v) },
                      {
                        label: 'Nghĩa Việt',
                        active: showVietnamese,
                        toggle: () => setShowVietnamese((v) => !v),
                      },
                      {
                        label: 'Tách từ',
                        active: showGloss,
                        toggle: () => setShowGloss((v) => !v),
                      },
                    ].map((ctrl) => (
                      <button
                        key={ctrl.label}
                        type="button"
                        onClick={ctrl.toggle}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-all ${
                          ctrl.active
                            ? 'border-lantern-400/55 bg-lantern-400/15 text-lantern-300'
                            : 'border-paper-200/15 bg-ink-900/70 text-paper-400 hover:text-paper-200'
                        }`}
                      >
                        {ctrl.label}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span className="font-mono text-lantern-300">
                      Điền đúng: {activeMediaClozeStats.correct}/{activeMediaClozeStats.total}
                    </span>
                    <button
                      type="button"
                      onClick={handleResetClozeForActiveMedia}
                      className="inline-flex items-center gap-1 rounded-lg border border-paper-200/15 bg-ink-900 px-2.5 py-1 text-xs font-medium text-paper-200 hover:border-lantern-400/45"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Làm lại</span>
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPlaybackRate((r) => (r === 1.0 ? 0.75 : 1.0))}
                    className={`rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
                      playbackRate === 0.75
                        ? 'border-jade-400/55 bg-jade-400/15 text-jade-300'
                        : 'border-paper-200/15 bg-ink-900 text-paper-200'
                    }`}
                  >
                    {playbackRate === 0.75 ? '0.75x Chậm' : '1.0x Chuẩn'}
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleMediaAutoPlay}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                      isMediaAutoPlaying
                        ? 'bg-vermilion-500 text-paper-50'
                        : 'bg-lantern-400 text-ink-950 hover:bg-lantern-300'
                    }`}
                  >
                    {isMediaAutoPlaying ? (
                      <>
                        <Square className="h-3.5 w-3.5 fill-current" />
                        <span>Dừng phát</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>Phát cả đoạn</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Line-by-Line Synced Subtitles OR Cloze Challenge */}
              <div className="mt-6 space-y-4">
                {activeMedia.lines.map((line, idx) => {
                  const isPlayingLine = activeMediaLineId === line.id;
                  const tipOpen = Boolean(expandedLineTips[line.id]);
                  const hasTip = Boolean(line.speakingTip || line.sandhiNote);

                  if (mediaStageTab === 'cloze') {
                    const options = buildClozeOptions(line, clozeSeed);
                    const pickedHanzi = clozeAnswers[line.id];
                    const isAnswered = Boolean(pickedHanzi);
                    const isCorrect = pickedHanzi === line.clozeWord.hanzi;
                    const split = splitSentenceForCloze(line.hanzi, line.clozeWord.hanzi);

                    return (
                      <div
                        key={line.id}
                        className={`rounded-2xl border p-5 backdrop-blur-md transition-all ${
                          isPlayingLine
                            ? 'border-lantern-400/75 bg-ink-950/95 shadow-lantern'
                            : 'border-paper-200/15 bg-ink-950/88'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-mono font-semibold text-paper-400">
                              0{idx + 1}
                            </span>
                            {line.speakerOrPart && (
                              <span className="rounded-full border border-lantern-400/35 bg-lantern-400/12 px-2.5 py-0.5 font-medium text-lantern-300">
                                {line.speakerOrPart}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                speakClip(line.hanzi, `cloze-line-${line.id}`, 1.0, line.id)
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg bg-vermilion-500 px-3 py-1.5 text-xs font-semibold text-paper-50 hover:bg-vermilion-400"
                            >
                              <Volume2
                                className={`h-3.5 w-3.5 ${
                                  speakingTag === `cloze-line-${line.id}` ? 'animate-pulse' : ''
                                }`}
                              />
                              <span>Nghe (1.0x)</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                speakClip(line.hanzi, `cloze-slow-${line.id}`, 0.75, line.id)
                              }
                              className="rounded-lg border border-paper-200/15 bg-ink-900 px-2.5 py-1.5 text-xs font-medium text-paper-200 hover:border-paper-200/35"
                            >
                              0.75x
                            </button>
                          </div>
                        </div>

                        {/* Cloze Sentence Display */}
                        <div className="mt-4 font-hanzi text-2xl font-bold leading-relaxed text-paper-50 sm:text-3xl">
                          {split.found ? (
                            <>
                              <span>{split.before}</span>
                              <span
                                className={`mx-1.5 inline-flex min-w-[3.4rem] items-center justify-center rounded-xl border-2 px-3 py-0.5 align-baseline transition-all ${
                                  !isAnswered
                                    ? 'border-dashed border-lantern-400/70 bg-lantern-400/12 text-lantern-300'
                                    : isCorrect
                                      ? 'border-jade-400 bg-jade-400/20 text-jade-300'
                                      : 'border-vermilion-400 bg-vermilion-500/20 text-vermilion-300'
                                }`}
                              >
                                {isAnswered ? line.clozeWord.hanzi : '_____'}
                              </span>
                              <span>{split.after}</span>
                            </>
                          ) : (
                            <span>{line.hanzi}</span>
                          )}
                        </div>

                        <p className="mt-2 text-sm text-paper-300">“{line.vietnamese}”</p>

                        {/* Shuffled Cloze Options */}
                        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                          {options.map((opt) => {
                            const isPickedOpt = pickedHanzi === opt.hanzi;
                            const isTargetOpt = opt.hanzi === line.clozeWord.hanzi;
                            let style =
                              'border-paper-200/15 bg-ink-900/85 hover:border-lantern-400/55 hover:bg-ink-800';
                            if (isAnswered) {
                              if (isTargetOpt) {
                                style = 'border-jade-400 bg-jade-400/18 text-paper-50';
                              } else if (isPickedOpt) {
                                style = 'border-vermilion-400 bg-vermilion-500/18 text-paper-50';
                              } else {
                                style = 'border-paper-200/10 bg-ink-900/45 opacity-45';
                              }
                            }

                            return (
                              <button
                                key={`${line.id}-opt-${opt.hanzi}`}
                                type="button"
                                disabled={isAnswered}
                                onClick={() => handlePickCloze(line, opt)}
                                className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left transition-all ${style}`}
                              >
                                <div>
                                  <div className="font-hanzi text-xl font-bold text-paper-50">
                                    {opt.hanzi}
                                  </div>
                                  <div className="font-mono text-xs text-lantern-300">
                                    {opt.pinyin}
                                  </div>
                                  {isAnswered && (
                                    <div className="mt-0.5 text-[11px] text-paper-300">
                                      {opt.meaningVi}
                                    </div>
                                  )}
                                </div>
                                {isAnswered && isTargetOpt && (
                                  <CheckCircle2 className="h-4 w-4 shrink-0 text-jade-400" />
                                )}
                                {isAnswered && isPickedOpt && !isTargetOpt && (
                                  <XCircle className="h-4 w-4 shrink-0 text-vermilion-400" />
                                )}
                              </button>
                            );
                          })}
                        </div>

                        {isAnswered && (
                          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-paper-200/10 bg-ink-900/80 px-4 py-2.5 text-xs">
                            <span
                              className={`font-semibold ${
                                isCorrect ? 'text-jade-300' : 'text-vermilion-400'
                              }`}
                            >
                              {isCorrect
                                ? `Chính xác! ${line.clozeWord.hanzi} (${line.clozeWord.pinyin}) = ${line.clozeWord.meaningVi} (+10 XP)`
                                : `Đáp án đúng: ${line.clozeWord.hanzi} (${line.clozeWord.pinyin}) — ${line.clozeWord.meaningVi}`}
                            </span>
                            <span className="font-mono text-[11px] text-paper-400">
                              {line.pinyin}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  }

                  /* STUDY MODE LINE CARD */
                  const activeGlossForLine =
                    selectedMediaGloss?.lineId === line.id ? selectedMediaGloss.gloss : null;

                  return (
                    <div
                      key={line.id}
                      className={`rounded-2xl border p-5 backdrop-blur-md transition-all ${
                        isPlayingLine
                          ? 'border-lantern-400/80 bg-ink-950/95 shadow-lantern'
                          : 'border-paper-200/12 bg-ink-950/88 hover:border-paper-200/25'
                      }`}
                    >
                      {/* Line Header + Audio Buttons */}
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono text-xs font-semibold text-paper-400">
                            0{idx + 1}
                          </span>
                          {line.speakerOrPart && (
                            <span className="rounded-full border border-lantern-400/35 bg-lantern-400/12 px-2.5 py-0.5 text-xs font-semibold text-lantern-300">
                              {line.speakerOrPart}
                            </span>
                          )}
                          <PronunciationScoreBadge
                            score={progressApi.progress.pronunciationScores[line.id]}
                          />
                          {isPlayingLine && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-vermilion-500/25 px-2 py-0.5 font-mono text-[10px] font-semibold text-vermilion-400">
                              ● Đang phát
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              speakClip(line.hanzi, `media-line-${line.id}`, 1.0, line.id)
                            }
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold text-paper-50 transition-all ${
                              speakingTag === `media-line-${line.id}`
                                ? 'bg-vermilion-400 ring-2 ring-lantern-300/60'
                                : 'bg-vermilion-500 hover:bg-vermilion-400'
                            }`}
                          >
                            <Volume2
                              className={`h-3.5 w-3.5 ${
                                speakingTag === `media-line-${line.id}` ? 'animate-pulse' : ''
                              }`}
                            />
                            <span>Nghe (1.0x)</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              speakClip(line.hanzi, `media-slow-${line.id}`, 0.75, line.id)
                            }
                            className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-all ${
                              speakingTag === `media-slow-${line.id}`
                                ? 'border-jade-400/70 bg-jade-400/20 text-jade-300'
                                : 'border-paper-200/15 bg-ink-900 text-paper-200 hover:border-paper-200/35'
                            }`}
                          >
                            0.75x
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setActiveMediaRecorderLineId((cur) =>
                                cur === line.id ? null : line.id,
                              )
                            }
                            aria-expanded={activeMediaRecorderLineId === line.id}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-all ${
                              activeMediaRecorderLineId === line.id
                                ? 'border-lantern-400 bg-lantern-400/20 text-lantern-300'
                                : 'border-paper-200/15 bg-ink-900 text-paper-200 hover:border-lantern-400/50 hover:text-lantern-300'
                            }`}
                            title="Ghi âm & chấm điểm câu này"
                          >
                            <Mic className="h-3.5 w-3.5" />
                            <span>Chấm %</span>
                          </button>
                        </div>
                      </div>

                      {/* Word-by-Word Clickable Gloss Chips OR Clean Line */}
                      <div className="mt-4">
                        {showGloss && line.glosses.length > 0 ? (
                          <div className="flex flex-wrap items-end gap-2">
                            {line.glosses.map((g, gIdx) => {
                              const isPicked =
                                activeGlossForLine?.hanzi === g.hanzi &&
                                activeGlossForLine?.pinyin === g.pinyin;
                              const toneColor =
                                showToneColors && g.tone
                                  ? TONE_TEXT_CLASS[g.tone]
                                  : 'text-paper-50';
                              return (
                                <button
                                  key={`${line.id}-g-${gIdx}`}
                                  type="button"
                                  onClick={() => {
                                    setSelectedMediaGloss({ lineId: line.id, gloss: g });
                                    speakClip(g.hanzi, `mgloss-${line.id}-${gIdx}`, 0.85, line.id);
                                  }}
                                  className={`hanzi-gloss-token border ${
                                    isPicked
                                      ? 'border-lantern-400 bg-lantern-400/20 shadow-lantern'
                                      : 'border-paper-200/10 bg-ink-900/75 hover:border-lantern-400/45'
                                  }`}
                                >
                                  {showPinyin && (
                                    <span
                                      className={`font-mono text-xs font-medium ${
                                        showToneColors && g.tone
                                          ? TONE_TEXT_CLASS[g.tone]
                                          : 'text-lantern-300'
                                      }`}
                                    >
                                      {g.pinyin}
                                    </span>
                                  )}
                                  <span
                                    className={`font-hanzi text-2xl font-bold sm:text-3xl ${toneColor}`}
                                  >
                                    {g.hanzi}
                                  </span>
                                  <span className="mt-0.5 max-w-[110px] truncate text-[10px] text-paper-400">
                                    {g.meaning}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <div>
                            {showPinyin && (
                              <div className="font-mono text-sm font-medium text-lantern-300">
                                {line.pinyin}
                              </div>
                            )}
                            <div className="mt-1 font-hanzi text-2xl font-bold tracking-wide text-paper-50 sm:text-3xl">
                              {line.hanzi}
                            </div>
                          </div>
                        )}

                        {activeGlossForLine && (
                          <div className="mt-3 inline-flex flex-wrap items-center gap-2.5 rounded-xl border border-lantern-400/40 bg-lantern-400/10 px-3.5 py-1.5 text-xs">
                            <Volume2 className="h-3.5 w-3.5 text-lantern-300" />
                            <span className="font-hanzi text-base font-bold text-paper-50">
                              {activeGlossForLine.hanzi}
                            </span>
                            <span className="font-mono font-semibold text-lantern-300">
                              {activeGlossForLine.pinyin}
                            </span>
                            <span className="text-paper-400">→</span>
                            <span className="font-medium text-paper-100">
                              {activeGlossForLine.meaning}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Vietnamese Meaning + Collapsible Tip Toggle */}
                      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-paper-200/10 pt-3">
                        {showVietnamese ? (
                          <p className="border-l-2 border-lantern-400/55 pl-3 text-sm font-medium text-paper-200">
                            “{line.vietnamese}”
                          </p>
                        ) : (
                          <span className="text-xs italic text-paper-500">Đã ẩn nghĩa Việt</span>
                        )}

                        {hasTip && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedLineTips((prev) => ({
                                ...prev,
                                [line.id]: !prev[line.id],
                              }))
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-paper-400 hover:text-lantern-300"
                          >
                            <span>Mẹo nói &amp; Biến điệu</span>
                            {tipOpen ? (
                              <ChevronUp className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5" />
                            )}
                          </button>
                        )}
                      </div>

                      {tipOpen && hasTip && (
                        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                          {line.speakingTip && (
                            <div className="rounded-xl border border-jade-400/25 bg-jade-900/20 px-3.5 py-2.5 text-xs leading-relaxed text-paper-200">
                              <span className="mb-0.5 block font-mono text-[10px] uppercase tracking-wider text-jade-300">
                                Nhịp điệu &amp; Cảm xúc
                              </span>
                              {line.speakingTip}
                            </div>
                          )}
                          {line.sandhiNote && (
                            <div className="rounded-xl border border-lantern-400/25 bg-lantern-900/20 px-3.5 py-2.5 text-xs leading-relaxed text-paper-200">
                              <span className="mb-0.5 block font-mono text-[10px] uppercase tracking-wider text-lantern-300">
                                Biến điệu (Connected Speech)
                              </span>
                              {line.sandhiNote}
                            </div>
                          )}
                        </div>
                      )}

                      {activeMediaRecorderLineId === line.id && (
                        <PronunciationRecorder
                          compact
                          className="mt-3.5"
                          target={{
                            id: line.id,
                            hanzi: line.hanzi,
                            pinyin: line.pinyin,
                            toneNumbers: line.toneNumbers,
                            vietnamese: line.vietnamese,
                          }}
                          progressApi={progressApi}
                          onClose={() => setActiveMediaRecorderLineId(null)}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </SceneBackdrop>
          </div>

          {/* ================================================================
           * REAL-LIFE BRIDGES (ỨNG DỤNG GIAO TIẾP ĐỜI THỰC)
           * ================================================================ */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <span className="font-mono text-[11px] uppercase tracking-widest text-jade-300">
                  活学活用 · Rút ra để dùng ngay
                </span>
                <h3 className="mt-0.5 font-display text-xl font-bold text-paper-50">
                  Ứng Dụng Giao Tiếp Đời Thực
                </h3>
              </div>
              <span className="text-xs text-paper-400">
                Chạm vào từng cụm từ hoặc ví dụ để nghe phát âm mẫu
              </span>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {activeMedia.realLifeBridges.map((bridge) => {
                const exprPlaying = speakingTag === `bridge-expr-${bridge.id}`;
                const exPlaying = speakingTag === `bridge-ex-${bridge.id}`;
                return (
                  <div
                    key={bridge.id}
                    className="surface-lacquer flex flex-col justify-between rounded-2xl p-5"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            speakClip(bridge.expressionZh, `bridge-expr-${bridge.id}`, 0.9)
                          }
                          className="group text-left"
                        >
                          <div className="flex flex-wrap items-baseline gap-2.5">
                            <span className="font-hanzi text-2xl font-bold text-lantern-300 group-hover:text-paper-50">
                              {bridge.expressionZh}
                            </span>
                            <span className="font-mono text-xs font-semibold text-paper-300">
                              {bridge.expressionPinyin}
                            </span>
                          </div>
                          <div className="mt-1 text-sm font-semibold text-paper-100">
                            {bridge.meaningVi}
                          </div>
                        </button>

                        <button
                          type="button"
                          aria-label={`Nghe cụm từ ${bridge.expressionZh}`}
                          onClick={() =>
                            speakClip(bridge.expressionZh, `bridge-expr-${bridge.id}`, 0.9)
                          }
                          className={`rounded-lg border p-2 transition-all ${
                            exprPlaying
                              ? 'border-lantern-400 bg-lantern-400/20 text-lantern-300'
                              : 'border-paper-200/12 bg-ink-900 text-paper-300 hover:border-lantern-400/50 hover:text-lantern-300'
                          }`}
                        >
                          <Volume2 className={`h-4 w-4 ${exprPlaying ? 'animate-pulse' : ''}`} />
                        </button>
                      </div>

                      <p className="mt-2 text-xs text-paper-400">
                        <strong className="text-jade-300">Tình huống: </strong>
                        {bridge.situationVi}
                      </p>
                    </div>

                    {/* Everyday Example Sentence with 1-Tap Audio */}
                    <button
                      type="button"
                      onClick={() => speakClip(bridge.exampleZh, `bridge-ex-${bridge.id}`, 0.92)}
                      className={`mt-4 flex w-full items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-all ${
                        exPlaying
                          ? 'border-vermilion-400/70 bg-vermilion-500/12'
                          : 'border-paper-200/10 bg-ink-950/75 hover:border-lantern-400/40'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-hanzi text-lg font-bold text-paper-50">
                          {bridge.exampleZh}
                        </div>
                        <div className="mt-0.5 font-mono text-xs text-lantern-300">
                          {bridge.examplePinyin}
                        </div>
                        <div className="mt-1 text-xs text-paper-300">{bridge.exampleVi}</div>
                      </div>
                      <Volume2
                        className={`h-4 w-4 shrink-0 ${
                          exPlaying ? 'animate-pulse text-vermilion-400' : 'text-paper-400'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Completion Action Strip */}
          <div className="flex flex-col gap-4 rounded-2xl border border-paper-200/12 bg-gradient-to-r from-ink-850 via-ink-900 to-ink-850 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3.5">
              {completedMediaSet.has(activeMedia.id) ? (
                <VermilionSeal chars="达成" size="sm" rotate={-3} />
              ) : (
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-lantern-400/35 bg-lantern-400/12 text-lantern-300">
                  <Sparkles className="h-5 w-5" />
                </div>
              )}
              <div>
                <div className="text-sm font-bold text-paper-50">
                  {completedMediaSet.has(activeMedia.id)
                    ? `Đã hoàn thành “${activeMedia.titleVi}” (+75 XP)`
                    : `Hoàn tất đoạn “${activeMedia.titleVi}”?`}
                </div>
                <div className="text-xs text-paper-400">
                  {completedMediaSet.has(activeMedia.id)
                    ? 'Bạn có thể chuyển sang trích đoạn tiếp theo hoặc luyện mẫu câu cơ bản.'
                    : 'Đánh dấu hoàn thành để lưu tiến độ và nhận +75 XP.'}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => handleMarkMediaComplete(activeMedia)}
                disabled={completedMediaSet.has(activeMedia.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition-all ${
                  completedMediaSet.has(activeMedia.id)
                    ? 'border border-jade-400/50 bg-jade-400/18 text-jade-300 cursor-default'
                    : 'bg-jade-500 text-paper-50 hover:bg-jade-400'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {completedMediaSet.has(activeMedia.id) ? 'Đã hoàn thành' : 'Đánh dấu hoàn thành'}
                </span>
              </button>

              {nextMediaItem && (
                <button
                  type="button"
                  onClick={() => handleSelectMediaItem(nextMediaItem)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-vermilion-500 px-4 py-2.5 text-xs font-semibold text-paper-50 shadow-vermilion hover:bg-vermilion-400"
                >
                  <span>Đoạn tiếp: {nextMediaItem.titleZh}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
       * MODE C: HỘI THOẠI ĐỜI THỰC (5 STREAMLINED SCENES)
       * ==================================================================== */}
      {activeMode === 'scenes' && activeScene && activeTurn && (
        <div className="space-y-6 animate-fade-in-up">
          {/* Scene Selector Filmstrip */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {DIALOGUE_SCENES.map((scene) => {
              const isSelected = scene.id === activeScene.id;
              const completed = progressApi.progress.completedScenes.includes(scene.id);

              return (
                <button
                  key={scene.id}
                  type="button"
                  onClick={() => handleSelectScene(scene.id)}
                  className={`group relative overflow-hidden rounded-xl border text-left transition-all duration-200 ${
                    isSelected
                      ? 'border-lantern-400/80 ring-1 ring-lantern-400/40 shadow-lantern'
                      : 'border-paper-200/10 hover:border-paper-200/30'
                  }`}
                >
                  <SceneBackdrop
                    theme={scene.backdropTheme}
                    intensity="card"
                    scrim
                    className="flex h-full min-h-[112px] flex-col justify-between p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded bg-ink-950/75 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-lantern-300 backdrop-blur-sm">
                        Cảnh 0{scene.sceneNumber} · {scene.hskTag}
                      </span>
                      {completed && (
                        <CheckCircle2 className="h-3.5 w-3.5 text-jade-300" />
                      )}
                    </div>

                    <div className="mt-2.5">
                      <div className="font-hanzi text-base font-bold text-paper-50">
                        {scene.titleZh}
                      </div>
                      <div className="mt-0.5 line-clamp-1 text-xs font-semibold text-paper-200">
                        {scene.titleVi}
                      </div>
                    </div>
                  </SceneBackdrop>
                </button>
              );
            })}
          </div>

          {/* Widescreen Interactive Dialogue Stage */}
          <div className="cinema-frame relative overflow-hidden rounded-2xl">
            <CinemaFrameOrnament
              accent="gold"
              labelLeft={`SCENE 0${activeScene.sceneNumber} · ${activeScene.level}`}
              labelRight={`${activeTurnIndex + 1} / ${activeScene.turns.length} LƯỢT`}
            />
            <SceneBackdrop
              theme={activeScene.backdropTheme}
              intensity="stage"
              scrim
              className="px-5 pb-6 pt-11 sm:px-8 sm:pb-8 sm:pt-12"
            >
              {/* Compact Scene Title + Collapsible Cultural Drawer */}
              <div className="relative z-10 flex flex-col gap-3 border-b border-paper-200/15 pb-4 md:flex-row md:items-end md:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-md bg-vermilion-500/85 px-2 py-0.5 font-mono font-semibold text-paper-50">
                      {activeScene.hskTag}
                    </span>
                    <span className="inline-flex items-center gap-1 text-paper-300">
                      <MapPin className="h-3.5 w-3.5 text-lantern-400" />
                      {activeScene.location}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-baseline gap-2.5">
                    <h2 className="font-display text-2xl font-bold text-paper-50 sm:text-3xl">
                      {activeScene.titleVi}
                    </h2>
                    <span className="font-hanzi text-lg text-lantern-300">
                      {activeScene.titleZh}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowCulturalDrawer((v) => !v)}
                  className="inline-flex shrink-0 items-center gap-2 self-start rounded-xl border border-lantern-400/40 bg-ink-950/75 px-3.5 py-2 text-xs font-semibold text-lantern-300 backdrop-blur-md transition-colors hover:bg-ink-900 md:self-auto"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>Bối cảnh &amp; Văn hóa</span>
                  {showCulturalDrawer ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>

              {showCulturalDrawer && (
                <div className="relative z-10 mt-4 space-y-2.5 rounded-xl border border-lantern-400/35 bg-ink-950/88 p-4 text-xs leading-relaxed text-paper-200 backdrop-blur-md">
                  <p className="text-paper-300">{activeScene.synopsisVi}</p>
                  <p>{activeScene.culturalContext}</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {activeScene.characters.map((ch) => (
                      <span
                        key={ch.name}
                        className="rounded-lg border border-paper-200/15 bg-ink-900/90 px-2.5 py-1 text-xs text-paper-200"
                      >
                        <strong className="text-lantern-300">{ch.name}</strong> ({ch.nameZh}) —{' '}
                        {ch.roleVi}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Compact Theater Controls */}
              <div className="relative z-10 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-paper-200/12 bg-ink-950/80 px-4 py-2.5 backdrop-blur-md">
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { label: 'Hán tự', active: showHanzi, toggle: () => setShowHanzi((v) => !v) },
                    { label: 'Pinyin', active: showPinyin, toggle: () => setShowPinyin((v) => !v) },
                    {
                      label: 'Màu thanh',
                      active: showToneColors,
                      toggle: () => setShowToneColors((v) => !v),
                    },
                    {
                      label: 'Nghĩa Việt',
                      active: showVietnamese,
                      toggle: () => setShowVietnamese((v) => !v),
                    },
                    {
                      label: 'Tách từ',
                      active: showGloss,
                      toggle: () => setShowGloss((v) => !v),
                    },
                  ].map((ctrl) => (
                    <button
                      key={ctrl.label}
                      type="button"
                      onClick={ctrl.toggle}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-all ${
                        ctrl.active
                          ? 'border-lantern-400/55 bg-lantern-400/15 text-lantern-300'
                          : 'border-paper-200/15 bg-ink-900/70 text-paper-400 hover:text-paper-200'
                      }`}
                    >
                      {ctrl.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPlaybackRate((r) => (r === 1.0 ? 0.75 : 1.0))}
                    className={`rounded-lg border px-2.5 py-1.5 font-mono text-xs font-semibold ${
                      playbackRate === 0.75
                        ? 'border-jade-400/55 bg-jade-400/15 text-jade-300'
                        : 'border-paper-200/15 bg-ink-900 text-paper-200'
                    }`}
                  >
                    {playbackRate === 0.75 ? '0.75x' : '1.0x'}
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleSceneAutoPlay}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                      isSceneAutoPlaying
                        ? 'bg-vermilion-500 text-paper-50'
                        : 'bg-lantern-400 text-ink-950 hover:bg-lantern-300'
                    }`}
                  >
                    {isSceneAutoPlaying ? (
                      <>
                        <Square className="h-3.5 w-3.5 fill-current" />
                        <span>Dừng</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>Phát cả đoạn</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Active Subtitle Spotlight Card */}
              <div className="relative z-10 mt-5 rounded-2xl border border-lantern-400/25 bg-ink-950/92 p-5 shadow-2xl backdrop-blur-md sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                        activeTurn.role === 'learner'
                          ? 'border border-jade-400/50 bg-jade-400/15 text-jade-300'
                          : 'border border-lantern-400/45 bg-lantern-400/15 text-lantern-300'
                      }`}
                    >
                      <span>{activeTurn.speaker}</span>
                      <span className="font-hanzi opacity-85">({activeTurn.speakerZh})</span>
                    </span>
                    {activeTurn.emotionTag && (
                      <span className="rounded-md bg-ink-850 px-2.5 py-1 text-[11px] italic text-paper-300">
                        {activeTurn.emotionTag}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        speakClip(activeTurn.hanzi, `turn-${activeTurn.id}`, playbackRate)
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-vermilion-500 px-3.5 py-2 text-xs font-semibold text-paper-50 shadow-vermilion hover:bg-vermilion-400"
                    >
                      <Volume2
                        className={`h-4 w-4 ${
                          speakingTag === `turn-${activeTurn.id}` ? 'animate-pulse' : ''
                        }`}
                      />
                      <span>Nghe thoại</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => speakClip(activeTurn.hanzi, `turn-slow-${activeTurn.id}`, 0.72)}
                      className="rounded-lg border border-paper-200/15 bg-ink-850 px-3 py-2 text-xs font-medium text-paper-200 hover:border-paper-200/35"
                    >
                      Chậm
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowSceneRecorder((v) => !v)}
                      aria-expanded={showSceneRecorder}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-all ${
                        showSceneRecorder
                          ? 'border-lantern-400 bg-lantern-400/20 text-lantern-300'
                          : 'border-paper-200/15 bg-ink-850 text-paper-200 hover:border-lantern-400/50 hover:text-lantern-300'
                      }`}
                    >
                      <Mic className="h-3.5 w-3.5" />
                      <span>Ghi âm &amp; Chấm %</span>
                      <PronunciationScoreBadge
                        score={progressApi.progress.pronunciationScores[activeTurn.id]}
                      />
                    </button>
                  </div>
                </div>

                {showSceneRecorder && (
                  <PronunciationRecorder
                    compact
                    className="mt-4"
                    target={{
                      id: activeTurn.id,
                      hanzi: activeTurn.hanzi,
                      pinyin: activeTurn.pinyin,
                      toneNumbers: activeTurn.toneNumbers,
                      vietnamese: activeTurn.vietnamese,
                    }}
                    progressApi={progressApi}
                    onClose={() => setShowSceneRecorder(false)}
                  />
                )}

                {/* Subtitle / Word Chips */}
                <div className="mt-5">
                  {showGloss && activeTurn.glosses.length > 0 ? (
                    <div>
                      <div className="flex flex-wrap items-end gap-2">
                        {activeTurn.glosses.map((g, idx) => {
                          const isTokenActive =
                            selectedSceneGloss?.hanzi === g.hanzi &&
                            selectedSceneGloss?.pinyin === g.pinyin;
                          const toneColor =
                            showToneColors && g.tone ? TONE_TEXT_CLASS[g.tone] : 'text-paper-50';

                          return (
                            <button
                              key={`${activeTurn.id}-g-${idx}`}
                              type="button"
                              onClick={() => {
                                setSelectedSceneGloss(g);
                                speakClip(g.hanzi, `gloss-${idx}`, 0.85);
                              }}
                              className={`hanzi-gloss-token border ${
                                isTokenActive
                                  ? 'border-lantern-400 bg-lantern-400/20 shadow-lantern'
                                  : 'border-paper-200/10 bg-ink-900/75 hover:border-lantern-400/45'
                              }`}
                            >
                              {showPinyin && (
                                <span
                                  className={`font-mono text-xs font-medium ${
                                    showToneColors && g.tone
                                      ? TONE_TEXT_CLASS[g.tone]
                                      : 'text-lantern-300'
                                  }`}
                                >
                                  {g.pinyin}
                                </span>
                              )}
                              {showHanzi && (
                                <span
                                  className={`font-hanzi text-2xl font-bold sm:text-3xl ${toneColor}`}
                                >
                                  {g.hanzi}
                                </span>
                              )}
                              <span className="mt-0.5 max-w-[110px] truncate text-[10px] text-paper-400">
                                {g.meaning}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {selectedSceneGloss && (
                        <div className="mt-3.5 inline-flex flex-wrap items-center gap-2.5 rounded-xl border border-lantern-400/40 bg-lantern-400/10 px-3.5 py-1.5 text-xs">
                          <Volume2 className="h-3.5 w-3.5 text-lantern-300" />
                          <span className="font-hanzi text-base font-bold text-paper-50">
                            {selectedSceneGloss.hanzi}
                          </span>
                          <span className="font-mono font-semibold text-lantern-300">
                            {selectedSceneGloss.pinyin}
                          </span>
                          <span className="text-paper-400">→</span>
                          <span className="font-medium text-paper-100">
                            {selectedSceneGloss.meaning}
                          </span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {showPinyin && (
                        <div className="font-mono text-base font-medium text-lantern-300">
                          {activeTurn.pinyin}
                        </div>
                      )}
                      {showHanzi && (
                        <div className="font-hanzi text-3xl font-bold tracking-wide text-paper-50 sm:text-4xl">
                          {activeTurn.hanzi}
                        </div>
                      )}
                    </div>
                  )}

                  {showVietnamese && (
                    <div className="mt-4 border-l-2 border-lantern-400/60 pl-3.5 text-base font-medium text-paper-200">
                      “{activeTurn.vietnamese}”
                    </div>
                  )}

                  {/* Collapsible Grammar & Sandhi Notes (De-cluttered by default) */}
                  {(activeTurn.grammarNote || activeTurn.sandhiNote) && (
                    <div className="mt-4">
                      <button
                        type="button"
                        onClick={() => setShowTurnNotes((v) => !v)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-paper-400 transition-colors hover:text-lantern-300"
                      >
                        <span>Ghi chú ngữ pháp &amp; biến điệu</span>
                        {showTurnNotes ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>

                      {showTurnNotes && (
                        <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                          {activeTurn.grammarNote && (
                            <div className="rounded-xl border border-jade-400/25 bg-jade-900/20 px-4 py-3 text-xs leading-relaxed text-paper-200">
                              <span className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-jade-300">
                                Ngữ pháp &amp; Ngữ dụng
                              </span>
                              {activeTurn.grammarNote}
                            </div>
                          )}
                          {activeTurn.sandhiNote && (
                            <div className="rounded-xl border border-lantern-400/25 bg-lantern-900/20 px-4 py-3 text-xs leading-relaxed text-paper-200">
                              <span className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-lantern-300">
                                Biến điệu (Connected Speech)
                              </span>
                              {activeTurn.sandhiNote}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Branching Decision Point */}
                {hasChoices && activeTurn.userChoices && (
                  <div className="mt-6 rounded-2xl border border-lantern-400/40 bg-ink-900/95 p-5">
                    <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-lantern-300">
                      <MessageSquareQuote className="h-4 w-4" />
                      <span>Chọn cách đáp phù hợp nhất</span>
                    </div>

                    <div className="grid gap-2.5">
                      {activeTurn.userChoices.map((choice) => {
                        const isPicked = currentChoice?.id === choice.id;
                        return (
                          <button
                            key={choice.id}
                            type="button"
                            onClick={() => handleChooseBranch(activeTurn, choice)}
                            className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition-all ${
                              isPicked
                                ? choice.isOptimal
                                  ? 'border-jade-400 bg-jade-400/12'
                                  : choice.register === 'awkward-calque'
                                    ? 'border-vermilion-400 bg-vermilion-500/12'
                                    : 'border-lantern-400 bg-lantern-400/12'
                                : 'border-paper-200/15 bg-ink-850/90 hover:border-lantern-400/45 hover:bg-ink-800'
                            }`}
                          >
                            <div>
                              {showHanzi && (
                                <div className="font-hanzi text-xl font-bold text-paper-50">
                                  {choice.hanzi}
                                </div>
                              )}
                              {showPinyin && (
                                <div className="mt-0.5 font-mono text-xs text-lantern-300">
                                  {choice.pinyin}
                                </div>
                              )}
                              <div className="mt-1 text-xs text-paper-300">{choice.vietnamese}</div>
                            </div>

                            <div className="flex items-center gap-2">
                              {isPicked && (
                                <span
                                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                                    REGISTER_BADGE_STYLE[choice.register]
                                  }`}
                                >
                                  {choice.registerLabelVi}
                                </span>
                              )}
                              <Volume2
                                className={`h-4 w-4 shrink-0 ${
                                  speakingTag === `choice-${choice.id}`
                                    ? 'animate-pulse text-lantern-300'
                                    : 'text-paper-400'
                                }`}
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {currentChoice && (
                      <div className="mt-3.5 rounded-xl border border-paper-200/15 bg-ink-950/90 p-3.5 text-xs leading-relaxed text-paper-200">
                        <div className="mb-1.5 flex items-center gap-2">
                          <span
                            className={`rounded-md border px-2 py-0.5 font-semibold ${
                              REGISTER_BADGE_STYLE[currentChoice.register]
                            }`}
                          >
                            {currentChoice.registerLabelVi}
                          </span>
                          {currentChoice.isOptimal && (
                            <span className="inline-flex items-center gap-1 font-semibold text-jade-300">
                              <Sparkles className="h-3.5 w-3.5" />
                              Chuẩn bản ngữ (+15 XP)
                            </span>
                          )}
                        </div>
                        <p>{currentChoice.academicFeedback}</p>
                      </div>
                    )}
                  </div>
                )}

                {/* Turn Navigation Footer */}
                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-paper-200/12 pt-4">
                  <button
                    type="button"
                    disabled={activeTurnIndex === 0}
                    onClick={() => goToTurn(activeTurnIndex - 1)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-paper-200/15 bg-ink-900 px-4 py-2 text-xs font-semibold text-paper-200 hover:border-paper-200/35 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    <span>Lượt trước</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    {activeScene.turns.map((t, idx) => (
                      <button
                        key={t.id}
                        type="button"
                        aria-label={`Đi tới lượt thoại ${idx + 1}`}
                        onClick={() => goToTurn(idx)}
                        className={`h-2 rounded-full transition-all ${
                          idx === activeTurnIndex
                            ? 'w-7 bg-lantern-400'
                            : idx <= maxUnlockedTurn
                              ? 'w-2.5 bg-jade-400/70 hover:bg-jade-300'
                              : 'w-2 bg-paper-200/20 hover:bg-paper-200/40'
                        }`}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleContinueAfterTurn}
                    disabled={hasChoices && !currentChoice}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-lantern-400 px-5 py-2 text-xs font-semibold text-ink-950 hover:bg-lantern-300 disabled:cursor-not-allowed disabled:bg-ink-700 disabled:text-paper-400"
                  >
                    <span>
                      {activeTurnIndex >= activeScene.turns.length - 1
                        ? 'Hoàn thành Màn'
                        : hasChoices && !currentChoice
                          ? 'Chọn 1 lời đáp'
                          : 'Tiếp tục'}
                    </span>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </SceneBackdrop>
          </div>

          {/* Scene Completion Banner */}
          {(sceneJustCompleted || isSceneCompleted) && (
            <div className="flex flex-col gap-4 rounded-2xl border border-jade-400/45 bg-gradient-to-r from-jade-900/35 via-ink-850 to-lantern-900/25 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <VermilionSeal chars="杀青" size="sm" rotate={-4} />
                <div>
                  <div className="font-mono text-[11px] uppercase tracking-wider text-jade-300">
                    Hoàn Thành Màn · {activeScene.hskTag}
                  </div>
                  <h3 className="font-display text-lg font-bold text-paper-50">
                    Đã chinh phục “{activeScene.titleVi}” (+90 XP)
                  </h3>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate('lab', { workshopTab: 'srs', sceneId: activeScene.id })
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-lantern-400/50 bg-lantern-400/15 px-4 py-2 text-xs font-semibold text-lantern-300 hover:bg-lantern-400/25"
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    <span>Ôn SRS cảnh này</span>
                  </button>
                )}
                {nextScene && (
                  <button
                    type="button"
                    onClick={() => handleSelectScene(nextScene.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-vermilion-500 px-4 py-2 text-xs font-semibold text-paper-50 shadow-vermilion hover:bg-vermilion-400"
                  >
                    <span>Cảnh 0{nextScene.sceneNumber}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Streamlined Single-Focus Lower Deck (Shadowing OR Full Script) */}
          <div className="surface-lacquer rounded-2xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-paper-200/10 pb-4">
              <div className="inline-flex rounded-xl border border-paper-200/12 bg-ink-950 p-1">
                <button
                  type="button"
                  onClick={() => setLowerSceneTab('shadowing')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                    lowerSceneTab === 'shadowing'
                      ? 'bg-lantern-400 text-ink-950'
                      : 'text-paper-400 hover:text-paper-200'
                  }`}
                >
                  <Mic className="h-3.5 w-3.5" />
                  <span>Luyện Nói Đuổi (Shadowing)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLowerSceneTab('transcript')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                    lowerSceneTab === 'transcript'
                      ? 'bg-lantern-400 text-ink-950'
                      : 'text-paper-400 hover:text-paper-200'
                  }`}
                >
                  <Clapperboard className="h-3.5 w-3.5" />
                  <span>Kịch Bản Toàn Cảnh ({activeScene.turns.length})</span>
                </button>
              </div>

              {lowerSceneTab === 'shadowing' && (
                <div className="inline-flex rounded-lg border border-paper-200/12 bg-ink-950 p-0.5 text-[11px]">
                  {speechRecSupported && (
                    <button
                      type="button"
                      onClick={() => setShadowMode('mic')}
                      className={`rounded-md px-2.5 py-1 font-semibold transition-colors ${
                        shadowMode === 'mic'
                          ? 'bg-vermilion-500 text-paper-50'
                          : 'text-paper-400 hover:text-paper-200'
                      }`}
                    >
                      Micro AI (zh-CN)
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShadowMode('self-check')}
                    className={`rounded-md px-2.5 py-1 font-semibold transition-colors ${
                      shadowMode === 'self-check'
                        ? 'bg-ink-700 text-paper-50'
                        : 'text-paper-400 hover:text-paper-200'
                    }`}
                  >
                    Tự Chấm Nhại Theo
                  </button>
                </div>
              )}
            </div>

            {lowerSceneTab === 'shadowing' ? (
              <div className="mt-4 space-y-4">
                <div className="rounded-xl border border-paper-200/10 bg-ink-950/75 p-4">
                  <div className="font-hanzi text-xl font-bold text-paper-50">
                    {activeTurn.hanzi}
                  </div>
                  <div className="mt-1 font-mono text-xs text-lantern-300">
                    {activeTurn.pinyin}
                  </div>
                </div>

                {shadowMode === 'mic' && speechRecSupported ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={handleToggleMicShadowing}
                        className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold transition-all ${
                          isListening
                            ? 'bg-vermilion-500 text-paper-50 shadow-vermilion animate-pulse'
                            : 'bg-jade-500 text-paper-50 hover:bg-jade-400'
                        }`}
                      >
                        {isListening ? (
                          <>
                            <MicOff className="h-4 w-4" />
                            <span>Đang nghe... (Dừng)</span>
                          </>
                        ) : (
                          <>
                            <Mic className="h-4 w-4" />
                            <span>Nói tiếng Trung</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => speakClip(activeTurn.hanzi, 'shadow-ref', 0.85)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-paper-200/15 bg-ink-900 px-3.5 py-2.5 text-xs font-medium text-paper-200 hover:border-paper-200/35"
                      >
                        <Volume2 className="h-3.5 w-3.5 text-lantern-300" />
                        <span>Nghe mẫu</span>
                      </button>
                    </div>

                    {speechError && (
                      <div className="flex items-start gap-2 rounded-xl border border-vermilion-500/40 bg-vermilion-900/20 p-3 text-xs text-paper-200">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-vermilion-400" />
                        <div>
                          <p>{speechError}</p>
                          <button
                            type="button"
                            onClick={() => setShadowMode('self-check')}
                            className="mt-1 font-semibold text-lantern-300 underline"
                          >
                            Chuyển sang Tự Chấm Nhại Theo →
                          </button>
                        </div>
                      </div>
                    )}

                    {spokenTranscript && similarityReport && (
                      <div className="rounded-xl border border-paper-200/15 bg-ink-900/85 p-4">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono text-paper-400">Nghe được:</span>
                          <span
                            className={`font-mono font-bold ${
                              similarityReport.percent >= 75
                                ? 'text-jade-300'
                                : similarityReport.percent >= 45
                                  ? 'text-lantern-300'
                                  : 'text-vermilion-400'
                            }`}
                          >
                            Độ khớp: {similarityReport.percent}%
                          </span>
                        </div>
                        <div className="mt-1 font-hanzi text-lg text-paper-100">
                          {spokenTranscript}
                        </div>
                        <div className="mt-2.5 flex flex-wrap gap-1">
                          {similarityReport.targetChars.map((ch, idx) => (
                            <span
                              key={`${ch}-${idx}`}
                              className={`rounded px-1.5 py-0.5 font-hanzi text-sm font-semibold ${
                                similarityReport.matchedChars.has(ch)
                                  ? 'bg-jade-400/20 text-jade-300'
                                  : 'bg-vermilion-500/20 text-vermilion-400'
                              }`}
                            >
                              {ch}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={handleStartSelfCheckCadence}
                        className="inline-flex items-center gap-2 rounded-xl bg-lantern-400 px-4 py-2.5 text-xs font-semibold text-ink-950 hover:bg-lantern-300"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>
                          {cadenceStep === 'idle' ? 'Vòng Nghe → Nhại' : 'Chạy lại'}
                        </span>
                      </button>
                      {cadenceStep !== 'idle' && (
                        <button
                          type="button"
                          onClick={() => {
                            stopAllPlayback();
                            setCadenceStep('idle');
                            setCadenceProgress(0);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-paper-200/15 px-3 py-2.5 text-xs text-paper-300"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Đặt lại</span>
                        </button>
                      )}
                    </div>

                    {cadenceStep !== 'idle' && (
                      <div className="rounded-xl border border-paper-200/12 bg-ink-900/90 p-4">
                        <div className="mb-2 flex items-center justify-between text-xs font-semibold">
                          <span className="text-lantern-300">
                            {cadenceStep === 'listening' && '1/3: Nghe ngữ điệu mẫu...'}
                            {cadenceStep === 'repeating' && '2/3: Đọc to thành tiếng!'}
                            {cadenceStep === 'rate' && '3/3: Tự đánh giá độ trôi chảy'}
                          </span>
                          {cadenceStep === 'repeating' && (
                            <span className="font-mono text-jade-300">{cadenceProgress}%</span>
                          )}
                        </div>

                        {cadenceStep === 'repeating' && (
                          <div className="h-2 overflow-hidden rounded-full bg-ink-950">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-jade-400 to-lantern-400 transition-all duration-75"
                              style={{ width: `${cadenceProgress}%` }}
                            />
                          </div>
                        )}

                        {cadenceStep === 'rate' && (
                          <div className="mt-3 grid grid-cols-3 gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setSelfCheckFeedback('Thử nghe chậm 0.75x rồi nhại lại nhé!');
                                setCadenceStep('idle');
                              }}
                              className="rounded-lg border border-vermilion-500/40 bg-vermilion-500/15 py-2 text-xs font-semibold text-vermilion-400"
                            >
                              Luyện lại
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                playUiChime('correct');
                                progressApi.awardXp(5);
                                setSelfCheckFeedback('Khá tự nhiên! (+5 XP)');
                                setCadenceStep('idle');
                              }}
                              className="rounded-lg border border-lantern-400/40 bg-lantern-400/15 py-2 text-xs font-semibold text-lantern-300"
                            >
                              Khá tốt (+5 XP)
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                playUiChime('correct');
                                progressApi.awardXp(10);
                                setSelfCheckFeedback('Rất trôi chảy & chuẩn nhịp! (+10 XP)');
                                setCadenceStep('idle');
                              }}
                              className="rounded-lg border border-jade-400/40 bg-jade-400/15 py-2 text-xs font-semibold text-jade-300"
                            >
                              Trôi chảy (+10 XP)
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {selfCheckFeedback && (
                      <div className="rounded-xl border border-jade-400/30 bg-jade-900/20 px-4 py-2 text-xs text-jade-300">
                        {selfCheckFeedback}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-4 max-h-[300px] space-y-2 overflow-y-auto pr-1">
                {activeScene.turns.map((turn, idx) => {
                  const isCurrent = idx === activeTurnIndex;
                  const isBranchTurn = Boolean(turn.userChoices && turn.userChoices.length > 0);
                  const picked = selectedChoicesByTurn[turn.id];
                  return (
                    <button
                      key={turn.id}
                      type="button"
                      onClick={() => goToTurn(idx)}
                      className={`flex w-full items-start justify-between gap-3 rounded-xl border p-3 text-left transition-all ${
                        isCurrent
                          ? 'border-lantern-400/70 bg-lantern-400/12'
                          : 'border-paper-200/10 bg-ink-900/65 hover:border-paper-200/25'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="font-mono font-semibold text-paper-400">
                            0{idx + 1}
                          </span>
                          <span
                            className={`font-semibold ${
                              turn.role === 'learner' ? 'text-jade-300' : 'text-lantern-300'
                            }`}
                          >
                            {turn.speaker}
                          </span>
                          {isBranchTurn && (
                            <span className="rounded bg-vermilion-500/20 px-1.5 py-0.5 font-mono text-[10px] text-vermilion-400">
                              {picked ? 'Đã chọn' : 'Điểm rẽ'}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 truncate font-hanzi text-base font-bold text-paper-100">
                          {turn.hanzi}
                        </div>
                        <div className="truncate text-xs text-paper-400">{turn.vietnamese}</div>
                      </div>
                      <Play
                        className={`mt-1 h-3.5 w-3.5 shrink-0 ${
                          isCurrent ? 'text-lantern-300' : 'text-paper-500'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      <InkWashDivider
        labelZh="身临其境"
        labelVi="Mở rộng giao tiếp & củng cố thẻ nhớ"
        className="mt-12"
      />
    </section>
  );
};

export default CinematicDialogueStudio;
