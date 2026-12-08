/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#0B0D10',
          900: '#10131A',
          850: '#141820',
          800: '#1B212D',
          700: '#262E3D',
          600: '#374154',
        },
        paper: {
          50: '#FAF7F2',
          100: '#F6F1E7',
          200: '#F3EDE2',
          300: '#D9D0C1',
          400: '#A9A091',
          500: '#7C756A',
        },
        vermilion: {
          400: '#E05A53',
          500: '#C83E37',
          600: '#A82E28',
          900: '#4A1412',
        },
        lantern: {
          300: '#F0C678',
          400: '#DDA74F',
          500: '#C48C34',
          900: '#4A3411',
        },
        jade: {
          300: '#74BFA8',
          400: '#4E9A84',
          500: '#3A7D6A',
          900: '#15362C',
        },
        tone: {
          1: '#E05A53',
          2: '#DDA74F',
          3: '#4E9A84',
          4: '#6B9CE8',
          5: '#9CA3AF',
        },
      },
      fontFamily: {
        sans: ['"Be Vietnam Pro"', '"Noto Sans SC"', 'system-ui', 'sans-serif'],
        display: ['"Playfair Display"', '"Be Vietnam Pro"', 'Georgia', 'serif'],
        hanzi: ['"Noto Serif SC"', '"Noto Sans SC"', 'serif'],
        'hanzi-sans': ['"Noto Sans SC"', '"Be Vietnam Pro"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        lantern: '0 0 40px -10px rgba(221, 167, 79, 0.28)',
        'lantern-lg': '0 0 70px -12px rgba(221, 167, 79, 0.35)',
        vermilion: '0 0 32px -8px rgba(200, 62, 55, 0.35)',
        jade: '0 0 32px -8px rgba(78, 154, 132, 0.3)',
        card: '0 12px 32px -12px rgba(0, 0, 0, 0.65), inset 0 1px 0 0 rgba(243, 237, 226, 0.05)',
      },
      animation: {
        'lantern-pulse': 'lanternPulse 6s ease-in-out infinite',
        'fade-in-up': 'fadeInUp 0.55s cubic-bezier(0.16, 1, 0.3, 1) both',
        'shimmer-slow': 'shimmerSlow 3.2s linear infinite',
        'waveform': 'waveform 1.1s ease-in-out infinite',
      },
      keyframes: {
        lanternPulse: {
          '0%, 100%': { opacity: '0.55', transform: 'scale(1)' },
          '50%': { opacity: '0.85', transform: 'scale(1.06)' },
        },
        fadeInUp: {
          '0%': { opacity: '0', transform: 'translateY(14px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        shimmerSlow: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        waveform: {
          '0%, 100%': { transform: 'scaleY(0.35)' },
          '50%': { transform: 'scaleY(1)' },
        },
      },
    },
  },
  plugins: [],
};
