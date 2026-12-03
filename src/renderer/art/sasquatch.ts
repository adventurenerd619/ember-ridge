/**
 * The Sasquatch mascot, painted in a realistic style and drawn as rig parts that all share one
 * 460x780 canvas, so the renderer can stack them and rotate each around its own pivot
 * (see scene/mascot.ts). He stands tall at the edge of the trees: long shaggy hair, a peaked
 * crown sunk into heavy shoulders, long arms, a dark leathery face.
 *
 * The realism comes from SVG filters: fractal noise pulls every outline into shaggy strands
 * and lays streaks of long hair over the fur, while gradients and rim lights (warm firelight
 * from the reels' side, cool dusk on the other) give the body volume.
 */

export const SQ_W = 460, SQ_H = 780;
/** Pivots (canvas coordinates) the renderer rotates parts around. */
export const SQ_PIVOT = {
  neck: { x: 232, y: 188 },
  shoulderL: { x: 124, y: 214 },
  shoulderR: { x: 338, y: 214 },
  hips: { x: 230, y: 760 },
};

const SKIN = '#3a2a22', SKIN_L = '#5a4434';

const svg = (defs: string, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${SQ_W}" height="${SQ_H}" viewBox="0 0 ${SQ_W} ${SQ_H}"><defs>${FILTERS}${defs}</defs>${body}</svg>`;

/**
 * Shared filters.
 * - shag: the outline breaks into hanging strands, then fine dark and light streaks of hair are laid
 *   over the shape (vertical noise: high frequency across, low frequency down).
 * - soft / soft2: blurs for shadows and light.
 */
const FILTERS = `
  <filter id="shag" x="-12%" y="-8%" width="124%" height="120%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="0.022 0.085" numOctaves="4" seed="4" result="edge"/>
    <feDisplacementMap in="SourceGraphic" in2="edge" scale="18" xChannelSelector="R" yChannelSelector="G" result="rough"/>
    <feGaussianBlur in="rough" stdDeviation="0.7" result="shaggy"/>
    <feTurbulence type="fractalNoise" baseFrequency="0.45 0.03" numOctaves="3" seed="9" result="strands"/>
    <feColorMatrix in="strands" type="matrix" values="0 0 0 0 0.05  0 0 0 0 0.03  0 0 0 0 0.02  0 0 0 -1.7 1.05" result="dark"/>
    <feComposite in="dark" in2="shaggy" operator="in" result="darkIn"/>
    <feTurbulence type="fractalNoise" baseFrequency="0.8 0.05" numOctaves="1" seed="17" result="hi"/>
    <feColorMatrix in="hi" type="matrix" values="0 0 0 0 0.85  0 0 0 0 0.6  0 0 0 0 0.4  0 0 0 2.2 -1.55" result="light"/>
    <feComposite in="light" in2="shaggy" operator="in" result="lightIn"/>
    <feMerge><feMergeNode in="shaggy"/><feMergeNode in="darkIn"/><feMergeNode in="lightIn"/></feMerge>
  </filter>
  <filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter>
  <filter id="soft2" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3"/></filter>
  <linearGradient id="rimWarm" x1="0" y1="0" x2="1" y2="0"><stop offset="0.6" stop-color="#ff9a4a" stop-opacity="0"/><stop offset="1" stop-color="#ffa050" stop-opacity="0.55"/></linearGradient>
  <linearGradient id="rimCool" x1="1" y1="0" x2="0" y2="0"><stop offset="0.65" stop-color="#7d8cc4" stop-opacity="0"/><stop offset="1" stop-color="#8a9ad0" stop-opacity="0.35"/></linearGradient>`;

/** A furred part: the shape filled with a lit gradient, run through the shag filter, plus rim lights. */
function furred(d: string, grad: string, extra = '') {
  return `<g filter="url(#shag)">
      <path d="${d}" fill="url(#${grad})"/>
      ${extra}
      <path d="${d}" fill="url(#rimWarm)"/>
      <path d="${d}" fill="url(#rimCool)"/>
    </g>`;
}
const furGrad = (id: string, cx = 0.62, cy = 0.3, light = '#6c3f24', mid = '#432616', dark = '#190d07') =>
  `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="0.85"><stop offset="0" stop-color="${light}"/><stop offset="0.45" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/></radialGradient>`;

/** A soft contact shadow on the ground (the rig's lowest layer). */
export function sqLog() {
  return svg('', `<ellipse cx="230" cy="762" rx="170" ry="18" fill="#000" opacity="0.45" filter="url(#soft)"/>`);
}

/** Legs, feet and torso. */
export function sqBody() {
  const torso = 'M92 238 Q116 170 194 150 Q232 140 270 150 Q348 170 372 238 Q388 314 352 386 Q334 440 324 488 L142 488 Q130 440 112 386 Q76 314 92 238 Z';
  const legL = 'M142 476 Q118 560 136 622 Q148 690 150 738 L218 742 Q222 690 228 620 Q246 548 232 476 Z';
  const legR = 'M232 476 Q218 548 236 620 Q242 690 246 742 L314 738 Q316 690 328 622 Q346 560 322 476 Z';
  return svg(
    furGrad('gTorso', 0.66, 0.3) + furGrad('gLegL', 0.7, 0.2, '#50301c', '#33200f', '#160c06') + furGrad('gLegR', 0.5, 0.2, '#603a22', '#3e2414', '#180d07') +
    `<radialGradient id="gChest" cx="0.6" cy="0.35" r="0.7"><stop offset="0" stop-color="#5a3c2a"/><stop offset="1" stop-color="#2c1a10" stop-opacity="0"/></radialGradient>
     <linearGradient id="gFoot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a281e"/><stop offset="1" stop-color="#1e140e"/></linearGradient>`,
    // feet: big, dark and leathery, half hidden in hair
    `<ellipse cx="186" cy="748" rx="58" ry="17" fill="url(#gFoot)"/><ellipse cx="290" cy="748" rx="58" ry="17" fill="url(#gFoot)"/>
     <path d="M136 750 q8 -8 18 -2 M156 752 q8 -8 18 -2 M300 752 q8 -8 18 -2 M322 750 q8 -8 18 -2" stroke="#5a4434" stroke-width="3" fill="none" opacity="0.6"/>` +
    furred(legL, 'gLegL') + furred(legR, 'gLegR') +
    // the shadow between the legs and under the belly
    `<path d="M220 480 L244 480 L240 640 Z" fill="#0c0604" opacity="0.55" filter="url(#soft)"/>` +
    furred(torso, 'gTorso',
      // pectoral mass and the shadowed belly give the torso its shape
      `<ellipse cx="236" cy="262" rx="86" ry="58" fill="url(#gChest)"/>
       <path d="M150 370 Q232 420 314 370 Q300 440 232 452 Q164 440 150 370 Z" fill="#120804" opacity="0.35"/>`) +
    // arms cast soft shadows on the flanks
    `<path d="M124 230 Q110 330 132 440" stroke="#0c0604" stroke-width="26" fill="none" opacity="0.45" filter="url(#soft)"/>
     <path d="M338 230 Q352 330 330 440" stroke="#0c0604" stroke-width="22" fill="none" opacity="0.35" filter="url(#soft)"/>`,
  );
}

/** Head (eyes and mouth are separate layers): peaked crown, hair, a dark leathery face, brow and nose. */
export function sqHead() {
  const skull = 'M172 172 Q162 96 204 62 Q232 38 262 62 Q302 96 292 172 Q286 214 232 222 Q178 214 172 172 Z';
  const face = 'M196 112 Q198 98 214 96 L250 96 Q266 98 268 112 Q276 158 262 186 Q250 204 232 206 Q214 204 202 186 Q188 158 196 112 Z';
  return svg(
    furGrad('gHead', 0.66, 0.28, '#74462a', '#4a2a18', '#1c0f08') +
    `<radialGradient id="gFace" cx="0.58" cy="0.42" r="0.62"><stop offset="0" stop-color="${SKIN_L}"/><stop offset="0.7" stop-color="#2a1c15"/><stop offset="1" stop-color="#3a2416"/></radialGradient>`,
    furred(skull, 'gHead') +
    // the face: a long, leathery mask set deep in the hair
    `<path d="${face}" fill="#1a0f0a" opacity="0.8" filter="url(#soft2)"/><path d="${face}" fill="url(#gFace)"/>` +
    // hair spilling over the cheeks
    `<g filter="url(#shag)"><path d="M178 120 Q190 150 200 196 L188 200 Q176 160 174 124 Z" fill="#4a2c18"/><path d="M286 120 Q274 150 264 196 L276 200 Q288 160 290 124 Z" fill="#5a361e"/></g>` +
    // heavy brow ridge throwing the eyes into shadow
    `<path d="M192 108 Q212 92 232 104 Q252 92 272 108 Q268 120 252 118 Q232 112 212 118 Q196 120 192 108 Z" fill="#26160c"/>
     <path d="M196 120 Q232 132 268 120 L266 134 Q232 144 198 134 Z" fill="#0e0806" opacity="0.65" filter="url(#soft2)"/>` +
    // broad, flat nose
    `<path d="M220 140 Q232 132 244 140 Q252 156 242 160 Q232 164 222 160 Q212 156 220 140 Z" fill="#2a1c15"/>
     <path d="M224 140 Q232 136 240 140" stroke="#6a5444" stroke-width="2" fill="none" opacity="0.7"/>
     <ellipse cx="225" cy="155" rx="4.5" ry="3" fill="#0a0604"/><ellipse cx="239" cy="155" rx="4.5" ry="3" fill="#0a0604"/>
     <path d="M232 164 V172" stroke="#1a100b" stroke-width="2" opacity="0.7"/>` +
    // warm light on the cheek facing the fire
    `<ellipse cx="258" cy="160" rx="12" ry="18" fill="#ff9a4a" opacity="0.12" filter="url(#soft2)"/>`,
  );
}

export type SqEyes = 'open' | 'closed' | 'happy' | 'wide';
/** Deep-set amber eyes catching the firelight. */
export function sqEyes(kind: SqEyes) {
  let b = '';
  for (const x of [215, 249]) {
    if (kind === 'open' || kind === 'wide') {
      const ry = kind === 'wide' ? 6 : 4.5;
      b += `<ellipse cx="${x}" cy="126" rx="8" ry="${ry}" fill="#1a0e08"/>
            <ellipse cx="${x + 1}" cy="126" rx="4.4" ry="${ry - 0.8}" fill="#c27a2a"/>
            <circle cx="${x + 1}" cy="126" r="2.2" fill="#0a0503"/>
            <circle cx="${x + 2.5}" cy="124.6" r="1.1" fill="#ffe2a8"/>`;
    } else if (kind === 'closed') {
      b += `<path d="M${x - 8} 126 Q${x} 129 ${x + 8} 126" stroke="#0e0806" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
    } else {
      // a contented squint
      b += `<path d="M${x - 8} 127 Q${x} 121 ${x + 8} 127" stroke="#0e0806" stroke-width="2.6" fill="none" stroke-linecap="round"/>
            <ellipse cx="${x + 1}" cy="126" rx="3" ry="1.6" fill="#c27a2a" opacity="0.7"/>`;
    }
  }
  return svg('', b);
}

export type SqMouth = 'smile' | 'open' | 'o';
export function sqMouth(kind: SqMouth) {
  let b = '';
  if (kind === 'smile') b = `<path d="M216 182 Q232 188 248 182" stroke="#0e0806" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M220 186 Q232 190 244 186" stroke="#5a4434" stroke-width="1.5" fill="none" opacity="0.6"/>`;
  else if (kind === 'o') b = `<ellipse cx="232" cy="186" rx="6" ry="7" fill="#140806"/><ellipse cx="232" cy="186" rx="6" ry="7" fill="none" stroke="#3a2a22" stroke-width="1.5"/>`;
  else b = `<path d="M212 178 Q232 174 252 178 Q250 202 232 204 Q214 202 212 178 Z" fill="#1e0806"/>
    <path d="M216 179 L220 186 L224 180 M240 180 L244 186 L248 179" fill="#d8ccb4" stroke="#1e0806" stroke-width="1"/>
    <path d="M220 199 L224 193 L228 199 M236 199 L240 193 L244 199" fill="#c8bca4" stroke="#1e0806" stroke-width="1"/>
    <ellipse cx="232" cy="196" rx="7" ry="3" fill="#6a2a22" opacity="0.8"/>`;
  return svg('', b);
}

/** A long arm hanging from the shoulder, with a dark leathery hand. */
function arm(d: string, grad: string, hx: number, hy: number, flip: boolean, inner: string) {
  const f = flip ? -1 : 1;
  // a soft shadow along the inner edge separates the arm from the body
  return `<path d="${inner}" stroke="#080402" stroke-width="30" fill="none" opacity="0.7" filter="url(#soft)"/>` + furred(d, grad) +
    `<path d="${inner}" stroke="#0a0503" stroke-width="10" fill="none" opacity="0.55" filter="url(#soft2)"/>` +
    `<g transform="translate(${hx} ${hy})">
       <path d="M${-16 * f} -18 Q${-26 * f} 10 ${-18 * f} 34 Q${-6 * f} 52 ${8 * f} 44 Q${22 * f} 30 ${18 * f} 4 Q${14 * f} -20 ${-16 * f} -18 Z" fill="${SKIN}"/>
       <path d="M${-14 * f} 30 Q${-12 * f} 46 ${-6 * f} 50 M${-2 * f} 34 Q0 50 ${6 * f} 52 M${10 * f} 30 Q${14 * f} 44 ${18 * f} 42" stroke="#140c08" stroke-width="2" fill="none" opacity="0.7"/>
       <path d="M${8 * f} -14 Q${18 * f} 0 ${16 * f} 16" stroke="${SKIN_L}" stroke-width="3" fill="none" opacity="0.6"/>
     </g>`;
}
/** His right arm (viewer's left). */
export function sqArmL() {
  return svg(furGrad('gArmL', 0.75, 0.2, '#52321e', '#341e10', '#140b06'),
    arm('M96 196 Q66 292 76 392 Q82 470 90 548 L138 556 Q142 470 140 392 Q144 296 156 222 Z', 'gArmL', 114, 574, false, 'M150 236 Q142 380 140 552'));
}
/** His left arm (viewer's right), on the firelit side; the renderer swings it up to wave. */
export function sqArmR() {
  return svg(furGrad('gArmR', 0.4, 0.2, '#74462a', '#4a2a18', '#1a0e07'),
    arm('M308 222 Q320 296 322 392 Q320 470 324 556 L372 548 Q380 470 386 392 Q396 292 366 196 Z', 'gArmR', 348, 574, true, 'M312 236 Q322 380 324 552'));
}
