/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#0b1320',
          900: '#111c2d',
          800: '#18273e',
          700: '#223552',
        },
        cream: {
          50: '#f7f4ed',
          100: '#efebe0',
        },
      },
    },
  },
  plugins: [],
};
