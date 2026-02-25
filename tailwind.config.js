/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['DM Sans', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      colors: {
        surface: {
          DEFAULT: 'var(--theme-surface)',
          elevated: 'var(--theme-surface-elevated)',
          overlay: 'var(--theme-surface-overlay)',
        },
        ink: {
          primary: 'var(--theme-ink-primary)',
          secondary: 'var(--theme-ink-secondary)',
          muted: 'var(--theme-ink-muted)',
        },
        accent: {
          event: 'var(--theme-accent-event)',
          class: 'var(--theme-accent-class)',
          assignment: 'var(--theme-accent-assignment)',
          task: 'var(--theme-accent-task)',
        },
        border: 'var(--theme-border)',
      },
      boxShadow: {
        'glow': '0 0 24px -4px rgba(99, 102, 241, 0.25)',
        'card': '0 1px 3px 0 rgb(0 0 0 / 0.3), 0 1px 2px -1px rgb(0 0 0 / 0.3)',
      },
      animation: {
        'fade-in': 'fadeIn 0.2s ease-out',
        'slide-up': 'slideUp 0.25s ease-out',
      },
      keyframes: {
        fadeIn: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        slideUp: { '0%': { opacity: '0', transform: 'translateY(-8px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
      },
    },
  },
  plugins: [],
}
