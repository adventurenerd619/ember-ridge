/**
 * Realistic UI materials, generated at startup and exposed to the stylesheet as CSS variables:
 * wood grain (planks, signs, the HUD rail) and a dark burnt wood, both made from SVG fractal noise
 * shaped into long horizontal grain, plus a fine brushed-metal grain for brass trim.
 */
const uri = (svg: string) => `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`;

/** Wood grain: stretched noise mapped onto a brown ramp, with darker growth rings. */
function wood(seed: number, ramp: [string, string, string], w = 640, h = 220) {
  const [r, g, b] = ramp;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    <filter id="w" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.0035 0.11" numOctaves="5" seed="${seed}" stitchTiles="stitch" result="n"/>
      <feColorMatrix in="n" type="matrix" values="0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 0 1" result="l"/>
      <feComponentTransfer in="l"><feFuncR type="table" tableValues="${r}"/><feFuncG type="table" tableValues="${g}"/><feFuncB type="table" tableValues="${b}"/></feComponentTransfer>
    </filter>
    <filter id="rings" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="turbulence" baseFrequency="0.002 0.06" numOctaves="2" seed="${seed + 3}" stitchTiles="stitch"/>
      <feColorMatrix type="matrix" values="0 0 0 0 0.08  0 0 0 0 0.04  0 0 0 0 0.02  -1.4 0 0 0 0.9"/>
    </filter>
    <rect width="100%" height="100%" filter="url(#w)"/>
    <rect width="100%" height="100%" filter="url(#rings)" opacity="0.55"/>
  </svg>`;
}

/** Brushed metal: very fine horizontal streaks (tinted by a gradient in CSS). */
function brushed() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="60">
    <filter id="m" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.002 0.9" numOctaves="2" seed="5" stitchTiles="stitch"/>
      <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0.9 0 0 0 -0.35"/></filter>
    <rect width="100%" height="100%" filter="url(#m)"/>
  </svg>`;
}

export function installMaterials() {
  const root = document.documentElement.style;
  root.setProperty('--tex-wood', uri(wood(7, ['0.2 0.36 0.5 0.62', '0.1 0.2 0.29 0.38', '0.05 0.1 0.15 0.2'])));
  root.setProperty('--tex-wood-dark', uri(wood(13, ['0.08 0.16 0.24 0.32', '0.04 0.09 0.14 0.19', '0.02 0.05 0.08 0.11'])));
  root.setProperty('--tex-brushed', uri(brushed()));
}
