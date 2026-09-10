import { defineConfig, presetUno, presetTypography } from 'unocss'

// UnoCSS config — Fulala design tokens. Keep the palette tiny and intentional;
// the kitchen/guest/TV surfaces all draw from these same tokens so the brand
// reads as one system. Money and status colors are semantic, not decorative.
export default defineConfig({
  presets: [presetUno(), presetTypography()],
  // Angular templates live as string literals inside .ts files. UnoCSS's default
  // pipeline only scans .tsx/.html/etc., so we explicitly include .ts — without
  // this, no utility class in any component template is ever generated.
  content: {
    pipeline: {
      include: [/\.(vue|svelte|[jt]sx?|mdx?|astro|elm|php|phtml|html)($|\?)/],
    },
  },
  theme: {
    colors: {
      // Brand — warm lacquer red (the Fulala signature) + ink + paper.
      brand: {
        DEFAULT: '#c8102e',
        dark: '#9e0c24',
        light: '#fef2f4',
      },
      ink: '#1a1a1a',
        paper: '#fafaf8',
      // Status — lifecycle states the KDS and guest tracker render.
      status: {
        pending: '#b45309',
        confirmed: '#1d4ed8',
        preparing: '#7c3aed',
        ready: '#15803d',
        served: '#374151',
        completed: '#374151',
        cancelled: '#991b1b',
      },
    },
    fontFamily: {
      sans: ['Inter', 'system-ui', 'sans-serif'],
    },
  },
  shortcuts: {
    // Reusable primitives so pages compose, never repeat.
    'btn': 'inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed',
    'btn-brand': 'btn bg-brand text-white hover:bg-brand-dark',
    'btn-ghost': 'btn bg-transparent text-ink hover:bg-black/5',
    'card': 'rounded-xl bg-paper shadow-sm border border-black/5 p-4',
  },
})
