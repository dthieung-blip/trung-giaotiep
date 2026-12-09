import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  AudioLines,
  BookMarked,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock,
  Film,
  GraduationCap,
  Layers,
  Play,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type {
  AppSection,
  BackdropTheme,
  CurriculumStage,
  HskLevel,
  LessonModule,
  NavigationPayload,
} from '../types/learning';
import type { UseProgressReturn } from '../hooks/useProgress';
import { CURRICULUM_STAGES, GRAMMAR_PATTERNS } from '../data/curriculum';
import { DIALOGUE_SCENES } from '../data/dialogues';
import { speakMandarin } from '../utils/audioEngine';
import { InkWashDivider, SceneBackdrop } from './CinemaArt';

export interface RoadmapViewProps {
  onNavigate: (section: AppSection, payload?: NavigationPayload) => void;
  progressApi: UseProgressReturn;
  initialGrammarId?: string;
  /** Set true when rendered inside GuidedCourseStudio's second tab to avoid redundant page padding */
  embedded?: boolean;
}

/** Direct deep-link mapping from roadmap modules to V4 Guided Course lessons */
const MODULE_GUIDED_LESSON_MAP: Record<string, { lessonId: string; code: string }> = {
  'mod-1-1': { lessonId: 'lesson-0-1', code: '0.1' },
  'mod-1-2': { lessonId: 'lesson-0-3', code: '0.3' },
  'mod-1-3': { lessonId: 'lesson-1-1', code: '1.1' },
  'mod-2-1': { lessonId: 'lesson-1-3', code: '1.3' },
  'mod-2-2': { lessonId: 'lesson-1-4', code: '1.4' },
  'mod-3-1': { lessonId: 'lesson-1-5', code: '1.5' },
};

const STAGE_GUIDED_ENTRY: Partial<Record<CurriculumStage['stageNumber'], { lessonId: string; label: string }>> = {
  1: { lessonId: 'lesson-0-1', label: 'Vào Khóa A0–A1 (Bài 0.1)' },
  2: { lessonId: 'lesson-1-3', label: 'Học Bài 1.3 (Ẩm thực & Gọi món)' },
};

const STAGE_ACCENTS: Record<
  CurriculumStage['accentColor'],
  {
    ring: string;
    text: string;
    badge: string;
    bar: string;
    backdrop: BackdropTheme;
  }
> = {
  vermilion: {
    ring: 'border-vermilion-500/60 shadow-vermilion',
    text: 'text-vermilion-400',
    badge: 'border-vermilion-500/40 bg-vermilion-500/15 text-vermilion-300',
    bar: 'bg-vermilion-500',
    backdrop: 'beijing-hutong',
  },
  lantern: {
    ring: 'border-lantern-400/60 shadow-lantern',
    text: 'text-lantern-300',
    badge: 'border-lantern-400/40 bg-lantern-400/15 text-lantern-300',
    bar: 'bg-lantern-400',
    backdrop: 'chengdu-teahouse',
  },
  jade: {
    ring: 'border-jade-400/60 shadow-jade',
    text: 'text-jade-300',
    badge: 'border-jade-400/40 bg-jade-400/15 text-jade-300',
    bar: 'bg-jade-400',
    backdrop: 'night-market',
  },
  cobalt: {
    ring: 'border-[#6B9CE8]/60 shadow-[0_0_32px_-8px_rgba(107,156,232,0.35)]',
    text: 'text-[#8AB4F8]',
    badge: 'border-[#6B9CE8]/40 bg-[#6B9CE8]/15 text-[#8AB4F8]',
    bar: 'bg-[#6B9CE8]',
    backdrop: 'shanghai-studio',
  },
};

export const RoadmapView: React.FC<RoadmapViewProps> = ({
  onNavigate,
  progressApi,
  initialGrammarId,
  embedded = false,
}) => {
  const { progress, levelInfo } = progressApi;
  const completedLessons = progress.completedLessons ?? [];

  const [selectedStageId, setSelectedStageId] = useState<string>(CURRICULUM_STAGES[0]?.id ?? 'stage-1');
  const [expandedModuleId, setExpandedModuleId] = useState<string | null>(null);
  const [showStageCanDo, setShowStageCanDo] = useState(false);
  const [expandedGrammarId, setExpandedGrammarId] = useState<string | null>(initialGrammarId ?? null);
  const [grammarFilter, setGrammarFilter] = useState<'ALL' | HskLevel>('ALL');
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const grammarSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialGrammarId) {
      setGrammarFilter('ALL');
      setExpandedGrammarId(initialGrammarId);
      window.setTimeout(() => {
        grammarSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    }
  }, [initialGrammarId]);

  const sceneMap = useMemo(() => new Map(DIALOGUE_SCENES.map((s) => [s.id, s])), []);

  const activeStage = useMemo(
    () => CURRICULUM_STAGES.find((s) => s.id === selectedStageId) ?? CURRICULUM_STAGES[0],
    [selectedStageId],
  );

  const handleStageChange = (stageId: string) => {
    setSelectedStageId(stageId);
    setExpandedModuleId(null);
    setShowStageCanDo(false);
  };

  const isModuleCompleted = (mod: LessonModule, stageNumber: number): boolean => {
    const linkedLesson = MODULE_GUIDED_LESSON_MAP[mod.id];
    if (linkedLesson && completedLessons.includes(linkedLesson.lessonId)) return true;

    if (mod.id === 'mod-1-1') return progress.toneQuizBestScore >= 60;
    if (mod.id === 'mod-1-2') return progress.masteredPhonemes.length >= 4;
    if (mod.linkedSceneId) return progress.completedScenes.includes(mod.linkedSceneId);
    if (mod.linkedGrammarIds && mod.linkedGrammarIds.length > 0) {
      return progress.completedSyntaxIds.length >= stageNumber * 2;
    }
    return progress.xp >= stageNumber * 250;
  };

  const getStageCompletion = (stage: CurriculumStage) => {
    let completed = 0;
    for (const mod of stage.modules) {
      if (isModuleCompleted(mod, stage.stageNumber)) completed += 1;
    }
    const total = stage.modules.length;
    return {
      completedCount: completed,
      totalCount: total,
      percent: total > 0 ? Math.round((completed / total) * 100) : 0,
    };
  };

  const handleSpeak = (key: string, hanzi: string) => {
    setSpeakingKey(key);
    speakMandarin(hanzi, {
      rate: 0.88,
      onEnd: () => setSpeakingKey((cur) => (cur === key ? null : cur)),
    });
  };

  const handleJumpToGrammar = (grammarId: string) => {
    setGrammarFilter('ALL');
    setExpandedGrammarId(grammarId);
    grammarSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handlePracticeModule = (mod: LessonModule) => {
    if (mod.id === 'mod-1-1') {
      onNavigate('phonetics', { phoneticsTab: 'tones' });
      return;
    }
    if (mod.id === 'mod-1-2') {
      onNavigate('phonetics', { phoneticsTab: 'phonemes' });
      return;
    }
    if (mod.linkedSceneId) {
      onNavigate('cinema', { cinemaMode: 'scenes', sceneId: mod.linkedSceneId });
      return;
    }
    if (mod.linkedGrammarIds && mod.linkedGrammarIds.length > 0) {
      onNavigate('lab', { workshopTab: 'syntax' });
      return;
    }
    onNavigate('lab', { workshopTab: 'srs' });
  };

  const handleStagePrimaryAction = () => {
    const guidedEntry = STAGE_GUIDED_ENTRY[activeStage.stageNumber];
    if (guidedEntry) {
      onNavigate('course', { courseTab: 'lessons', lessonId: guidedEntry.lessonId });
      return;
    }
    const firstMod = activeStage.modules[0];
    if (firstMod) handlePracticeModule(firstMod);
  };

  const getPracticeActionMeta = (mod: LessonModule): { label: string; icon: React.ReactNode } => {
    if (mod.id === 'mod-1-1') return { label: 'Luyện Thanh điệu', icon: <AudioLines className="h-3.5 w-3.5" /> };
    if (mod.id === 'mod-1-2') return { label: 'Luyện Phụ âm', icon: <AudioLines className="h-3.5 w-3.5" /> };
    if (mod.linkedSceneId) return { label: 'Vào Màn Phim', icon: <Film className="h-3.5 w-3.5" /> };
    if (mod.linkedGrammarIds && mod.linkedGrammarIds.length > 0) {
      return { label: 'Ghép Câu', icon: <Layers className="h-3.5 w-3.5" /> };
    }
    return { label: 'Ôn Thẻ SRS', icon: <Sparkles className="h-3.5 w-3.5" /> };
  };

  const filteredGrammar = useMemo(() => {
    if (grammarFilter === 'ALL') return GRAMMAR_PATTERNS;
    return GRAMMAR_PATTERNS.filter((g) => g.level === grammarFilter);
  }, [grammarFilter]);

  const accent = STAGE_ACCENTS[activeStage.accentColor];
  const stageGuidedEntry = STAGE_GUIDED_ENTRY[activeStage.stageNumber];

  return (
    <div
      className={
        embedded
          ? 'py-2'
          : 'mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10'
      }
    >
      {/* Compact Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-lantern-300">
            CEFR A1–B2 · Tân HSK 3.0
          </p>
          <h2 className="mt-1.5 font-display text-2xl font-semibold text-paper-100 sm:text-3xl">
            Lộ Trình <span className="text-gradient-gold">4 Giai Đoạn</span> &amp; Ngữ Pháp Cốt Lõi
          </h2>
          <p className="mt-1.5 text-sm text-paper-300">
            Bức tranh toàn cảnh A0–B2 — chạm trực tiếp để vào bài học dẫn dắt hoặc phòng luyện tập tương ứng.
          </p>
        </div>

        {/* Minimal inline progress pill */}
        <div className="inline-flex flex-wrap items-center gap-3 rounded-xl border border-paper-200/10 bg-ink-900/80 px-4 py-2.5 text-xs text-paper-300">
          <span className="font-semibold text-paper-100">{levelInfo.titleVi}</span>
          <span className="text-paper-500">·</span>
          <span className="font-mono">
            <strong className="text-vermilion-400">{completedLessons.length}</strong>/10 bài
          </span>
          <span className="font-mono">
            <strong className="text-lantern-300">{progress.completedScenes.length}</strong>/5 màn
          </span>
          <span className="font-mono">
            <strong className="text-jade-300">{progress.masteredPhonemes.length}</strong>/18 âm
          </span>
        </div>
      </div>

      {/* 4-Stage Clean Selector */}
      <div className="mt-7 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {CURRICULUM_STAGES.map((stage) => {
          const stAccent = STAGE_ACCENTS[stage.accentColor];
          const isSelected = stage.id === activeStage.id;
          const stats = getStageCompletion(stage);

          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => handleStageChange(stage.id)}
              className={`group flex flex-col justify-between rounded-2xl border p-5 text-left transition-all duration-200 ${
                isSelected
                  ? `bg-ink-850/95 ${stAccent.ring}`
                  : 'border-paper-200/10 bg-ink-900/65 hover:border-paper-200/25 hover:bg-ink-850/75'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold ${stAccent.badge}`}>
                    0{stage.stageNumber} · {stage.cefrLevel}
                  </span>
                  <span className="font-hanzi text-sm text-paper-400 group-hover:text-paper-200 transition-colors">
                    {stage.titleZh}
                  </span>
                </div>

                <h3 className="mt-3.5 font-display text-lg font-semibold text-paper-100">
                  {stage.titleVi}
                </h3>
                <p className="mt-1 line-clamp-1 text-xs text-paper-400">
                  {stage.hskLevel} · ~{stage.estimatedHours} giờ
                </p>
              </div>

              <div className="mt-4">
                <div className="flex items-center justify-between font-mono text-[11px] text-paper-400">
                  <span>Tiến độ</span>
                  <span className={stats.percent > 0 ? stAccent.text : ''}>
                    {stats.completedCount}/{stats.totalCount}
                  </span>
                </div>
                <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-ink-950">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${stAccent.bar}`}
                    style={{ width: `${Math.max(stats.percent, isSelected ? 10 : 0)}%` }}
                  />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Stage Content Panel */}
      <AnimatePresence mode="wait">
        <motion.section
          key={activeStage.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.24 }}
          className="mt-7 overflow-hidden rounded-3xl border border-paper-200/12 bg-ink-900/90"
        >
          {/* Sleek Stage Header Banner */}
          <SceneBackdrop theme={accent.backdrop} intensity="card" className="border-b border-paper-200/10">
            <div className="flex flex-col justify-between gap-5 px-6 py-7 sm:flex-row sm:items-end sm:px-8">
              <div>
                <div className="flex items-center gap-2">
                  <span className={`rounded-md border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${accent.badge}`}>
                    {activeStage.hskLevel} · {activeStage.cefrLevel}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-xs text-paper-300">
                    <Clock className="h-3.5 w-3.5 text-lantern-400" />
                    ~{activeStage.estimatedHours} giờ
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-baseline gap-3">
                  <h3 className="font-display text-2xl font-semibold text-paper-100 sm:text-3xl">
                    {activeStage.titleVi}
                  </h3>
                  <span className="font-hanzi text-xl text-lantern-300/90">{activeStage.titleZh}</span>
                </div>
                <p className="mt-1.5 max-w-2xl text-sm text-paper-200/90">{activeStage.subtitleVi}</p>
              </div>

              <button
                type="button"
                onClick={handleStagePrimaryAction}
                className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-vermilion-500 to-vermilion-600 px-5 py-3 text-sm font-semibold text-paper-50 shadow-vermilion transition-transform hover:-translate-y-0.5"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>
                  {stageGuidedEntry ? stageGuidedEntry.label : `Bắt đầu Giai đoạn ${activeStage.stageNumber}`}
                </span>
              </button>
            </div>
          </SceneBackdrop>

          {/* Clean Lesson Modules List */}
          <div className="p-6 sm:p-8">
            <div className="space-y-3.5">
              {activeStage.modules.map((mod) => {
                const done = isModuleCompleted(mod, activeStage.stageNumber);
                const isExpanded = expandedModuleId === mod.id;
                const linkedScene = mod.linkedSceneId ? sceneMap.get(mod.linkedSceneId) : undefined;
                const linkedGuided = MODULE_GUIDED_LESSON_MAP[mod.id];
                const actionMeta = getPracticeActionMeta(mod);

                return (
                  <article
                    key={mod.id}
                    className={`rounded-2xl border p-5 transition-colors ${
                      done
                        ? 'border-jade-400/35 bg-jade-900/12'
                        : 'border-paper-200/10 bg-ink-950/65 hover:border-paper-200/25'
                    }`}
                  >
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`rounded px-2 py-0.5 font-mono text-[11px] font-bold ${accent.badge}`}>
                            {mod.code}
                          </span>
                          <span className="font-hanzi text-sm text-lantern-300/90">{mod.titleZh}</span>
                          <span className="font-mono text-[11px] text-paper-400">· {mod.durationMinutes} phút</span>
                          {done && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-jade-300">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Xong
                            </span>
                          )}
                        </div>
                        <h4 className="mt-2 text-base font-semibold text-paper-100 sm:text-lg">
                          {mod.titleVi}
                        </h4>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setExpandedModuleId(isExpanded ? null : mod.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-paper-200/12 px-3 py-2 text-xs text-paper-300 transition-colors hover:border-paper-200/30 hover:text-paper-100"
                        >
                          <span>Chi tiết</span>
                          <ChevronDown
                            className={`h-3.5 w-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                          />
                        </button>

                        {linkedGuided && (
                          <button
                            type="button"
                            onClick={() =>
                              onNavigate('course', {
                                courseTab: 'lessons',
                                lessonId: linkedGuided.lessonId,
                              })
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl border border-vermilion-500/45 bg-vermilion-500/15 px-3.5 py-2 text-xs font-semibold text-vermilion-300 transition-all hover:bg-vermilion-500 hover:text-paper-50"
                          >
                            <BookOpen className="h-3.5 w-3.5" />
                            <span>Học Bài {linkedGuided.code}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handlePracticeModule(mod)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-lantern-400/40 bg-lantern-400/12 px-3.5 py-2 text-xs font-semibold text-lantern-300 transition-all hover:bg-lantern-400 hover:text-ink-950"
                        >
                          {actionMeta.icon}
                          <span>{actionMeta.label}</span>
                        </button>
                      </div>
                    </div>

                    {/* Collapsible Module Objectives & Links */}
                    <AnimatePresence initial={false}>
                      {isExpanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2 }}
                          className="overflow-hidden"
                        >
                          <div className="mt-4 space-y-3 border-t border-paper-200/10 pt-4">
                            <div className="flex flex-wrap gap-1.5">
                              {mod.focusTags.map((tag) => (
                                <span
                                  key={tag}
                                  className="rounded-md bg-ink-900 px-2.5 py-1 text-[11px] text-paper-300"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>

                            <ul className="space-y-1.5">
                              {mod.objectivesVi.map((obj, idx) => (
                                <li key={idx} className="flex items-start gap-2 text-xs leading-relaxed text-paper-300">
                                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-lantern-400/80" />
                                  <span>{obj}</span>
                                </li>
                              ))}
                            </ul>

                            {(linkedScene || (mod.linkedGrammarIds && mod.linkedGrammarIds.length > 0)) && (
                              <div className="flex flex-wrap items-center gap-2 pt-1">
                                {linkedScene && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onNavigate('cinema', { cinemaMode: 'scenes', sceneId: linkedScene.id })
                                    }
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-vermilion-500/35 bg-vermilion-500/10 px-2.5 py-1 text-[11px] font-medium text-vermilion-300 hover:bg-vermilion-500/20"
                                  >
                                    <Film className="h-3 w-3" />
                                    <span>Màn {linkedScene.sceneNumber}: {linkedScene.titleVi}</span>
                                  </button>
                                )}
                                {mod.linkedGrammarIds?.map((gid) => {
                                  const pattern = GRAMMAR_PATTERNS.find((g) => g.id === gid);
                                  if (!pattern) return null;
                                  return (
                                    <button
                                      key={gid}
                                      type="button"
                                      onClick={() => handleJumpToGrammar(gid)}
                                      className="inline-flex items-center gap-1.5 rounded-lg border border-jade-400/30 bg-jade-400/10 px-2.5 py-1 text-[11px] font-medium text-jade-300 hover:bg-jade-400/20"
                                    >
                                      <BookMarked className="h-3 w-3" />
                                      <span>{pattern.code}: {pattern.titleZh}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </article>
                );
              })}
            </div>

            {/* Collapsible Can-Do Milestones & Competencies Drawer */}
            <div className="mt-6 rounded-2xl border border-paper-200/10 bg-ink-950/60">
              <button
                type="button"
                onClick={() => setShowStageCanDo((prev) => !prev)}
                className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
                aria-expanded={showStageCanDo}
              >
                <div className="flex items-center gap-2.5">
                  <GraduationCap className="h-4 w-4 text-jade-300" />
                  <span className="text-sm font-medium text-paper-100">
                    Chuẩn đầu ra Can-Do ({activeStage.cefrLevel}) &amp; Năng lực cốt lõi
                  </span>
                  <span className="hidden font-mono text-xs text-paper-400 sm:inline">
                    · {activeStage.canDoMilestones.length} mốc giao tiếp · {activeStage.coreCompetencies.length} kỹ năng
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-lantern-300">
                  <span>{showStageCanDo ? 'Thu gọn' : 'Xem chuẩn đầu ra'}</span>
                  <ChevronDown className={`h-4 w-4 transition-transform ${showStageCanDo ? 'rotate-180' : ''}`} />
                </span>
              </button>

              <AnimatePresence initial={false}>
                {showStageCanDo && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.24 }}
                    className="overflow-hidden border-t border-paper-200/10"
                  >
                    <div className="grid grid-cols-1 gap-6 p-5 lg:grid-cols-2">
                      {/* Core competencies */}
                      <ul className="space-y-2.5">
                        {activeStage.coreCompetencies.map((comp, idx) => (
                          <li key={idx} className="flex items-start gap-2.5 text-xs leading-relaxed text-paper-300">
                            <CheckCircle2 className={`mt-0.5 h-4 w-4 shrink-0 ${accent.text}`} />
                            <span>{comp}</span>
                          </li>
                        ))}
                      </ul>

                      {/* Can-Do sample sentences with audio */}
                      <div className="space-y-3">
                        {activeStage.canDoMilestones.map((ms) => {
                          const key = `ms-${ms.id}`;
                          const isSpeaking = speakingKey === key;
                          return (
                            <div
                              key={ms.id}
                              className="rounded-xl border border-paper-200/8 bg-ink-900/75 p-4"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${accent.badge}`}>
                                  {ms.code}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleSpeak(key, ms.sampleZh)}
                                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                                    isSpeaking
                                      ? 'border-lantern-400 bg-lantern-400 text-ink-950'
                                      : 'border-paper-200/15 bg-ink-950 text-paper-200 hover:border-lantern-400/50 hover:text-lantern-300'
                                  }`}
                                >
                                  <Volume2 className={`h-3.5 w-3.5 ${isSpeaking ? 'animate-pulse' : ''}`} />
                                  <span>{isSpeaking ? 'Đang phát' : 'Nghe mẫu'}</span>
                                </button>
                              </div>
                              <p className="mt-2 text-xs text-paper-300">{ms.statementVi}</p>
                              <p className="mt-2 font-hanzi text-base text-paper-100">{ms.sampleZh}</p>
                              <p className="font-mono text-[11px] text-lantern-300/90">{ms.samplePinyin}</p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </motion.section>
      </AnimatePresence>

      <InkWashDivider
        labelZh="核心句法"
        labelVi="8 Công Thức Cú Pháp Cốt Lõi"
        className="my-12"
      />

      {/* Part 2: Streamlined Core Grammar Cards (Formula + 1 Audio Example by default; expand trap on click) */}
      <section ref={grammarSectionRef} id="core-grammar" className="scroll-mt-24">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-2xl font-semibold text-paper-100 sm:text-3xl">
              Bảng Công Thức Cú Pháp Cốt Lõi
            </h2>
            <p className="mt-1.5 text-sm text-paper-300">
              Công thức + ví dụ phát âm ngay trước mắt; chạm mở để xem bẫy dịch ngược tiếng Việt.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5 rounded-xl border border-paper-200/10 bg-ink-900/90 p-1">
            {(['ALL', 'HSK 1', 'HSK 2', 'HSK 3', 'HSK 4'] as const).map((lvl) => {
              const active = grammarFilter === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setGrammarFilter(lvl)}
                  className={`rounded-lg px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-lantern-400 text-ink-950'
                      : 'text-paper-300 hover:bg-ink-800 hover:text-paper-100'
                  }`}
                >
                  {lvl === 'ALL' ? 'Tất cả' : lvl}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredGrammar.map((pattern) => {
            const isOpen = expandedGrammarId === pattern.id;
            const primaryExample = pattern.examples[0];
            const extraExamples = pattern.examples.slice(1);
            const primaryKey = `gram-${pattern.id}-0`;
            const isPrimarySpeaking = speakingKey === primaryKey;

            return (
              <article
                key={pattern.id}
                className={`flex flex-col justify-between rounded-2xl border p-5 transition-all ${
                  isOpen
                    ? 'border-lantern-400/45 bg-ink-900/95 shadow-lantern'
                    : 'border-paper-200/10 bg-ink-900/65 hover:border-paper-200/25'
                }`}
              >
                <div>
                  {/* Header */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-vermilion-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-vermilion-400">
                        {pattern.code}
                      </span>
                      <span className="font-mono text-[11px] text-paper-400">{pattern.level}</span>
                    </div>
                    <span className="font-hanzi text-sm text-paper-400">{pattern.titleZh}</span>
                  </div>

                  <h3 className="mt-2.5 text-base font-semibold text-paper-100">{pattern.titleVi}</h3>

                  {/* Formula Pill */}
                  <p className="mt-2.5 rounded-lg border border-paper-200/10 bg-ink-950/85 px-3 py-2 font-mono text-xs text-lantern-300">
                    {pattern.formula}
                  </p>

                  {/* Primary Clickable Audio Example */}
                  {primaryExample && (
                    <div className="mt-3.5 flex items-start justify-between gap-3 rounded-xl border border-paper-200/8 bg-ink-950/60 px-3.5 py-3">
                      <div className="min-w-0">
                        <p className="font-hanzi text-base font-medium text-paper-100">
                          {primaryExample.hanzi}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-lantern-300/90">
                          {primaryExample.pinyin}
                        </p>
                        <p className="mt-1 text-xs text-paper-300">{primaryExample.vietnamese}</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSpeak(primaryKey, primaryExample.hanzi)}
                        aria-label={`Nghe ví dụ ${primaryExample.hanzi}`}
                        className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                          isPrimarySpeaking
                            ? 'border-lantern-400 bg-lantern-400 text-ink-950'
                            : 'border-paper-200/15 bg-ink-900 text-paper-200 hover:border-lantern-400/50 hover:text-lantern-300'
                        }`}
                      >
                        <Volume2 className={`h-3.5 w-3.5 ${isPrimarySpeaking ? 'animate-pulse' : ''}`} />
                        <span>Nghe</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Expandable Contrastive Trap & Extra Examples */}
                <div className="mt-3.5 border-t border-paper-200/8 pt-3">
                  <div className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setExpandedGrammarId(isOpen ? null : pattern.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-paper-300 transition-colors hover:text-lantern-300"
                      aria-expanded={isOpen}
                    >
                      <span>{isOpen ? 'Ẩn phân tích' : 'Bẫy tiếng Việt & phân tích'}</span>
                      <ChevronDown className={`h-3.5 w-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                    </button>

                    <button
                      type="button"
                      onClick={() => onNavigate('lab', { workshopTab: 'syntax' })}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-jade-300 transition-colors hover:text-jade-200"
                    >
                      <span>Ghép câu</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.22 }}
                        className="overflow-hidden"
                      >
                        <div className="mt-3.5 space-y-3 pt-1">
                          <p className="text-xs leading-relaxed text-paper-300">{pattern.explanationVi}</p>

                          <div className="rounded-xl border border-vermilion-500/25 bg-vermilion-900/20 p-3.5">
                            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-vermilion-400">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              <span>Bẫy dịch ngược tiếng Việt</span>
                            </div>
                            <p className="mt-1.5 text-xs leading-relaxed text-paper-200">
                              {pattern.vietnameseTrapVi}
                            </p>
                          </div>

                          {extraExamples.map((ex, idx) => {
                            const exKey = `gram-${pattern.id}-${idx + 1}`;
                            const speakingEx = speakingKey === exKey;
                            return (
                              <div
                                key={exKey}
                                className="flex items-start justify-between gap-3 rounded-xl border border-paper-200/8 bg-ink-950/70 p-3"
                              >
                                <div className="min-w-0">
                                  <p className="font-hanzi text-sm font-medium text-paper-100">{ex.hanzi}</p>
                                  <p className="font-mono text-[11px] text-lantern-300/90">{ex.pinyin}</p>
                                  <p className="mt-0.5 text-xs text-paper-300">{ex.vietnamese}</p>
                                  {ex.literalGloss && (
                                    <p className="mt-1 font-mono text-[10px] text-paper-400">
                                      Chiết nghĩa: {ex.literalGloss}
                                    </p>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleSpeak(exKey, ex.hanzi)}
                                  className={`shrink-0 rounded-lg border p-1.5 transition-colors ${
                                    speakingEx
                                      ? 'border-lantern-400 bg-lantern-400 text-ink-950'
                                      : 'border-paper-200/15 text-paper-300 hover:border-lantern-400/50 hover:text-lantern-300'
                                  }`}
                                  aria-label={`Nghe ví dụ ${ex.hanzi}`}
                                >
                                  <Volume2 className={`h-3.5 w-3.5 ${speakingEx ? 'animate-pulse' : ''}`} />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};

export default RoadmapView;
