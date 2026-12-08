import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Award,
  Mic,
  Play,
  RotateCcw,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import type {
  PronunciationResult,
  PronunciationTarget,
  PronunciationTier,
} from '../../types/learning';
import type { UseProgressReturn } from '../../hooks/useProgress';
import {
  playUiChime,
  speakMandarin,
  stopMandarinSpeech,
} from '../../utils/audioEngine';
import {
  isMicrophoneSupported,
  startPronunciationSession,
  type PronunciationSessionHandle,
} from '../../utils/pronunciationEngine';

export interface PronunciationRecorderProps {
  target: PronunciationTarget;
  progressApi: UseProgressReturn;
  compact?: boolean;
  className?: string;
  onClose?: () => void;
  onScored?: (result: PronunciationResult) => void;
}

const TIER_LABEL_VI: Record<PronunciationTier, string> = {
  excellent: 'Chuẩn bản ngữ',
  good: 'Khá tốt',
  fair: 'Cần luyện thêm',
  retry: 'Thử lại',
};

function getScorePalette(score: number): {
  strokeHex: string;
  textClass: string;
  badgeClass: string;
} {
  if (score >= 85) {
    return {
      strokeHex: '#4E9A84',
      textClass: 'text-jade-300',
      badgeClass: 'border-jade-400/50 bg-jade-400/15 text-jade-300',
    };
  }
  if (score >= 70) {
    return {
      strokeHex: '#DDA74F',
      textClass: 'text-lantern-300',
      badgeClass: 'border-lantern-400/50 bg-lantern-400/15 text-lantern-300',
    };
  }
  return {
    strokeHex: '#E05A53',
    textClass: 'text-vermilion-400',
    badgeClass: 'border-vermilion-400/50 bg-vermilion-500/15 text-vermilion-400',
  };
}

/**
 * Reusable compact badge displaying a learner's saved best pronunciation score (%).
 */
export const PronunciationScoreBadge: React.FC<{
  score?: number;
  className?: string;
}> = ({ score, className = '' }) => {
  if (typeof score !== 'number') return null;
  const palette = getScorePalette(score);
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold ${palette.badgeClass} ${className}`}
      title={`Điểm phát âm cao nhất: ${score}%`}
    >
      <Mic className="h-2.5 w-2.5" />
      <span>{score}%</span>
    </span>
  );
};

/* ============================================================================
 * Compact Chao 1–5 Overlay Pitch Comparison Chart (Target vs User)
 * ========================================================================== */

const CONTOUR_W = 280;
const CONTOUR_H = 104;
const C_PAD_L = 24;
const C_PAD_R = 10;
const C_PAD_T = 12;
const C_PAD_B = 14;

function buildContourPolyline(points: [number, number][]): string {
  if (!points.length) return '';
  const usableW = CONTOUR_W - C_PAD_L - C_PAD_R;
  const usableH = CONTOUR_H - C_PAD_T - C_PAD_B;
  const sorted = [...points].sort((a, b) => a[0] - b[0]);

  return sorted
    .map(([xn, chao], idx) => {
      const x = C_PAD_L + Math.max(0, Math.min(1, xn)) * usableW;
      const y = C_PAD_T + ((5 - Math.max(1, Math.min(5, chao))) / 4) * usableH;
      return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
}

const ChaoComparisonChart: React.FC<{
  targetContour: [number, number][];
  userContour: [number, number][];
  toneScore: number;
  hasVoice: boolean;
}> = ({ targetContour, userContour, toneScore, hasVoice }) => {
  const targetPath = useMemo(() => buildContourPolyline(targetContour), [targetContour]);
  const userPath = useMemo(() => buildContourPolyline(userContour), [userContour]);
  const userStroke = toneScore >= 70 ? '#4E9A84' : '#E05A53';

  return (
    <div className="rounded-xl border border-paper-200/10 bg-ink-950/85 p-3">
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px]">
        <span className="inline-flex items-center gap-1 font-mono uppercase tracking-wider text-paper-400">
          <Activity className="h-3 w-3 text-lantern-300" />
          Biểu đồ cao độ Chao (1–5)
        </span>
        <div className="flex items-center gap-3 font-mono text-[10px]">
          <span className="inline-flex items-center gap-1 text-lantern-300">
            <span className="inline-block w-3 border-t-2 border-dashed border-lantern-400" />
            Mẫu
          </span>
          <span
            className={`inline-flex items-center gap-1 ${
              toneScore >= 70 ? 'text-jade-300' : 'text-vermilion-400'
            }`}
          >
            <span
              className="inline-block h-0.5 w-3 rounded-full"
              style={{ backgroundColor: userStroke }}
            />
            Bạn
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${CONTOUR_W} ${CONTOUR_H}`}
        className="h-24 w-full"
        role="img"
        aria-label="So sánh đường cong thanh điệu Chao của bạn với giọng chuẩn"
      >
        {[5, 3, 1].map((lv) => {
          const y = C_PAD_T + ((5 - lv) / 4) * (CONTOUR_H - C_PAD_T - C_PAD_B);
          return (
            <g key={lv}>
              <line
                x1={C_PAD_L}
                x2={CONTOUR_W - C_PAD_R}
                y1={y}
                y2={y}
                stroke="rgba(243,237,226,0.12)"
                strokeDasharray="2 4"
                strokeWidth={1}
              />
              <text
                x={C_PAD_L - 6}
                y={y + 3}
                textAnchor="end"
                fill="#A9A091"
                fontSize="9"
                fontFamily="JetBrains Mono, monospace"
              >
                {lv}
              </text>
            </g>
          );
        })}

        {targetPath && (
          <path
            d={targetPath}
            fill="none"
            stroke="#DDA74F"
            strokeWidth={2.2}
            strokeDasharray="5 4"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity={0.9}
          />
        )}

        {hasVoice && userPath && (
          <path
            d={userPath}
            fill="none"
            stroke={userStroke}
            strokeWidth={2.8}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </svg>
    </div>
  );
};

/* ============================================================================
 * Main Component: PronunciationRecorder
 * ========================================================================== */

const WAVEFORM_BARS = 14;
const MAX_RECORD_MS = 12000;

export const PronunciationRecorder: React.FC<PronunciationRecorderProps> = ({
  target,
  progressApi,
  compact = false,
  className = '',
  onClose,
  onScored,
}) => {
  const micSupported = useMemo(() => isMicrophoneSupported(), []);

  const [status, setStatus] = useState<'idle' | 'requesting' | 'recording' | 'analyzing' | 'done'>(
    'idle',
  );
  const [levelBars, setLevelBars] = useState<number[]>(() => Array(WAVEFORM_BARS).fill(0.08));
  const [elapsedMs, setElapsedMs] = useState(0);
  const [interimText, setInterimText] = useState('');
  const [result, setResult] = useState<PronunciationResult | null>(null);
  const [scoreBanner, setScoreBanner] = useState<{ isNewBest: boolean; xpAwarded: number } | null>(
    null,
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPlayingModel, setIsPlayingModel] = useState(false);
  const [isPlayingUser, setIsPlayingUser] = useState(false);

  const sessionRef = useRef<PronunciationSessionHandle | null>(null);
  const timerRef = useRef<number | null>(null);
  const autoStopTimerRef = useRef<number | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const userAudioElRef = useRef<HTMLAudioElement | null>(null);
  const mountedRef = useRef(true);
  const runGenRef = useRef(0);

  const bestScore = progressApi.progress.pronunciationScores[target.id];

  const stopUserAudio = useCallback(() => {
    if (userAudioElRef.current) {
      try {
        userAudioElRef.current.onended = null;
        userAudioElRef.current.onerror = null;
        userAudioElRef.current.pause();
        userAudioElRef.current.currentTime = 0;
      } catch {
        // Ignore audio cleanup errors
      }
      userAudioElRef.current = null;
    }
    setIsPlayingUser(false);
  }, []);

  const revokeCurrentAudioUrl = useCallback(() => {
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
  }, []);

  const clearRecordingTimers = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (autoStopTimerRef.current !== null) {
      window.clearTimeout(autoStopTimerRef.current);
      autoStopTimerRef.current = null;
    }
  }, []);

  const cancelActiveSession = useCallback(() => {
    runGenRef.current += 1;
    clearRecordingTimers();
    if (sessionRef.current) {
      sessionRef.current.cancel();
      sessionRef.current = null;
    }
    stopUserAudio();
  }, [clearRecordingTimers, stopUserAudio]);

  /* Reset cleanly when target changes */
  useEffect(() => {
    cancelActiveSession();
    revokeCurrentAudioUrl();
    setStatus('idle');
    setLevelBars(Array(WAVEFORM_BARS).fill(0.08));
    setElapsedMs(0);
    setInterimText('');
    setResult(null);
    setScoreBanner(null);
    setErrorMsg(null);
    setIsPlayingModel(false);
  }, [target.id, cancelActiveSession, revokeCurrentAudioUrl]);

  /* Cleanup on unmount */
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cancelActiveSession();
      revokeCurrentAudioUrl();
      stopMandarinSpeech();
    };
  }, [cancelActiveSession, revokeCurrentAudioUrl]);

  const handlePlayModel = useCallback(
    (rate = 0.88) => {
      stopUserAudio();
      setIsPlayingModel(true);
      speakMandarin(target.hanzi, {
        rate,
        onStart: () => {
          if (mountedRef.current) setIsPlayingModel(true);
        },
        onEnd: () => {
          if (mountedRef.current) setIsPlayingModel(false);
        },
        onError: () => {
          if (mountedRef.current) setIsPlayingModel(false);
        },
      });
    },
    [target.hanzi, stopUserAudio],
  );

  const handlePlayUserRecording = useCallback(() => {
    if (!result?.audioUrl) return;
    stopMandarinSpeech();
    setIsPlayingModel(false);

    if (isPlayingUser) {
      stopUserAudio();
      return;
    }

    stopUserAudio();
    const audio = new Audio(result.audioUrl);
    userAudioElRef.current = audio;
    audio.onended = () => {
      if (mountedRef.current) setIsPlayingUser(false);
    };
    audio.onerror = () => {
      if (mountedRef.current) setIsPlayingUser(false);
    };
    setIsPlayingUser(true);
    void audio.play().catch(() => {
      if (mountedRef.current) setIsPlayingUser(false);
    });
  }, [result?.audioUrl, isPlayingUser, stopUserAudio]);

  const handleStopRecording = useCallback(async () => {
    const activeHandle = sessionRef.current;
    if (!activeHandle) return;
    const myGen = runGenRef.current;

    sessionRef.current = null;
    clearRecordingTimers();
    setStatus('analyzing');

    try {
      const evalResult = await activeHandle.stop();
      if (!mountedRef.current || runGenRef.current !== myGen) {
        if (evalResult.audioUrl) {
          URL.revokeObjectURL(evalResult.audioUrl);
        }
        return;
      }

      revokeCurrentAudioUrl();
      audioUrlRef.current = evalResult.audioUrl;
      setResult(evalResult);
      setStatus('done');

      if (evalResult.hasVoice) {
        const recordOutcome = progressApi.recordPronunciationScore(
          target.id,
          evalResult.overallScore,
        );
        setScoreBanner(recordOutcome);
        if (evalResult.overallScore >= 70) {
          playUiChime('correct');
        }
      } else {
        setScoreBanner(null);
        playUiChime('wrong');
      }

      onScored?.(evalResult);
    } catch (err) {
      if (!mountedRef.current || runGenRef.current !== myGen) return;
      setStatus('idle');
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Không thể phân tích bản ghi âm. Vui lòng thử lại.',
      );
    }
  }, [clearRecordingTimers, onScored, progressApi, revokeCurrentAudioUrl, target.id]);

  const handleStartRecording = useCallback(async () => {
    if (!micSupported) {
      setErrorMsg('Trình duyệt hiện tại không hỗ trợ ghi âm micro.');
      return;
    }

    stopMandarinSpeech();
    setIsPlayingModel(false);
    cancelActiveSession();
    revokeCurrentAudioUrl();

    const myGen = ++runGenRef.current;
    setErrorMsg(null);
    setResult(null);
    setScoreBanner(null);
    setInterimText('');
    setElapsedMs(0);
    setLevelBars(Array(WAVEFORM_BARS).fill(0.08));
    setStatus('requesting');

    try {
      const handle = await startPronunciationSession(target, {
        maxDurationMs: MAX_RECORD_MS,
        onLevel: (rms01) => {
          if (!mountedRef.current || runGenRef.current !== myGen) return;
          const boosted = Math.min(1, Math.max(0.08, Math.pow(rms01, 0.58) * 1.15));
          setLevelBars((prev) => [...prev.slice(1), boosted]);
        },
        onInterimTranscript: (text) => {
          if (!mountedRef.current || runGenRef.current !== myGen) return;
          setInterimText(text);
        },
        onError: (msg) => {
          if (!mountedRef.current || runGenRef.current !== myGen) return;
          setErrorMsg(msg);
        },
      });

      if (!mountedRef.current || runGenRef.current !== myGen) {
        handle.cancel();
        return;
      }

      sessionRef.current = handle;
      setStatus('recording');

      const startedAt = Date.now();
      timerRef.current = window.setInterval(() => {
        if (!mountedRef.current || runGenRef.current !== myGen) return;
        setElapsedMs(Date.now() - startedAt);
      }, 100);

      autoStopTimerRef.current = window.setTimeout(() => {
        if (mountedRef.current && runGenRef.current === myGen && sessionRef.current) {
          void handleStopRecording();
        }
      }, MAX_RECORD_MS);
    } catch (err) {
      if (!mountedRef.current || runGenRef.current !== myGen) return;
      setStatus('idle');
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Chưa cấp quyền micro. Hãy cho phép truy cập micro trên trình duyệt để chấm điểm phát âm.',
      );
    }
  }, [micSupported, cancelActiveSession, revokeCurrentAudioUrl, target, handleStopRecording]);

  const elapsedLabel = `${(elapsedMs / 1000).toFixed(1)}s`;
  const scorePalette = result ? getScorePalette(result.overallScore) : null;

  /* Circular Ring Geometry */
  const ringSize = compact ? 74 : 88;
  const strokeW = compact ? 6 : 7;
  const radius = (ringSize - strokeW) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = result
    ? circumference * (1 - Math.max(0, Math.min(100, result.overallScore)) / 100)
    : circumference;

  return (
    <div
      className={`rounded-2xl border border-lantern-400/30 bg-ink-950/90 ${
        compact ? 'p-4' : 'p-5'
      } ${className}`}
    >
      {/* Header: Target Text + Model Audio + Best Score */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-lantern-300">
              Luyện đọc &amp; Chấm điểm
            </span>
            {typeof bestScore === 'number' && (
              <PronunciationScoreBadge score={bestScore} />
            )}
          </div>

          <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
            <span
              className={`font-hanzi font-bold text-paper-50 ${
                compact ? 'text-xl' : 'text-2xl'
              }`}
            >
              {target.hanzi}
            </span>
            <span className="font-mono text-xs font-semibold text-lantern-300 sm:text-sm">
              {target.pinyin}
            </span>
          </div>

          {!compact && target.vietnamese && (
            <p className="mt-0.5 text-xs text-paper-400">{target.vietnamese}</p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handlePlayModel(0.88)}
            disabled={status === 'recording' || status === 'requesting'}
            className="inline-flex items-center gap-1.5 rounded-lg border border-paper-200/15 bg-ink-900 px-3 py-1.5 text-xs font-semibold text-paper-200 transition-colors hover:border-lantern-400/50 hover:text-lantern-300 disabled:opacity-45"
          >
            <Volume2 className={`h-3.5 w-3.5 ${isPlayingModel ? 'animate-pulse text-lantern-300' : ''}`} />
            <span>Nghe mẫu</span>
          </button>

          {onClose && (
            <button
              type="button"
              onClick={() => {
                cancelActiveSession();
                onClose();
              }}
              aria-label="Đóng khung ghi âm"
              className="rounded-lg border border-paper-200/12 bg-ink-900 p-1.5 text-paper-400 hover:border-paper-200/30 hover:text-paper-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Recording Control Bar + Live Waveform */}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {status === 'recording' ? (
          <button
            type="button"
            onClick={() => void handleStopRecording()}
            className="inline-flex items-center gap-2 rounded-xl bg-vermilion-500 px-4 py-2.5 text-xs font-semibold text-paper-50 ring-2 ring-vermilion-400/60 shadow-vermilion transition-all hover:bg-vermilion-400"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            <span>Dừng ghi ({elapsedLabel})</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={!micSupported || status === 'requesting' || status === 'analyzing'}
            onClick={() => void handleStartRecording()}
            className="inline-flex items-center gap-2 rounded-xl bg-vermilion-500 px-4 py-2.5 text-xs font-semibold text-paper-50 shadow-vermilion transition-all hover:bg-vermilion-400 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Mic className="h-4 w-4" />
            <span>
              {status === 'requesting'
                ? 'Đang mở micro...'
                : status === 'analyzing'
                  ? 'Đang chấm điểm...'
                  : result
                    ? 'Ghi lại'
                    : 'Ghi âm'}
            </span>
          </button>
        )}

        {/* Live Animated Waveform Bars */}
        <div
          className="flex h-9 flex-1 min-w-[140px] items-center justify-center gap-1 rounded-xl border border-paper-200/10 bg-ink-900/80 px-3"
          aria-hidden="true"
        >
          {levelBars.map((lv, idx) => (
            <span
              key={idx}
              className={`w-1.5 rounded-full transition-all duration-75 ${
                status === 'recording'
                  ? 'bg-gradient-to-t from-vermilion-500 to-lantern-300'
                  : 'bg-paper-400/25'
              }`}
              style={{
                height: `${Math.round(status === 'recording' ? Math.max(18, lv * 100) : 20)}%`,
              }}
            />
          ))}
        </div>
      </div>

      {/* Live Interim ASR Preview while speaking */}
      {status === 'recording' && interimText && (
        <div className="mt-2.5 text-xs text-paper-300">
          <span className="font-mono text-[10px] uppercase tracking-wider text-jade-300">
            Đang thu:{' '}
          </span>
          <span className="font-hanzi text-sm text-paper-100">“{interimText}”</span>
        </div>
      )}

      {/* Unsupported Browser / Permission Error Banner */}
      {!micSupported && (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-lantern-400/35 bg-lantern-900/20 px-3.5 py-2.5 text-xs text-paper-200">
          <AlertCircle className="h-4 w-4 shrink-0 text-lantern-300" />
          <span>Trình duyệt chưa hỗ trợ thu âm micro (`MediaDevices`). Hãy thử trên Chrome/Edge/Safari mới nhất.</span>
        </div>
      )}

      {errorMsg && (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-vermilion-500/40 bg-vermilion-900/20 px-3.5 py-2.5 text-xs text-paper-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-vermilion-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* ====================================================================
       * SCORING RESULT PANEL
       * ================================================================== */}
      {status === 'done' && result && scorePalette && (
        <div className="mt-4 space-y-3.5 border-t border-paper-200/10 pt-4 animate-fade-in-up">
          <div className={`grid gap-4 ${compact ? 'sm:grid-cols-12' : 'md:grid-cols-12'}`}>
            {/* Left: Circular Percentage Ring + Rating + A/B Playback */}
            <div className="flex flex-col justify-between gap-3 sm:col-span-6">
              <div className="flex items-center gap-4">
                <div className="relative shrink-0" style={{ width: ringSize, height: ringSize }}>
                  <svg
                    width={ringSize}
                    height={ringSize}
                    viewBox={`0 0 ${ringSize} ${ringSize}`}
                    className="-rotate-90"
                  >
                    <circle
                      cx={ringSize / 2}
                      cy={ringSize / 2}
                      r={radius}
                      fill="none"
                      stroke="rgba(243,237,226,0.12)"
                      strokeWidth={strokeW}
                    />
                    <circle
                      cx={ringSize / 2}
                      cy={ringSize / 2}
                      r={radius}
                      fill="none"
                      stroke={scorePalette.strokeHex}
                      strokeWidth={strokeW}
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={dashOffset}
                      className="transition-all duration-700 ease-out"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className={`font-mono text-lg font-bold ${scorePalette.textClass}`}>
                      {result.overallScore}%
                    </span>
                  </div>
                </div>

                <div className="min-w-0">
                  <div className={`text-sm font-bold ${scorePalette.textClass}`}>
                    {TIER_LABEL_VI[result.tier]}
                  </div>

                  {scoreBanner && (scoreBanner.xpAwarded > 0 || scoreBanner.isNewBest) && (
                    <div className="mt-1 inline-flex items-center gap-1 rounded-full border border-lantern-400/40 bg-lantern-400/12 px-2 py-0.5 font-mono text-[10px] font-semibold text-lantern-300">
                      <Award className="h-3 w-3" />
                      <span>
                        {scoreBanner.isNewBest ? 'Kỷ lục mới' : 'Đã lưu'}
                        {scoreBanner.xpAwarded > 0 ? ` · +${scoreBanner.xpAwarded} XP` : ''}
                      </span>
                    </div>
                  )}

                  {/* Metric Pills */}
                  <div className="mt-2 flex flex-wrap gap-1.5 font-mono text-[11px]">
                    {result.asrScore !== null && (
                      <span className="rounded-md border border-paper-200/12 bg-ink-900 px-2 py-0.5 text-paper-200">
                        Âm tiết: <strong className="text-lantern-300">{result.asrScore}%</strong>
                      </span>
                    )}
                    <span className="rounded-md border border-paper-200/12 bg-ink-900 px-2 py-0.5 text-paper-200">
                      Thanh điệu F₀: <strong className="text-jade-300">{result.toneScore}%</strong>
                    </span>
                  </div>
                </div>
              </div>

              {/* A/B Playback Buttons */}
              <div className="flex flex-wrap items-center gap-2">
                {result.audioUrl && (
                  <button
                    type="button"
                    onClick={handlePlayUserRecording}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all ${
                      isPlayingUser
                        ? 'border-jade-400 bg-jade-400/20 text-jade-300'
                        : 'border-paper-200/15 bg-ink-900 text-paper-200 hover:border-jade-400/50'
                    }`}
                  >
                    <Play className={`h-3.5 w-3.5 ${isPlayingUser ? 'fill-current animate-pulse' : ''}`} />
                    <span>{isPlayingUser ? 'Đang phát...' : 'Nghe lại giọng mình'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handlePlayModel(0.88)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-lantern-400/40 bg-lantern-400/12 px-3 py-1.5 text-xs font-semibold text-lantern-300 hover:bg-lantern-400/22"
                >
                  <Volume2 className={`h-3.5 w-3.5 ${isPlayingModel ? 'animate-pulse' : ''}`} />
                  <span>Nghe giọng chuẩn</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleStartRecording()}
                  className="inline-flex items-center gap-1 rounded-lg border border-paper-200/12 bg-ink-900 px-2.5 py-1.5 text-xs text-paper-300 hover:border-paper-200/30 hover:text-paper-100"
                  title="Thử đọc lại"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Right: Chao 1-5 Overlay SVG Chart */}
            <div className="sm:col-span-6">
              <ChaoComparisonChart
                targetContour={result.targetContour}
                userContour={result.userContour}
                toneScore={result.toneScore}
                hasVoice={result.hasVoice}
              />
            </div>
          </div>

          {/* Recognized Text Pill + 1-Line Linguist Feedback */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-paper-200/10 bg-ink-900/80 px-3.5 py-2.5 text-xs">
            <p className="leading-relaxed text-paper-200">{result.feedbackVi}</p>
            {result.recognizedText && (
              <span className="shrink-0 rounded-md border border-paper-200/12 bg-ink-950 px-2.5 py-1 text-[11px] text-paper-300">
                Nghe được:{' '}
                <strong className="font-hanzi text-sm text-lantern-300">
                  “{result.recognizedText}”
                </strong>
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default PronunciationRecorder;
