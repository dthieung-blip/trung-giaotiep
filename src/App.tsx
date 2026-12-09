import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, Compass, Film, Layers, MessageCircle, Waves } from 'lucide-react';
import type { AppSection, NavigationPayload, VocabTopicTag } from './types/learning';
import { useAuth } from './hooks/useAuth';
import { useProgress } from './hooks/useProgress';
import { stopMandarinSpeech } from './utils/audioEngine';
import { GUIDED_LESSONS } from './data/lessons';
import { BASIC_PHRASES } from './data/phrases';
import { CINEMA_MEDIA_ITEMS } from './data/cinemaMedia';
import { DIALOGUE_SCENES } from './data/dialogues';
import { PHONEME_LIST } from './data/phonetics';
import { SYNTAX_EXERCISES, VOCAB_CARDS } from './data/vocabulary';
import { AuthModal } from './components/AuthModal';
import { Navbar } from './components/Navbar';
import { CinematicHero } from './components/CinematicHero';
import { AcademicFrameworkView } from './components/AcademicFrameworkView';
import { VermilionSeal } from './components/CinemaArt';
import { GuidedCourseStudio } from './components/labs/GuidedCourseStudio';
import { BasicPhrasesStudio } from './components/labs/BasicPhrasesStudio';
import { TonePhoneticsLab } from './components/labs/TonePhoneticsLab';
import { CinematicDialogueStudio } from './components/labs/CinematicDialogueStudio';
import { SyntaxHanziWorkshop } from './components/labs/SyntaxHanziWorkshop';

const VALID_SECTIONS: AppSection[] = [
  'course',
  'overview',
  'phrases',
  'phonetics',
  'cinema',
  'lab',
  'roadmap',
];

function parseInitialRouteFromHash(): {
  section: Exclude<AppSection, 'roadmap'>;
  courseTab?: 'lessons' | 'roadmap';
} {
  if (typeof window === 'undefined') return { section: 'overview' };
  const raw = window.location.hash.replace('#', '').trim() as AppSection;
  if (!VALID_SECTIONS.includes(raw)) return { section: 'overview' };
  if (raw === 'roadmap') {
    return { section: 'course', courseTab: 'roadmap' };
  }
  return { section: raw };
}

export function App() {
  const authApi = useAuth();
  const progressApi = useProgress(authApi.session?.userId ?? null);

  const initialRoute = useMemo(() => parseInitialRouteFromHash(), []);
  const [activeSection, setActiveSection] = useState<Exclude<AppSection, 'roadmap'>>(
    initialRoute.section,
  );

  // Deep-linking states passed to feature modules
  const [courseTab, setCourseTab] = useState<'lessons' | 'roadmap' | undefined>(
    initialRoute.courseTab,
  );
  const [courseLessonId, setCourseLessonId] = useState<string | undefined>(undefined);
  const [roadmapGrammarId, setRoadmapGrammarId] = useState<string | undefined>(undefined);
  const [phraseCategoryId, setPhraseCategoryId] = useState<string | undefined>(undefined);
  const [cinemaMode, setCinemaMode] = useState<'movies' | 'songs' | 'scenes' | undefined>(undefined);
  const [cinemaMediaId, setCinemaMediaId] = useState<string | undefined>(undefined);
  const [cinemaSceneId, setCinemaSceneId] = useState<string | undefined>(undefined);
  const [cinemaLevel, setCinemaLevel] = useState<'all' | 'A1' | 'A2' | 'B1' | undefined>(undefined);
  const [phoneticsTab, setPhoneticsTab] = useState<
    'tones' | 'sandhi' | 'phonemes' | 'quiz' | 'pinyin' | undefined
  >(undefined);
  const [workshopTab, setWorkshopTab] = useState<'syntax' | 'srs' | 'inkpad' | undefined>(undefined);
  const [workshopSceneFilter, setWorkshopSceneFilter] = useState<string | undefined>(undefined);
  const [workshopTopicFilter, setWorkshopTopicFilter] = useState<
    VocabTopicTag | 'all' | undefined
  >(undefined);
  const [workshopLessonFilter, setWorkshopLessonFilter] = useState<string | undefined>(undefined);

  const allVocabIds = useMemo(() => VOCAB_CARDS.map((card) => card.id), []);
  const dueCardCount = progressApi.getDueCardCount(allVocabIds);

  useEffect(() => {
    const onHashChange = () => {
      const next = parseInitialRouteFromHash();
      stopMandarinSpeech();
      setCourseTab(next.courseTab);
      setCourseLessonId(undefined);
      setRoadmapGrammarId(undefined);
      setPhraseCategoryId(undefined);
      setCinemaMode(undefined);
      setCinemaMediaId(undefined);
      setCinemaSceneId(undefined);
      setCinemaLevel(undefined);
      setPhoneticsTab(undefined);
      setWorkshopTab(undefined);
      setWorkshopSceneFilter(undefined);
      setWorkshopTopicFilter(undefined);
      setWorkshopLessonFilter(undefined);
      setActiveSection(next.section);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const handleNavigate = useCallback((section: AppSection, payload?: NavigationPayload) => {
    stopMandarinSpeech();

    const targetSection: Exclude<AppSection, 'roadmap'> =
      section === 'roadmap' ? 'course' : section;
    const resolvedCourseTab: 'lessons' | 'roadmap' | undefined =
      section === 'roadmap'
        ? 'roadmap'
        : targetSection === 'course'
          ? (payload?.courseTab ?? 'lessons')
          : undefined;

    // Explicitly set or clear section deep-link states so plain Navbar clicks never retain stale filters/anchors
    setCourseTab(resolvedCourseTab);
    setCourseLessonId(targetSection === 'course' ? payload?.lessonId : undefined);
    setRoadmapGrammarId(targetSection === 'course' ? payload?.grammarId : undefined);
    setPhraseCategoryId(targetSection === 'phrases' ? payload?.phraseCategoryId : undefined);
    setCinemaMode(targetSection === 'cinema' ? payload?.cinemaMode : undefined);
    setCinemaMediaId(targetSection === 'cinema' ? payload?.mediaItemId : undefined);
    setCinemaSceneId(targetSection === 'cinema' ? payload?.sceneId : undefined);
    setCinemaLevel(targetSection === 'cinema' ? payload?.cinemaLevel : undefined);
    setPhoneticsTab(targetSection === 'phonetics' ? payload?.phoneticsTab : undefined);
    setWorkshopTab(targetSection === 'lab' ? payload?.workshopTab : undefined);
    setWorkshopSceneFilter(targetSection === 'lab' ? payload?.sceneId : undefined);
    setWorkshopTopicFilter(targetSection === 'lab' ? payload?.vocabTopic : undefined);
    setWorkshopLessonFilter(targetSection === 'lab' ? payload?.lessonId : undefined);

    setActiveSection(targetSection);

    if (typeof window !== 'undefined') {
      const targetHash = `#${targetSection}`;
      if (window.location.hash !== targetHash) {
        window.history.pushState(null, '', targetHash);
      }

      if (targetSection === 'overview' && payload?.scrollToFramework) {
        window.setTimeout(() => {
          const el = document.getElementById('academic-framework');
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }, 120);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  }, []);

  return (
    <div className="film-grain min-h-screen flex flex-col bg-ink-950 text-paper-200">
      <Navbar
        activeSection={activeSection}
        onNavigate={handleNavigate}
        authApi={authApi}
        progressApi={progressApi}
        dueCardCount={dueCardCount}
        totalLessons={GUIDED_LESSONS.length}
        totalPhrases={BASIC_PHRASES.length}
        totalMedia={CINEMA_MEDIA_ITEMS.length}
        totalScenes={DIALOGUE_SCENES.length}
        totalPhonemes={PHONEME_LIST.length}
        totalSyntax={SYNTAX_EXERCISES.length}
      />

      <AuthModal
        isOpen={authApi.isAuthModalOpen}
        initialMode={authApi.authModalMode}
        savedAccounts={authApi.savedAccounts}
        guestXp={authApi.session ? authApi.guestXp : Math.max(authApi.guestXp, progressApi.progress.xp)}
        onClose={authApi.closeAuthModal}
        onLogin={authApi.login}
        onRegister={authApi.register}
      />

      <main className="flex-1">
        <AnimatePresence mode="wait">
          {activeSection === 'course' && (
            <motion.div
              key="section-course"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12"
            >
              <GuidedCourseStudio
                progressApi={progressApi}
                initialLessonId={courseLessonId}
                initialTab={courseTab}
                initialGrammarId={roadmapGrammarId}
                onNavigate={handleNavigate}
              />
            </motion.div>
          )}

          {activeSection === 'overview' && (
            <motion.div
              key="section-overview"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
            >
              <CinematicHero onNavigate={handleNavigate} progressApi={progressApi} />
              <AcademicFrameworkView onNavigate={handleNavigate} />
            </motion.div>
          )}

          {activeSection === 'phrases' && (
            <motion.div
              key="section-phrases"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12"
            >
              <BasicPhrasesStudio
                progressApi={progressApi}
                initialCategoryId={phraseCategoryId}
                onNavigate={handleNavigate}
              />
            </motion.div>
          )}

          {activeSection === 'phonetics' && (
            <motion.div
              key="section-phonetics"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12"
            >
              <TonePhoneticsLab
                progressApi={progressApi}
                initialTab={phoneticsTab}
                onNavigate={handleNavigate}
              />
            </motion.div>
          )}

          {activeSection === 'cinema' && (
            <motion.div
              key="section-cinema"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12"
            >
              <CinematicDialogueStudio
                progressApi={progressApi}
                initialMode={cinemaMode}
                initialMediaId={cinemaMediaId}
                initialSceneId={cinemaSceneId}
                initialLevelFilter={cinemaLevel}
                onNavigate={handleNavigate}
              />
            </motion.div>
          )}

          {activeSection === 'lab' && (
            <motion.div
              key="section-lab"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12"
            >
              <SyntaxHanziWorkshop
                progressApi={progressApi}
                initialTab={workshopTab}
                initialSceneFilter={workshopSceneFilter}
                initialTopicFilter={workshopTopicFilter}
                initialLessonFilter={workshopLessonFilter}
                onNavigate={handleNavigate}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Clean Minimal Academic Footer */}
      <footer className="mt-16 border-t border-paper-200/8 bg-ink-900/60">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-ink-700/60">
            <div className="flex items-center gap-3">
              <VermilionSeal chars="语影" size="sm" />
              <div>
                <h2 className="font-hanzi text-base font-bold text-paper-100">
                  语影学堂 · Yǔyǐng Academy
                </h2>
                <p className="text-xs text-paper-400">
                  Khóa học tiếng Phổ Thông A0–A1 &amp; giao tiếp chuẩn học thuật cho người Việt
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-paper-300">
              <button
                type="button"
                onClick={() => handleNavigate('course', { courseTab: 'lessons' })}
                className="inline-flex items-center gap-1.5 hover:text-lantern-300 transition"
              >
                <BookOpen className="h-3.5 w-3.5 text-paper-500" />
                Khóa học A0–A1
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('overview')}
                className="inline-flex items-center gap-1.5 hover:text-lantern-300 transition"
              >
                <Compass className="h-3.5 w-3.5 text-paper-500" />
                Tổng quan
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('phrases')}
                className="inline-flex items-center gap-1.5 hover:text-lantern-300 transition"
              >
                <MessageCircle className="h-3.5 w-3.5 text-paper-500" />
                Giao tiếp cơ bản
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('phonetics')}
                className="inline-flex items-center gap-1.5 hover:text-lantern-300 transition"
              >
                <Waves className="h-3.5 w-3.5 text-paper-500" />
                Ngữ âm &amp; Pinyin
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('cinema')}
                className="inline-flex items-center gap-1.5 hover:text-lantern-300 transition"
              >
                <Film className="h-3.5 w-3.5 text-paper-500" />
                Phim &amp; Nhạc
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('lab')}
                className="inline-flex items-center gap-1.5 hover:text-lantern-300 transition"
              >
                <Layers className="h-3.5 w-3.5 text-paper-500" />
                Hán tự &amp; SRS
              </button>
            </div>
          </div>

          <div className="pt-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-paper-500">
            <p>HSK 3.0 · HSKK Sơ cấp · CEFR A0–B2 · Đối chiếu Việt–Trung · Chao F0 &amp; SM-2 SRS</p>
            <p className="font-mono">普通话 · 声韵 · 语影</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
