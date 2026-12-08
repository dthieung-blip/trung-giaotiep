import React from 'react';
import type { BackdropTheme } from '../types/learning';

export interface BackdropMeta {
  labelVi: string;
  labelZh: string;
  moodVi: string;
  accentHex: string;
}

export const BACKDROP_META: Record<BackdropTheme, BackdropMeta> = {
  'beijing-hutong': {
    labelVi: 'Ngõ Cổ Bắc Kinh',
    labelZh: '北京胡同',
    moodVi: 'Hoàng hôn đèn lồng & mái ngói cổ',
    accentHex: '#DDA74F',
  },
  'chengdu-teahouse': {
    labelVi: 'Trà Quán Thành Đô',
    labelZh: '成都茶馆',
    moodVi: 'Sương trúc xanh & hương trà nhài',
    accentHex: '#4E9A84',
  },
  'highspeed-rail': {
    labelVi: 'Ga Tàu Cao Tốc',
    labelZh: '高铁车站',
    moodVi: 'Chạng vạng xanh thép & vệt sáng tốc độ',
    accentHex: '#6B9CE8',
  },
  'night-market': {
    labelVi: 'Chợ Đêm Đèn Lồng',
    labelZh: '灯火夜市',
    moodVi: 'Bokeh neon ấm & phố đêm điện ảnh',
    accentHex: '#E05A53',
  },
  'shanghai-studio': {
    labelVi: 'Thượng Hải Lục Gia Chủy',
    labelZh: '上海陆家嘴',
    moodVi: 'Chân trời hoàng hôn & ánh đèn công sở',
    accentHex: '#DDA74F',
  },
};

export interface SceneBackdropProps {
  theme: BackdropTheme;
  className?: string;
  intensity?: 'hero' | 'stage' | 'card';
  /** Adds subtle dark readability scrim over the artwork */
  scrim?: boolean;
  children?: React.ReactNode;
}

/**
 * Museum-grade, zero-latency layered SVG + CSS atmospheric backdrop
 * for every BackdropTheme in 语影学堂 (Yǔyǐng Academy).
 */
export const SceneBackdrop: React.FC<SceneBackdropProps> = ({
  theme,
  className = '',
  intensity = 'stage',
  scrim = true,
  children,
}) => {
  const opacityClass =
    intensity === 'hero'
      ? 'opacity-95'
      : intensity === 'card'
        ? 'opacity-80'
        : 'opacity-90';

  return (
    <div
      className={`relative overflow-hidden select-none bg-ink-950 ${className}`}
      data-backdrop-theme={theme}
    >
      <style>{`
        @keyframes yuyingFloatSlow {
          0%, 100% { transform: translateY(0px) translateX(0px); }
          50% { transform: translateY(-7px) translateX(4px); }
        }
        @keyframes yuyingSway {
          0%, 100% { transform: rotate(-1.4deg); }
          50% { transform: rotate(1.6deg); }
        }
        @keyframes yuyingMistDrift {
          0%, 100% { transform: translateX(-2%); opacity: 0.42; }
          50% { transform: translateX(3%); opacity: 0.68; }
        }
        @keyframes yuyingStreak {
          0% { transform: translateX(-18%); opacity: 0.15; }
          50% { transform: translateX(12%); opacity: 0.55; }
          100% { transform: translateX(36%); opacity: 0.1; }
        }
        @keyframes yuyingBokehPulse {
          0%, 100% { opacity: 0.35; transform: scale(1); }
          50% { opacity: 0.65; transform: scale(1.08); }
        }
      `}</style>

      <div className={`pointer-events-none absolute inset-0 ${opacityClass}`} aria-hidden="true">
        {theme === 'beijing-hutong' && <BeijingHutongArt />}
        {theme === 'chengdu-teahouse' && <ChengduTeahouseArt />}
        {theme === 'highspeed-rail' && <HighspeedRailArt />}
        {theme === 'night-market' && <NightMarketArt />}
        {theme === 'shanghai-studio' && <ShanghaiStudioArt />}
      </div>

      {scrim && (
        <div
          className="pointer-events-none absolute inset-0"
          aria-hidden="true"
          style={{
            background:
              intensity === 'hero'
                ? 'linear-gradient(180deg, rgba(11,13,16,0.38) 0%, rgba(11,13,16,0.52) 55%, rgba(11,13,16,0.96) 100%)'
                : 'linear-gradient(180deg, rgba(11,13,16,0.28) 0%, rgba(11,13,16,0.48) 52%, rgba(11,13,16,0.92) 100%)',
          }}
        />
      )}

      {children && <div className="relative z-10 h-full w-full">{children}</div>}
    </div>
  );
};

/* ---------- 1. Beijing Hutong Dusk Lanterns ---------- */
const BeijingHutongArt: React.FC = () => (
  <svg
    viewBox="0 0 1200 640"
    preserveAspectRatio="xMidYMid slice"
    className="h-full w-full"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      <linearGradient id="hutong-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#0D1018" />
        <stop offset="48%" stopColor="#1D171C" />
        <stop offset="82%" stopColor="#3B231D" />
        <stop offset="100%" stopColor="#141114" />
      </linearGradient>
      <radialGradient id="hutong-moon" cx="76%" cy="24%" r="36%">
        <stop offset="0%" stopColor="#F5D799" stopOpacity="0.48" />
        <stop offset="45%" stopColor="#DDA74F" stopOpacity="0.16" />
        <stop offset="100%" stopColor="#DDA74F" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="hutong-lantern-glow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#F08B55" stopOpacity="0.85" />
        <stop offset="45%" stopColor="#C83E37" stopOpacity="0.34" />
        <stop offset="100%" stopColor="#C83E37" stopOpacity="0" />
      </radialGradient>
    </defs>

    <rect width="1200" height="640" fill="url(#hutong-sky)" />
    <rect width="1200" height="640" fill="url(#hutong-moon)" />

    {/* Autumn full moon */}
    <circle cx="912" cy="148" r="52" fill="#F4DFB4" fillOpacity="0.2" />
    <circle cx="912" cy="148" r="34" fill="#FAF0D7" fillOpacity="0.45" />

    {/* Distant ink mountain & drum tower silhouette */}
    <path
      d="M0 430 Q180 375 360 408 T740 392 T1200 412 L1200 640 L0 640 Z"
      fill="#151319"
      fillOpacity="0.72"
    />
    {/* Distant pagoda / Drum Tower */}
    <g opacity="0.52" fill="#18151B">
      <path d="M535 390 L558 362 L642 362 L665 390 Z" />
      <path d="M550 362 L572 338 L628 338 L650 362 Z" />
      <rect x="568" y="388" width="64" height="54" />
      <path d="M525 390 Q600 378 675 390" stroke="#DDA74F" strokeOpacity="0.25" strokeWidth="1.5" />
    </g>

    {/* Midground Hutong alley walls & sweeping curved eaves */}
    <path
      d="M0 320 L290 385 L290 640 L0 640 Z"
      fill="#111218"
    />
    <path
      d="M0 315 Q160 356 328 378 L306 394 Q152 370 0 338 Z"
      fill="#1C191F"
      stroke="#DDA74F"
      strokeOpacity="0.16"
    />
    <path
      d="M1200 295 L875 376 L875 640 L1200 640 Z"
      fill="#0F1117"
    />
    <path
      d="M1200 288 Q1035 344 845 368 L868 386 Q1042 362 1200 312 Z"
      fill="#1B191F"
      stroke="#DDA74F"
      strokeOpacity="0.18"
    />

    {/* Warm stone alley reflection */}
    <path
      d="M290 640 L485 450 L715 450 L875 640 Z"
      fill="#191418"
    />
    <ellipse cx="595" cy="545" rx="220" ry="44" fill="#DDA74F" fillOpacity="0.09" />

    {/* Swaying Vermilion Lantern Left */}
    <g
      style={{
        transformOrigin: '245px 150px',
        animation: 'yuyingSway 7.5s ease-in-out infinite',
      }}
    >
      <circle cx="245" cy="242" r="108" fill="url(#hutong-lantern-glow)" />
      <line x1="245" y1="0" x2="245" y2="196" stroke="#DDA74F" strokeOpacity="0.45" strokeWidth="1.5" />
      <rect x="231" y="194" width="28" height="8" rx="2" fill="#DDA74F" fillOpacity="0.85" />
      <ellipse cx="245" cy="238" rx="34" ry="42" fill="#C83E37" fillOpacity="0.92" />
      <ellipse cx="245" cy="238" rx="21" ry="41" stroke="#F4C77B" strokeOpacity="0.45" strokeWidth="1.2" />
      <ellipse cx="245" cy="238" rx="9" ry="41" stroke="#F4C77B" strokeOpacity="0.35" strokeWidth="1" />
      <ellipse cx="245" cy="236" rx="14" ry="20" fill="#F8D286" fillOpacity="0.45" />
      <rect x="233" y="278" width="24" height="7" rx="2" fill="#DDA74F" fillOpacity="0.85" />
      <line x1="245" y1="285" x2="245" y2="332" stroke="#C83E37" strokeWidth="2.5" strokeOpacity="0.85" />
      <line x1="241" y1="285" x2="239" y2="320" stroke="#DDA74F" strokeWidth="1" strokeOpacity="0.55" />
      <line x1="249" y1="285" x2="251" y2="320" stroke="#DDA74F" strokeWidth="1" strokeOpacity="0.55" />
    </g>

    {/* Swaying Vermilion Lantern Right (smaller, deeper in alley) */}
    <g
      style={{
        transformOrigin: '868px 210px',
        animation: 'yuyingSway 9s ease-in-out infinite reverse',
      }}
    >
      <circle cx="868" cy="296" r="78" fill="url(#hutong-lantern-glow)" />
      <line x1="868" y1="204" x2="868" y2="262" stroke="#DDA74F" strokeOpacity="0.4" strokeWidth="1.2" />
      <rect x="858" y="260" width="20" height="6" rx="1.5" fill="#DDA74F" fillOpacity="0.8" />
      <ellipse cx="868" cy="292" rx="24" ry="30" fill="#C83E37" fillOpacity="0.88" />
      <ellipse cx="868" cy="292" rx="12" ry="29" stroke="#F4C77B" strokeOpacity="0.4" strokeWidth="1" />
      <ellipse cx="868" cy="290" rx="9" ry="13" fill="#F8D286" fillOpacity="0.45" />
      <rect x="860" y="320" width="16" height="5" rx="1.5" fill="#DDA74F" fillOpacity="0.8" />
      <line x1="868" y1="325" x2="868" y2="358" stroke="#C83E37" strokeWidth="2" strokeOpacity="0.75" />
    </g>

    {/* Drifting golden lantern motes */}
    <g style={{ animation: 'yuyingFloatSlow 11s ease-in-out infinite' }}>
      <circle cx="385" cy="220" r="2.2" fill="#F0C678" fillOpacity="0.55" />
      <circle cx="465" cy="310" r="1.6" fill="#F0C678" fillOpacity="0.4" />
      <circle cx="725" cy="245" r="2.4" fill="#F0C678" fillOpacity="0.48" />
      <circle cx="645" cy="185" r="1.5" fill="#E05A53" fillOpacity="0.55" />
      <circle cx="540" cy="295" r="1.8" fill="#F0C678" fillOpacity="0.38" />
    </g>
  </svg>
);

/* ---------- 2. Chengdu Bamboo Teahouse Mist ---------- */
const ChengduTeahouseArt: React.FC = () => (
  <svg
    viewBox="0 0 1200 640"
    preserveAspectRatio="xMidYMid slice"
    className="h-full w-full"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      <linearGradient id="chengdu-bg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#0A1413" />
        <stop offset="52%" stopColor="#122420" />
        <stop offset="100%" stopColor="#0C1414" />
      </linearGradient>
      <radialGradient id="chengdu-lamp" cx="24%" cy="32%" r="42%">
        <stop offset="0%" stopColor="#E6B96A" stopOpacity="0.34" />
        <stop offset="55%" stopColor="#4E9A84" stopOpacity="0.14" />
        <stop offset="100%" stopColor="#4E9A84" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="chengdu-mist" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#74BFA8" stopOpacity="0" />
        <stop offset="35%" stopColor="#A3D9C7" stopOpacity="0.14" />
        <stop offset="70%" stopColor="#E6DCC6" stopOpacity="0.12" />
        <stop offset="100%" stopColor="#74BFA8" stopOpacity="0" />
      </linearGradient>
    </defs>

    <rect width="1200" height="640" fill="url(#chengdu-bg)" />
    <rect width="1200" height="640" fill="url(#chengdu-lamp)" />

    {/* Traditional circular moon window (月洞门) framing the bamboo grove */}
    <circle
      cx="620"
      cy="310"
      r="225"
      fill="#152B26"
      fillOpacity="0.45"
      stroke="#DDA74F"
      strokeOpacity="0.22"
      strokeWidth="2"
    />
    <circle
      cx="620"
      cy="310"
      r="214"
      stroke="#74BFA8"
      strokeOpacity="0.14"
      strokeWidth="1"
      strokeDasharray="6 8"
    />

    {/* Distant misty hills */}
    <path
      d="M0 440 Q260 360 520 420 T1200 390 L1200 640 L0 640 Z"
      fill="#0F201D"
      fillOpacity="0.7"
    />

    {/* Bamboo stalks - background & foreground */}
    <g stroke="#294D43" strokeLinecap="round" opacity="0.62">
      <line x1="160" y1="640" x2="178" y2="0" strokeWidth="9" />
      <line x1="210" y1="640" x2="195" y2="20" strokeWidth="6" />
      <line x1="870" y1="640" x2="892" y2="0" strokeWidth="10" />
      <line x1="935" y1="640" x2="915" y2="0" strokeWidth="7" />
      <line x1="1020" y1="640" x2="1048" y2="40" strokeWidth="11" />
    </g>

    {/* Bamboo nodes & leaves */}
    <g fill="#3E7566" opacity="0.58" style={{ animation: 'yuyingFloatSlow 10s ease-in-out infinite' }}>
      <path d="M170 210 Q230 185 268 198 Q225 220 170 210 Z" />
      <path d="M174 265 Q120 245 92 262 Q132 278 174 265 Z" />
      <path d="M882 180 Q820 162 782 182 Q832 198 882 180 Z" />
      <path d="M886 245 Q952 222 992 240 Q945 260 886 245 Z" />
      <path d="M925 320 Q868 304 834 326 Q884 338 925 320 Z" />
      <path d="M1032 160 Q972 138 940 158 Q992 176 1032 160 Z" />
    </g>

    {/* Rising tea steam wisps */}
    <g
      stroke="#F3EDE2"
      strokeOpacity="0.2"
      strokeWidth="2"
      strokeLinecap="round"
      style={{ animation: 'yuyingFloatSlow 8s ease-in-out infinite' }}
    >
      <path d="M590 480 C568 430 618 395 595 340 C580 305 605 275 596 245" />
      <path d="M635 495 C655 445 612 408 636 355 C652 320 628 285 640 258" strokeOpacity="0.15" />
    </g>

    {/* Drifting mountain mist bands */}
    <g style={{ animation: 'yuyingMistDrift 14s ease-in-out infinite' }}>
      <rect x="-80" y="340" width="1360" height="84" rx="42" fill="url(#chengdu-mist)" />
      <rect x="-40" y="455" width="1280" height="70" rx="35" fill="url(#chengdu-mist)" opacity="0.7" />
    </g>
  </svg>
);

/* ---------- 3. High-Speed Rail Futuristic Twilight ---------- */
const HighspeedRailArt: React.FC = () => (
  <svg
    viewBox="0 0 1200 640"
    preserveAspectRatio="xMidYMid slice"
    className="h-full w-full"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      <linearGradient id="rail-sky" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#090E1A" />
        <stop offset="52%" stopColor="#111E33" />
        <stop offset="100%" stopColor="#0D121B" />
      </linearGradient>
      <linearGradient id="rail-beam" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#6B9CE8" stopOpacity="0" />
        <stop offset="48%" stopColor="#93C0FF" stopOpacity="0.6" />
        <stop offset="100%" stopColor="#DDA74F" stopOpacity="0" />
      </linearGradient>
      <radialGradient id="rail-glow" cx="68%" cy="46%" r="44%">
        <stop offset="0%" stopColor="#6B9CE8" stopOpacity="0.34" />
        <stop offset="55%" stopColor="#3B629E" stopOpacity="0.12" />
        <stop offset="100%" stopColor="#090E1A" stopOpacity="0" />
      </radialGradient>
    </defs>

    <rect width="1200" height="640" fill="url(#rail-sky)" />
    <rect width="1200" height="640" fill="url(#rail-glow)" />

    {/* Grand Beijing South Station architectural vaulted canopy arches */}
    <g stroke="#6B9CE8" strokeOpacity="0.18" strokeWidth="1.4">
      <path d="M-40 240 Q600 -10 1240 240" />
      <path d="M-20 300 Q600 65 1220 300" strokeOpacity="0.13" />
      <path d="M40 360 Q600 140 1160 360" strokeOpacity="0.1" />
      <line x1="220" y1="120" x2="360" y2="440" strokeOpacity="0.1" />
      <line x1="460" y1="80" x2="520" y2="440" strokeOpacity="0.1" />
      <line x1="740" y1="80" x2="680" y2="440" strokeOpacity="0.1" />
      <line x1="980" y1="120" x2="840" y2="440" strokeOpacity="0.1" />
    </g>

    {/* Perspective rail tracks & concourse floor */}
    <path d="M0 455 L1200 455 L1200 640 L0 640 Z" fill="#0B1018" />
    <g stroke="#6B9CE8" strokeOpacity="0.24" strokeWidth="1.2">
      <line x1="0" y1="535" x2="720" y2="455" />
      <line x1="200" y1="640" x2="760" y2="455" />
      <line x1="1200" y1="548" x2="820" y2="455" />
    </g>

    {/* Sleek CR400 Fuxing aerodynamic nose silhouette */}
    <g opacity="0.9">
      <path
        d="M110 454 L760 454 C842 454 902 436 938 416 C912 384 854 366 765 366 L110 366 Z"
        fill="#162235"
        stroke="#8BB6F5"
        strokeOpacity="0.34"
        strokeWidth="1.5"
      />
      {/* Vermilion/gold Fuxing speed livery stripe */}
      <path
        d="M110 416 L858 416 C885 416 908 411 924 405"
        stroke="#DDA74F"
        strokeWidth="3.5"
        strokeOpacity="0.78"
      />
      <path
        d="M110 423 L840 423"
        stroke="#C83E37"
        strokeWidth="2"
        strokeOpacity="0.7"
      />
      {/* Cockpit glass */}
      <path d="M775 376 L856 382 C874 385 886 392 894 400 L775 400 Z" fill="#0A1220" stroke="#6B9CE8" strokeOpacity="0.4" />
      {/* Cabin windows */}
      {[210, 290, 370, 450, 530, 610, 690].map((x) => (
        <rect
          key={x}
          x={x}
          y={384}
          width="54"
          height="16"
          rx="4"
          fill="#DDA74F"
          fillOpacity="0.22"
          stroke="#93C0FF"
          strokeOpacity="0.28"
        />
      ))}
    </g>

    {/* Animated high-speed light streaks */}
    <g style={{ animation: 'yuyingStreak 6.5s ease-in-out infinite' }}>
      <rect x="140" y="336" width="520" height="2" rx="1" fill="url(#rail-beam)" />
      <rect x="420" y="486" width="600" height="2.5" rx="1.2" fill="url(#rail-beam)" />
      <rect x="260" y="518" width="420" height="1.5" rx="1" fill="url(#rail-beam)" opacity="0.65" />
    </g>
  </svg>
);

/* ---------- 4. Neon Night Market Warm Bokeh ---------- */
const NightMarketArt: React.FC = () => (
  <svg
    viewBox="0 0 1200 640"
    preserveAspectRatio="xMidYMid slice"
    className="h-full w-full"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      <linearGradient id="market-bg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#120B12" />
        <stop offset="50%" stopColor="#221218" />
        <stop offset="100%" stopColor="#0E0B10" />
      </linearGradient>
      <radialGradient id="bokeh-gold" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#F5C97B" stopOpacity="0.85" />
        <stop offset="60%" stopColor="#DDA74F" stopOpacity="0.28" />
        <stop offset="100%" stopColor="#DDA74F" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="bokeh-red" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#EE655A" stopOpacity="0.82" />
        <stop offset="60%" stopColor="#C83E37" stopOpacity="0.26" />
        <stop offset="100%" stopColor="#C83E37" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="bokeh-jade" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#7AD1B7" stopOpacity="0.68" />
        <stop offset="60%" stopColor="#4E9A84" stopOpacity="0.2" />
        <stop offset="100%" stopColor="#4E9A84" stopOpacity="0" />
      </radialGradient>
    </defs>

    <rect width="1200" height="640" fill="url(#market-bg)" />

    {/* Wong Kar-wai warm cinematic bokeh field */}
    <g style={{ animation: 'yuyingBokehPulse 8s ease-in-out infinite' }}>
      <circle cx="195" cy="180" r="88" fill="url(#bokeh-red)" />
      <circle cx="345" cy="245" r="56" fill="url(#bokeh-gold)" />
      <circle cx="965" cy="190" r="96" fill="url(#bokeh-gold)" />
      <circle cx="810" cy="270" r="64" fill="url(#bokeh-red)" />
      <circle cx="595" cy="215" r="72" fill="url(#bokeh-jade)" />
      <circle cx="1055" cy="340" r="52" fill="url(#bokeh-jade)" />
      <circle cx="455" cy="330" r="46" fill="url(#bokeh-red)" />
    </g>

    {/* Overhead festival lantern catenary */}
    <path d="M0 110 Q600 220 1200 102" stroke="#DDA74F" strokeOpacity="0.35" strokeWidth="1.5" />
    {[140, 270, 410, 560, 710, 860, 1020].map((cx, i) => {
      const cy = 132 + Math.sin((i / 6) * Math.PI) * 34;
      const isRed = i % 2 === 0;
      return (
        <g key={cx}>
          <line x1={cx} y1={cy - 14} x2={cx} y2={cy} stroke="#DDA74F" strokeOpacity="0.5" />
          <ellipse
            cx={cx}
            cy={cy + 14}
            rx="15"
            ry="19"
            fill={isRed ? '#C83E37' : '#DDA74F'}
            fillOpacity="0.86"
          />
          <ellipse cx={cx} cy={cy + 14} rx="7" ry="11" fill="#FFF3D6" fillOpacity="0.38" />
        </g>
      );
    })}

    {/* Market stall awnings & vertical neon signboards */}
    <g opacity="0.72">
      <rect x="74" y="210" width="46" height="170" rx="6" fill="#1A1016" stroke="#E05A53" strokeOpacity="0.65" strokeWidth="1.8" />
      <rect x="1065" y="185" width="48" height="190" rx="6" fill="#121C1E" stroke="#74BFA8" strokeOpacity="0.6" strokeWidth="1.8" />
      <path d="M0 435 L380 390 L380 640 L0 640 Z" fill="#120E14" />
      <path d="M1200 420 L835 385 L835 640 L1200 640 Z" fill="#110E14" />
    </g>

    {/* Rain-slicked street light reflections */}
    <g opacity="0.28">
      <ellipse cx="320" cy="545" rx="95" ry="12" fill="#E05A53" />
      <ellipse cx="620" cy="575" rx="140" ry="14" fill="#DDA74F" />
      <ellipse cx="890" cy="540" rx="100" ry="11" fill="#4E9A84" />
    </g>
  </svg>
);

/* ---------- 5. Shanghai Pudong / Bund Studio Glow ---------- */
const ShanghaiStudioArt: React.FC = () => (
  <svg
    viewBox="0 0 1200 640"
    preserveAspectRatio="xMidYMid slice"
    className="h-full w-full"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      <linearGradient id="shanghai-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#0A0F1A" />
        <stop offset="48%" stopColor="#161D2D" />
        <stop offset="78%" stopColor="#2C2426" />
        <stop offset="100%" stopColor="#0E1118" />
      </linearGradient>
      <radialGradient id="shanghai-horizon" cx="55%" cy="62%" r="48%">
        <stop offset="0%" stopColor="#DDA74F" stopOpacity="0.34" />
        <stop offset="55%" stopColor="#C83E37" stopOpacity="0.1" />
        <stop offset="100%" stopColor="#0A0F1A" stopOpacity="0" />
      </radialGradient>
    </defs>

    <rect width="1200" height="640" fill="url(#shanghai-sky)" />
    <rect width="1200" height="640" fill="url(#shanghai-horizon)" />

    {/* Pudong Lujiazui iconic skyline silhouette */}
    <g fill="#121824" stroke="#DDA74F" strokeOpacity="0.22" strokeWidth="1">
      {/* Oriental Pearl Tower */}
      <line x1="430" y1="138" x2="430" y2="440" stroke="#DDA74F" strokeOpacity="0.4" strokeWidth="2.5" />
      <circle cx="430" cy="212" r="14" fill="#1D2230" stroke="#E05A53" strokeOpacity="0.65" strokeWidth="1.6" />
      <circle cx="430" cy="316" r="24" fill="#1D2230" stroke="#DDA74F" strokeOpacity="0.6" strokeWidth="1.6" />
      <path d="M398 440 L422 338 M462 440 L438 338" stroke="#DDA74F" strokeOpacity="0.32" strokeWidth="2" />

      {/* Shanghai Tower spiral silhouette */}
      <path d="M652 440 L666 112 L714 134 L728 440 Z" fill="#131B2A" />
      <path d="M666 175 L716 205 M662 250 L720 282 M658 325 L724 358" stroke="#DDA74F" strokeOpacity="0.22" />

      {/* SWFC bottle-opener tower */}
      <path d="M768 440 L780 165 L828 165 L840 440 Z" fill="#111724" />
      <rect x="790" y="184" width="28" height="22" fill="#2B2428" stroke="#DDA74F" strokeOpacity="0.4" />

      {/* Jin Mao Tower */}
      <path d="M565 440 L578 215 L616 215 L629 440 Z" fill="#131926" />
      <line x1="597" y1="175" x2="597" y2="215" stroke="#DDA74F" strokeOpacity="0.45" strokeWidth="2" />

      {/* Surrounding towers */}
      <rect x="140" y="295" width="70" height="145" />
      <rect x="235" y="260" width="84" height="180" />
      <rect x="885" y="250" width="86" height="190" />
      <rect x="995" y="305" width="95" height="135" />
    </g>

    {/* Huangpu River golden shimmer */}
    <rect x="0" y="440" width="1200" height="200" fill="#0B0F17" />
    <g style={{ animation: 'yuyingMistDrift 12s ease-in-out infinite' }}>
      <rect x="340" y="462" width="190" height="2.5" rx="1" fill="#E05A53" fillOpacity="0.35" />
      <rect x="550" y="484" width="280" height="3" rx="1.5" fill="#DDA74F" fillOpacity="0.36" />
      <rect x="460" y="514" width="340" height="2" rx="1" fill="#DDA74F" fillOpacity="0.22" />
      <rect x="690" y="544" width="220" height="2" rx="1" fill="#6B9CE8" fillOpacity="0.22" />
    </g>

    {/* Minimalist studio window architectural mullions */}
    <g stroke="#F3EDE2" strokeOpacity="0.08" strokeWidth="1.5">
      <line x1="300" y1="0" x2="300" y2="640" />
      <line x1="900" y1="0" x2="900" y2="640" />
      <line x1="0" y1="440" x2="1200" y2="440" strokeOpacity="0.16" />
    </g>
  </svg>
);

/* ============================================================================
 * Traditional Vermilion Seal Stamp (印章) SVG Emblem
 * ========================================================================== */

export interface VermilionSealProps {
  /** 2 or 4 Hanzi characters (default '语影') */
  chars?: string;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'filled' | 'outline';
  rotate?: number;
  className?: string;
}

export const VermilionSeal: React.FC<VermilionSealProps> = ({
  chars = '语影',
  size = 'md',
  variant = 'filled',
  rotate = -3,
  className = '',
}) => {
  const dim = size === 'sm' ? 38 : size === 'lg' ? 68 : 50;
  const glyphs = Array.from(chars).slice(0, 4);
  const isFour = glyphs.length >= 4;
  const isFilled = variant === 'filled';

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center select-none ${className}`}
      style={{ transform: `rotate(${rotate}deg)` }}
      aria-label={`Ấn triện ${chars}`}
    >
      <svg
        width={dim}
        height={dim}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="drop-shadow-[0_6px_14px_rgba(200,62,55,0.4)]"
      >
        {/* Outer stone-carved frame */}
        <rect
          x="3"
          y="3"
          width="58"
          height="58"
          rx="8"
          fill={isFilled ? '#C83E37' : 'rgba(200,62,55,0.09)'}
          stroke={isFilled ? '#F6F1E7' : '#C83E37'}
          strokeOpacity={isFilled ? '0.52' : '0.85'}
          strokeWidth="2"
        />
        {/* Inner carved line */}
        <rect
          x="7.5"
          y="7.5"
          width="49"
          height="49"
          rx="4.5"
          stroke={isFilled ? '#F6F1E7' : '#E05A53'}
          strokeOpacity={isFilled ? '0.42' : '0.55'}
          strokeWidth="1.15"
          strokeDasharray="18 2 14 1.5"
        />

        {/* Carved characters */}
        {isFour ? (
          <g
            fill={isFilled ? '#F6F1E7' : '#E05A53'}
            fontFamily="'Noto Serif SC', serif"
            fontWeight="700"
            fontSize="19"
            textAnchor="middle"
          >
            <text x="42" y="28">{glyphs[0]}</text>
            <text x="42" y="49">{glyphs[1]}</text>
            <text x="22" y="28">{glyphs[2]}</text>
            <text x="22" y="49">{glyphs[3]}</text>
          </g>
        ) : glyphs.length === 2 ? (
          <g
            fill={isFilled ? '#F6F1E7' : '#E05A53'}
            fontFamily="'Noto Serif SC', serif"
            fontWeight="700"
            fontSize="21"
            textAnchor="middle"
          >
            <text x="32" y="28.5">{glyphs[0]}</text>
            <text x="32" y="50.5">{glyphs[1]}</text>
          </g>
        ) : (
          <text
            x="32"
            y="42"
            fill={isFilled ? '#F6F1E7' : '#E05A53'}
            fontFamily="'Noto Serif SC', serif"
            fontWeight="700"
            fontSize="30"
            textAnchor="middle"
          >
            {glyphs[0] ?? '语'}
          </text>
        )}
      </svg>
    </span>
  );
};

/* ============================================================================
 * Calligraphic Ink-Wash Divider
 * ========================================================================== */

export interface InkWashDividerProps {
  labelZh?: string;
  labelVi?: string;
  className?: string;
}

export const InkWashDivider: React.FC<InkWashDividerProps> = ({
  labelZh,
  labelVi,
  className = '',
}) => (
  <div className={`flex items-center gap-4 ${className}`} role="separator">
    <svg
      viewBox="0 0 260 12"
      className="h-3 flex-1 opacity-70"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="ink-stroke-left" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#DDA74F" stopOpacity="0" />
          <stop offset="65%" stopColor="#DDA74F" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#DDA74F" stopOpacity="0.7" />
        </linearGradient>
      </defs>
      <path
        d="M0 6.5 Q80 4.2 160 6.2 T260 5.6 L260 7.1 Q160 8.3 80 6.9 T0 6.8 Z"
        fill="url(#ink-stroke-left)"
      />
    </svg>

    {(labelZh || labelVi) ? (
      <div className="flex items-center gap-2.5 px-2 text-xs tracking-widest uppercase">
        <span className="h-1.5 w-1.5 rotate-45 bg-vermilion-500/80" />
        {labelZh && (
          <span className="font-hanzi text-sm font-semibold tracking-wider text-lantern-300">
            {labelZh}
          </span>
        )}
        {labelZh && labelVi && <span className="text-paper-500">·</span>}
        {labelVi && <span className="font-mono text-[11px] text-paper-400">{labelVi}</span>}
        <span className="h-1.5 w-1.5 rotate-45 bg-vermilion-500/80" />
      </div>
    ) : (
      <span className="h-2 w-2 rotate-45 border border-lantern-400/60 bg-vermilion-500/70" />
    )}

    <svg
      viewBox="0 0 260 12"
      className="h-3 flex-1 opacity-70"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="ink-stroke-right" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#DDA74F" stopOpacity="0.7" />
          <stop offset="35%" stopColor="#DDA74F" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#DDA74F" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M0 5.6 Q100 4.5 180 6.4 T260 6.5 L260 6.8 Q180 8.0 100 6.8 T0 7.1 Z"
        fill="url(#ink-stroke-right)"
      />
    </svg>
  </div>
);

/* ============================================================================
 * Cinematic Film-Frame Corner Ornament Overlay
 * ========================================================================== */

export interface CinemaFrameOrnamentProps {
  accent?: 'gold' | 'vermilion' | 'jade';
  labelLeft?: string;
  labelRight?: string;
  className?: string;
}

export const CinemaFrameOrnament: React.FC<CinemaFrameOrnamentProps> = ({
  accent = 'gold',
  labelLeft,
  labelRight,
  className = '',
}) => {
  const borderColor =
    accent === 'vermilion'
      ? 'border-vermilion-400/55'
      : accent === 'jade'
        ? 'border-jade-400/55'
        : 'border-lantern-400/50';

  const textColor =
    accent === 'vermilion'
      ? 'text-vermilion-400/85'
      : accent === 'jade'
        ? 'text-jade-300/85'
        : 'text-lantern-300/80';

  return (
    <div
      className={`pointer-events-none absolute inset-0 z-20 ${className}`}
      aria-hidden="true"
    >
      {/* Top-Left bracket */}
      <span
        className={`absolute left-3.5 top-3.5 h-5 w-5 border-l-[1.5px] border-t-[1.5px] ${borderColor}`}
      />
      {/* Top-Right bracket */}
      <span
        className={`absolute right-3.5 top-3.5 h-5 w-5 border-r-[1.5px] border-t-[1.5px] ${borderColor}`}
      />
      {/* Bottom-Left bracket */}
      <span
        className={`absolute bottom-3.5 left-3.5 h-5 w-5 border-b-[1.5px] border-l-[1.5px] ${borderColor}`}
      />
      {/* Bottom-Right bracket */}
      <span
        className={`absolute bottom-3.5 right-3.5 h-5 w-5 border-b-[1.5px] border-r-[1.5px] ${borderColor}`}
      />

      {labelLeft && (
        <span
          className={`absolute left-10 top-3.5 font-mono text-[10px] uppercase tracking-[0.2em] ${textColor}`}
        >
          {labelLeft}
        </span>
      )}

      {labelRight && (
        <span
          className={`absolute right-10 top-3.5 font-mono text-[10px] uppercase tracking-[0.2em] ${textColor}`}
        >
          {labelRight}
        </span>
      )}
    </div>
  );
};
