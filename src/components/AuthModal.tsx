import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  LogIn,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import type { LearnerAvatarColor, SavedAccountSummary } from '../types/learning';
import type { AuthModalMode, UseAuthReturn } from '../hooks/useAuth';
import { VermilionSeal } from './CinemaArt';

export interface AuthModalProps {
  isOpen: boolean;
  initialMode: AuthModalMode;
  savedAccounts: UseAuthReturn['savedAccounts'];
  guestXp: number;
  onClose: () => void;
  onLogin: UseAuthReturn['login'];
  onRegister: UseAuthReturn['register'];
}

const AVATAR_COLOR_MAP: Record<LearnerAvatarColor, string> = {
  vermilion: 'bg-vermilion-500/25 text-vermilion-300 border-vermilion-400/45',
  lantern: 'bg-lantern-400/25 text-lantern-300 border-lantern-400/45',
  jade: 'bg-jade-400/25 text-jade-300 border-jade-400/45',
  cobalt: 'bg-[#6B9CE8]/25 text-[#9CC0F7] border-[#6B9CE8]/45',
};

function getInitialChar(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '学';
  return Array.from(trimmed)[0]?.toUpperCase() ?? '学';
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode,
  savedAccounts,
  guestXp,
  onClose,
  onLogin,
  onRegister,
}) => {
  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [nameInput, setNameInput] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorVi, setErrorVi] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const passwordInputRef = useRef<HTMLInputElement | null>(null);

  // Sync local mode and reset transient state whenever modal opens
  useEffect(() => {
    if (!isOpen) return;
    setMode(initialMode);
    setPassword('');
    setShowPassword(false);
    setErrorVi(null);
    setSubmitting(false);

    const timer = window.setTimeout(() => {
      nameInputRef.current?.focus();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [isOpen, initialMode]);

  // Escape key & scroll lock while open
  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, submitting, onClose]);

  const handleSwitchMode = (nextMode: AuthModalMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setPassword('');
    setShowPassword(false);
    setErrorVi(null);
    window.setTimeout(() => nameInputRef.current?.focus(), 40);
  };

  const handlePickSavedAccount = (account: SavedAccountSummary) => {
    setNameInput(account.displayName);
    setErrorVi(null);
    window.setTimeout(() => passwordInputRef.current?.focus(), 30);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;

    const cleanName = nameInput.trim();
    if (cleanName.length < 2 || cleanName.length > 30) {
      setErrorVi('Tên học viên cần từ 2 đến 30 ký tự.');
      nameInputRef.current?.focus();
      return;
    }
    if (password.length < 4) {
      setErrorVi('Mật khẩu cần ít nhất 4 ký tự.');
      passwordInputRef.current?.focus();
      return;
    }

    setSubmitting(true);
    setErrorVi(null);

    try {
      const result =
        mode === 'login'
          ? await onLogin(cleanName, password)
          : await onRegister(cleanName, password, { adoptGuestProgress: guestXp > 0 });

      if (!result.ok) {
        setErrorVi(result.errorVi);
      } else {
        setNameInput('');
        setPassword('');
      }
    } catch {
      setErrorVi('Có lỗi xảy ra khi xử lý tài khoản. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  const normalizedInput = nameInput.trim().toLowerCase();

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="auth-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={() => {
            if (!submitting) onClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/80 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-modal-title"
        >
          <motion.div
            key="auth-modal-dialog"
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="surface-lacquer lantern-glow relative w-full max-w-md overflow-hidden rounded-2xl border border-lantern-400/25 p-6 sm:p-7"
          >
            {/* Subtle decorative top vermilion-gold hairline */}
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-lantern-400/70 to-transparent"
              aria-hidden="true"
            />

            {/* Header */}
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <VermilionSeal chars="语影" size="sm" rotate={-3} />
                <div>
                  <h2
                    id="auth-modal-title"
                    className="font-display text-xl font-semibold text-paper-100"
                  >
                    {mode === 'login' ? 'Chào mừng trở lại' : 'Tạo hồ sơ học viên'}
                  </h2>
                  <p className="mt-0.5 text-xs text-paper-400">
                    Lưu riêng tiến độ học &amp; thẻ nhớ SRS của bạn
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                aria-label="Đóng hộp thoại"
                className="rounded-lg p-1.5 text-paper-400 transition-colors hover:bg-ink-800 hover:text-paper-100 disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 2 Clean Tabs: Đăng nhập | Tạo tài khoản */}
            <div
              className="mt-5 grid grid-cols-2 gap-1.5 rounded-xl border border-paper-200/10 bg-ink-950/80 p-1"
              role="tablist"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => handleSwitchMode('login')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
                  mode === 'login'
                    ? 'bg-ink-800 text-lantern-300 shadow-sm ring-1 ring-lantern-400/35'
                    : 'text-paper-400 hover:text-paper-200'
                }`}
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Đăng nhập</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => handleSwitchMode('register')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
                  mode === 'register'
                    ? 'bg-ink-800 text-lantern-300 shadow-sm ring-1 ring-lantern-400/35'
                    : 'text-paper-400 hover:text-paper-200'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Tạo tài khoản</span>
              </button>
            </div>

            {/* Login Tab: Quick-pick learner chips on this device */}
            {mode === 'login' && savedAccounts.length > 0 && (
              <div className="mt-4">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-paper-400">
                  Học viên trên thiết bị này
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {savedAccounts.map((acc) => {
                    const isPicked =
                      normalizedInput === acc.displayName.trim().toLowerCase() ||
                      normalizedInput === acc.username.trim().toLowerCase();
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => handlePickSavedAccount(acc)}
                        className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs transition-all ${
                          isPicked
                            ? 'border-lantern-400/60 bg-lantern-400/15 text-paper-100'
                            : 'border-paper-200/12 bg-ink-950/75 text-paper-300 hover:border-paper-200/30 hover:text-paper-100'
                        }`}
                      >
                        <span
                          className={`inline-flex h-5 w-5 items-center justify-center rounded-full border text-[10px] font-bold ${
                            AVATAR_COLOR_MAP[acc.avatarColor]
                          }`}
                        >
                          {getInitialChar(acc.displayName)}
                        </span>
                        <span className="max-w-[140px] truncate font-medium">{acc.displayName}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Register Tab: Reassuring Guest XP Adoption Pill */}
            {mode === 'register' && guestXp > 0 && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-jade-400/35 bg-jade-900/25 px-3.5 py-2.5 text-xs text-jade-300">
                <Sparkles className="h-4 w-4 shrink-0 text-jade-300" />
                <span>
                  Tiến độ hiện tại (<strong className="font-mono text-paper-100">{guestXp} XP</strong>) sẽ
                  tự động lưu vào tài khoản mới của bạn.
                </span>
              </div>
            )}

            {/* Simple 2-Field Form */}
            <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
              <div>
                <label
                  htmlFor="auth-learner-name"
                  className="block text-xs font-medium text-paper-200"
                >
                  Tên học viên
                </label>
                <input
                  ref={nameInputRef}
                  id="auth-learner-name"
                  type="text"
                  value={nameInput}
                  onChange={(e) => {
                    setNameInput(e.target.value);
                    if (errorVi) setErrorVi(null);
                  }}
                  placeholder="Ví dụ: Minh, Thu Hà, lan_nguyen"
                  autoComplete="username"
                  maxLength={30}
                  className="mt-1.5 w-full rounded-xl border border-paper-200/15 bg-ink-950/85 px-3.5 py-2.5 text-sm text-paper-100 placeholder:text-paper-500 focus:border-lantern-400/65 focus:outline-none focus:ring-2 focus:ring-lantern-400/20"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-learner-password"
                  className="block text-xs font-medium text-paper-200"
                >
                  Mật khẩu
                </label>
                <div className="relative mt-1.5">
                  <input
                    ref={passwordInputRef}
                    id="auth-learner-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errorVi) setErrorVi(null);
                    }}
                    placeholder="Ít nhất 4 ký tự"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    className="w-full rounded-xl border border-paper-200/15 bg-ink-950/85 py-2.5 pl-3.5 pr-10 text-sm text-paper-100 placeholder:text-paper-500 focus:border-lantern-400/65 focus:outline-none focus:ring-2 focus:ring-lantern-400/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-paper-400 transition-colors hover:text-paper-200"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* Validation / Auth Error */}
              <AnimatePresence mode="wait">
                {errorVi && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    className="flex items-start gap-2 rounded-xl border border-vermilion-500/35 bg-vermilion-900/25 px-3.5 py-2.5 text-xs text-vermilion-300"
                    role="alert"
                  >
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-vermilion-400" />
                    <span>{errorVi}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-vermilion-500 to-vermilion-600 px-5 py-3 text-sm font-semibold text-paper-50 shadow-vermilion transition-all hover:from-vermilion-400 hover:to-vermilion-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Đang xử lý...</span>
                  </>
                ) : mode === 'login' ? (
                  <>
                    <LogIn className="h-4 w-4" />
                    <span>Đăng nhập</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="h-4 w-4" />
                    <span>Tạo tài khoản &amp; Bắt đầu</span>
                  </>
                )}
              </button>
            </form>

            {/* Subtle Guest Skip Link */}
            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="text-xs text-paper-400 transition-colors hover:text-paper-200 hover:underline hover:underline-offset-4"
              >
                Để sau (học với tư cách Khách)
              </button>
            </div>

            {/* Honest 1-Line Storage & Transfer Code Note */}
            <p className="mt-5 border-t border-paper-200/10 pt-3.5 text-center text-[11px] leading-relaxed text-paper-500">
              Lưu tự động trên trình duyệt này · Dùng Mã chuyển thiết bị trong hồ sơ để mang tiến độ sang máy khác.
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default AuthModal;
