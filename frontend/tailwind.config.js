/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#15803D',
          hover: '#166534',
          soft: '#F0FDF4',
          border: '#BBF7D0',
        },
        urgent: {
          DEFAULT: '#DC2626',
          soft: '#FEF2F2',
          border: '#FECACA',
        },
        amberwarn: {
          DEFAULT: '#D97706',
          soft: '#FFFBEB',
          border: '#FDE68A',
        },
        info: {
          DEFAULT: '#0284C7',
          soft: '#F0F9FF',
          border: '#BAE6FD',
        },
        surface: {
          bg: '#F4FAFB',
          card: '#FFFFFF',
          border: '#E2E8F0',
        },
        petrol: {
          DEFAULT: '#0B3954',
          deep: '#07283B',
          teal: '#087E8B',
          sun: '#FFB703',
          coral: '#E63946',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(15, 23, 42, 0.06), 0 1px 2px -1px rgba(15, 23, 42, 0.04)',
        'card-hover':
          '0 10px 25px -5px rgba(15, 23, 42, 0.08), 0 4px 10px -6px rgba(15, 23, 42, 0.04)',
      },
    },
  },
  plugins: [],
};
