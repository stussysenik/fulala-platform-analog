import { defineConfig, presetWind3, presetAttributify, presetTypography } from "unocss"

/**
 * UnoCSS config shared by every Fulala surface. CSS custom properties (brand
 * colors, spacing, type scale) are defined per-app in :root — UnoCSS only
 * generates utilities here, so theming stays a pure-CSS concern.
 */
export default defineConfig({
  presets: [presetWind3(), presetAttributify(), presetTypography()],
  shortcuts: {
    "overflow-guard":
      "max-w-full overflow-x-clip [&_img]:max-w-full [&_video]:max-w-full [&_svg]:max-w-full",
  },
  preflights: [
    {
      layer: "overflow-guard",
      getCSS: () => `
        html, body { max-width: 100%; overflow-x: clip; }
        img, video, svg, canvas, iframe, embed, object { max-width: 100%; }
        :where(p, h1, h2, h3, h4, h5, h6, span, a, li, td, th) { overflow-wrap: break-word; }
      `,
    },
  ],
})
