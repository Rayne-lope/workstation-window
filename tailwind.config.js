/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        craft: {
          bg: '#0F0F0F',
          surface: '#111111',
          card: '#141414',
          input: '#151515',
          borderSoft: '#1A1A1A',
          border: '#1E1E1E',
          borderStrong: '#2A2A2A',
          gold: '#ECC864',
          goldHover: '#F5D980',
          info: '#7DD3FC',
          success: '#86EFAC',
          purple: '#D8B4FE',
          danger: '#F87171',
          orange: '#FB923C'
        }
      },
      fontFamily: {
        display: ['Syne', 'Inter Tight', 'sans-serif'],
        body: ['DM Sans', 'Inter', 'sans-serif'],
      },
      fontSize: {
        'xxs': '10px',
        'xs': '11px',
        'sm': '12px',
        'md': '13px',
        'lg': '14px',
        'xl': '16px',
        '2xl': '22px',
        '3xl': '26px'
      },
      borderRadius: {
        'sm': '4px',
        'md': '8px',
        'lg': '10px',
        'panel': '12px'
      }
    },
  },
  plugins: [],
}
