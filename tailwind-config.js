// =================================================================
// TubeFolio - Tailwind CSS Configuration (Standalone File for CSP Compliance)
// Must be loaded AFTER tailwind.min.js so window.tailwind proxy can intercept config
// =================================================================

if (typeof tailwind !== 'undefined') {
  tailwind.config = {
    darkMode: 'class',
    theme: {
      extend: {
        fontFamily: {
          sans: ['"Plus Jakarta Sans"', '"Noto Sans JP"', 'sans-serif'],
          serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        },
        colors: {
          lenval: {
            base: '#FAF8F5',      /* 元のindex.htmlと完全に同一のバック色 (ライト) */
            surface: '#F4EFEA',   /* サーフェス色 (ライト) */
            border: '#E8E2D9',    /* ボーダー色 (ライト) */
            dark: '#1C1917',      /* メインテキスト色 */
            muted: '#78716C',     /* 補助テキスト色 */
          }
        }
      }
    }
  };
}
