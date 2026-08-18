import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        opsflow: {
          'sidebar-bg': '#1A1A1A',
          'sidebar-text': '#A0A0A0',
          'sidebar-text-active': '#FFFFFF',
          'sidebar-accent': '#C5A059',
          'sidebar-accent-hover': '#B8924F',
          'page-bg': '#F9F9F9',
          'auth-bg': '#FAF9F6',
          surface: '#FFFFFF',
          border: '#E5E5E5',
          'text-primary': '#1A1A1A',
          'text-secondary': '#6B7280',
          'text-muted': '#9CA3AF',
          'btn-primary-bg': '#1A1A1A',
          'btn-primary-text': '#FFFFFF',
          danger: '#DC2626',
          success: '#16A34A',
          warning: '#D97706',
          info: '#2563EB',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
        display: [
          'Source Serif 4',
          'Libre Baskerville',
          'Georgia',
          'serif',
        ],
      },
      spacing: {
        sidebar: '240px',
        'page-pad': '32px',
      },
      borderRadius: {
        card: '8px',
      },
      boxShadow: {
        card: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
      },
    },
  },
  plugins: [],
};

export default config;
