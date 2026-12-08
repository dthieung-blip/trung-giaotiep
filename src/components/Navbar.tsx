import { useEffect, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  Film,
  Flame,
  Layers,
  Menu,
  MessageCircle,
  RotateCcw,
  Sparkles,
  Volume2,
  Waves,
  X,
} from 'lucide-react';
import type { AppSection, NavigationPayload } from '../types/learning';
import type { UseProgressReturn } from '../hooks/useProgress';
import {
  playToneContour,
  playUiChime,
  speakMandarin,
} from '../utils/audioEngine';

export interface NavbarProps {
  activeSection: AppSection;
  onNavigate: (section: AppSection, payload?: NavigationPayload) => void;
  progressApi: UseProgressReturn;
  dueCardCount: number;
  totalPhrases: number;
  totalMedia: number;
  totalScenes: number;
  totalPhonemes: number;
  totalSyntax: number;
}

interface NavItem {
  id: AppSection;
  labelVi: string;
  zhTag: string;
  icon: typeof Compass;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', labelVi: 'Tổng quan', zhTag: '序幕', icon: Compass },
  { id: 'phrases', labelVi: 'Giao tiếp', zhTag: '口语', icon: MessageCircle },
  { id: 'phonetics', labelVi: 'Ngữ âm', zhTag: '声韵', icon: Waves },
  { id: 'cinema', labelVi: 'Phim & Nhạc', zhTag: '语影', icon: Film },
  { id: 'roadmap', labelVi: 'Lộ trình', zhTag: '纲要', icon: BookOpen },
  { id: 'lab', labelVi: 'Hán tự', zhTag: '字法', icon: Layers },
];

export function Navbar({
  activeSection,
  onNavigate,
  progressApi,
  dueCardCount,
  totalPhrases,
  totalMedia,
  totalScenes,
  totalPhonemes,
  totalSyntax,
}: NavbarProps) {
  const { progress, levelInfo, loadDemoProgress, resetProgress } = progressApi;
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [audioStatus, setAudioStatus] = useState<string | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setPopoverOpen(false);
        setConfirmReset(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPopoverOpen(false);
        setMobileMenuOpen(false);
        setConfirmReset(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleTestVoice = () => {
    const res = speakMandarin('你好，欢迎来到语影学堂', {
      rate: 0.9,
      onStart: () => setAudioStatus('Đang phát mẫu zh-CN...'),
      onEnd: () =>
        setAudioStatus(
          res.engine === 'static-audio'
            ? 'Giọng bản địa Tingting (zh-CN · Static AAC) sẵn sàng.'
            : res.engine === 'api-tts'
              ? 'Giọng bản địa Tingting (zh-CN · WAV) sẵn sàng.'
              : res.voiceName
                ? `Giọng đọc: ${res.voiceName}`
                : 'Đã kiểm tra phát âm.',
        ),
    });
  };

  const handleTestTone = () => {
    playToneContour([2, 1, 4], 560);
    setAudioStatus('Đường cao độ Thanh 3 (214).');
  };

  const handleNavClick = (section: AppSection) => {
    onNavigate(section);
    setMobileMenuOpen(false);
  };

  const cinemaCompletedCount = progress.completedScenes.length + progress.completedMediaIds.length;
  const cinemaTotalCount = totalScenes + totalMedia;

  return (
    <header className="sticky top-0 z-50 border-b border-paper-200/8 bg-ink-950/88 backdrop-blur-xl">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-3">
          {/* Minimal Prestige Brand Mark */}
          <button
            type="button"
            onClick={() => handleNavClick('overview')}
            className="group flex items-center gap-2.5 text-left focus:outline-none shrink-0"
          >
            <span className="seal-stamp h-8 w-8 rounded-md text-xs leading-none transition-transform duration-200 group-hover:scale-105 select-none">
              语影
            </span>
            <div className="flex flex-col">
              <span className="font-hanzi text-base font-bold tracking-wide text-paper-100 group-hover:text-lantern-300 transition-colors leading-none">
                语影学堂
              </span>
              <span className="mt-0.5 text-[10px] tracking-[0.14em] uppercase text-paper-400">
                Hán Ngữ Điện Ảnh
              </span>
            </div>
          </button>

          {/* Clean Desktop Navigation */}
          <nav aria-label="Điều hướng chính" className="hidden lg:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`relative flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-medium whitespace-nowrap transition-all duration-200 ${
                    isActive
                      ? 'bg-ink-800/90 text-paper-100 border border-lantern-400/30'
                      : 'text-paper-300 hover:text-paper-100 hover:bg-ink-850/70 border border-transparent'
                  }`}
                >
                  <Icon
                    className={`h-3.5 w-3.5 shrink-0 ${
                      isActive ? 'text-lantern-400' : 'text-paper-400'
                    }`}
                  />
                  <span>{item.labelVi}</span>
                  {item.id === 'lab' && dueCardCount > 0 && (
                    <span
                      title={`${dueCardCount} thẻ SRS cần ôn`}
                      className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-vermilion-500/90 px-1 font-mono text-[10px] font-semibold text-paper-100"
                    >
                      {dueCardCount}
                    </span>
                  )}
                  {isActive && (
                    <span className="absolute inset-x-3 -bottom-[1px] h-[2px] rounded-full bg-gradient-to-r from-transparent via-lantern-400 to-transparent" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Compact Progress Pill + Popover + Mobile Menu */}
          <div className="flex items-center gap-2 shrink-0">
            <div ref={popoverRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setPopoverOpen((v) => !v);
                  setConfirmReset(false);
                }}
                aria-expanded={popoverOpen}
                className="flex items-center gap-2 rounded-full border border-lantern-400/25 bg-ink-850/90 px-3 py-1.5 text-xs transition hover:border-lantern-400/55 hover:bg-ink-800"
              >
                <span className="inline-flex items-center gap-1 font-mono font-semibold text-lantern-300">
                  <Sparkles className="h-3.5 w-3.5 text-lantern-400" />
                  {progress.xp}
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 text-paper-400">
                  <Flame className="h-3.5 w-3.5 text-vermilion-400" />
                  {progress.streakDays}d
                </span>
                <span className="inline-flex items-center rounded-full bg-lantern-400/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-lantern-300">
                  Lv.{levelInfo.level}
                </span>
              </button>

              {popoverOpen && (
                <div className="surface-lacquer absolute right-0 mt-3 w-[320px] sm:w-[350px] rounded-2xl p-5 shadow-2xl border border-lantern-400/25 animate-fade-in-up">
                  <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-ink-700/80">
                    <div>
                      <h3 className="text-sm font-semibold text-paper-100">{levelInfo.titleVi}</h3>
                      <p className="font-hanzi text-xs text-paper-400">
                        {levelInfo.titleZh} · {progress.streakDays} ngày liên tiếp
                      </p>
                    </div>
                    <span className="seal-stamp-outline rounded-lg px-2.5 py-1 text-xs">
                      <Award className="h-3.5 w-3.5 mr-1" />
                      {progress.xp} XP
                    </span>
                  </div>

                  {/* Level Bar */}
                  <div className="mt-3">
                    <div className="flex items-center justify-between text-[11px] text-paper-400 mb-1.5">
                      <span>Cấp {levelInfo.level}</span>
                      <span className="font-mono text-lantern-300">{levelInfo.percent}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-vermilion-500 via-lantern-400 to-lantern-300 transition-all duration-500"
                        style={{ width: `${levelInfo.percent}%` }}
                      />
                    </div>
                  </div>

                  {/* Compact Progress Metrics */}
                  <div className="mt-3.5 grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl bg-ink-900/90 border border-ink-700/70 p-2.5">
                      <div className="text-paper-400 text-[11px]">Câu giao tiếp</div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-lantern-300">
                        {progress.masteredPhrases.length} / {totalPhrases}
                      </div>
                    </div>
                    <div className="rounded-xl bg-ink-900/90 border border-ink-700/70 p-2.5">
                      <div className="text-paper-400 text-[11px]">Phim · Nhạc · Màn</div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-paper-100">
                        {cinemaCompletedCount} / {cinemaTotalCount}
                      </div>
                    </div>
                    <div className="rounded-xl bg-ink-900/90 border border-ink-700/70 p-2.5">
                      <div className="text-paper-400 text-[11px]">Âm vị làm chủ</div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-jade-300">
                        {progress.masteredPhonemes.length} / {totalPhonemes}
                      </div>
                    </div>
                    <div className="rounded-xl bg-ink-900/90 border border-ink-700/70 p-2.5">
                      <div className="text-paper-400 text-[11px]">Cú pháp · Thanh điệu</div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-paper-100">
                        {progress.completedSyntaxIds.length}/{totalSyntax} · {progress.toneQuizBestScore}%
                      </div>
                    </div>
                  </div>

                  {/* Quick Audio Check */}
                  <div className="mt-3.5 rounded-xl bg-ink-900/80 border border-ink-700/70 p-3 space-y-2">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={handleTestVoice}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-ink-800 border border-ink-700 px-2.5 py-1.5 text-[11px] font-medium text-paper-200 hover:border-lantern-400/50 hover:text-lantern-300 transition"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        Thử giọng zh-CN
                      </button>
                      <button
                        type="button"
                        onClick={handleTestTone}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-ink-800 border border-ink-700 px-2.5 py-1.5 text-[11px] font-medium text-paper-200 hover:border-jade-400/50 hover:text-jade-300 transition"
                      >
                        <Waves className="h-3.5 w-3.5" />
                        Thanh 3 (214)
                      </button>
                    </div>
                    {audioStatus && (
                      <p className="text-[11px] text-paper-400 leading-snug">{audioStatus}</p>
                    )}
                  </div>

                  {/* Demo & Reset */}
                  <div className="mt-3.5 pt-3 border-t border-ink-700/80 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        loadDemoProgress();
                        playUiChime('correct');
                        setConfirmReset(false);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-lantern-400/35 bg-lantern-400/10 px-3 py-1.5 text-xs font-medium text-lantern-300 hover:bg-lantern-400/20 transition"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Dữ liệu mẫu
                    </button>

                    {!confirmReset ? (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-ink-700 px-2.5 py-1.5 text-xs text-paper-400 hover:border-vermilion-500/50 hover:text-vermilion-400 transition"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Đặt lại
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          resetProgress();
                          setConfirmReset(false);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-vermilion-500 px-2.5 py-1.5 text-xs font-medium text-paper-100 hover:bg-vermilion-400 transition"
                      >
                        Xác nhận xóa
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Mở menu điều hướng"
              className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border border-ink-700 bg-ink-850 text-paper-200 hover:border-lantern-400/40"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-ink-700/80 bg-ink-950/98 px-4 py-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-ink-800 text-paper-100 border border-lantern-400/35'
                    : 'text-paper-300 hover:bg-ink-850'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className={`h-4 w-4 ${isActive ? 'text-lantern-400' : 'text-paper-400'}`} />
                  {item.labelVi}
                </span>
                <span className="flex items-center gap-2">
                  {item.id === 'lab' && dueCardCount > 0 && (
                    <span className="rounded-full bg-vermilion-500 px-1.5 py-0.5 font-mono text-[10px] text-paper-100">
                      {dueCardCount}
                    </span>
                  )}
                  <span className="font-hanzi text-xs text-paper-500">{item.zhTag}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
}
