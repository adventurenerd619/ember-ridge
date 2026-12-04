/**
 * The 13 reel symbols, painted realistically but kept as icons: one centred object each, a bold
 * readable silhouette and a distinct colour, on a 200x200 canvas.
 *
 * Realism comes from SVG filters rather than outlines:
 * - material textures (fur, canvas, leather, enamel, wood, brushed metal, felt, paper) made from
 *   fractal noise multiplied into the shape;
 * - an embossed bevel (specular lighting on the blurred alpha) for metal, glass and badges;
 * - a soft drop shadow under every icon instead of a black outline, a warm light edge round its silhouette
 *   and a little extra colour and brightness, so each one stands off the dark reels.
 * Lighting is shared: a cool key light from the upper left, warm firelight rimming the right edge.
 */
import { DISPLAY_FONT } from './fonts';

function rand(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

/**
 * A material texture: fractal noise (optionally also roughening the edge) multiplied into the shape
 * (a premultiplied multiply, so soft edges keep their own colour instead of a light fringe).
 * `bf` is the noise frequency ("x y" for streaks), `strength` how much it darkens (0..1).
 */
function tex(id: string, bf: string, oct: number, seed: number, strength: number, edge = 0) {
  const src = edge ? 'rough' : 'SourceGraphic';
  return `<filter id="${id}" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB">
    ${edge ? `<feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="3" seed="${seed + 1}" result="e"/>
    <feDisplacementMap in="SourceGraphic" in2="e" scale="${edge}" xChannelSelector="R" yChannelSelector="G" result="rough"/>` : ''}
    <feTurbulence type="fractalNoise" baseFrequency="${bf}" numOctaves="${oct}" seed="${seed}" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 0 1" result="g"/>
    <feComponentTransfer in="g" result="t">
      <feFuncR type="linear" slope="${strength * 1.6}" intercept="${1 - strength}"/><feFuncG type="linear" slope="${strength * 1.6}" intercept="${1 - strength}"/><feFuncB type="linear" slope="${strength * 1.6}" intercept="${1 - strength}"/>
    </feComponentTransfer>
    <feComposite in="${src}" in2="t" operator="arithmetic" k1="1" k2="0" k3="0" k4="0"/>
  </filter>`;
}

/** Embossed bevel: specular light on the blurred shape, added over it. */
function bevel(id: string, blur = 3, surface = 4, k = 0.7, lx = 50, ly = 20) {
  return `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
    <feGaussianBlur in="SourceAlpha" stdDeviation="${blur}" result="b"/>
    <feSpecularLighting in="b" surfaceScale="${surface}" specularConstant="0.9" specularExponent="24" lighting-color="#fff6e0" result="s"><fePointLight x="${lx}" y="${ly}" z="140"/></feSpecularLighting>
    <feComposite in="s" in2="SourceAlpha" operator="in" result="si"/>
    <feComposite in="SourceGraphic" in2="si" operator="arithmetic" k1="0" k2="1" k3="${k}" k4="0"/>
  </filter>`;
}

const BASE = `
  <filter id="drop" x="-25%" y="-25%" width="150%" height="160%" color-interpolation-filters="sRGB">
    <feMorphology in="SourceAlpha" operator="dilate" radius="2.5" result="dil"/>
    <feGaussianBlur in="dil" stdDeviation="5" result="gb"/>
    <feFlood flood-color="#ffe9c0" flood-opacity="0.42"/><feComposite in2="gb" operator="in" result="glow"/>
    <feGaussianBlur in="SourceAlpha" stdDeviation="4" result="sb"/><feOffset in="sb" dy="6" result="so"/>
    <feFlood flood-color="#000" flood-opacity="0.7"/><feComposite in2="so" operator="in" result="shadow"/>
    <feColorMatrix in="SourceGraphic" type="saturate" values="1.15" result="sat"/>
    <feComponentTransfer in="sat" result="pop"><feFuncR type="linear" slope="1.08" intercept="0.01"/><feFuncG type="linear" slope="1.08" intercept="0.01"/><feFuncB type="linear" slope="1.08" intercept="0.01"/></feComponentTransfer>
    <feMerge><feMergeNode in="glow"/><feMergeNode in="shadow"/><feMergeNode in="pop"/></feMerge>
  </filter>
  <filter id="blur1" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.2"/></filter>
  <filter id="blur3" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3"/></filter>
  <filter id="blur6" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>`;

/** One icon: shared filters, the body under a soft drop shadow, plus any un-shadowed glow behind it. */
const icon = (defs: string, body: string, behind = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><defs>${BASE}${defs}</defs>${behind}<g filter="url(#drop)">${body}</g></svg>`;

/** Warm firelight rim along a right-hand edge. */
const rim = (d: string, w = 5, op = 0.55) => `<path d="${d}" fill="none" stroke="#ffa04a" stroke-width="${w}" stroke-linecap="round" opacity="${op}" filter="url(#blur1)"/>`;
/** A soft glow plate behind a special symbol. */
const halo = (id: string, color: string, op = 0.5, r = 96) =>
  [`<radialGradient id="${id}"><stop offset="0" stop-color="${color}" stop-opacity="${op}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`,
    `<circle cx="100" cy="100" r="${r}" fill="url(#${id})"/>`] as const;

/** A stitched leather tag with an embossed gold word (WILD, BONUS). */
function tag(word: string, a: string, b: string, y = 160) {
  return {
    defs: `<linearGradient id="tagG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>
      <linearGradient id="goldT" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset="0.5" stop-color="#e0a83c"/><stop offset="1" stop-color="#9a6a1c"/></linearGradient>
      ${tex('leather', '0.9', 2, 41, 0.35)}${bevel('emb', 1.2, 3, 0.9)}`,
    body: `<g filter="url(#leather)"><rect x="36" y="${y - 17}" width="128" height="34" rx="9" fill="url(#tagG)"/></g>
      <rect x="41" y="${y - 12}" width="118" height="24" rx="6" fill="none" stroke="#f0d8a8" stroke-width="1.3" stroke-dasharray="4 3" opacity="0.55"/>
      <text x="100" y="${y + 9}" text-anchor="middle" font-family="${DISPLAY_FONT}" font-weight="700" font-size="25" letter-spacing="4" fill="url(#goldT)" filter="url(#emb)">${word}</text>`,
  };
}

// ======================= high symbols =======================

/** Black bear: a fur-textured head with a tan muzzle and a glossy nose. */
export function bearSymbol() {
  const head = 'M100 44 C140 42 168 68 168 102 C168 132 150 156 126 164 C116 168 108 169 100 169 C92 169 84 168 74 164 C50 156 32 132 32 102 C32 68 60 42 100 44 Z';
  return icon(
    `${tex('fur', '0.55', 3, 11, 0.55, 6)}${tex('furM', '0.5', 2, 13, 0.4, 3)}
     <radialGradient id="hd" cx="0.42" cy="0.32" r="0.8"><stop offset="0" stop-color="#4c4038"/><stop offset="0.55" stop-color="#211a16"/><stop offset="1" stop-color="#0c0908"/></radialGradient>
     <radialGradient id="ear" cx="0.5" cy="0.6"><stop offset="0" stop-color="#5a3e2a"/><stop offset="1" stop-color="#1a1310"/></radialGradient>
     <radialGradient id="mz" cx="0.45" cy="0.3" r="0.8"><stop offset="0" stop-color="#b08a62"/><stop offset="0.6" stop-color="#7a5a3e"/><stop offset="1" stop-color="#3e2c1e"/></radialGradient>
     <radialGradient id="ns" cx="0.4" cy="0.3"><stop offset="0" stop-color="#4a4442"/><stop offset="1" stop-color="#070606"/></radialGradient>`,
    `<g filter="url(#fur)">
       <circle cx="56" cy="56" r="22" fill="#1c1512"/><circle cx="144" cy="56" r="22" fill="#1c1512"/>
       <path d="${head}" fill="url(#hd)"/>
     </g>
     <circle cx="56" cy="58" r="11" fill="url(#ear)"/><circle cx="144" cy="58" r="11" fill="url(#ear)"/>
     <path d="M62 86 Q76 78 90 86" stroke="#000" stroke-width="6" fill="none" opacity="0.5" filter="url(#blur1)"/>
     <path d="M110 86 Q124 78 138 86" stroke="#000" stroke-width="6" fill="none" opacity="0.5" filter="url(#blur1)"/>
     <g filter="url(#furM)"><ellipse cx="100" cy="130" rx="37" ry="30" fill="url(#mz)"/></g>
     <ellipse cx="76" cy="96" rx="6.5" ry="5.5" fill="#140c07"/><ellipse cx="124" cy="96" rx="6.5" ry="5.5" fill="#140c07"/>
     <ellipse cx="76" cy="96" rx="3.4" ry="3" fill="#3a2414"/><ellipse cx="124" cy="96" rx="3.4" ry="3" fill="#3a2414"/>
     <circle cx="78" cy="94" r="1.8" fill="#fff"/><circle cx="126" cy="94" r="1.8" fill="#fff"/>
     <path d="M84 116 Q100 106 116 116 Q114 131 100 133 Q86 131 84 116 Z" fill="url(#ns)"/>
     <ellipse cx="94" cy="114" rx="6" ry="2.4" fill="#fff" opacity="0.5"/>
     <path d="M93 124 q3 3 6 0 M101 124 q3 3 6 0" stroke="#000" stroke-width="1.6" fill="none" opacity="0.8"/>
     <path d="M100 133 V142 M100 142 Q91 150 82 146 M100 142 Q109 150 118 146" stroke="#2a1a10" stroke-width="2.6" fill="none" stroke-linecap="round"/>
     <path d="M150 70 C162 90 162 118 150 140" stroke="#ff9a4a" stroke-width="8" fill="none" opacity="0.22" filter="url(#blur3)"/>`,
  );
}

/** Canvas tent glowing with lantern light inside. */
export function tentSymbol() {
  return icon(
    `${tex('canvas', '0.95 0.95', 2, 21, 0.3)}
     <linearGradient id="fr" x1="0.2" y1="0" x2="0.6" y2="1"><stop offset="0" stop-color="#f39a4a"/><stop offset="0.6" stop-color="#d86a28"/><stop offset="1" stop-color="#9a4214"/></linearGradient>
     <linearGradient id="sd" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a3a14"/><stop offset="1" stop-color="#5a2208"/></linearGradient>
     <radialGradient id="in" cx="0.5" cy="0.75" r="0.7"><stop offset="0" stop-color="#fff4c0"/><stop offset="0.45" stop-color="#ffb24a"/><stop offset="1" stop-color="#b8501a"/></radialGradient>
     <linearGradient id="fl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b85420"/><stop offset="1" stop-color="#e07a34"/></linearGradient>`,
    `<path d="M30 152 L8 176 M168 152 L192 176" stroke="#d8c8a8" stroke-width="1.6"/>
     <path d="M6 172 l4 8 M190 172 l4 8" stroke="#8a8478" stroke-width="3" stroke-linecap="round"/>
     <g filter="url(#canvas)">
       <path d="M100 38 L182 166 L194 152 L116 34 Z" fill="url(#sd)"/>
       <path d="M18 168 L100 38 L182 168 Z" fill="url(#fr)"/>
     </g>
     <path d="M100 40 L18 168" stroke="#ffd09a" stroke-width="2" opacity="0.5"/>
     <path d="M100 40 L182 168" stroke="#5a2208" stroke-width="2" opacity="0.6"/>
     <path d="M58 104 L66 108 M42 130 L52 134 M134 106 L142 102 M150 132 L160 128" stroke="#7a3410" stroke-width="1.4" opacity="0.5"/>
     <path d="M100 76 L72 168 L128 168 Z" fill="url(#in)"/>
     <ellipse cx="100" cy="150" rx="16" ry="12" fill="#fff6d0" opacity="0.7" filter="url(#blur6)"/>
     <g filter="url(#canvas)">
       <path d="M100 76 Q84 120 70 168 L88 168 Q90 124 100 76 Z" fill="url(#fl)"/>
       <path d="M100 76 Q116 120 130 168 L112 168 Q110 124 100 76 Z" fill="url(#fl)"/>
     </g>
     <path d="M100 38 V22" stroke="#4a3a2a" stroke-width="3" stroke-linecap="round"/>
     <path d="M100 22 L126 28 L100 34 Z" fill="#3f8f5a"/>
     <path d="M100 38 L110 50 L100 46 L90 50 Z" fill="#000" opacity="0.25"/>` +
    rim('M108 44 L178 158', 4, 0.45),
  );
}

/** A red-painted canoe with wooden gunwales and a wooden paddle. */
export function canoeSymbol() {
  return icon(
    `${tex('woodTex', '0.02 0.35', 3, 31, 0.45)}${tex('paint', '0.9', 1, 33, 0.12)}
     <linearGradient id="hull" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2533a"/><stop offset="0.5" stop-color="#b3321e"/><stop offset="1" stop-color="#5e140a"/></linearGradient>
     <linearGradient id="wd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2b06a"/><stop offset="1" stop-color="#8a5a2a"/></linearGradient>
     <linearGradient id="inside" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6a3a1c"/><stop offset="1" stop-color="#3a1e0c"/></linearGradient>`,
    `<g filter="url(#woodTex)">
       <path d="M148 22 L62 158" stroke="url(#wd)" stroke-width="8" stroke-linecap="round"/>
       <path d="M56 148 Q42 170 52 184 Q70 186 74 162 Z" fill="url(#wd)"/>
     </g>
     <ellipse cx="100" cy="164" rx="80" ry="8" fill="#2a5a6a" opacity="0.45" filter="url(#blur3)"/>
     <g transform="rotate(-12 100 112)">
       <path d="M14 92 Q50 100 100 100 Q150 100 186 92 Q172 104 100 106 Q28 104 14 92 Z" fill="url(#inside)"/>
       <g filter="url(#paint)"><path d="M8 88 Q16 112 34 120 Q100 148 166 120 Q184 112 192 88 Q150 104 100 104 Q50 104 8 88 Z" fill="url(#hull)"/></g>
       <path d="M30 112 Q100 136 170 112" stroke="#fff" stroke-width="4" fill="none" opacity="0.3" filter="url(#blur1)"/>
       <g filter="url(#woodTex)"><path d="M8 88 Q50 104 100 104 Q150 104 192 88" fill="none" stroke="url(#wd)" stroke-width="7" stroke-linecap="round"/></g>
       <path d="M68 104 L70 96 M100 106 V97 M132 104 L130 96" stroke="#c99a5a" stroke-width="3"/>` +
    rim('M150 120 Q176 110 188 94', 4, 0.6) + `</g>`,
  );
}

/** A leather hiking boot with laces, eyelets and a lugged rubber sole. */
export function bootsSymbol() {
  return icon(
    `${tex('lea', '0.07', 3, 51, 0.45)}${tex('leaFine', '0.9', 1, 53, 0.25)}${bevel('eye', 1, 2, 1)}
     <linearGradient id="up" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b07a46"/><stop offset="0.6" stop-color="#7a4e28"/><stop offset="1" stop-color="#4a2c14"/></linearGradient>
     <linearGradient id="suede" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6a4a32"/><stop offset="1" stop-color="#3a2616"/></linearGradient>
     <linearGradient id="col" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b84a32"/><stop offset="1" stop-color="#6a2216"/></linearGradient>
     <linearGradient id="sole" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3632"/><stop offset="1" stop-color="#141210"/></linearGradient>`,
    `<path d="M30 150 L184 150 L186 170 L28 170 Z" fill="url(#sole)"/>
     <path d="M36 170 V161 M56 170 V161 M76 170 V161 M96 170 V161 M116 170 V161 M136 170 V161 M156 170 V161 M174 170 V161" stroke="#000" stroke-width="5" opacity="0.6"/>
     <path d="M30 146 L184 146 L184 154 L30 154 Z" fill="#a89478"/>
     <g filter="url(#lea)">
       <path d="M46 30 L106 30 L110 92 Q128 104 162 110 Q186 116 186 138 L186 148 L30 148 L32 112 Q28 70 46 30 Z" fill="url(#up)"/>
     </g>
     <g filter="url(#leaFine)">
       <path d="M140 108 Q168 112 182 126 Q186 136 186 148 L136 148 Q134 126 140 108 Z" fill="url(#suede)"/>
       <path d="M30 118 Q44 112 58 116 L60 148 L30 148 Z" fill="url(#suede)"/>
     </g>
     <path d="M42 24 Q76 14 110 24 L108 40 Q76 32 44 40 Z" fill="url(#col)"/>
     <path d="M46 26 Q76 18 106 26" stroke="#fff" stroke-width="2" opacity="0.3" fill="none"/>
     <path d="M88 38 L114 46 M114 38 L88 46 M90 54 L116 62 M116 54 L90 62 M92 70 L118 78 M118 70 L92 78" stroke="#e8dcc0" stroke-width="3.4" stroke-linecap="round"/>
     ${[[88, 38], [114, 38], [90, 54], [116, 54], [92, 70], [118, 70], [94, 86], [120, 86]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.6" fill="#b8b0a0" filter="url(#eye)"/>`).join('')}
     <path d="M36 140 L180 140" stroke="#e8c890" stroke-width="1.3" stroke-dasharray="4 3" opacity="0.6"/>
     <path d="M50 36 Q40 80 36 112" stroke="#e8c890" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.5"/>
     <path d="M54 40 Q48 80 46 110" stroke="#fff" stroke-width="5" opacity="0.15" filter="url(#blur3)"/>` +
    rim('M130 106 Q168 112 182 128', 4, 0.55),
  );
}

// ======================= low symbols =======================

/** A speckled blue enamel camp mug, steaming. */
export function mugSymbol() {
  const r = rand(4);
  let specks = '';
  for (let i = 0; i < 40; i++) specks += `<circle cx="${(56 + r() * 82).toFixed(1)}" cy="${(80 + r() * 84).toFixed(1)}" r="${(0.7 + r() * 1.6).toFixed(1)}" fill="${r() < 0.75 ? '#f2f6fa' : '#0c1a28'}" opacity="${(0.55 + r() * 0.4).toFixed(2)}"/>`;
  return icon(
    `${bevel('rimB', 1.5, 3, 0.8)}
     <linearGradient id="enm" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#173a5c"/><stop offset="0.3" stop-color="#3f86c4"/><stop offset="0.55" stop-color="#2a6aa4"/><stop offset="1" stop-color="#0e2a46"/></linearGradient>
     <linearGradient id="hdl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3f86c4"/><stop offset="1" stop-color="#0e2a46"/></linearGradient>
     <clipPath id="body"><path d="M52 70 L142 70 L138 160 Q138 170 126 170 L70 170 Q58 170 56 160 Z"/></clipPath>`,
    `<path d="M80 60 Q68 44 82 30 Q94 18 86 4 M104 60 Q94 42 106 30 Q118 16 110 2 M126 58 Q118 46 128 34" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" opacity="0.35" filter="url(#blur3)"/>
     <path d="M138 88 Q178 86 176 118 Q174 150 136 148" fill="none" stroke="#0a1622" stroke-width="18"/>
     <path d="M138 88 Q178 86 176 118 Q174 150 136 148" fill="none" stroke="url(#hdl)" stroke-width="11"/>
     <path d="M52 70 L142 70 L138 160 Q138 170 126 170 L70 170 Q58 170 56 160 Z" fill="url(#enm)"/>
     <g clip-path="url(#body)">${specks}
       <rect x="66" y="70" width="12" height="100" fill="#fff" opacity="0.28" filter="url(#blur3)"/>
       <path d="M56 160 Q58 170 70 170 L126 170 Q138 170 138 160" fill="none" stroke="#0a1622" stroke-width="8"/>
     </g>
     <ellipse cx="97" cy="70" rx="46" ry="11" fill="#0c1822" filter="url(#rimB)"/>
     <ellipse cx="97" cy="71" rx="40" ry="8" fill="#2a1a10"/>
     <ellipse cx="90" cy="70" rx="18" ry="3" fill="#6a4a2a" opacity="0.6"/>
     <path d="M120 72 q6 4 4 10" stroke="#0c1822" stroke-width="5" opacity="0.9"/>` +
    rim('M136 78 L132 160', 4, 0.5),
  );
}

/** An anodised green flashlight with a knurled grip, chrome head and a warm beam. */
export function flashlightSymbol() {
  let knurl = '';
  for (let i = 0; i < 9; i++) knurl += `<path d="M${46 + i * 6} 92 L${52 + i * 6} 120 M${52 + i * 6} 92 L${46 + i * 6} 120" stroke="#0e2414" stroke-width="1.4" opacity="0.7"/>`;
  return icon(
    `${tex('brushedT', '0.02 0.9', 2, 61, 0.25)}${bevel('chrome', 2, 4, 0.9)}
     <linearGradient id="beam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff6c8" stop-opacity="0.85"/><stop offset="1" stop-color="#fff6c8" stop-opacity="0"/></linearGradient>
     <linearGradient id="anod" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6aa878"/><stop offset="0.35" stop-color="#3e7a4c"/><stop offset="1" stop-color="#14301c"/></linearGradient>
     <linearGradient id="chr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f4f0"/><stop offset="0.45" stop-color="#9a9a94"/><stop offset="0.6" stop-color="#d8d8d2"/><stop offset="1" stop-color="#5a5a56"/></linearGradient>
     <radialGradient id="lens" cx="0.5" cy="0.5"><stop offset="0" stop-color="#ffffff"/><stop offset="0.3" stop-color="#fff4c0"/><stop offset="1" stop-color="#c8a050"/></radialGradient>`,
    `<g transform="rotate(-30 100 100)">
       <path d="M150 82 L208 42 L208 166 L150 128 Z" fill="url(#beam)" filter="url(#blur3)"/>
       <rect x="12" y="92" width="22" height="28" rx="5" fill="#d8641a"/>
       <g filter="url(#brushedT)"><rect x="26" y="88" width="96" height="36" rx="8" fill="url(#anod)"/></g>
       ${knurl}
       <rect x="30" y="91" width="88" height="6" rx="3" fill="#fff" opacity="0.25"/>
       <path d="M118 84 L150 72 L150 140 L118 128 Z" fill="url(#chr)" filter="url(#chrome)"/>
       <ellipse cx="150" cy="106" rx="8" ry="34" fill="url(#lens)"/>
       <ellipse cx="150" cy="106" rx="14" ry="40" fill="#fff8d0" opacity="0.5" filter="url(#blur6)"/>
     </g>`,
  );
}

/** A brass pocket compass under a domed glass. */
export function compassSymbol() {
  let ticks = '';
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2, r1 = 52, r2 = i % 8 === 0 ? 42 : i % 2 ? 48 : 45;
    ticks += `<line x1="${(100 + Math.sin(a) * r1).toFixed(1)}" y1="${(108 - Math.cos(a) * r1).toFixed(1)}" x2="${(100 + Math.sin(a) * r2).toFixed(1)}" y2="${(108 - Math.cos(a) * r2).toFixed(1)}" stroke="#4a3418" stroke-width="${i % 8 === 0 ? 2.6 : 1.1}"/>`;
  }
  const L = (t: string, x: number, y: number) => `<text x="${x}" y="${y}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-size="16" fill="#3a2410">${t}</text>`;
  return icon(
    `${bevel('brass', 3, 5, 0.85)}${tex('paper', '0.8', 2, 71, 0.15)}${bevel('pin', 1, 2, 1)}
     <radialGradient id="br" cx="0.38" cy="0.3" r="0.8"><stop offset="0" stop-color="#f8dc8a"/><stop offset="0.45" stop-color="#c8923a"/><stop offset="1" stop-color="#5a3a10"/></radialGradient>
     <radialGradient id="face" cx="0.45" cy="0.4" r="0.7"><stop offset="0" stop-color="#f6eed6"/><stop offset="1" stop-color="#d6c8a0"/></radialGradient>
     <linearGradient id="red" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e8442a"/><stop offset="1" stop-color="#9a1e10"/></linearGradient>`,
    `<g filter="url(#brass)"><circle cx="100" cy="24" r="11" fill="none" stroke="url(#br)" stroke-width="6"/></g>
     <g filter="url(#brass)"><circle cx="100" cy="108" r="74" fill="url(#br)"/></g>
     <circle cx="100" cy="108" r="62" fill="#3a2408"/>
     <g filter="url(#paper)"><circle cx="100" cy="108" r="58" fill="url(#face)"/></g>
     ${ticks}${L('N', 100, 78)}${L('S', 100, 150)}${L('E', 138, 114)}${L('W', 62, 114)}
     <g transform="rotate(14 100 108)">
       <path d="M100 108 L96 110 L100 64 Z" fill="#000" opacity="0.25" transform="translate(3 4)" filter="url(#blur1)"/>
       <path d="M100 62 L109 108 L91 108 Z" fill="url(#red)"/>
       <path d="M100 154 L109 108 L91 108 Z" fill="#ece6d6"/>
       <path d="M100 154 L100 108 L91 108 Z" fill="#c8c0b0"/>
       <path d="M100 62 L100 108 L109 108 Z" fill="#000" opacity="0.18"/>
     </g>
     <circle cx="100" cy="108" r="6" fill="#d8a84a" filter="url(#pin)"/>
     <path d="M54 82 Q72 52 108 50" stroke="#fff" stroke-width="7" fill="none" opacity="0.4" stroke-linecap="round" filter="url(#blur1)"/>
     <ellipse cx="128" cy="138" rx="16" ry="6" fill="#fff" opacity="0.12" transform="rotate(-35 128 138)"/>` +
    rim('M160 72 Q182 108 162 146', 5, 0.5),
  );
}

/** A glossy acorn with a scaled cap. */
export function acornSymbol() {
  let scales = '';
  const r = rand(81);
  for (let row = 0; row < 4; row++) for (let i = 0; i < 9 - row; i++) {
    const x = 48 + row * 6 + i * (104 - row * 12) / (8 - row) + (r() - 0.5) * 3, y = 92 - row * 9;
    scales += `<ellipse cx="${x.toFixed(1)}" cy="${y}" rx="7" ry="5.5" fill="url(#sc)" stroke="#2a1a0c" stroke-width="0.8"/>`;
  }
  return icon(
    `${tex('nutTex', '0.6 0.03', 2, 83, 0.25)}
     <radialGradient id="nut" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#e8aa5a"/><stop offset="0.5" stop-color="#a8642a"/><stop offset="1" stop-color="#4a2a10"/></radialGradient>
     <radialGradient id="sc" cx="0.4" cy="0.3"><stop offset="0" stop-color="#a88a62"/><stop offset="1" stop-color="#5a4028"/></radialGradient>
     <radialGradient id="cap" cx="0.4" cy="0.2"><stop offset="0" stop-color="#8a6a44"/><stop offset="1" stop-color="#3a2614"/></radialGradient>`,
    `<g filter="url(#nutTex)"><path d="M56 94 Q52 150 100 182 Q148 150 144 94 Z" fill="url(#nut)"/></g>
     <path d="M100 182 l-3 6 l6 0 Z" fill="#3a2010"/>
     <path d="M72 104 Q68 144 92 168" stroke="#fff4d8" stroke-width="8" fill="none" opacity="0.4" stroke-linecap="round" filter="url(#blur3)"/>
     <path d="M40 98 Q38 60 100 56 Q162 60 160 98 Q100 110 40 98 Z" fill="url(#cap)"/>
     ${scales}
     <path d="M40 98 Q100 112 160 98" stroke="#1a0e06" stroke-width="3" fill="none" opacity="0.7"/>
     <path d="M100 58 Q104 38 120 28" stroke="#4a2c14" stroke-width="7" fill="none" stroke-linecap="round"/>
     <path d="M100 58 Q104 38 120 28" stroke="#8a5a30" stroke-width="2.5" fill="none" stroke-linecap="round"/>` +
    rim('M142 104 Q140 146 108 176', 5, 0.55),
  );
}

/** A rainbow trout leaping: olive back with dark spots, a pink stripe down its side, a silver belly, wet and gleaming. */
export function troutSymbol() {
  const body = 'M44 96 C70 74 110 66 148 72 C166 75 178 86 183 98 C178 110 166 120 148 124 C110 130 70 124 44 104 Z';
  const r = rand(131);
  let spots = '';
  for (let i = 0; i < 34; i++) {
    const x = 34 + r() * 130, y = 66 + r() * 34;
    spots += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(1.6 + r() * 1.8).toFixed(1)}" ry="${(1.3 + r() * 1.4).toFixed(1)}" fill="#1a2410" opacity="0.85"/>`;
  }
  let tailSpots = '';
  for (let i = 0; i < 10; i++) tailSpots += `<circle cx="${(22 + r() * 22).toFixed(1)}" cy="${(78 + r() * 44).toFixed(1)}" r="${(1.2 + r() * 1.3).toFixed(1)}" fill="#1a2410" opacity="0.8"/>`;
  const fin = (d: string) => `<path d="${d}" fill="url(#fin)" opacity="0.92"/>`;
  return icon(
    `${tex('scales', '0.9 0.6', 2, 133, 0.22)}${bevel('wet', 2.5, 3, 0.75, 120, 30)}
     <linearGradient id="trB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3e7a34"/><stop offset="0.3" stop-color="#9ab44a"/><stop offset="0.48" stop-color="#e8d88a"/><stop offset="0.66" stop-color="#fbf8ee"/><stop offset="1" stop-color="#ffffff"/></linearGradient>
     <linearGradient id="fin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b8b050"/><stop offset="1" stop-color="#f0985a"/></linearGradient>
     <linearGradient id="band" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff4a6a" stop-opacity="0.5"/><stop offset="0.5" stop-color="#ff3e66"/><stop offset="1" stop-color="#ff6a7e"/></linearGradient>
     <clipPath id="trC"><path d="${body}"/></clipPath>`,
    `<g transform="rotate(-18 100 100) translate(100 100) scale(1.14) translate(-104 -100)">
       ${fin('M100 71 Q104 50 124 54 L132 70 Z')}
       ${fin('M60 82 Q64 72 74 76 L72 82 Z')}
       ${fin('M76 121 Q78 136 92 134 L96 124 Z')}
       ${fin('M104 125 Q108 140 122 138 L122 125 Z')}
       <g filter="url(#scales)"><path d="M48 100 L18 68 Q30 84 30 100 Q30 116 18 132 Z" fill="url(#fin)"/></g>
       ${tailSpots}
       <path d="${body}" fill="none" stroke="#fff4d0" stroke-width="7" opacity="0.35" filter="url(#blur3)"/>
       <g filter="url(#wet)"><g filter="url(#scales)"><path d="${body}" fill="url(#trB)"/></g></g>
       <g clip-path="url(#trC)">
         <path d="M46 101 C90 98 130 102 176 100" stroke="url(#band)" stroke-width="17" fill="none" opacity="1" filter="url(#blur3)"/>
         ${spots}
         <ellipse cx="160" cy="106" rx="13" ry="10" fill="#ff5a78" opacity="0.75" filter="url(#blur3)"/>
         <path d="M60 80 C100 68 140 70 170 82" stroke="#fffbe8" stroke-width="5" fill="none" opacity="0.4" filter="url(#blur1)"/>
       </g>
       ${fin('M146 110 Q140 126 124 128 Q136 120 138 108 Z')}
       <path d="M152 78 Q143 100 152 120" stroke="#2a3020" stroke-width="2.2" fill="none" opacity="0.55"/>
       <circle cx="167" cy="92" r="6.5" fill="#c8a040"/><circle cx="167" cy="92" r="4" fill="#0e0a06"/><circle cx="168.6" cy="90.4" r="1.6" fill="#fff"/>
       <path d="M183 99 Q176 104 167 104" stroke="#2a2018" stroke-width="2" fill="none" stroke-linecap="round"/>
       <path d="M150 122 C164 118 176 110 182 100" stroke="#ffa04a" stroke-width="4" fill="none" opacity="0.4" filter="url(#blur1)"/>
     </g>
     <ellipse cx="160" cy="40" rx="4" ry="6" fill="#cfe8f0" opacity="0.8"/><ellipse cx="176" cy="58" rx="3" ry="4.5" fill="#cfe8f0" opacity="0.7"/><ellipse cx="146" cy="30" rx="2.5" ry="3.6" fill="#cfe8f0" opacity="0.6"/>`,
  );
}

// ======================= specials =======================

/** WILD: a ranger's campaign hat in felt, with a leather band and a brass acorn badge. */
export function wildSymbol() {
  const [hd, hc] = halo('wh', '#ffb347', 0.45);
  const t = tag('WILD', '#2f6b3e', '#163a20', 162);
  return icon(
    `${hd}${t.defs}${tex('felt', '0.75', 3, 91, 0.3)}${bevel('badge', 1.5, 3, 1)}
     <linearGradient id="brim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c49a62"/><stop offset="1" stop-color="#6e4e26"/></linearGradient>
     <radialGradient id="crown" cx="0.4" cy="0.3" r="0.8"><stop offset="0" stop-color="#d4ae72"/><stop offset="0.6" stop-color="#9a7444"/><stop offset="1" stop-color="#5a3e1c"/></radialGradient>
     <linearGradient id="band" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6a4426"/><stop offset="1" stop-color="#2e1a0c"/></linearGradient>`,
    `<g filter="url(#felt)">
       <ellipse cx="100" cy="114" rx="92" ry="25" fill="url(#brim)"/>
       <path d="M52 114 Q50 70 66 48 L84 30 Q100 22 116 30 L134 48 Q150 70 148 114 Z" fill="url(#crown)"/>
     </g>
     <ellipse cx="100" cy="114" rx="92" ry="25" fill="none" stroke="#e8c890" stroke-width="1.5" opacity="0.5"/>
     <path d="M100 26 Q96 44 100 60 M84 32 Q86 50 92 62 M116 32 Q114 50 108 62" stroke="#3a2410" stroke-width="4" fill="none" opacity="0.55" filter="url(#blur1)"/>
     <path d="M66 52 Q72 40 86 32" stroke="#fff0d0" stroke-width="5" fill="none" opacity="0.35" stroke-linecap="round" filter="url(#blur1)"/>
     <path d="M52 98 Q100 108 148 98 L148 114 Q100 124 52 114 Z" fill="url(#band)"/>
     <path d="M100 92 L110 100 Q112 112 100 116 Q88 112 90 100 Z" fill="#d8a84a" filter="url(#badge)"/>
     <ellipse cx="100" cy="100" rx="10" ry="5" fill="#8a5a1c" filter="url(#badge)"/>` +
    rim('M140 54 Q152 80 148 104', 4, 0.55) + t.body,
    hc,
  );
}

/** The Full Moon: a cratered disc (lit relief) rising behind dark pines. */
export function moonSymbol() {
  const [hd, hc] = halo('mh', '#fff1c4', 0.65, 98);
  const r = rand(11);
  let stars = '';
  for (let i = 0; i < 9; i++) stars += `<circle cx="${(14 + r() * 172).toFixed(0)}" cy="${(10 + r() * 60).toFixed(0)}" r="${(0.6 + r() * 1.4).toFixed(1)}" fill="#fff8e0" opacity="${(0.5 + r() * 0.5).toFixed(2)}"/>`;
  return icon(
    `${hd}
     <radialGradient id="md" cx="0.42" cy="0.38" r="0.62"><stop offset="0" stop-color="#fffdf2"/><stop offset="0.7" stop-color="#ece2c0"/><stop offset="1" stop-color="#b8aa7c"/></radialGradient>
     <filter id="craters" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
       <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="3" seed="12" result="n"/>
       <feDiffuseLighting in="n" surfaceScale="1.6" diffuseConstant="1.1" lighting-color="#fff" result="lit0"><feDistantLight azimuth="225" elevation="50"/></feDiffuseLighting>
       <feComponentTransfer in="lit0" result="lit"><feFuncR type="linear" slope="0.3" intercept="0.72"/><feFuncG type="linear" slope="0.3" intercept="0.7"/><feFuncB type="linear" slope="0.3" intercept="0.66"/></feComponentTransfer>
       <feComposite in="lit" in2="SourceAlpha" operator="in" result="relief"/>
       <feBlend in="SourceGraphic" in2="relief" mode="multiply" result="b"/>
       <feComposite in="b" in2="SourceAlpha" operator="in"/>
     </filter>
     ${tex('needles', '0.3', 2, 15, 0.5, 4)}`,
    `${stars}
     <g filter="url(#craters)"><circle cx="100" cy="94" r="66" fill="url(#md)"/></g>
     <path d="M62 70 Q80 58 96 72 Q100 86 84 90 Q66 92 62 70 Z" fill="#a49c7c" opacity="0.45" filter="url(#blur3)"/>
     <path d="M104 96 Q124 90 136 104 Q138 124 120 126 Q102 120 104 96 Z" fill="#a49c7c" opacity="0.4" filter="url(#blur3)"/>
     <g filter="url(#needles)">
       <path d="M14 198 L30 160 L24 160 L40 124 L34 124 L48 92 L62 124 L56 124 L72 160 L66 160 L82 198 Z" fill="#0c1a14"/>
       <path d="M60 198 L78 150 L72 150 L88 112 L82 112 L96 76 L110 112 L104 112 L120 150 L114 150 L132 198 Z" fill="#0f2018"/>
       <path d="M112 198 L128 166 L122 166 L136 134 L130 134 L144 106 L158 134 L152 134 L166 166 L160 166 L176 198 Z" fill="#0c1a14"/>
     </g>`,
    hc,
  );
}

/** BONUS: a torn, scorched piece of trail map. */
export function mapSymbol() {
  const t = tag('BONUS', '#9a2a1a', '#5a120a', 166);
  return icon(
    `${t.defs}${tex('parch', '0.04', 4, 101, 0.4, 9)}${tex('parchFine', '0.9', 1, 103, 0.18)}
     <linearGradient id="pg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f2e0b0"/><stop offset="1" stop-color="#c49c5c"/></linearGradient>
     <radialGradient id="burn" cx="0.5" cy="0.45" r="0.6"><stop offset="0.7" stop-color="#5a2e08" stop-opacity="0"/><stop offset="1" stop-color="#3a1a04" stop-opacity="0.8"/></radialGradient>`,
    `<g transform="rotate(-6 100 92)">
       <g filter="url(#parch)">
         <path d="M20 26 L58 20 L72 28 L104 18 L134 26 L178 20 L174 58 L182 88 L172 122 L178 146 L136 152 L112 144 L80 154 L46 146 L18 152 L24 116 L16 86 L26 56 Z" fill="url(#pg)"/>
       </g>
       <g filter="url(#parchFine)">
         <path d="M20 26 L58 20 L72 28 L104 18 L134 26 L178 20 L174 58 L182 88 L172 122 L178 146 L136 152 L112 144 L80 154 L46 146 L18 152 L24 116 L16 86 L26 56 Z" fill="url(#burn)"/>
       </g>
       <path d="M40 112 Q60 96 80 108 T120 100 T164 110 M38 70 Q62 58 86 68 T136 62" stroke="#8a6436" stroke-width="1.2" fill="none" opacity="0.7"/>
       <path d="M52 96 L70 62 L88 96 Z M80 96 L102 52 L124 96 Z" fill="#7d8a5a" opacity="0.85"/>
       <path d="M70 62 L76 96 M102 52 L110 96" stroke="#4a4024" stroke-width="1" opacity="0.7"/>
       <path d="M58 92 l4 -6 M64 92 l4 -6 M90 92 l4 -8 M98 92 l4 -8 M106 92 l4 -8" stroke="#3a3018" stroke-width="0.9" opacity="0.7"/>
       <path d="M36 134 Q60 118 84 124 Q112 132 128 112 Q142 94 150 76" stroke="#8a1e10" stroke-width="2.8" fill="none" stroke-dasharray="6 5" stroke-linecap="round"/>
       <path d="M142 66 L160 84 M160 66 L142 84" stroke="#a41a10" stroke-width="5" stroke-linecap="round"/>
       <circle cx="44" cy="46" r="10" fill="none" stroke="#5a3a18" stroke-width="1.4"/><path d="M44 33 L47 46 L44 59 L41 46 Z" fill="#7a2a18" opacity="0.8"/>
     </g>` + t.body,
  );
}

/** Ember Coin: struck copper-gold with a reeded rim and an embossed flame (the renderer prints its value). */
export function coinSymbol() {
  const [hd, hc] = halo('ch', '#ff6a1a', 0.7, 98);
  let reeds = '';
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    reeds += `<line x1="${(100 + Math.cos(a) * 68).toFixed(1)}" y1="${(100 + Math.sin(a) * 68).toFixed(1)}" x2="${(100 + Math.cos(a) * 75).toFixed(1)}" y2="${(100 + Math.sin(a) * 75).toFixed(1)}" stroke="#6a2a06" stroke-width="1.6" opacity="0.7"/>`;
  }
  return icon(
    `${hd}${bevel('coinB', 4, 6, 0.8, 60, 30)}${bevel('emboss', 1.5, 3, 1)}${tex('metal', '0.9', 2, 111, 0.12)}
     <radialGradient id="cf" cx="0.36" cy="0.3" r="0.8"><stop offset="0" stop-color="#ffe8a8"/><stop offset="0.4" stop-color="#f6a040"/><stop offset="0.8" stop-color="#b8480e"/><stop offset="1" stop-color="#6a2204"/></radialGradient>
     <radialGradient id="field" cx="0.5" cy="0.45" r="0.6"><stop offset="0" stop-color="#d8742a"/><stop offset="1" stop-color="#8a3608"/></radialGradient>
     <linearGradient id="flm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2c0"/><stop offset="1" stop-color="#f0a040"/></linearGradient>`,
    `<g filter="url(#coinB)"><circle cx="100" cy="100" r="77" fill="url(#cf)"/></g>
     ${reeds}
     <g filter="url(#metal)"><circle cx="100" cy="100" r="60" fill="url(#field)"/></g>
     <circle cx="100" cy="100" r="60" fill="none" stroke="#5a1e04" stroke-width="2.5" opacity="0.7"/>
     <circle cx="100" cy="100" r="57" fill="none" stroke="#ffd690" stroke-width="1.2" opacity="0.5"/>
     <path d="M100 46 C110 56 112 62 106 70 C114 68 116 60 114 54 C122 62 122 74 112 80 C104 84 96 84 88 80 C80 74 82 64 88 58 C88 64 92 68 96 68 C92 60 94 52 100 46 Z" fill="url(#flm)" filter="url(#emboss)"/>
     <path d="M48 70 Q66 40 106 36" stroke="#fff6d8" stroke-width="6" fill="none" opacity="0.45" stroke-linecap="round" filter="url(#blur1)"/>`,
    hc,
  );
}

export const SYMBOL_SVGS = [
  bearSymbol, tentSymbol, canoeSymbol, bootsSymbol,
  mugSymbol, flashlightSymbol, compassSymbol, acornSymbol, troutSymbol,
  wildSymbol, moonSymbol, mapSymbol, coinSymbol,
];
