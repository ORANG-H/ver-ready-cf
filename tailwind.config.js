/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Hanken Grotesk"', 'system-ui', 'sans-serif'],
        display: ['"Bricolage Grotesque"', '"Hanken Grotesk"', 'sans-serif'],
      },
      colors: {
        paper: '#090D16',
        surface: '#111827',
        elevated: '#161F33',
        inset: '#0D1322',
        ink: '#F8FAFC',
        body: '#CBD5E1',
        mute: '#94A3B8',
        line: 'rgba(255, 255, 255, 0.1)',
        signal: '#22D3EE',
        ok: '#10B981',
        bad: '#F43F5E',
      },
    },
  },
  plugins: [],
}
