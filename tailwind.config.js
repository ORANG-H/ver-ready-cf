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
        paper: '#f3f4ee',
        surface: '#fcfcf8',
        ink: '#111a2e',
        body: '#2f394e',
        mute: '#5d667a',
        line: '#d8dbd0',
        signal: '#ffd43b',
        ok: '#17794f',
        bad: '#b83a28',
      },
    },
  },
  plugins: [],
}
