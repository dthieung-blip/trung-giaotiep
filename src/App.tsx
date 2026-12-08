import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, Compass, Film, Layers, MessageCircle, Waves } from 'lucide-react';
import type { AppSection, NavigationPayload } from './types/learning';
import { useAuth } from './hooks/useAuth';
import { useProgress } from './hooks/useProgress';
import { stopMandarinSpeech } from './utils/audioEngine';
import { BASIC_PHRASES } from './data/phrases';
import { CINEMA_MEDIA_ITEMS } from './data/cinemaMedia';
import { DIALOGUE_SCENES } from './data/dialogues';
import { PHONEME_LIST } from './data/phonetics';
import { SYNTAX_EXERCISES, VOCAB_CARDS } from './data/vocabulary';
import { AuthModal } from './components/AuthModal';
import { Navbar } from './components/Navbar';
import { CinematicHero } from './components/CinematicHero';
import { AcademicFrameworkView } from './components/AcademicFrameworkView';
import { RoadmapView } from './components/RoadmapView';
import { VermilionSeal } from './components/CinemaArt';
import { BasicPhrasesStudio } from './components/labs/BasicPhrasesStudio';
import { TonePhoneticsLab } from './components/labs/TonePhoneticsLab';
import { CinematicDialogueStudio } from './components/labs/CinematicDialogueStudio';
import { SyntaxHanziWorkshop } from './components/labs/SyntaxHanziWorkshop';

const VALID_SECTIONS: AppSection[] = ['overview', 'phrases', 'phonetics', 'cinema', 'roadmap', 'lab'];

function getInitialSectionFromHash(): AppSection {
  if (typeof window === 'undefined') return 'overview';
  const raw = window.location.hash.replace('#', '').trim() as AppSection;
  if (VALID_SECTIONS.includes(raw)) return raw;
  return 'overview';
}

export function App() {
  const authApi = useAuth();
  const progressApi = useProgress(authApi.session?.userId ?? null);
  const [activeSection, setActiveSection] = useState<AppSection>(getInitialSectionFromHash);

  // Deep-linking states passed to feature modules
  const [phraseCategoryId, setPhraseCategoryId] = useState<string | undefined>(undefined);
  const [cinemaMode, setCinemaMode] = useState<'movies' | 'songs' | 'scenes' | undefined>(undefined);
  const [cinemaMediaId, setCinemaMediaId] = useState<string | undefined>(undefined);
  const [cinemaSceneId, setCinemaSceneId] = useState<string | undefined>(undefined);
  const [phoneticsTab, setPhoneticsTab] = useState<'tones' | 'sandhi' | 'phonemes' | 'quiz' | undefined>(
    undefined,
  );
  const [workshopTab, setWorkshopTab] = useState<'syntax' | 'srs' | 'inkpad' | undefined>(undefined);
  const [workshopSceneFilter, setWorkshopSceneFilter] = useState<string | undefined>(undefined);
  const [roadmapGrammarId, setRoadmapGrammarId] = useState<string | undefined>(undefined);

  const allVocabIds = useMemo(() => VOCAB_CARDS.map((card) => card.id), []);
  const dueCardCount = progressApi.getDueCardCount(allVocabIds);

  useEffect(() => {
    const onHashChange = () => {
      const next = getInitialSectionFromHash();
      stopMandarinSpeech();
      setPhraseCategoryId(undefined);
      setCinemaMode(undefined);
      setCinemaMediaId(undefined);
      setCinemaSceneId(undefined);
      setPhoneticsTab(undefined);
      setWorkshopTab(undefined);
      setWorkshopSceneFilter(undefined);
      setRoadmapGrammarId(undefined);
      setActiveSection(next);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const handleNavigate = useCallback((section: AppSection, payload?: NavigationPayload) => {
    stopMandarinSpeech();

    // Explicitly set or clear section deep-link states so plain Navbar clicks never retain stale filters/anchors
    setPhraseCategoryId(section === 'phrases' ? payload?.phraseCategoryId : undefined);
    setCinemaMode(section === 'cinema' ? payload?.cinemaMode : undefined);
    setCinemaMediaId(section === 'cinema' ? payload?.mediaItemId : undefined);
    setCinemaSceneId(section === 'cinema' ? payload?.sceneId : undefined);
    setPhoneticsTab(section === 'phonetics' ? payload?.phoneticsTab : undefined);
    setWorkshopTab(section === 'lab' ? payload?.workshopTab : undefined);
    setWorkshopSceneFilter(section === 'lab' ? payload?.sceneId : undefined);
    setRoadmapGrammarId(section === 'roadmap' ? payload?.grammarId : undefined);

    setActiveSection(section);

    if (typeof window !== 'undefined') {
      const targetHash = `#${section}`;
      if (window.location.hash !== targetHash) {
        window.history.pushState(null, '', targetHash);
      }

      if (section === 'overview' && payload?.scrollToFramework) {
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
                onNavigate={handleNavigate}
              />
            </motion.div>
          )}

          {activeSection === 'roadmap' && (
            <motion.div
              key="section-roadmap"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12"
            >
              <RoadmapView
                onNavigate={handleNavigate}
                progressApi={progressApi}
                initialGrammarId={roadmapGrammarId}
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
                  Tiếng Phổ Thông giao tiếp chuẩn học thuật cho người Việt
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-paper-300">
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
                Ngữ âm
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
                onClick={() => handleNavigate('roadmap')}
                className="inline-flex items-center gap-1.5 hover:text-lantern-300 transition"
              >
                <BookOpen className="h-3.5 w-3.5 text-paper-500" />
                Lộ trình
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
            <p>HSK 3.0 (Bậc 1–4) · CEFR A1–B2 · Đối chiếu Việt–Trung · Chao F0 &amp; SM-2 SRS</p>
            <p className="font-mono">普通话 · 声韵 · 语影</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
