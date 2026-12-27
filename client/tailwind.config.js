/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: {
          DEFAULT: '#f3e9dc', // warm almond cream background from screenshot
          dark: '#e5d9ca',
          light: '#fbf7f2',
        },
        espresso: {
          DEFAULT: '#5c4034', // rich dark espresso brown from screenshot
          dark: '#452f26',
          light: '#735243',
          hover: '#4e362c',
        },
        cream: {
          DEFAULT: '#f3e9dc',
          pure: '#fdfbf7',
          warm: '#fbf7f2',
          muted: '#e8dcce',
        },
        caramel: {
          DEFAULT: '#a67c52', // warm amber ochre overline text from screenshot
          dark: '#8b643e',
          light: '#c19669',
        },
        warmtext: {
          DEFAULT: '#5c4034',
          muted: '#6e5a4a',
          subtle: '#816a5d',
        },
        shell: '#fbf7f2',
        surface: {
          DEFAULT: '#ffffff',
          warm: '#fbf7f2',
          muted: '#f0e6d8',
          border: '#e2d5c5',
        },
        sidebar: {
          DEFAULT: '#5c4034', // espresso brown sidebar
          hover: '#4e362c',
          active: '#402c23',
          text: '#f3e9dc',
          border: '#4a3329'
        },
        copper: {
          DEFAULT: '#5c4034',
          glow: '#a67c52',
          dark: '#452f26',
          amber: '#a67c52',
        },
        amber: {
          DEFAULT: '#5c4034',
          light: '#a67c52',
          dark: '#452f26',
        },
        ink: {
          DEFAULT: '#5c4034',
          muted: '#6e5a4a',
          subtle: '#816a5d',
        }
      },
      fontFamily: {
        sans: ['"Space Grotesk"', 'Inter', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['"JetBrains Mono"', '"Space Mono"', 'monospace'],
        editorial: ['"Instrument Serif"', 'Georgia', 'serif'],
        display: ['"Anton"', '"Oswald"', 'Impact', 'sans-serif'],
        condensed: ['"Oswald"', '"Anton"', 'sans-serif']
      },
      boxShadow: {
        'soft': '0 4px 20px -2px rgba(92, 64, 52, 0.08), 0 2px 6px -1px rgba(92, 64, 52, 0.05)',
        'soft-lg': '0 12px 32px -4px rgba(92, 64, 52, 0.15), 0 4px 12px -2px rgba(92, 64, 52, 0.08)',
        'player': '0 20px 40px -10px rgba(92, 64, 52, 0.25)',
        'copper': '0 8px 24px -4px rgba(92, 64, 52, 0.25)',
      }
    },
  },
  plugins: [],
}
