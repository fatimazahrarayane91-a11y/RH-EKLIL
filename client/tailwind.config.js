/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#EBF2FB', 100: '#D6E4F7', 200: '#ADC9EF',
          300: '#84AEE7', 400: '#5B93DF', 500: '#2D6CC0',
          600: '#1B4F8A', 700: '#163F6E', 800: '#102F52',
          900: '#0B1F36',
        },
        accent: { 500: '#F59E0B', 600: '#D97706' },
      },
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
};
