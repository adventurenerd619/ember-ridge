/**
 * The Sasquatch mascot, painted to match the reel icons: drawn as rig parts that all share one
 * 460x780 canvas, so the renderer can stack them and rotate each around its own pivot
 * (see scene/mascot.ts). A heavy, ape-like build: a peaked crown set low between massive
 * sloping shoulders, a deep chest, long arms and thick legs.
 *
 * The fur is painted lock by lock: thousands of tapered locks of hair hang from seeds scattered
 * inside each body part, each one coloured by the lighting (warm firelight from the reels' side,
 * cool dusk on the other, a soft form light on every part). Locks near an edge hang past it, so
 * the silhouette breaks into a natural fringe. Skin (face, hands, feet) gets the same paint grain
 * and specular bevel as the reel icons.
 */

export const SQ_W = 460, SQ_H = 780;
/** Pivots (canvas coordinates) the renderer rotates parts around. */
export const SQ_PIVOT = {
  neck: { x: 232, y: 188 },
  shoulderL: { x: 124, y: 214 },
  shoulderR: { x: 338, y: 214 },
  hips: { x: 230, y: 760 },
};

type P = [number, number];

// ---------------------------------------------------------------- helpers

function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
function mix(a: string, b: string, t: number) {
  const A = hex(a), B = hex(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * clamp(t)).toString(16).padStart(2, '0')).join('');
}
function inside([x, y]: P, poly: P[]) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
/** Closed smooth path through the points (Catmull-Rom as cubic Béziers). */
function smooth(p: P[]) {
  const n = p.length, f = (v: number) => v.toFixed(1);
  let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = p[(i - 1 + n) % n], p1 = p[i], p2 = p[(i + 1) % n], p3 = p[(i + 2) % n];
    d += ` C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + ' Z';
}
const mirror = (p: P[]): P[] => p.map(([x, y]) => [462 - x, y] as P).reverse();

/** Paint grain: noise multiplied in premultiplied (arithmetic k1), so soft edges get no light fringe. */
function texF(id: string, bf: string, oct: number, seed: number, strength: number) {
  const ch = `type="linear" slope="${(strength * 1.6).toFixed(3)}" intercept="${(1 - strength).toFixed(3)}"`;
  return `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="${bf}" numOctaves="${oct}" seed="${seed}" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 0 1" result="g"/>
    <feComponentTransfer in="g" result="t"><feFuncR ${ch}/><feFuncG ${ch}/><feFuncB ${ch}/></feComponentTransfer>
    <feComposite in="SourceGraphic" in2="t" operator="arithmetic" k1="1" k2="0" k3="0" k4="0"/>
  </filter>`;
}

const FILTERS = `
  <filter id="hair" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="0.035 0.02" numOctaves="2" seed="4" result="w"/>
    <feDisplacementMap in="SourceGraphic" in2="w" scale="5" xChannelSelector="R" yChannelSelector="G"/>
  </filter>
  ${texF('grain', '0.55', 2, 12, 0.16)}
  ${texF('skinTex', '0.35', 3, 27, 0.3)}
  <filter id="bevel" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
    <feGaussianBlur in="SourceAlpha" stdDeviation="3" result="b"/>
    <feSpecularLighting in="b" surfaceScale="4" specularConstant="0.45" specularExponent="18" lighting-color="#ffc890" result="s"><feDistantLight azimuth="330" elevation="40"/></feSpecularLighting>
    <feComposite in="s" in2="SourceAlpha" operator="in" result="sp"/>
    <feComposite in="SourceGraphic" in2="sp" operator="arithmetic" k2="1" k3="0.4"/>
  </filter>
  <filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter>
  <filter id="soft2" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3"/></filter>`;

const svg = (defs: string, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${SQ_W}" height="${SQ_H}" viewBox="0 0 ${SQ_W} ${SQ_H}"><defs>${FILTERS}${defs}</defs>${body}</svg>`;

// ---------------------------------------------------------------- fur

const F_DARK = '#0e0703', F_MID = '#3e2212', F_LITE = '#8a512a', F_RIM = '#f0a25e', F_COOL = '#7a84a8', F_SHINE = '#d49464';

interface FurOpts {
  poly: P[];
  seed: number;
  /** distance between lock roots */
  spacing: number;
  len: [number, number];
  width: [number, number];
  /** form light: brightest at (x, y), fading over r */
  light: { x: number; y: number; r: number };
  /** how much locks fan out from this x (0 = straight down) */
  splay?: number;
  cx?: number;
  /** roots to leave bare (e.g. the face) */
  skip?: (x: number, y: number) => boolean;
  /** cap a lock's length at a root (e.g. so forehead hair stops at the brow) */
  cap?: (x: number, y: number) => number;
  /** darken the lower part (occlusion under the belly, between the legs) */
  shadeBelow?: number;
  /** draw the dark base under the locks (the head draws its own, under the face) */
  base?: boolean;
}

const f1 = (v: number) => v.toFixed(1);
/** One tapered lock of hair from (x, y) to (ex, ey). */
function lock(x: number, y: number, ex: number, ey: number, w: number, c: string) {
  const dx = ex - x, dy = ey - y, L = Math.hypot(dx, dy) || 1;
  const px = (-dy / L) * w, py = (dx / L) * w;
  const a = (t: number) => [x + dx * t, y + dy * t];
  const [m1x, m1y] = a(0.45), [m2x, m2y] = a(0.75);
  return `<path d="M${f1(x + px)} ${f1(y + py)} C${f1(m1x + px)} ${f1(m1y + py)} ${f1(m2x + px * 0.3)} ${f1(m2y + py * 0.3)} ${f1(ex)} ${f1(ey)} C${f1(m2x - px * 0.3)} ${f1(m2y - py * 0.3)} ${f1(m1x - px)} ${f1(m1y - py)} ${f1(x - px)} ${f1(y - py)} Z" fill="${c}"/>`;
}

/** A furred body part: a dark base under thousands of lit, tapered locks of hair. */
function fur(o: FurOpts) {
  const r = rng(o.seed);
  const xs = o.poly.map((p) => p[0]), ys = o.poly.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const cx = o.cx ?? (x0 + x1) / 2;
  const roots: P[] = [];
  for (let y = y0; y <= y1; y += o.spacing * 0.8)
    for (let x = x0; x <= x1; x += o.spacing) {
      const p: P = [x + (r() - 0.5) * o.spacing, y + (r() - 0.5) * o.spacing * 0.8];
      if (inside(p, o.poly) && !(o.skip && o.skip(p[0], p[1]))) roots.push(p);
    }
  const colour = (x: number, y: number) => {
    const d = Math.hypot(x - o.light.x, (y - o.light.y) * 0.8);
    let t = 0.2 + 0.46 * clamp(1 - d / o.light.r) + 0.18 * clamp((x - 120) / 260) + (r() - 0.5) * 0.18;
    if (o.shadeBelow) t -= 0.28 * clamp((y - o.shadeBelow) / 120);
    let c = t < 0.5 ? mix(F_DARK, F_MID, t * 2) : mix(F_MID, F_LITE, (t - 0.5) * 2);
    // firelight catches the edges facing the fire, dusk the far side
    if (x > 280 && !inside([x + 14, y], o.poly)) c = mix(c, F_RIM, 0.32 + r() * 0.2);
    else if (x < 190 && !inside([x - 14, y], o.poly)) c = mix(c, F_COOL, 0.22);
    return c;
  };
  let locks = '';
  // a fringe all round the outline: short tufts pointing outwards (and a little down), so no edge is hard
  const n = o.poly.length;
  for (let i = 0; i < n; i++) {
    const [ax, ay] = o.poly[i], [bx, by] = o.poly[(i + 1) % n];
    const len = Math.hypot(bx - ax, by - ay), steps = Math.ceil(len / 5);
    let nx = (by - ay) / len, ny = -(bx - ax) / len;
    for (let k = 0; k < steps; k++) {
      const t = (k + r()) / steps, px = ax + (bx - ax) * t, py = ay + (by - ay) * t;
      if (inside([px + nx * 3, py + ny * 3], o.poly)) { nx = -nx; ny = -ny; }
      if (ny > 0.6) continue;
      if (o.skip && o.skip(px, py)) continue;
      const L = 7 + r() * 9, dl = Math.hypot(nx, ny + 0.7);
      const rx = px - nx * 5, ry = py - ny * 5;
      locks += lock(rx, ry, rx + ((nx + (r() - 0.5) * 0.5) / dl) * L, ry + ((ny + 0.7) / dl) * L, 1.6 + r() * 1.4, colour(px, py));
    }
  }
  // lower locks first, so each lock hangs over the roots of the ones below it
  roots.sort((a, b) => b[1] - a[1]);
  for (const [x, y] of roots) {
    let L = o.len[0] + r() * (o.len[1] - o.len[0]);
    if (o.cap) L = Math.min(L, o.cap(x, y));
    if (L < 3) continue;
    const w = o.width[0] + r() * (o.width[1] - o.width[0]);
    const dx = (x - cx) * (o.splay ?? 0.06) + (r() - 0.5) * L * 0.3;
    const c = colour(x, y);
    locks += lock(x, y, x + dx, y + L, w, c);
    if (r() < 0.16) locks += `<path d="M${f1(x)} ${f1(y + 2)} Q${f1(x + dx * 0.4)} ${f1(y + L * 0.5)} ${f1(x + dx)} ${f1(y + L - 2)}" stroke="${mix(c, F_SHINE, 0.45)}" stroke-width="0.9" fill="none"/>`;
  }
  return (o.base === false ? '' : furBase(o.poly)) + `<g filter="url(#grain)"><g filter="url(#hair)">${locks}</g></g>`;
}
/** The dark undercoat a part's locks lie on (soft-edged, so it never shows as an outline). */
const furBase = (poly: P[]) => `<path d="${smooth(poly)}" fill="${mix(F_DARK, F_MID, 0.4)}" filter="url(#soft2)"/>`;

// ---------------------------------------------------------------- shapes

const TORSO: P[] = [
  [200, 132], [264, 132], [300, 160], [348, 184], [380, 226], [388, 292], [372, 360], [348, 420], [332, 486],
  [232, 500], [132, 486], [116, 420], [92, 360], [76, 292], [84, 226], [116, 184], [164, 160],
];
const LEG_L: P[] = [[136, 466], [236, 466], [238, 540], [228, 612], [222, 680], [224, 736], [148, 738], [146, 684], [132, 616], [124, 540]];
const LEG_R: P[] = mirror(LEG_L);
const SKULL: P[] = [[232, 42], [262, 52], [290, 84], [300, 134], [294, 178], [272, 210], [232, 222], [192, 210], [170, 178], [164, 134], [174, 84], [202, 52]];
const FACE: P[] = [[204, 96], [260, 96], [272, 114], [274, 150], [264, 182], [248, 202], [232, 208], [216, 202], [200, 182], [190, 150], [192, 114]];
const ARM_L: P[] = [[100, 184], [140, 180], [162, 206], [160, 262], [150, 330], [144, 400], [140, 470], [136, 546], [92, 550], [82, 470], [74, 396], [72, 316], [76, 240]];
const ARM_R: P[] = mirror(ARM_L);

// ---------------------------------------------------------------- parts

/** A soft contact shadow on the ground (the rig's lowest layer). */
export function sqLog() {
  return svg('', `<ellipse cx="230" cy="760" rx="176" ry="18" fill="#000" opacity="0.5" filter="url(#soft)"/>`);
}

/** Leathery skin: a lit gradient with paint grain and a specular bevel. */
const skinGrad = (id: string, x1 = 0.2, y1 = 0, x2 = 0.8, y2 = 1) =>
  `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="#6a5040"/><stop offset="0.5" stop-color="#3c2a20"/><stop offset="1" stop-color="#1e140e"/></linearGradient>`;
const skin = (body: string) => `<g filter="url(#bevel)"><g filter="url(#skinTex)">${body}</g></g>`;

function foot(cx: number, flip: boolean) {
  const f = flip ? -1 : 1;
  const toes = [0, 1, 2, 3].map((i) => `<ellipse cx="${cx + f * (22 + i * 10)}" cy="${750 - i * 0.5}" rx="${7 - i * 0.6}" ry="6" fill="url(#gSkin)"/>`).join('');
  return skin(`<path d="M${cx - f * 40} 752 Q${cx - f * 44} 732 ${cx - f * 20} 728 L${cx + f * 30} 730 Q${cx + f * 58} 736 ${cx + f * 58} 752 Q${cx} 762 ${cx - f * 40} 752 Z" fill="url(#gSkin)"/>${toes}`);
}

/** Legs, feet and torso. */
export function sqBody() {
  return svg(skinGrad('gSkin'),
    foot(180, true) + foot(284, false) +
    fur({ poly: LEG_L, seed: 11, spacing: 7.5, len: [22, 40], width: [2.6, 4.6], light: { x: 200, y: 520, r: 190 }, splay: 0.08, cx: 186, shadeBelow: 640 }) +
    fur({ poly: LEG_R, seed: 12, spacing: 7.5, len: [22, 40], width: [2.6, 4.6], light: { x: 300, y: 520, r: 200 }, splay: 0.08, cx: 278, shadeBelow: 640 }) +
    // the shadow between the legs
    `<path d="M216 470 L248 470 L240 650 L226 650 Z" fill="#080402" opacity="0.6" filter="url(#soft)"/>` +
    fur({ poly: TORSO, seed: 13, spacing: 7.5, len: [24, 46], width: [2.8, 5], light: { x: 280, y: 250, r: 230 }, splay: 0.05, cx: 232, shadeBelow: 400 }) +
    // the arms' shadows on the flanks
    `<path d="M128 226 Q112 330 132 470" stroke="#080402" stroke-width="30" fill="none" opacity="0.5" filter="url(#soft)"/>
     <path d="M336 226 Q352 330 330 470" stroke="#080402" stroke-width="24" fill="none" opacity="0.38" filter="url(#soft)"/>`,
  );
}

/** Head (eyes and mouth are separate layers): a peaked, hairy crown around a leathery face. */
export function sqHead() {
  const face = smooth(FACE);
  return svg(
    `<radialGradient id="gFace" cx="0.6" cy="0.45" r="0.65"><stop offset="0" stop-color="#5e4030"/><stop offset="0.55" stop-color="#34221a"/><stop offset="1" stop-color="#170d08"/></radialGradient>
     <radialGradient id="gMuzzle" cx="0.55" cy="0.4" r="0.6"><stop offset="0" stop-color="#6e4e3a"/><stop offset="1" stop-color="#40281c" stop-opacity="0"/></radialGradient>`,
    `<path d="${smooth(SKULL)}" fill="#0a0503" opacity="0.6" filter="url(#soft2)"/>` + furBase(SKULL) +
    // the face first, so the forehead and cheek hair hang over its edges
    skin(`<path d="${face}" fill="url(#gFace)"/>
      <ellipse cx="234" cy="168" rx="28" ry="26" fill="url(#gMuzzle)"/>
      <path d="M206 152 Q214 142 222 146 M258 152 Q250 142 242 146" stroke="#1a100a" stroke-width="2" fill="none" opacity="0.6"/>
      <path d="M210 170 Q216 186 224 192 M254 170 Q248 186 240 192" stroke="#1a100a" stroke-width="2" fill="none" opacity="0.55"/>
      <path d="M262 134 Q268 150 264 166" stroke="#8a6a52" stroke-width="4" fill="none" opacity="0.45"/>`) +
    // heavy brow ridge throwing the eyes into shadow
    skin(`<path d="M192 112 Q212 96 232 108 Q252 96 272 112 Q270 124 252 120 Q232 114 212 120 Q194 124 192 112 Z" fill="#2e1e14"/>`) +
    `<path d="M196 122 Q232 134 268 122 L266 134 Q232 144 198 134 Z" fill="#0a0604" opacity="0.6" filter="url(#soft2)"/>` +
    // broad, flat nose
    skin(`<path d="M220 138 Q232 130 244 138 Q254 156 242 162 Q232 166 222 162 Q210 156 220 138 Z" fill="#33231a"/>`) +
    `<ellipse cx="225" cy="156" rx="4.5" ry="3" fill="#080402"/><ellipse cx="239" cy="156" rx="4.5" ry="3" fill="#080402"/>
     <path d="M226 140 Q232 136 240 141" stroke="#9a7a62" stroke-width="2" fill="none" opacity="0.6"/>` +
    // the crown: hair fans out from the peak and hangs past the cheeks
    fur({
      poly: SKULL, seed: 21, spacing: 7, len: [16, 34], width: [2.2, 3.8], light: { x: 262, y: 90, r: 120 }, splay: 0.22, cx: 232, base: false,
      skip: (x, y) => inside([x, y], FACE) || (y > 96 && x > 198 && x < 266),
      cap: (x, y) => (x > 192 && x < 272 && y < 100 ? 104 - y : 99),
    }) +
    // warm light on the cheek facing the fire
    `<ellipse cx="260" cy="160" rx="12" ry="20" fill="#ff9a4a" opacity="0.14" filter="url(#soft2)"/>`,
  );
}

export type SqEyes = 'open' | 'closed' | 'happy' | 'wide';
/** Deep-set amber eyes catching the firelight. */
export function sqEyes(kind: SqEyes) {
  let b = '';
  for (const x of [215, 249]) {
    if (kind === 'open' || kind === 'wide') {
      const ry = kind === 'wide' ? 6 : 4.5;
      b += `<ellipse cx="${x}" cy="127" rx="8.5" ry="${ry + 0.6}" fill="#140a06"/>
            <ellipse cx="${x + 1}" cy="127" rx="4.6" ry="${ry - 0.6}" fill="url(#iris)"/>
            <circle cx="${x + 1}" cy="127" r="2.2" fill="#080302"/>
            <circle cx="${x + 2.6}" cy="125.4" r="1.2" fill="#fff0cc"/>`;
    } else if (kind === 'closed') {
      b += `<path d="M${x - 8} 127 Q${x} 130 ${x + 8} 127" stroke="#0a0604" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
    } else {
      // a contented squint
      b += `<path d="M${x - 8} 128 Q${x} 122 ${x + 8} 128" stroke="#0a0604" stroke-width="2.6" fill="none" stroke-linecap="round"/>
            <ellipse cx="${x + 1}" cy="127" rx="3" ry="1.5" fill="#d08a34" opacity="0.7"/>`;
    }
  }
  return svg(`<radialGradient id="iris" cx="0.4" cy="0.4" r="0.7"><stop offset="0" stop-color="#ffbe5a"/><stop offset="0.6" stop-color="#c0761f"/><stop offset="1" stop-color="#5a3008"/></radialGradient>`, b);
}

export type SqMouth = 'smile' | 'open' | 'o';
export function sqMouth(kind: SqMouth) {
  let b = '';
  if (kind === 'smile') b = `<path d="M214 182 Q232 190 250 182" stroke="#0a0604" stroke-width="2.8" fill="none" stroke-linecap="round"/><path d="M220 188 Q232 192 244 188" stroke="#8a6a52" stroke-width="1.5" fill="none" opacity="0.55"/>`;
  else if (kind === 'o') b = `<ellipse cx="232" cy="187" rx="6.5" ry="7.5" fill="#120604"/><path d="M226 182 Q232 179 238 182" stroke="#8a6a52" stroke-width="1.5" fill="none" opacity="0.6"/>`;
  else b = `<path d="M212 178 Q232 174 252 178 Q250 202 232 205 Q214 202 212 178 Z" fill="#1a0604"/>
    <path d="M216 179 L220 187 L224 180 M240 180 L244 187 L248 179" fill="#e0d2b6" stroke="#1a0604" stroke-width="1"/>
    <path d="M220 200 L224 193 L228 200 M236 200 L240 193 L244 200" fill="#cfc0a2" stroke="#1a0604" stroke-width="1"/>
    <ellipse cx="232" cy="197" rx="7" ry="3" fill="#7a2e24" opacity="0.8"/>`;
  return svg('', b);
}

/** A big leathery hand hanging open, fingers slightly curled. */
function hand(hx: number, hy: number, flip: boolean) {
  const f = flip ? -1 : 1;
  let fingers = '';
  [0, 1, 2, 3].forEach((i) => {
    const x = -15 + i * 10, len = 30 - Math.abs(i - 1.5) * 6;
    fingers += `<path d="M${f * (x - 4.6)} 20 Q${f * (x - 5.4)} ${20 + len * 0.6} ${f * (x - 1)} ${20 + len} Q${f * (x + 3)} ${22 + len} ${f * (x + 4.6)} ${18 + len * 0.9} L${f * (x + 4.6)} 20 Z" fill="url(#gSkin)"/>
      <path d="M${f * (x - 3)} ${24 + len * 0.45} h${f * 6}" stroke="#140c08" stroke-width="1.2" opacity="0.6"/>`;
  });
  return `<g transform="translate(${hx} ${hy})">` + skin(
    `<path d="M${-20 * f} -22 Q${-26 * f} 6 ${-22 * f} 26 L${22 * f} 26 Q${26 * f} 4 ${20 * f} -22 Z" fill="url(#gSkin)"/>${fingers}
     <path d="M${22 * f} -2 Q${34 * f} 10 ${30 * f} 30 Q${26 * f} 36 ${22 * f} 28 Z" fill="url(#gSkin)"/>`) + `</g>`;
}

/** A long arm hanging from the shoulder. */
function arm(poly: P[], seed: number, light: { x: number; y: number; r: number }, hx: number, hy: number, flip: boolean, inner: string) {
  return svg(skinGrad('gSkin', flip ? 0.9 : 0.1, 0, flip ? 0.3 : 0.7, 1),
    // a soft shadow along the inner edge separates the arm from the body
    `<path d="${inner}" stroke="#060302" stroke-width="30" fill="none" opacity="0.6" filter="url(#soft)"/>` +
    hand(hx, hy, flip) +
    fur({ poly, seed, spacing: 7, len: [20, 40], width: [2.4, 4.4], light, splay: 0.05, shadeBelow: 470 }) +
    `<path d="${inner}" stroke="#080402" stroke-width="8" fill="none" opacity="0.45" filter="url(#soft2)"/>`);
}
/** His right arm (viewer's left); the renderer raises it to cheer and stomp. */
export function sqArmL() {
  return arm(ARM_L, 31, { x: 130, y: 230, r: 220 }, 112, 576, false, 'M156 236 Q148 380 144 548');
}
/** His left arm (viewer's right), on the firelit side; the renderer swings it up to wave. */
export function sqArmR() {
  return arm(ARM_R, 32, { x: 350, y: 230, r: 240 }, 350, 576, true, 'M306 236 Q314 380 318 548');
}
