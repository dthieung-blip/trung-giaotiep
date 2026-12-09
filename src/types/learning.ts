/**
 * Single Source of Truth TypeScript Contracts
 * 语影学堂 (Yǔyǐng Academy — Hán Ngữ Điện Ảnh)
 */

export type AppSection = 'course' | 'overview' | 'phrases' | 'phonetics' | 'cinema' | 'lab' | 'roadmap';

export type PinyinDisplayMode = 'full' | 'hover' | 'hidden';
export type VocabTopicTag = 'greeting' | 'dining' | 'travel' | 'shopping' | 'social' | 'lifestyle' | 'core';

export interface NavigationPayload {
  sceneId?: string;
  phoneticsTab?: 'tones' | 'sandhi' | 'phonemes' | 'quiz' | 'pinyin';
  workshopTab?: 'syntax' | 'srs' | 'inkpad';
  grammarId?: string;
  scrollToFramework?: boolean;
  phraseCategoryId?: string;
  cinemaMode?: 'movies' | 'songs' | 'scenes';
  mediaItemId?: string;
  lessonId?: string;
  courseTab?: 'lessons' | 'roadmap';
  cinemaLevel?: 'all' | 'A1' | 'A2' | 'B1';
  vocabTopic?: VocabTopicTag | 'all';
}

export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2';
export type HskLevel = 'HSK 1' | 'HSK 2' | 'HSK 3' | 'HSK 4';
export type ToneNumber = 1 | 2 | 3 | 4 | 5;

/* ============================================================================
 * 1. CURRICULUM, PEDAGOGY & GRAMMAR (src/data/curriculum.ts)
 * ========================================================================== */

export interface MethodologyPillar {
  id: string;
  indexLabel: string;
  titleVi: string;
  titleZh: string;
  subtitleVi: string;
  descriptionVi: string;
  keyMechanism: string;
  iconKey: 'waveform' | 'film' | 'message' | 'layers';
}

export interface CanDoMilestone {
  id: string;
  code: string;
  cefr: CefrLevel;
  statementVi: string;
  sampleZh: string;
  samplePinyin: string;
}

export interface LessonModule {
  id: string;
  code: string;
  titleVi: string;
  titleZh: string;
  pinyinTitle: string;
  durationMinutes: number;
  focusTags: string[];
  objectivesVi: string[];
  linkedSceneId?: string;
  linkedGrammarIds?: string[];
}

export interface CurriculumStage {
  id: string;
  stageNumber: 1 | 2 | 3 | 4;
  titleVi: string;
  titleZh: string;
  subtitleVi: string;
  cefrLevel: CefrLevel;
  hskLevel: string;
  estimatedHours: number;
  accentColor: 'vermilion' | 'lantern' | 'jade' | 'cobalt';
  coreCompetencies: string[];
  canDoMilestones: CanDoMilestone[];
  modules: LessonModule[];
}

export interface GrammarExample {
  hanzi: string;
  pinyin: string;
  vietnamese: string;
  literalGloss?: string;
}

export interface GrammarPattern {
  id: string;
  code: string;
  titleVi: string;
  titleZh: string;
  formula: string;
  level: HskLevel;
  cefr: CefrLevel;
  explanationVi: string;
  vietnameseTrapVi: string;
  examples: GrammarExample[];
}

/* ============================================================================
 * 2. ACOUSTIC PHONETICS, TONES & SANDHI (src/data/phonetics.ts)
 * ========================================================================== */

export interface ToneInfo {
  tone: ToneNumber;
  nameVi: string;
  nameZh: string;
  chaoCode: string;
  /** Normalized [x (0..1), chaoPitch (1..5)] coordinates for SVG contour drawing */
  chaoPoints: [number, number][];
  /** 1D Chao pitch levels (1..5) for direct Web Audio F0 pitch synthesis */
  audioContour: number[];
  markSymbol: string;
  pitchNoteIpa: string;
  contourDescriptionVi: string;
  vietnameseComparisonVi: string;
  example: {
    syllable: string;
    hanzi: string;
    pinyin: string;
    meaningVi: string;
  };
  extraExamples?: {
    hanzi: string;
    pinyin: string;
    meaningVi: string;
  }[];
  colorHex: string;
}

export interface ToneSandhiExample {
  id: string;
  hanzi: string;
  meaningVi: string;
  underlyingPinyin: string;
  underlyingTones: ToneNumber[];
  surfacePinyin: string;
  surfaceTones: ToneNumber[];
  surfaceContour: number[];
  noteVi: string;
}

export interface ToneSandhiRule {
  id: string;
  code: string;
  titleVi: string;
  titleZh: string;
  formula: string;
  ruleExplanationVi: string;
  vietnameseTipVi: string;
  examples: ToneSandhiExample[];
}

export interface MinimalPairWord {
  hanzi: string;
  pinyin: string;
  meaningVi: string;
}

export interface PhonemeItem {
  id: string;
  pinyin: string;
  ipa: string;
  category: 'initial' | 'final';
  groupLabelVi: string;
  placeOfArticulationVi: string;
  mannerOfArticulationVi: string;
  articulatoryCueVi: string;
  vietnameseContrastVi: string;
  commonVietnameseErrorVi: string;
  sampleWord: MinimalPairWord;
  minimalPair: {
    a: MinimalPairWord;
    b: MinimalPairWord;
    contrastNoteVi: string;
  };
  difficulty: 'high' | 'medium';
}

export interface ToneQuizOption {
  id: string;
  label: string;
  pinyin: string;
  toneDisplay: string;
}

export interface ToneQuizItem {
  id: string;
  mode: 'single-tone' | 'sandhi-pair';
  promptVi: string;
  audioTextZh: string;
  chaoContour: number[];
  hanzi: string;
  options: ToneQuizOption[];
  correctOptionId: string;
  explanationVi: string;
}

export interface PinyinChartItem {
  id: string;
  symbol: string;
  kind: 'initial' | 'final';
  groupVi: string;
  ipa: string;
  sampleHanzi: string;
  samplePinyin: string;
  cueVi: string;
}

/* ============================================================================
 * 3. CINEMATIC INTERACTIVE DIALOGUE SCENES (src/data/dialogues.ts)
 * ========================================================================== */

export type BackdropTheme =
  | 'beijing-hutong'
  | 'chengdu-teahouse'
  | 'highspeed-rail'
  | 'night-market'
  | 'shanghai-studio';

export interface WordGloss {
  hanzi: string;
  pinyin: string;
  meaning: string;
  tone?: ToneNumber;
}

export interface DialogueChoice {
  id: string;
  hanzi: string;
  pinyin: string;
  vietnamese: string;
  register: 'natural' | 'formal' | 'casual' | 'awkward-calque';
  registerLabelVi: string;
  isOptimal: boolean;
  academicFeedback: string;
  nextTurnId?: string;
}

export interface DialogueTurn {
  id: string;
  speaker: string;
  speakerZh: string;
  role: 'npc' | 'learner';
  emotionTag?: string;
  hanzi: string;
  pinyin: string;
  toneNumbers: string;
  vietnamese: string;
  glosses: WordGloss[];
  grammarNote?: string;
  sandhiNote?: string;
  userChoices?: DialogueChoice[];
}

export interface DialogueScene {
  id: string;
  sceneNumber: number;
  titleVi: string;
  titleZh: string;
  pinyinTitle: string;
  location: string;
  atmosphereTag: string;
  level: CefrLevel;
  hskTag: string;
  durationLabel: string;
  synopsisVi: string;
  culturalContext: string;
  backdropTheme: BackdropTheme;
  characters: {
    name: string;
    nameZh: string;
    roleVi: string;
  }[];
  turns: DialogueTurn[];
}

/* ============================================================================
 * 4. VOCABULARY, RADICALS (CHIẾT TỰ) & SYNTAX LAB (src/data/vocabulary.ts)
 * ========================================================================== */

export interface RadicalPart {
  char: string;
  nameVi: string;
  meaningVi: string;
  role?: 'semantic' | 'phonetic' | 'structural';
}

export interface VocabCard {
  id: string;
  hanzi: string;
  pinyin: string;
  toneNumbers: string;
  ipa: string;
  vietnamese: string;
  partOfSpeech: string;
  hskLevel: HskLevel;
  sceneId: string;
  topicTag?: VocabTopicTag;
  lessonId?: string;
  radicals: RadicalPart[];
  etymologyNote: string;
  exampleZh: string;
  examplePinyin: string;
  exampleVi: string;
}

export interface SyntaxToken {
  id: string;
  hanzi: string;
  pinyin: string;
  role: string;
}

export interface SyntaxExercise {
  id: string;
  grammarPoint: string;
  level: HskLevel;
  promptVi: string;
  vietnameseCalqueTrap: string;
  tokens: SyntaxToken[];
  correctOrder: string[];
  correctSentenceZh: string;
  correctSentencePinyin: string;
  explanationVi: string;
  contrastiveErrorTip: string;
}

/* ============================================================================
 * 5. BASIC EVERYDAY PHRASES (src/data/phrases.ts)
 * ========================================================================== */

export interface PhraseCategory {
  id: string;
  titleVi: string;
  titleZh: string;
  pinyinTitle: string;
  subtitleVi: string;
  iconKey: 'greeting' | 'polite' | 'dining' | 'travel' | 'shopping' | 'daily';
  accentColor: 'vermilion' | 'lantern' | 'jade' | 'cobalt';
}

export interface BasicPhrase {
  id: string;
  categoryId: string;
  hanzi: string;
  pinyin: string;
  toneNumbers: string;
  vietnamese: string;
  literalVi?: string;
  register: 'casual' | 'polite' | 'neutral';
  hskLevel: HskLevel;
  sandhiNote?: string;
  usageTip?: string;
}

/* ============================================================================
 * 6. CINEMA MOVIES & SONGS LEARNING (src/data/cinemaMedia.ts)
 * ========================================================================== */

export type CinemaMediaType = 'movie' | 'song';

export interface MediaClozeOption {
  hanzi: string;
  pinyin: string;
  meaningVi: string;
}

export interface MediaClozeWord {
  hanzi: string;
  pinyin: string;
  meaningVi: string;
  distractors: MediaClozeOption[];
}

export interface MediaLine {
  id: string;
  speakerOrPart?: string;
  hanzi: string;
  pinyin: string;
  toneNumbers: string;
  vietnamese: string;
  glosses: WordGloss[];
  speakingTip: string;
  sandhiNote?: string;
  clozeWord: MediaClozeWord;
}

export interface MediaRealLifeBridge {
  id: string;
  expressionZh: string;
  expressionPinyin: string;
  meaningVi: string;
  situationVi: string;
  exampleZh: string;
  examplePinyin: string;
  exampleVi: string;
}

export interface CinemaMediaItem {
  id: string;
  type: CinemaMediaType;
  titleVi: string;
  titleZh: string;
  pinyinTitle: string;
  creatorOrYear: string;
  moodTag: string;
  level: CefrLevel;
  hskTag: string;
  backdropTheme: BackdropTheme;
  synopsisVi: string;
  lines: MediaLine[];
  realLifeBridges: MediaRealLifeBridge[];
}

/* ============================================================================
 * 7. PRONUNCIATION RECORDING & ACOUSTIC SCORING (src/utils/pronunciationEngine.ts)
 * ========================================================================== */

export type PronunciationTier = 'excellent' | 'good' | 'fair' | 'retry';

export interface PronunciationTarget {
  id: string;
  hanzi: string;
  pinyin: string;
  toneNumbers?: string;
  vietnamese?: string;
}

export interface PronunciationResult {
  overallScore: number;
  asrScore: number | null;
  toneScore: number;
  clarityScore: number;
  recognizedText: string;
  targetHanzi: string;
  audioUrl: string | null;
  durationMs: number;
  hasVoice: boolean;
  mode: 'asr+f0' | 'f0-only';
  userContour: [number, number][];
  targetContour: [number, number][];
  feedbackVi: string;
  tier: PronunciationTier;
}

/* ============================================================================
 * 8. MULTI-LEARNER AUTH & SESSION (src/utils/authStorage.ts, src/hooks/useAuth.ts)
 * ========================================================================== */

export type LearnerAvatarColor = 'vermilion' | 'lantern' | 'jade' | 'cobalt';

export interface LearnerAccount {
  id: string;
  username: string;
  displayName: string;
  normalizedUsername: string;
  saltHex: string;
  passwordHashHex: string;
  avatarColor: LearnerAvatarColor;
  createdAt: number;
  lastLoginAt: number;
}

export interface AuthSession {
  userId: string;
  username: string;
  displayName: string;
  avatarColor: LearnerAvatarColor;
  createdAt: number;
}

export interface SavedAccountSummary {
  id: string;
  username: string;
  displayName: string;
  avatarColor: LearnerAvatarColor;
  lastLoginAt: number;
}

/* ============================================================================
 * 9. GUIDED COURSE LESSONS A0–A1 (src/data/lessons.ts)
 * ========================================================================== */

export type GuidedLessonStageId = 'stage-0' | 'stage-1';

export interface HskkMiniPrompt {
  taskType: 'repeat' | 'qa' | 'mini-speech';
  instructionVi: string;
  promptZh: string;
  promptPinyin: string;
  promptVi: string;
  sampleAnswerZh: string;
  sampleAnswerPinyin: string;
  sampleAnswerVi: string;
  toneNumbers: string;
}

export interface GuidedLesson {
  id: string;
  code: string;
  stageId: GuidedLessonStageId;
  order: number;
  level: 'A0' | 'A1';
  hskTag: string;
  titleVi: string;
  titleZh: string;
  pinyinTitle: string;
  durationMin: number;
  objectiveVi: string;
  step1Phonetics: {
    titleVi: string;
    focusTipVi: string;
    toneIds?: ToneNumber[];
    sandhiRuleIds?: string[];
    phonemeIds?: string[];
    quizIds?: string[];
  };
  step2Core: {
    titleVi: string;
    phraseIds: string[];
    vocabIds: string[];
    grammarTipVi: string;
    formulaZh?: string;
  };
  step3Practice: {
    titleVi: string;
    syntaxIds: string[];
    quizIds?: string[];
  };
  step4Output: {
    titleVi: string;
    sceneId?: string;
    mediaId?: string;
    hskkPrompt: HskkMiniPrompt;
  };
}

/* ============================================================================
 * 10. LEARNER PROGRESS & SM-2-LITE SRS (src/hooks/useProgress.ts)
 * ========================================================================== */

export type SrsRating = 'again' | 'good' | 'easy';

export interface SrsCardState {
  cardId: string;
  ease: number;
  /** Interval in days (0 = due today / relearn) */
  interval: number;
  repetitions: number;
  /** Unix timestamp (ms) for next scheduled review */
  nextReview: number;
  lastRating?: SrsRating;
}

export interface LearnerProgress {
  completedScenes: string[];
  masteredPhonemes: string[];
  masteredPhrases: string[];
  completedMediaIds: string[];
  completedLessons: string[];
  lessonStepProgress: Record<string, number[]>;
  pinyinMode: PinyinDisplayMode;
  pronunciationScores: Record<string, number>;
  srsCards: Record<string, SrsCardState>;
  completedSyntaxIds: string[];
  toneQuizBestScore: number;
  xp: number;
  streakDays: number;
  lastActiveDate: string;
}
