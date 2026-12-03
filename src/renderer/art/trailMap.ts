/**
 * Trail Map art: the illustrated parchment map of the ridge, the 12 landmark spots that hide
 * the prizes, and the tokens they reveal. All drawn as SVG in an inked, watercolour map style.
 */
import { DISPLAY_FONT } from './svg';

export const MAP_W = 1300, MAP_H = 760;
const INK = '#3a2410';

function rand(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export type LandmarkKind = 'rock' | 'bush' | 'log' | 'stream' | 'stump' | 'berries' | 'tower' | 'cave' | 'signpost' | 'boulders' | 'cabin' | 'waterfall';
/** The 12 spots in trail order, trailhead to summit (map coordinates). */
export const SPOTS: { x: number; y: number; kind: LandmarkKind; name: string }[] = [
  { x: 160, y: 640, kind: 'rock', name: 'Trailhead Rock' },
  { x: 310, y: 598, kind: 'bush', name: 'Huckleberry Bush' },
  { x: 462, y: 648, kind: 'log', name: 'Mossy Log' },
  { x: 615, y: 590, kind: 'stream', name: 'Stream Crossing' },
  { x: 735, y: 490, kind: 'stump', name: 'Old Stump' },
  { x: 575, y: 432, kind: 'berries', name: 'Berry Patch' },
  { x: 410, y: 372, kind: 'tower', name: 'Fire Lookout' },
  { x: 285, y: 250, kind: 'cave', name: 'Bear Cave' },
  { x: 462, y: 178, kind: 'signpost', name: 'Trail Junction' },
  { x: 655, y: 240, kind: 'boulders', name: 'Boulder Field' },
  { x: 845, y: 318, kind: 'cabin', name: 'Ranger Cabin' },
  { x: 1010, y: 210, kind: 'waterfall', name: 'Ember Falls' },
];
export const SUMMIT = { x: 1170, y: 104 };
export const TRAILHEAD = { x: 70, y: 700 };

/** Painterly texture: noise multiplied in premultiplied (arithmetic k1) so soft edges get no light fringe. */
function texF(id: string, bf: string, oct: number, seed: number, strength: number) {
  const ch = `type="linear" slope="${(strength * 1.6).toFixed(3)}" intercept="${(1 - strength).toFixed(3)}"`;
  return `<filter id="${id}" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="${bf}" numOctaves="${oct}" seed="${seed}" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 0 1" result="g"/>
    <feComponentTransfer in="g" result="t"><feFuncR ${ch}/><feFuncG ${ch}/><feFuncB ${ch}/></feComponentTransfer>
    <feComposite in="SourceGraphic" in2="t" operator="arithmetic" k1="1" k2="0" k3="0" k4="0"/>
  </filter>`;
}

/** Smooth path through points (Catmull-Rom as cubic Béziers). */
function smooth(pts: { x: number; y: number }[]) {
  let d = `M${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += ` C${c1.x.toFixed(1)} ${c1.y.toFixed(1)} ${c2.x.toFixed(1)} ${c2.y.toFixed(1)} ${p2.x} ${p2.y}`;
  }
  return d;
}

const tree = (x: number, y: number, s: number, fill = '#4f7a4a') =>
  `<path d="M${x} ${y - 26 * s} L${x - 11 * s} ${y - 4 * s} L${x - 5 * s} ${y - 4 * s} L${x - 14 * s} ${y + 10 * s} L${x + 14 * s} ${y + 10 * s} L${x + 5 * s} ${y - 4 * s} L${x + 11 * s} ${y - 4 * s} Z" fill="${fill}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/><path d="M${x} ${y + 10 * s} v${5 * s}" stroke="${INK}" stroke-width="2"/>`;

/** The parchment map of Ember Ridge. */
export function trailMapSvg() {
  const W = MAP_W, H = MAP_H;
  const r = rand(314);
  // ragged, burnt edge
  const edge: string[] = [];
  const n = 60;
  for (let i = 0; i < n; i++) { const t = i / n; edge.push(`${(18 + t * (W - 36) + (r() - 0.5) * 6).toFixed(1)},${(14 + (r() - 0.5) * 10).toFixed(1)}`); }
  for (let i = 0; i < n * 0.6; i++) { const t = i / (n * 0.6); edge.push(`${(W - 14 + (r() - 0.5) * 10).toFixed(1)},${(18 + t * (H - 36)).toFixed(1)}`); }
  for (let i = 0; i < n; i++) { const t = i / n; edge.push(`${(W - 18 - t * (W - 36) + (r() - 0.5) * 6).toFixed(1)},${(H - 14 + (r() - 0.5) * 10).toFixed(1)}`); }
  for (let i = 0; i < n * 0.6; i++) { const t = i / (n * 0.6); edge.push(`${(14 + (r() - 0.5) * 10).toFixed(1)},${(H - 18 - t * (H - 36)).toFixed(1)}`); }
  const poly = edge.join(' ');
  // stains
  let stains = '';
  for (let i = 0; i < 9; i++) stains += `<ellipse cx="${(80 + r() * (W - 160)).toFixed(0)}" cy="${(60 + r() * (H - 120)).toFixed(0)}" rx="${(40 + r() * 90).toFixed(0)}" ry="${(30 + r() * 60).toFixed(0)}" fill="#b98a4a" opacity="${(0.05 + r() * 0.07).toFixed(2)}"/>`;
  // mountains along the top
  let mtns = '';
  const peaks: [number, number, number][] = [[720, 150, 120], [860, 120, 140], [1000, 140, 130], [1170, 110, 150], [600, 175, 100], [1250, 170, 90]];
  for (const [x, y, w] of peaks) {
    mtns += `<path d="M${x - w / 2} ${y + w * 0.75} L${x} ${y} L${x + w / 2} ${y + w * 0.75} Z" fill="#a8a08a" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M${x} ${y} L${x + w / 2} ${y + w * 0.75} L${x + w * 0.12} ${y + w * 0.75} Z" fill="#7d7562" opacity="0.7"/>
      <path d="M${x - w * 0.14} ${y + w * 0.2} L${x} ${y} L${x + w * 0.14} ${y + w * 0.2} L${x + w * 0.05} ${y + w * 0.16} L${x - w * 0.04} ${y + w * 0.22} Z" fill="#f4eee0" stroke="${INK}" stroke-width="1.2"/>`;
    for (let k = 0; k < 4; k++) mtns += `<path d="M${(x + w * 0.1 + k * w * 0.08).toFixed(1)} ${(y + w * 0.3 + k * 8).toFixed(1)} l${(w * 0.08).toFixed(1)} ${(w * 0.12).toFixed(1)}" stroke="${INK}" stroke-width="1" opacity="0.5"/>`;
  }
  // forests
  let forest = '';
  const groves: [number, number, number, number][] = [[200, 470, 150, 14], [110, 300, 120, 12], [760, 600, 90, 8], [980, 420, 140, 12], [520, 300, 80, 7], [360, 120, 120, 9], [1150, 330, 110, 9]];
  for (const [cx, cy, rad, cnt] of groves) for (let k = 0; k < cnt; k++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * rad;
    forest += tree(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.6, 0.8 + r() * 0.5, r() < 0.5 ? '#4f7a4a' : '#3f6a44');
  }
  // the lake
  const lake = 'M880 560 C930 500 1060 490 1150 520 C1250 550 1270 640 1220 690 C1160 740 1000 735 930 700 C860 670 840 610 880 560 Z';
  let ripples = '';
  for (let k = 0; k < 6; k++) { const y = 560 + k * 26; ripples += `<path d="M${960 + (k % 2) * 30} ${y} q20 -6 40 0 t40 0" stroke="#e9f2f2" stroke-width="2" fill="none" opacity="0.7"/>`; }
  const stream = 'M985 60 C960 120 900 170 905 215 C910 270 800 330 770 400 C740 470 640 540 625 590 C610 650 760 650 885 620';
  const trailPts = [TRAILHEAD, ...SPOTS, SUMMIT];
  const label = (x: number, y: number, t: string, size = 22, rot = 0) => `<text x="${x}" y="${y}" transform="rotate(${rot} ${x} ${y})" text-anchor="middle" font-family="Georgia, 'Palatino Linotype', serif" font-style="italic" font-size="${size}" fill="${INK}" opacity="0.85">${t}</text>`;
  // compass rose
  const rose = (x: number, y: number) => `<g transform="translate(${x} ${y})">
    <circle r="44" fill="none" stroke="${INK}" stroke-width="1.6"/><circle r="36" fill="none" stroke="${INK}" stroke-width="0.8"/>
    <path d="M0 -50 L8 0 L0 50 L-8 0 Z" fill="#9a2a18" stroke="${INK}" stroke-width="1.5"/>
    <path d="M-50 0 L0 -8 L50 0 L0 8 Z" fill="#e9d6aa" stroke="${INK}" stroke-width="1.5"/>
    <path d="M0 -50 L8 0 L0 0 Z" fill="#c8402a"/>
    <text y="-56" text-anchor="middle" font-family="${DISPLAY_FONT}" font-weight="700" font-size="20" fill="${INK}">N</text></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <radialGradient id="parch" cx="0.5" cy="0.45" r="0.75"><stop offset="0" stop-color="#f3e3bb"/><stop offset="0.7" stop-color="#e6cf98"/><stop offset="1" stop-color="#c9a466"/></radialGradient>
    <radialGradient id="burn" cx="0.5" cy="0.5" r="0.72"><stop offset="0.82" stop-color="#5a3208" stop-opacity="0"/><stop offset="1" stop-color="#3a1e06" stop-opacity="0.6"/></radialGradient>
    <linearGradient id="water" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8fc0c4"/><stop offset="1" stop-color="#5a96a4"/></linearGradient>
    <clipPath id="pc"><polygon points="${poly}"/></clipPath>
    <filter id="sh" x="-5%" y="-5%" width="110%" height="115%"><feGaussianBlur stdDeviation="8"/></filter>
    <filter id="hand" x="-2%" y="-2%" width="104%" height="104%"><feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G"/></filter>
    <filter id="tear" x="-3%" y="-3%" width="106%" height="106%"><feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="3" seed="11" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="14" xChannelSelector="R" yChannelSelector="G"/></filter>
    <filter id="soft" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="3"/></filter>
    ${texF('paper', '0.03', 4, 3, 0.2)}${texF('fibre', '0.8', 2, 5, 0.14)}${texF('wash', '0.05', 3, 9, 0.38)}
  </defs>
  <g filter="url(#tear)"><polygon points="${poly}" transform="translate(6 10)" fill="#000" opacity="0.5" filter="url(#sh)"/></g>
  <g filter="url(#tear)"><g filter="url(#fibre)"><g filter="url(#paper)"><polygon points="${poly}" fill="url(#parch)"/></g></g></g>
  <g clip-path="url(#pc)" filter="url(#hand)">
    ${stains}
    <path d="M40 520 Q300 420 560 470 T1100 420" stroke="#b08a52" stroke-width="1.5" fill="none" opacity="0.45"/>
    <path d="M60 400 Q320 300 600 350 T1180 300" stroke="#b08a52" stroke-width="1.5" fill="none" opacity="0.4"/>
    <path d="M100 250 Q360 170 640 220" stroke="#b08a52" stroke-width="1.5" fill="none" opacity="0.4"/>
    <g filter="url(#wash)">${mtns}</g>
    <path d="${stream}" stroke="${INK}" stroke-width="12" fill="none" stroke-linecap="round" opacity="0.55"/>
    <g filter="url(#wash)"><path d="${stream}" stroke="url(#water)" stroke-width="9" fill="none" stroke-linecap="round"/></g>
    <path d="${lake}" fill="#3a6a74" opacity="0.5" filter="url(#soft)"/>
    <g filter="url(#wash)"><path d="${lake}" fill="url(#water)" transform="translate(0 0)"/></g>
    <path d="${lake}" fill="none" stroke="${INK}" stroke-width="2" opacity="0.7"/>
    ${ripples}
    <g filter="url(#wash)">${forest}</g>
    <path d="${smooth(trailPts)}" stroke="#fff4d8" stroke-width="10" fill="none" stroke-linecap="round" opacity="0.55"/>
    <path d="${smooth(trailPts)}" stroke="#9a2a18" stroke-width="4.5" fill="none" stroke-dasharray="12 9" stroke-linecap="round"/>
    ${label(1060, 620, 'Ember Lake', 28)}
    ${label(860, 250, 'Ember Creek', 18, -38)}
    ${label(940, 82, 'THE RIDGE', 22)}
    <g transform="translate(${SUMMIT.x} ${SUMMIT.y})"><path d="M0 0 V-46" stroke="${INK}" stroke-width="3"/><path d="M0 -46 L30 -38 L0 -30 Z" fill="#c8402a" stroke="${INK}" stroke-width="1.5"/><circle r="6" fill="${INK}"/></g>
    ${label(SUMMIT.x, SUMMIT.y + 34, 'Summit', 20)}
    <g transform="translate(${TRAILHEAD.x} ${TRAILHEAD.y})"><rect x="-26" y="-14" width="52" height="22" rx="3" fill="#9a6638" stroke="${INK}" stroke-width="2"/><path d="M-18 8 V28 M18 8 V28" stroke="${INK}" stroke-width="3"/></g>
    ${label(TRAILHEAD.x + 6, TRAILHEAD.y - 24, 'Trailhead', 18)}
    ${rose(1190, 420)}
    <g transform="translate(150 70)">
      <path d="M-120 -36 L120 -36 L134 0 L120 36 L-120 36 L-134 0 Z" fill="#e9d3a0" stroke="${INK}" stroke-width="2.5"/>
      <path d="M-112 -28 L112 -28 L124 0 L112 28 L-112 28 L-124 0 Z" fill="none" stroke="${INK}" stroke-width="1"/>
      <text y="-4" text-anchor="middle" font-family="${DISPLAY_FONT}" font-weight="700" font-size="30" letter-spacing="3" fill="${INK}">EMBER RIDGE</text>
      <text y="22" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="17" fill="${INK}">Trail Map · est. 1926</text>
    </g>
    <polygon points="${poly}" fill="url(#burn)"/>
  </g>
  <g filter="url(#tear)"><polygon points="${poly}" fill="none" stroke="#3a1e06" stroke-width="5" opacity="0.6" filter="url(#soft)"/></g>
  </svg>`;
}

// ======================= landmarks (the 12 hiding spots) =======================

/** A painted landmark: soft ink line, paint texture, a top-left light and a soft ground shadow. */
const icon = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
  <defs>
    <filter id="gs" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="4"/></filter>
    <filter id="lit" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
      <feGaussianBlur in="SourceAlpha" stdDeviation="3" result="b"/>
      <feSpecularLighting in="b" surfaceScale="3" specularConstant="0.7" specularExponent="14" lighting-color="#fff4dc" result="s"><feDistantLight azimuth="235" elevation="50"/></feSpecularLighting>
      <feComposite in="s" in2="SourceAlpha" operator="in" result="sp"/>
      <feComposite in="SourceGraphic" in2="sp" operator="arithmetic" k2="1" k3="0.5"/>
    </filter>
    ${texF('pt', '0.09', 3, 21, 0.3)}
    <linearGradient id="shade" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0.45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#1a0e04" stop-opacity="0.35"/></linearGradient>
  </defs>
  <ellipse cx="60" cy="100" rx="44" ry="8" fill="#2a1806" opacity="0.45" filter="url(#gs)"/>
  <g filter="url(#pt)"><g filter="url(#lit)"><g stroke="${INK}" stroke-opacity="0.75" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${body}</g></g></g></svg>`;

export const LANDMARK_SVGS: Record<LandmarkKind, () => string> = {
  rock: () => icon(`<path d="M18 96 C14 70 30 46 56 40 C82 34 104 54 104 80 C104 92 96 98 84 98 L28 98 C22 98 19 98 18 96 Z" fill="#9a958a"/><path d="M40 52 C52 44 70 44 80 52" fill="none" stroke="#c9c4b8" stroke-width="4"/><path d="M62 70 l10 10 M48 80 l8 -6" fill="none" stroke-width="2"/>`),
  bush: () => icon(`<path d="M16 96 C8 80 18 62 32 62 C30 44 50 34 62 42 C70 28 96 34 96 52 C112 56 112 82 100 96 Z" fill="#5f8f4e"/><path d="M34 74 C42 68 50 72 54 78 M66 58 C74 52 84 56 86 64" fill="none" stroke="#8fbf6a" stroke-width="3"/>`),
  log: () => icon(`<path d="M16 66 L96 58 C108 58 112 70 110 80 C108 90 100 94 94 94 L18 98 Z" fill="#8a5a33"/><ellipse cx="18" cy="82" rx="12" ry="16" fill="#c99a62"/><ellipse cx="18" cy="82" rx="6" ry="9" fill="none" stroke-width="2"/><path d="M40 70 L44 72 M64 68 l12 2 M54 86 l20 -2" fill="none" stroke-width="2"/><path d="M72 58 C76 50 86 50 90 56" fill="#6aa05a" stroke-width="2.5"/>`),
  stream: () => icon(`<path d="M6 70 C30 60 50 80 70 70 C90 60 104 74 116 68 L116 96 C96 102 80 90 60 98 C40 106 24 94 6 100 Z" fill="#7fb4c0"/><ellipse cx="34" cy="84" rx="12" ry="7" fill="#9a958a"/><ellipse cx="62" cy="80" rx="13" ry="7" fill="#a8a296"/><ellipse cx="90" cy="84" rx="11" ry="6" fill="#9a958a"/><path d="M20 70 q8 -4 16 0 M84 68 q8 -4 16 0" fill="none" stroke="#e9f2f2" stroke-width="2"/>`),
  stump: () => icon(`<path d="M30 52 L30 92 C30 98 90 98 90 92 L90 52 Z" fill="#8a5a33"/><ellipse cx="60" cy="52" rx="30" ry="12" fill="#d9a970"/><ellipse cx="60" cy="52" rx="18" ry="7" fill="none" stroke-width="2"/><ellipse cx="60" cy="52" rx="7" ry="3" fill="none" stroke-width="2"/><path d="M30 92 L16 100 M90 92 L104 100 M44 64 V88 M74 64 V86" fill="none" stroke-width="2.5"/>`),
  berries: () => icon(`<path d="M14 96 C6 76 20 58 36 60 C38 42 62 38 70 50 C84 40 106 52 102 70 C114 78 110 94 100 98 Z" fill="#4f7a4a"/>${[[40, 70], [52, 80], [70, 66], [84, 78], [62, 88], [34, 86], [92, 88]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5.5" fill="#c83a5a" stroke-width="1.5"/>`).join('')}`),
  tower: () => icon(`<path d="M40 98 L52 40 M80 98 L68 40 M44 78 L76 78 M47 62 L73 62 M44 78 L73 62 M76 78 L47 62" fill="none" stroke-width="3.5"/><path d="M44 40 L76 40 L76 24 L44 24 Z" fill="#b87a4a"/><path d="M38 24 L60 8 L82 24 Z" fill="#7a3a24"/><rect x="50" y="28" width="20" height="9" fill="#ffd27a" stroke-width="2"/>`),
  cave: () => icon(`<path d="M8 98 C10 60 30 26 62 24 C94 22 114 60 112 98 Z" fill="#8a857a"/><path d="M34 98 C36 74 46 58 60 58 C74 58 84 74 86 98 Z" fill="#1d1510"/><path d="M28 40 l10 6 M86 38 l-8 8 M96 66 l-10 2" fill="none" stroke-width="2"/><circle cx="54" cy="80" r="2.5" fill="#ffd27a" stroke="none"/><circle cx="66" cy="80" r="2.5" fill="#ffd27a" stroke="none"/>`),
  signpost: () => icon(`<path d="M58 20 L58 100" stroke-width="6"/><path d="M58 20 L58 100" stroke="#8a5a33" stroke-width="3"/><path d="M60 30 L100 30 L110 40 L100 50 L60 50 Z" fill="#b87a4a"/><path d="M56 56 L22 56 L12 66 L22 76 L56 76 Z" fill="#a86a3a"/><path d="M70 40 h24 M24 66 h24" fill="none" stroke-width="2"/>`),
  boulders: () => icon(`<path d="M10 98 C8 80 20 66 36 66 C50 66 58 80 56 98 Z" fill="#8a857a"/><path d="M44 98 C40 70 56 50 78 50 C100 50 112 72 108 98 Z" fill="#a8a296"/><path d="M30 46 C30 34 40 28 50 30 C60 32 64 44 58 54 C50 60 34 58 30 46 Z" fill="#9a958a"/><path d="M70 62 C80 58 92 62 96 70" fill="none" stroke="#d6d0c4" stroke-width="3"/>`),
  cabin: () => icon(`<path d="M22 56 L60 26 L98 56 Z" fill="#7a3a24"/><rect x="28" y="56" width="64" height="40" fill="#a8703f"/><path d="M28 66 h64 M28 76 h64 M28 86 h64" fill="none" stroke-width="1.6"/><rect x="52" y="72" width="16" height="24" fill="#4a2a14"/><rect x="34" y="62" width="12" height="10" fill="#ffd27a" stroke-width="2"/><path d="M80 40 V24 h8 V46" fill="#6a625a" stroke-width="2.5"/>`),
  waterfall: () => icon(`<path d="M18 98 L18 34 C18 22 40 18 46 28 L46 98 Z" fill="#8a857a"/><path d="M74 98 L74 30 C80 18 102 22 102 34 L102 98 Z" fill="#9a958a"/><path d="M46 28 L74 30 L74 98 L46 98 Z" fill="#8fc0d0"/><path d="M52 34 V92 M60 32 V96 M68 34 V90" fill="none" stroke="#e9f6f6" stroke-width="2.5"/><path d="M36 100 C46 92 74 92 86 100" fill="#e9f6f6" stroke-width="2"/>`),
};

// ======================= revealed tokens =======================

const token = (bg: string, ring: string, body: string, label?: string, labelFill = '#fff1d6') => `<svg xmlns="http://www.w3.org/2000/svg" width="140" height="140" viewBox="0 0 140 140">
  <defs>
    <radialGradient id="g" cx="0.38" cy="0.3" r="0.75"><stop offset="0" stop-color="#ffffff" stop-opacity="0.32"/><stop offset="0.55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.35"/></radialGradient>
    <linearGradient id="brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset="0.3" stop-color="#d9a441"/><stop offset="0.65" stop-color="#7a5212"/><stop offset="1" stop-color="#e8bf5c"/></linearGradient>
    <filter id="drop" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="4" stdDeviation="3.5" flood-color="#120804" flood-opacity="0.6"/></filter>
    <filter id="bv" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
      <feGaussianBlur in="SourceAlpha" stdDeviation="2.5" result="b"/>
      <feSpecularLighting in="b" surfaceScale="4" specularConstant="0.9" specularExponent="18" lighting-color="#fff6e0" result="s"><feDistantLight azimuth="235" elevation="45"/></feSpecularLighting>
      <feComposite in="s" in2="SourceAlpha" operator="in" result="sp"/>
      <feComposite in="SourceGraphic" in2="sp" operator="arithmetic" k2="1" k3="0.55"/>
    </filter>
    ${texF('tt', '0.12', 3, 33, 0.22)}
  </defs>
  <g filter="url(#drop)"><g filter="url(#bv)"><circle cx="70" cy="70" r="63" fill="url(#brass)"/></g></g>
  <g filter="url(#tt)"><circle cx="70" cy="70" r="56" fill="${bg}"/></g>
  <circle cx="70" cy="70" r="56" fill="none" stroke="#1a0e04" stroke-width="2" opacity="0.7"/>
  <circle cx="70" cy="70" r="51" fill="none" stroke="${ring}" stroke-width="1.6" opacity="0.8"/>
  <g filter="url(#bv)">${body}</g>
  <circle cx="70" cy="70" r="56" fill="url(#g)"/>
  ${label ? `<text x="70" y="${label.length > 6 ? 112 : 114}" text-anchor="middle" font-family="${DISPLAY_FONT}" font-weight="700" font-size="${label.length > 6 ? 17 : 21}" letter-spacing="1" fill="${labelFill}" stroke="#1a0e04" stroke-width="3.5" stroke-linejoin="round" paint-order="stroke">${label}</text>` : ''}</svg>`;

export const TOKEN_SVGS = {
  /** the amount is drawn on top by the renderer */
  prize: () => token('#8a5a30', '#ffb347', `<circle cx="70" cy="70" r="44" fill="#a8703f"/><path d="M34 52 Q70 44 106 52 M30 70 Q70 62 110 70 M34 88 Q70 80 106 88" stroke="#6e4220" stroke-width="2" fill="none" opacity="0.6"/>`),
  pick: () => token('#2f6b3e', '#9be38a', `<path d="M58 30 C70 26 78 34 76 46 C74 58 64 62 58 72 C54 80 42 80 42 70 C42 58 46 34 58 30 Z" fill="#f3e3c3" stroke="#1a110a" stroke-opacity="0.8" stroke-width="1.8"/><ellipse cx="66" cy="86" rx="10" ry="8" fill="#f3e3c3" stroke="#1a110a" stroke-opacity="0.8" stroke-width="1.8"/><text x="96" y="70" text-anchor="middle" font-family="${DISPLAY_FONT}" font-weight="700" font-size="34" fill="#9be38a" stroke="#1a110a" stroke-width="1.5">+1</text>`, '+1 PICK', '#d8ffcc'),
  mult: () => token('#8a6a10', '#ffe066', `<path d="M70 18 L82 52 L118 54 L90 76 L100 110 L70 90 L40 110 L50 76 L22 54 L58 52 Z" fill="#ffd24a" stroke="#1a110a" stroke-opacity="0.8" stroke-width="2" stroke-linejoin="round"/><text x="70" y="82" text-anchor="middle" font-family="${DISPLAY_FONT}" font-weight="700" font-size="34" fill="#5a3a08">×2</text>`),
  spray: () => token('#7a3a14', '#ffb347', `<rect x="52" y="30" width="36" height="66" rx="8" fill="#ff7a1a" stroke="#1a110a" stroke-opacity="0.8" stroke-width="2"/><rect x="58" y="20" width="24" height="12" rx="3" fill="#3a3a3a" stroke="#1a110a" stroke-opacity="0.8" stroke-width="1.8"/><path d="M82 24 L96 20" stroke="#1a110a" stroke-opacity="0.8" stroke-width="2"/><rect x="52" y="48" width="36" height="22" fill="#fff1d6" stroke="#1a110a" stroke-width="2"/><path d="M60 60 C64 52 76 52 80 60" fill="#2a1d14"/><path d="M98 16 q8 -4 14 2 M100 26 q10 0 14 6" stroke="#d8ffe8" stroke-width="3" fill="none"/>`, 'BEAR SPRAY'),
  bear: () => token('#8a1a10', '#ff6a4a', `<path d="M40 104 C36 80 40 62 52 52 C46 44 48 34 56 34 C60 30 66 30 70 34 C74 30 80 30 84 34 C92 34 94 44 88 52 C100 62 104 80 100 104 Z" fill="#2b211c" stroke="#1a110a" stroke-opacity="0.8" stroke-width="2"/><circle cx="56" cy="40" r="6" fill="#2b211c" stroke="#1a110a" stroke-width="2"/><circle cx="84" cy="40" r="6" fill="#2b211c" stroke="#1a110a" stroke-width="2"/><ellipse cx="70" cy="58" rx="12" ry="9" fill="#a8774a"/><path d="M62 60 Q70 70 78 60 Z" fill="#c83a2a" stroke="#1a110a" stroke-width="1.5"/><path d="M64 60 l2 4 M76 60 l-2 4" stroke="#fff" stroke-width="1.5"/><circle cx="62" cy="48" r="2.5" fill="#ffd27a"/><circle cx="78" cy="48" r="2.5" fill="#ffd27a"/><path d="M38 72 l-10 -12 M102 72 l10 -12" stroke="#2b211c" stroke-width="9" stroke-linecap="round"/>`, 'BEAR!'),
};
