/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#F6F3EC', // 跑道紀錄紙暖白
        surface: '#FFFFFF', // 資料表格純白
        subtle: '#EFECE4', // 隔行與次級底色
        ink: '#111110', // 炭黑油墨 (WCAG AAA)
        muted: '#5C5852', // 起跑石板灰字
        line: '#DDD8CE', // NYT 1px 細實線
        'line-strong': '#111110', // 粗結構頂線
        track: {
          DEFAULT: '#C83E2B', // Mondo 跑道磚紅（唯一主 CTA 色）
          dark: '#A12E1E',
          tint: '#FDF3F1',
        },
        turf: {
          DEFAULT: '#1E6B45', // 內場草地綠（綠燈／恢復）
          tint: '#EFF7F2',
        },
        sand: {
          DEFAULT: '#B45309', // 跳遠沙坑赭金（跳部／黃燈）
          tint: '#FEF7EC',
        },
        split: {
          DEFAULT: '#F59E0B', // 炭黑計時板琥珀數字
        },
        focus: '#FFDD00', // GOV.UK 高顯眼鍵盤焦點黃
      },
      fontFamily: {
        editorial: ['var(--font-editorial)'],
        timer: ['var(--font-timer)'],
        sans: ['var(--font-sans)'],
        mono: ['var(--font-mono)'],
      },
      borderRadius: {
        none: '0px',
        xs: '2px',
        sm: '3px',
        DEFAULT: '4px',
      },
    },
  },
  plugins: [],
};
