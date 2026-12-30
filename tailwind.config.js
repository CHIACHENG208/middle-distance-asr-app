/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        paper: 'rgb(var(--bg-paper) / <alpha-value>)',
        surface: 'rgb(var(--bg-surface) / <alpha-value>)',
        subtle: 'rgb(var(--bg-subtle) / <alpha-value>)',
        line: 'rgb(var(--bd-line) / <alpha-value>)',
        'line-strong': 'rgb(var(--bd-strong) / <alpha-value>)',
        muted: 'rgb(var(--fg-muted) / <alpha-value>)',
        split: {
          DEFAULT: 'rgb(var(--c-split) / <alpha-value>)',
        },
        focus: '#FFDD00',
      },
      backgroundColor: {
        ink: 'rgb(var(--bg-ink) / <alpha-value>)', // 深色底（深色主題也是深的），上面放白字
        mark: 'rgb(var(--fg-ink) / <alpha-value>)', // 刻度、指針、小點：跟文字同色，深色主題會變淺
        track: {
          DEFAULT: 'rgb(var(--bg-track) / <alpha-value>)',
          dark: 'rgb(var(--bg-track-dark) / <alpha-value>)',
          tint: 'rgb(var(--bg-track-tint) / <alpha-value>)',
        },
        turf: {
          DEFAULT: 'rgb(var(--bg-turf) / <alpha-value>)',
          tint: 'rgb(var(--bg-turf-tint) / <alpha-value>)',
        },
        sand: {
          DEFAULT: 'rgb(var(--bg-sand) / <alpha-value>)',
          tint: 'rgb(var(--bg-sand-tint) / <alpha-value>)',
        },
        alert: { tint: 'rgb(var(--bg-alert-tint) / <alpha-value>)' },
        sky: {
          DEFAULT: 'rgb(var(--bg-sky) / <alpha-value>)',
          tint: 'rgb(var(--bg-sky-tint) / <alpha-value>)',
        },
        grape: {
          DEFAULT: 'rgb(var(--bg-grape) / <alpha-value>)',
          tint: 'rgb(var(--bg-grape-tint) / <alpha-value>)',
        },
      },
      textColor: {
        ink: 'rgb(var(--fg-ink) / <alpha-value>)',
        track: {
          DEFAULT: 'rgb(var(--fg-track) / <alpha-value>)',
          dark: 'rgb(var(--bg-track-dark) / <alpha-value>)',
        },
        turf: {
          DEFAULT: 'rgb(var(--fg-turf) / <alpha-value>)',
        },
        sand: {
          DEFAULT: 'rgb(var(--fg-sand) / <alpha-value>)',
        },
        alert: 'rgb(var(--fg-alert) / <alpha-value>)', // 要留意的人：有些配色的主色是綠或黑，警示另外一色
        sky: {
          DEFAULT: 'rgb(var(--fg-sky) / <alpha-value>)',
        },
        grape: {
          DEFAULT: 'rgb(var(--fg-grape) / <alpha-value>)',
        },
        split: {
          DEFAULT: 'rgb(var(--fg-split) / <alpha-value>)',
        },
      },
      borderColor: {
        ink: 'rgb(var(--bd-strong) / <alpha-value>)',
        track: {
          DEFAULT: 'rgb(var(--fg-track) / <alpha-value>)',
          dark: 'rgb(var(--bg-track-dark) / <alpha-value>)',
        },
        turf: {
          DEFAULT: 'rgb(var(--fg-turf) / <alpha-value>)',
        },
        sand: {
          DEFAULT: 'rgb(var(--fg-sand) / <alpha-value>)',
        },
        sky: {
          DEFAULT: 'rgb(var(--fg-sky) / <alpha-value>)',
        },
        grape: {
          DEFAULT: 'rgb(var(--fg-grape) / <alpha-value>)',
        },
      },
      accentColor: {
        track: 'rgb(var(--bg-track) / <alpha-value>)',
      },
      fontFamily: {
        editorial: ['var(--font-editorial)'],
        timer: ['var(--font-timer)'],
        sans: ['var(--font-sans)'],
        mono: ['var(--font-mono)'],
      },
      borderRadius: {
        none: '0px',
        // 介面翻新：圓角放大一級，按鈕與卡片看起來較柔和
        // 圓角交給主題變數：預設 iOS 圓潤；墨白近乎直角；專業版收窄（見 src/styles/ 的 --r-*）
        xs: 'var(--r-xs, 6px)',
        sm: 'var(--r-sm, 8px)',
        DEFAULT: 'var(--r-md, 10px)',
        lg: 'var(--r-lg, 12px)',
        full: '9999px',
      },
    },
  },
  plugins: [],
};
