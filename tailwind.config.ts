import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#165B29',
          50: '#EDF7EA',
          100: '#D4ECCE',
          200: '#A9DA9D',
          300: '#78C262',
          400: '#5BA829',
          500: '#165B29',
          600: '#114A21',
          700: '#0D3B1A',
          800: '#092C13',
          900: '#061E0D',
        },
        cream: {
          DEFAULT: '#F4F7F4',
          light: '#FAFBF9',
          border: '#DCE5DC',
          card: '#E4EBE4',
          dark: '#C5D4C5',
        },
        ink: {
          DEFAULT: '#0E2416',
          muted: '#4B5E52',
        },
        warn: { DEFAULT: '#F59E0B', 50: '#FEF6E4', 700: '#B45309' },
        danger: { DEFAULT: '#EF4444', 50: '#FDECEC', 700: '#B91C1C' },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'Inter', 'system-ui', 'sans-serif'],
        display: ['var(--font-jakarta)', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        frame: '24px',
      },
      boxShadow: {
        soft: '0 1px 2px rgba(15,41,30,0.04), 0 8px 24px -12px rgba(15,41,30,0.12)',
        frame: '0 20px 60px -30px rgba(15,41,30,0.25)',
      },
    },
  },
  plugins: [],
};

export default config;
