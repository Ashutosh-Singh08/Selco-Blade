/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        selco: {
          navy: '#082C54',
          blue: '#0878C8',
          bright: '#00A3E7',
          red: '#D71920',
          ink: '#111820',
          steel: '#647180',
          mist: '#F3F5F7',
          line: '#DDE2E7'
        }
      },
      boxShadow: {
        lift: '0 24px 60px rgba(7, 26, 46, 0.12)',
        card: '0 12px 30px rgba(7, 26, 46, 0.08)'
      }
    }
  },
  plugins: []
};
