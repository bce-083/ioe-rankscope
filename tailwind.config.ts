import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { 950: '#0b1020', 900: '#111833', 800: '#1a2347', 700: '#27325f' },
        brand: { 50: '#eef4ff', 100: '#d9e5ff', 400: '#6b95ff', 500: '#3f73f5', 600: '#2a58d8', 700: '#2145ad' },
        gold: { 400: '#f2c14e', 500: '#e0a82a' },
      },
      fontFamily: { sans: ['Inter', 'system-ui', 'Segoe UI', 'sans-serif'] },
    },
  },
  plugins: [],
};
export default config;
