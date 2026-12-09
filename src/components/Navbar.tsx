import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Compass,
  Copy,
  Download,
  Film,
  Flame,
  Layers,
  LogIn,
  LogOut,
  Menu,
  MessageCircle,
  RotateCcw,
  Sparkles,
  UserCheck,
  Volume2,
  Waves,
  X,
} from 'lucide-react';
import type { AppSection, LearnerAvatarColor, NavigationPayload } from '../types/learning';
import type { UseAuthReturn } from '../hooks/useAuth';
import { sanitizeProgress, type UseProgressReturn } from '../hooks/useProgress';
import { exportTransferCode, parseTransferCode } from '../utils/authStorage';
import {
  playToneContour,
  playUiChime,
  speakMandarin,
} from '../utils/audioEngine';

export interface NavbarProps {
  activeSection: AppSection;
  onNavigate: (section: AppSection, payload?: NavigationPayload) => void;
  authApi: UseAuthReturn;
  progressApi: UseProgressReturn;
  dueCardCount: number;
  totalLessons: number;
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
  { id: 'course', labelVi: 'Khóa học', zhTag: '课程', icon: BookOpen },
  { id: 'overview', labelVi: 'Tổng quan', zhTag: '序幕', icon: Compass },
  { id: 'phrases', labelVi: 'Giao tiếp', zhTag: '口语', icon: MessageCircle },
  { id: 'phonetics', labelVi: 'Ngữ âm', zhTag: '声韵', icon: Waves },
  { id: 'cinema', labelVi: 'Phim & Nhạc', zhTag: '语影', icon: Film },
  { id: 'lab', labelVi: 'Hán tự & SRS', zhTag: '字法', icon: Layers },
];

const AVATAR_STYLES: Record<LearnerAvatarColor, string> = {
  vermilion: 'bg-vermilion-500/90 text-paper-100 border-vermilion-400/60',
  lantern: 'bg-lantern-500/90 text-ink-950 border-lantern-300/60',
  jade: 'bg-jade-500/90 text-paper-100 border-jade-300/60',
  cobalt: 'bg-[#4D7CC7] text-paper-100 border-[#6B9CE8]/60',
};

function getInitials(displayName: string): string {
  const parts = displayName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'H';
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function Navbar({
  activeSection,
  onNavigate,
  authApi,
  progressApi,
  dueCardCount,
  totalLessons,
  totalPhrases,
  totalMedia,
  totalScenes,
  totalPhonemes,
  totalSyntax,
}: NavbarProps) {
  const { session, openAuthModal, logout } = authApi;
  const { progress, levelInfo, importProgress, loadDemoProgress, resetProgress } = progressApi;

  const [popoverOpen, setPopoverOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [audioStatus, setAudioStatus] = useState<string | null>(null);

  // Collapsible Transfer Code Backup state
  const [transferOpen, setTransferOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [restoreInput, setRestoreInput] = useState('');
  const [transferFeedback, setTransferFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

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

  const handleCopyTransferCode = async () => {
    const code = exportTransferCode(session, progress);
    setTransferFeedback(null);
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(code);
      }
      setCopiedCode(true);
      setTransferFeedback({
        type: 'success',
        text: 'Đã sao chép mã YYA1-. Dán mã này sang máy khác để đồng bộ tiến độ.',
      });
      window.setTimeout(() => setCopiedCode(false), 2500);
    } catch {
      setTransferFeedback({
        type: 'success',
        text: `Mã sao lưu của bạn: ${code.slice(0, 28)}... (hãy chọn & sao chép thủ công)`,
      });
    }
  };

  const handleRestoreTransferCode = () => {
    const parsed = parseTransferCode(restoreInput, sanitizeProgress);
    if (!parsed.ok) {
      setTransferFeedback({ type: 'error', text: parsed.errorVi });
      playUiChime('wrong');
      return;
    }
    importProgress(parsed.progress);
    setRestoreInput('');
    setTransferFeedback({
      type: 'success',
      text: `Đã khôi phục tiến độ từ "${parsed.sourceName}" (${parsed.progress.xp} XP)!`,
    });
    playUiChime('complete');
  };

  const cinemaCompletedCount = progress.completedScenes.length + progress.completedMediaIds.length;
  const cinemaTotalCount = totalScenes + totalMedia;
  const currentTransferCode = transferOpen ? exportTransferCode(session, progress) : '';

  return (
    <header className="sticky top-0 z-50 border-b border-paper-200/8 bg-ink-950/88 backdrop-blur-xl">
      <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-2 sm:gap-3">
          {/* Minimal Prestige Brand Mark */}
          <button
            type="button"
            onClick={() => handleNavClick('overview')}
            className="group flex items-center gap-2 sm:gap-2.5 text-left focus:outline-none shrink-0"
          >
            <span className="seal-stamp h-8 w-8 rounded-md text-xs leading-none transition-transform duration-200 group-hover:scale-105 select-none">
              语影
            </span>
            <div className="flex flex-col">
              <span className="font-hanzi text-sm sm:text-base font-bold tracking-wide text-paper-100 group-hover:text-lantern-300 transition-colors leading-none">
                语影学堂
              </span>
              <span className="hidden sm:block mt-0.5 text-[10px] tracking-[0.14em] uppercase text-paper-400">
                Hán Ngữ Điện Ảnh
              </span>
            </div>
          </button>

          {/* Clean Desktop Navigation */}
          <nav aria-label="Điều hướng chính" className="hidden lg:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                activeSection === item.id || (item.id === 'course' && activeSection === 'roadmap');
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

          {/* Right Auth & Progress Controls + Popover + Mobile Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {!session && (
              <button
                type="button"
                onClick={() => openAuthModal()}
                className="inline-flex items-center gap-1 sm:gap-1.5 rounded-full border border-lantern-400/40 bg-lantern-400/12 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-medium whitespace-nowrap text-lantern-300 hover:bg-lantern-400/22 hover:text-paper-100 transition"
              >
                <LogIn className="h-3.5 w-3.5 shrink-0" />
                <span>Đăng nhập</span>
              </button>
            )}

            <div ref={popoverRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setPopoverOpen((v) => !v);
                  setConfirmReset(false);
                }}
                aria-expanded={popoverOpen}
                aria-label="Hồ sơ học viên và tiến độ"
                className="flex items-center gap-1.5 sm:gap-2 rounded-full border border-lantern-400/25 bg-ink-850/90 px-2 sm:px-2.5 py-1.5 text-xs transition hover:border-lantern-400/55 hover:bg-ink-800"
              >
                {session ? (
                  <>
                    <span
                      className={`inline-flex h-5 w-5 items-center justify-center rounded-full border text-[10px] font-bold ${AVATAR_STYLES[session.avatarColor]}`}
                    >
                      {getInitials(session.displayName)}
                    </span>
                    <span className="max-w-[72px] sm:max-w-[96px] truncate font-medium text-paper-100">
                      {session.displayName}
                    </span>
                    <span className="h-3 w-px bg-ink-700" />
                    <span className="inline-flex items-center gap-1 font-mono font-semibold text-lantern-300">
                      <Sparkles className="h-3 w-3 text-lantern-400" />
                      {progress.xp}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="inline-flex items-center gap-1 font-mono font-semibold text-lantern-300 pl-0.5">
                      <Sparkles className="h-3.5 w-3.5 text-lantern-400" />
                      {progress.xp}
                    </span>
                    <span className="hidden sm:inline-flex items-center gap-1 text-paper-400">
                      <Flame className="h-3.5 w-3.5 text-vermilion-400" />
                      {progress.streakDays}d
                    </span>
                    <span className="hidden sm:inline-flex items-center rounded-full bg-lantern-400/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-lantern-300">
                      Lv.{levelInfo.level}
                    </span>
                  </>
                )}
              </button>

              {popoverOpen && (
                <div className="surface-lacquer absolute right-0 mt-3 w-[335px] sm:w-[370px] max-h-[82vh] overflow-y-auto rounded-2xl p-5 shadow-2xl border border-lantern-400/25 animate-fade-in-up">
                  {/* Learner Identity Header */}
                  <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-ink-700/80">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {session ? (
                        <span
                          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${AVATAR_STYLES[session.avatarColor]}`}
                        >
                          {getInitials(session.displayName)}
                        </span>
                      ) : (
                        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-ink-700 bg-ink-800 text-paper-400">
                          <UserCheck className="h-4 w-4" />
                        </span>
                      )}
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-paper-100 truncate">
                          {session ? session.displayName : 'Chế độ Khách'}
                        </h3>
                        <p className="text-[11px] text-paper-400 truncate">
                          {levelInfo.titleVi} · {progress.streakDays} ngày
                        </p>
                      </div>
                    </div>
                    <span className="seal-stamp-outline shrink-0 rounded-lg px-2 py-1 text-xs">
                      <Award className="h-3.5 w-3.5 mr-1" />
                      {progress.xp} XP
                    </span>
                  </div>

                  {/* Guest sign-in nudge */}
                  {!session && (
                    <button
                      type="button"
                      onClick={() => {
                        setPopoverOpen(false);
                        openAuthModal('register');
                      }}
                      className="mt-3 w-full flex items-center justify-between rounded-xl border border-lantern-400/30 bg-lantern-400/10 px-3 py-2 text-xs text-lantern-200 hover:bg-lantern-400/18 transition"
                    >
                      <span>Tạo hồ sơ riêng để lưu tiến độ độc lập</span>
                      <LogIn className="h-3.5 w-3.5 text-lantern-400 shrink-0" />
                    </button>
                  )}

                  {/* Level Bar */}
                  <div className="mt-3">
                    <div className="flex items-center justify-between text-[11px] text-paper-400 mb-1.5">
                      <span>Cấp {levelInfo.level} · {levelInfo.titleZh}</span>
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
                      <div className="text-paper-400 text-[11px]">Bài học A0–A1</div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-jade-300">
                        {progress.completedLessons.length} / {totalLessons}
                      </div>
                    </div>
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
                      <div className="text-paper-400 text-[11px]">Âm vị · Cú pháp</div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-paper-100">
                        {progress.masteredPhonemes.length}/{totalPhonemes} · {progress.completedSyntaxIds.length}/{totalSyntax}
                      </div>
                    </div>
                  </div>

                  {/* Collapsible Transfer Code Backup Drawer */}
                  <div className="mt-3.5 rounded-xl bg-ink-900/80 border border-ink-700/70 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => {
                        setTransferOpen((v) => !v);
                        setTransferFeedback(null);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2.5 text-xs font-medium text-paper-200 hover:bg-ink-850/80 transition"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <ArrowLeftRight className="h-3.5 w-3.5 text-lantern-400" />
                        Sao lưu / Chuyển thiết bị
                      </span>
                      <ChevronDown
                        className={`h-3.5 w-3.5 text-paper-400 transition-transform ${
                          transferOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {transferOpen && (
                      <div className="px-3 pb-3 pt-1 border-t border-ink-700/60 space-y-2.5">
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            readOnly
                            value={currentTransferCode}
                            onFocus={(e) => e.currentTarget.select()}
                            aria-label="Mã sao lưu tiến độ"
                            className="flex-1 min-w-0 rounded-lg border border-ink-700 bg-ink-950 px-2.5 py-1.5 font-mono text-[10px] text-paper-300 focus:border-lantern-400/50 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={handleCopyTransferCode}
                            className="inline-flex items-center gap-1 shrink-0 rounded-lg border border-lantern-400/40 bg-lantern-400/12 px-2.5 py-1.5 text-[11px] font-medium text-lantern-300 hover:bg-lantern-400/22 transition"
                          >
                            {copiedCode ? (
                              <>
                                <Check className="h-3 w-3 text-jade-300" />
                                Đã chép
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                Chép mã
                              </>
                            )}
                          </button>
                        </div>

                        <div className="space-y-1.5">
                          <textarea
                            rows={2}
                            value={restoreInput}
                            onChange={(e) => {
                              setRestoreInput(e.target.value);
                              if (transferFeedback) setTransferFeedback(null);
                            }}
                            placeholder="Dán mã YYA1-... từ máy khác để khôi phục..."
                            className="w-full rounded-lg border border-ink-700 bg-ink-950 px-2.5 py-1.5 font-mono text-[11px] text-paper-200 placeholder:text-paper-500 focus:border-jade-400/60 focus:outline-none resize-none"
                          />
                          <button
                            type="button"
                            onClick={handleRestoreTransferCode}
                            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-jade-400/40 bg-jade-400/12 px-3 py-1.5 text-[11px] font-medium text-jade-300 hover:bg-jade-400/22 transition"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Khôi phục tiến độ
                          </button>
                        </div>

                        {transferFeedback && (
                          <p
                            className={`text-[11px] leading-snug ${
                              transferFeedback.type === 'success'
                                ? 'text-jade-300'
                                : 'text-vermilion-400'
                            }`}
                          >
                            {transferFeedback.text}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Quick Audio Check */}
                  <div className="mt-3 rounded-xl bg-ink-900/80 border border-ink-700/70 p-2.5 space-y-2">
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

                  {/* Account Switch / Logout Actions */}
                  {session && (
                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setPopoverOpen(false);
                          openAuthModal('login');
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-ink-700 bg-ink-850 px-2.5 py-1.5 text-xs font-medium text-paper-200 hover:border-lantern-400/45 hover:text-lantern-300 transition"
                      >
                        <ArrowLeftRight className="h-3.5 w-3.5" />
                        Đổi học viên
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          logout();
                          setPopoverOpen(false);
                          setTransferOpen(false);
                          setTransferFeedback(null);
                        }}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-ink-700 bg-ink-850 px-3 py-1.5 text-xs font-medium text-paper-300 hover:border-vermilion-500/50 hover:text-vermilion-400 transition"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Đăng xuất
                      </button>
                    </div>
                  )}

                  {/* Demo & Reset */}
                  <div className="mt-3 pt-3 border-t border-ink-700/80 flex items-center justify-between gap-2">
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

          <div className="pt-2 mt-2 border-t border-ink-800">
            {session ? (
              <div className="flex items-center justify-between gap-2 px-2 py-1.5 text-xs">
                <span className="text-paper-300 truncate">
                  Đang học: <strong className="text-paper-100">{session.displayName}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openAuthModal('login');
                  }}
                  className="text-lantern-300 font-medium"
                >
                  Đổi tài khoản
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openAuthModal();
                }}
                className="w-full flex items-center justify-center gap-2 rounded-xl border border-lantern-400/35 bg-lantern-400/12 px-3.5 py-2.5 text-sm font-medium text-lantern-300"
              >
                <LogIn className="h-4 w-4" />
                Đăng nhập / Tạo tài khoản học viên
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
