/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        green: {
          950: '#0a1f0d',
          900: '#0d2410',
          850: '#112a15',
          800: '#122917',
          750: '#162e1a',
          700: '#1a3a1f',
          600: '#1f5c28',
          500: '#267a32',
          400: '#3a9e47',
          300: '#5cc469',
          200: '#92de9a',
          100: '#c8f2cd',
          50:  '#edf9ef',
        },
        orange: {
          500: '#e8600a',
          400: '#f07530',
          300: '#f7924f',
          100: '#fde8d6',
        },
      },
      fontFamily: {
        sans: ['DM Sans', 'system-ui', 'sans-serif'],
        mono: ['DM Mono', 'Consolas', 'monospace'],
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'fade-in': 'fadeIn 0.3s ease-out',
        'slide-up': 'slideUp 0.3s ease-out',
      },
      keyframes: {
        fadeIn: { from: { opacity: 0 }, to: { opacity: 1 } },
        slideUp: { from: { opacity: 0, transform: 'translateY(12px)' }, to: { opacity: 1, transform: 'translateY(0)' } },
      },
    },
  },
  plugins: [],
};
