/**
 * Ember Ridge scene art as code-generated SVG: palette, the carved-wood
 * reel frame, the burned-wood logo, the campfire, particles and the ridge scenes.
 * (The reel symbols are in symbols.ts and re-exported from here.)
 */

export const PAL = {
  ink: '#1a110a',
  forest: '#13221c', forestD: '#0b1712', forestL: '#2c4a38',
  night: '#141a33', nightL: '#25304f',
  amber: '#ffb347', ember: '#ff6a1a', glow: '#ffd27a', flame: '#ff8c2a',
  wood: '#7a4a28', woodD: '#4a2a14', woodL: '#a8703f', cream: '#f3e3c3',
};

/** Seeded random (deterministic art). */
function rand(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// The 13 reel symbols live in symbols.ts (realistic icons); the display font in fonts.ts.
export * from './symbols';
export { DISPLAY_FONT } from './fonts';
import { DISPLAY_FONT } from './fonts';

// ======================= wood =======================

/** Wood grain lines inside a rect (deterministic). */
function grain(x: number, y: number, w: number, h: number, seed: number, color = '#3a200e', horizontal = true) {
  const r = rand(seed);
  let out = '';
  const n = Math.max(3, Math.round((horizontal ? h : w) / 7));
  for (let i = 0; i < n; i++) {
    const p = (i + 0.3 + r() * 0.5) / n;
    if (horizontal) {
      const yy = y + p * h;
      let d = `M${x} ${yy.toFixed(1)}`;
      for (let k = 1; k <= 6; k++) d += ` Q${(x + (k - 0.5) * w / 6).toFixed(1)} ${(yy + (r() - 0.5) * 6).toFixed(1)} ${(x + k * w / 6).toFixed(1)} ${(yy + (r() - 0.5) * 3).toFixed(1)}`;
      out += `<path d="${d}" stroke="${color}" stroke-width="${(0.8 + r() * 1.6).toFixed(1)}" fill="none" opacity="${(0.25 + r() * 0.35).toFixed(2)}"/>`;
    } else {
      const xx = x + p * w;
      let d = `M${xx.toFixed(1)} ${y}`;
      for (let k = 1; k <= 6; k++) d += ` Q${(xx + (r() - 0.5) * 6).toFixed(1)} ${(y + (k - 0.5) * h / 6).toFixed(1)} ${(xx + (r() - 0.5) * 3).toFixed(1)} ${(y + k * h / 6).toFixed(1)}`;
      out += `<path d="${d}" stroke="${color}" stroke-width="${(0.8 + r() * 1.6).toFixed(1)}" fill="none" opacity="${(0.25 + r() * 0.35).toFixed(2)}"/>`;
    }
  }
  // a knot or two
  for (let i = 0; i < 2; i++) {
    const kx = x + 0.15 * w + r() * 0.7 * w, ky = y + 0.2 * h + r() * 0.6 * h;
    out += `<ellipse cx="${kx.toFixed(1)}" cy="${ky.toFixed(1)}" rx="${horizontal ? 9 : 4}" ry="${horizontal ? 4 : 9}" fill="none" stroke="${color}" stroke-width="2" opacity="0.45"/>`;
  }
  return out;
}

/**
 * Carved-wood reel frame: `w` x `h` is the full frame; the reel window is inset by `pad`.
 * Four planks with mitred corners, a carved groove, iron corner brackets, and a dark reel bed.
 */
export function frameSvg(w: number, h: number, pad = 36, cols = 5, night = false) {
  const iw = w - pad * 2, ih = h - pad * 2;
  const woodA = night ? '#5a3a22' : '#8a5530', woodB = night ? '#2e1a0c' : '#4a2a14';
  const plank = (pts: string, id: string, gx: number, gy: number, gw: number, gh: number, horiz: boolean, seed: number) =>
    `<clipPath id="${id}"><polygon points="${pts}"/></clipPath>
     <polygon points="${pts}" fill="url(#wg${horiz ? 'h' : 'v'})"/>
     <g clip-path="url(#${id})">${grain(gx, gy, gw, gh, seed, '#2a1606', horiz)}</g>
     <polygon points="${pts}" fill="none" stroke="#1d0f05" stroke-width="2.5"/>`;
  let cols_ = '';
  const cw = iw / cols;
  for (let c = 1; c < cols; c++) cols_ += `<rect x="${pad + c * cw - 2}" y="${pad}" width="4" height="${ih}" fill="#000" opacity="0.35"/><rect x="${pad + c * cw + 2}" y="${pad}" width="1.5" height="${ih}" fill="#ffb347" opacity="0.06"/>`;
  const bracket = (x: number, y: number, sx: number, sy: number) => `<g transform="translate(${x} ${y}) scale(${sx} ${sy})">
     <path d="M0 0 H52 V14 H14 V52 H0 Z" fill="#2b2622" stroke="#0d0b09" stroke-width="2"/>
     <path d="M2 2 H50" stroke="#6a625a" stroke-width="1.5" opacity="0.7"/>
     <circle cx="8" cy="8" r="3.5" fill="#8a8178"/><circle cx="38" cy="7" r="3" fill="#8a8178"/><circle cx="7" cy="38" r="3" fill="#8a8178"/></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="wgh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${woodA}"/><stop offset="0.5" stop-color="${night ? '#4a2e18' : '#74452a'}"/><stop offset="1" stop-color="${woodB}"/></linearGradient>
    <linearGradient id="wgv" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${woodA}"/><stop offset="0.5" stop-color="${night ? '#4a2e18' : '#74452a'}"/><stop offset="1" stop-color="${woodB}"/></linearGradient>
    <linearGradient id="bed" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${night ? '#0a1222' : '#0f1b17'}"/><stop offset="0.5" stop-color="${night ? '#101a30' : '#15261f'}"/><stop offset="1" stop-color="${night ? '#0a1222' : '#0c1713'}"/></linearGradient>
  </defs>
  <rect x="${pad - 4}" y="${pad - 4}" width="${iw + 8}" height="${ih + 8}" fill="url(#bed)" opacity="0.93"/>
  ${cols_}
  ${plank(`0,0 ${w},0 ${w - pad},${pad} ${pad},${pad}`, 'pt', 0, 0, w, pad, true, 1)}
  ${plank(`0,${h} ${w},${h} ${w - pad},${h - pad} ${pad},${h - pad}`, 'pb', 0, h - pad, w, pad, true, 2)}
  ${plank(`0,0 ${pad},${pad} ${pad},${h - pad} 0,${h}`, 'pl', 0, 0, pad, h, false, 3)}
  ${plank(`${w},0 ${w - pad},${pad} ${w - pad},${h - pad} ${w},${h}`, 'pr', w - pad, 0, pad, h, false, 4)}
  <rect x="9" y="9" width="${w - 18}" height="${h - 18}" rx="4" fill="none" stroke="#1d0f05" stroke-width="3" opacity="0.6"/>
  <rect x="11" y="11" width="${w - 22}" height="${h - 22}" rx="4" fill="none" stroke="#ffc98a" stroke-width="1.2" opacity="0.25"/>
  <rect x="${pad - 3}" y="${pad - 3}" width="${iw + 6}" height="${ih + 6}" fill="none" stroke="#0a0502" stroke-width="5"/>
  <rect x="${pad - 6}" y="${pad - 6}" width="${iw + 12}" height="${ih + 12}" fill="none" stroke="#c98a50" stroke-width="1.5" opacity="0.5"/>
  ${bracket(2, 2, 1, 1)}${bracket(w - 2, 2, -1, 1)}${bracket(2, h - 2, 1, -1)}${bracket(w - 2, h - 2, -1, -1)}
  </svg>`;
}

/** The "EMBER RIDGE" sign: a rough plank with the name burned in, still glowing. */
export function logoSvg() {
  const W = 860, H = 210;
  const plank = 'M18 52 Q14 30 40 26 L300 20 L560 24 L820 22 Q846 24 844 50 L848 150 Q850 182 818 186 L560 190 L300 186 L44 190 Q14 188 16 160 Z';
  const t = (attrs: string) => `<text x="${W / 2}" y="134" text-anchor="middle" font-family="${DISPLAY_FONT}" font-weight="700" font-size="116" letter-spacing="10" ${attrs}>EMBER RIDGE</text>`;
  const pine = (x: number) => `<path d="M${x} 72 L${x - 20} 108 L${x - 10} 108 L${x - 26} 136 L${x - 8} 136 L${x - 8} 148 L${x + 8} 148 L${x + 8} 136 L${x + 26} 136 L${x + 10} 108 L${x + 20} 108 Z" fill="#2a1406" stroke="#ff8c2a" stroke-width="1.5" stroke-opacity="0.55"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="pl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b98652"/><stop offset="0.5" stop-color="#9a6638"/><stop offset="1" stop-color="#6e4220"/></linearGradient>
    <radialGradient id="burn" cx="0.5" cy="0.5" r="0.62"><stop offset="0.6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#1a0a02" stop-opacity="0.75"/></radialGradient>
    <linearGradient id="hot" x1="0" y1="0" x2="0" y2="1"><stop offset="0.1" stop-color="#ffe9a0"/><stop offset="0.45" stop-color="#ffa53a"/><stop offset="0.85" stop-color="#e2470e"/></linearGradient>
    <filter id="soft" x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation="5"/></filter>
    <filter id="glow" x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <clipPath id="pc"><path d="${plank}"/></clipPath>
  </defs>
  <path d="${plank}" transform="translate(4 8)" fill="#000" opacity="0.45" filter="url(#soft)"/>
  <path d="${plank}" fill="url(#pl)"/>
  <g clip-path="url(#pc)">${grain(10, 18, 840, 176, 77, '#3a1f0c', true)}<rect x="0" y="0" width="${W}" height="${H}" fill="url(#burn)"/></g>
  <path d="${plank}" fill="none" stroke="#2a1406" stroke-width="5"/>
  <path d="M30 40 L830 36" stroke="#e0b07a" stroke-width="2" opacity="0.4"/>
  ${pine(70)}${pine(790)}
  <circle cx="44" cy="48" r="6" fill="#3a3430" stroke="#120c08" stroke-width="2"/><circle cx="816" cy="48" r="6" fill="#3a3430" stroke="#120c08" stroke-width="2"/>
  <circle cx="44" cy="166" r="6" fill="#3a3430" stroke="#120c08" stroke-width="2"/><circle cx="816" cy="166" r="6" fill="#3a3430" stroke="#120c08" stroke-width="2"/>
  ${t('fill="#1a0a02" stroke="#1a0a02" stroke-width="16" opacity="0.55" filter="url(#soft)"')}
  ${t('fill="#2a1004" stroke="#140602" stroke-width="7"')}
  ${t('fill="url(#hot)" filter="url(#glow)" transform="translate(0 -2)"')}
  </svg>`;
}

// ======================= campfire & particles =======================

/** Stone ring and crossed logs (the flames are animated sprites on top). */
export function campfireBaseSvg() {
  const r = rand(21);
  let stones = '';
  for (let i = 0; i < 11; i++) {
    const a = Math.PI + (i / 10) * Math.PI;
    const x = 160 + Math.cos(a) * 118, y = 150 + Math.sin(a) * 26 + 18;
    stones += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${18 + r() * 8}" ry="${12 + r() * 4}" fill="${i % 2 ? '#5e5a56' : '#706a64'}" stroke="#1a1816" stroke-width="3"/>`;
  }
  let front = '';
  for (let i = 0; i < 9; i++) {
    const a = (i / 8) * Math.PI;
    const x = 160 + Math.cos(a) * 124, y = 168 + Math.sin(a) * 30;
    front += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${20 + r() * 8}" ry="${13 + r() * 4}" fill="${i % 2 ? '#4e4a46' : '#625c56'}" stroke="#1a1816" stroke-width="3"/>
              <path d="M${(x - 12).toFixed(1)} ${(y - 6).toFixed(1)} q10 -6 20 -2" stroke="#ff9a4a" stroke-width="3" fill="none" opacity="0.55"/>`;
  }
  const log = (x1: number, y1: number, x2: number, y2: number) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#1a0e06" stroke-width="30" stroke-linecap="round"/>
     <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#6a4024" stroke-width="23" stroke-linecap="round"/>
     <line x1="${x1}" y1="${y1 - 5}" x2="${x2}" y2="${y2 - 5}" stroke="#94603a" stroke-width="5" stroke-linecap="round" opacity="0.7"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="220" viewBox="0 0 320 220">
  <defs><radialGradient id="coals" cx="0.5" cy="0.5"><stop offset="0" stop-color="#ffd070"/><stop offset="0.5" stop-color="#ff5a14"/><stop offset="1" stop-color="#5a1404" stop-opacity="0"/></radialGradient></defs>
  <ellipse cx="160" cy="176" rx="150" ry="34" fill="#000" opacity="0.4"/>
  ${stones}
  <ellipse cx="160" cy="160" rx="96" ry="24" fill="#1a0c06"/>
  <ellipse cx="160" cy="158" rx="82" ry="20" fill="url(#coals)"/>
  ${log(80, 170, 220, 120)}${log(240, 172, 100, 118)}${log(110, 160, 210, 160)}
  ${front}
  </svg>`;
}

/** A soft flame tongue (tinted and scaled per sprite). */
export function flameSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="140" viewBox="0 0 80 140">
  <defs><radialGradient id="f" cx="0.5" cy="0.78" r="0.75"><stop offset="0" stop-color="#fff6c8"/><stop offset="0.35" stop-color="#ffc14a"/><stop offset="0.7" stop-color="#ff6a1a" stop-opacity="0.85"/><stop offset="1" stop-color="#c22a06" stop-opacity="0"/></radialGradient></defs>
  <path d="M40 4 C50 34 74 58 72 92 C70 122 56 136 40 136 C24 136 10 122 8 92 C6 58 30 34 40 4 Z" fill="url(#f)"/>
  </svg>`;
}

export function glowSvg(color = '#ffffff') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
  <defs><radialGradient id="g"><stop offset="0" stop-color="${color}" stop-opacity="1"/><stop offset="0.35" stop-color="${color}" stop-opacity="0.45"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient></defs>
  <circle cx="100" cy="100" r="100" fill="url(#g)"/></svg>`;
}

/** Small hot spark: bright core, orange halo. */
export function emberSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
  <defs><radialGradient id="e"><stop offset="0" stop-color="#fff4c0"/><stop offset="0.3" stop-color="#ffb347"/><stop offset="0.6" stop-color="#ff6a1a" stop-opacity="0.6"/><stop offset="1" stop-color="#ff3a00" stop-opacity="0"/></radialGradient></defs>
  <circle cx="16" cy="16" r="16" fill="url(#e)"/></svg>`;
}

export function sparkleSvg(color = '#fff3c0') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
  <path d="M32 0 L37 27 L64 32 L37 37 L32 64 L27 37 L0 32 L27 27 Z" fill="${color}"/></svg>`;
}

// ======================= scenes =======================

/** String-light bulb positions in the 1920x1080 scene (shared with the renderer's twinkle layer). */
export const BULBS: { x: number; y: number }[] = (() => {
  const out: { x: number; y: number }[] = [];
  const strand = (x1: number, y1: number, x2: number, y2: number, sag: number, n: number) => {
    for (let i = 1; i < n; i++) {
      const t = i / n;
      out.push({ x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t + Math.sin(t * Math.PI) * sag });
    }
  };
  strand(150, 250, 470, 210, 70, 9);
  strand(1450, 210, 1770, 250, 70, 9);
  strand(470, 210, 1450, 210, 46, 26);
  return out;
})();
const STRANDS: [number, number, number, number, number][] = [[150, 250, 470, 210, 70], [1450, 210, 1770, 250, 70], [470, 210, 1450, 210, 46]];

function pine(x: number, base: number, hgt: number, w: number, fill: string, seed: number) {
  const r = rand(seed);
  const tiers = Math.max(4, Math.round(hgt / 70));
  let d = '';
  for (let i = 0; i < tiers; i++) {
    const t0 = i / tiers, t1 = (i + 1.6) / tiers;
    const yTop = base - hgt + t0 * hgt * 0.9;
    const yBot = Math.min(base - hgt * 0.06, base - hgt + t1 * hgt * 0.9);
    const half = w * (0.18 + 0.82 * ((i + 1) / tiers)) / 2;
    const jag = (k: number) => (r() - 0.5) * half * 0.18 * k;
    d += `M${x} ${yTop.toFixed(1)} L${(x - half * 0.55 + jag(1)).toFixed(1)} ${((yTop + yBot) / 2).toFixed(1)} L${(x - half * 0.4).toFixed(1)} ${((yTop + yBot) / 2 + 4).toFixed(1)} L${(x - half + jag(1)).toFixed(1)} ${yBot.toFixed(1)} L${(x + half + jag(1)).toFixed(1)} ${yBot.toFixed(1)} L${(x + half * 0.4).toFixed(1)} ${((yTop + yBot) / 2 + 4).toFixed(1)} L${(x + half * 0.55 + jag(1)).toFixed(1)} ${((yTop + yBot) / 2).toFixed(1)} Z `;
  }
  return `<path d="${d}" fill="${fill}"/><rect x="${x - w * 0.04}" y="${base - hgt * 0.08}" width="${w * 0.08}" height="${hgt * 0.08}" fill="${fill}"/>`;
}

function treeLine(y: number, x0: number, x1: number, minH: number, maxH: number, fill: string, seed: number, step = 26) {
  const r = rand(seed);
  let out = '';
  for (let x = x0; x < x1; x += step * (0.6 + r() * 0.8)) {
    const h = minH + r() * (maxH - minH);
    out += pine(x, y + r() * 8, h, h * 0.42, fill, seed + Math.round(x));
  }
  return out;
}

/**
 * The ridge campsite at dusk (night = the starry free-spins sky), painted realistically:
 * noise-generated clouds lit from below, craggy mountains fading into atmospheric haze, a lake
 * mirroring them with rippled water, needled pine silhouettes, a grassy ridge, glass string-light
 * bulbs, a soft vignette and film grain. Every element stays where the layout expects it.
 */
export function sceneSvg(night = false) {
  const W = 1920, H = 1080;
  const r = rand(night ? 99 : 7);
  // stars: many faint ones, a few bright ones with a glow
  let stars = '';
  const nStars = night ? 420 : 70;
  for (let i = 0; i < nStars; i++) {
    const y = r() * (night ? 580 : 330), x = r() * W, big = r() < (night ? 0.06 : 0.03);
    const op = ((night ? 0.35 : 0.12) + r() * 0.55 * (1 - y / 620)).toFixed(2);
    stars += big
      ? `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="5" fill="#fff6e0" opacity="${(Number(op) * 0.35).toFixed(2)}" filter="url(#sBlur)"/><circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="1.6" fill="#fffaf0" opacity="${op}"/>`
      : `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(0.4 + r() * (night ? 1.1 : 0.8)).toFixed(1)}" fill="#fff6e0" opacity="${op}"/>`;
  }
  const sky = night
    ? `<stop offset="0" stop-color="#02040b"/><stop offset="0.35" stop-color="#071230"/><stop offset="0.72" stop-color="#10284a"/><stop offset="1" stop-color="#1d4062"/>`
    : `<stop offset="0" stop-color="#10152e"/><stop offset="0.28" stop-color="#2a2850"/><stop offset="0.55" stop-color="#6a3c60"/><stop offset="0.78" stop-color="#d06a48"/><stop offset="0.92" stop-color="#f4aa5c"/>`;
  const lake = night
    ? `<stop offset="0" stop-color="#1d4062"/><stop offset="0.45" stop-color="#0c1c34"/><stop offset="1" stop-color="#040812"/>`
    : `<stop offset="0" stop-color="#e88c54"/><stop offset="0.22" stop-color="#8a4a5e"/><stop offset="0.65" stop-color="#2a2850"/><stop offset="1" stop-color="#10152e"/>`;
  let shimmer = '';
  for (let i = 0; i < 34; i++) {
    const y = 600 + r() * 160, x = 260 + r() * 1400, w = 20 + r() * 160;
    shimmer += `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${w.toFixed(0)}" height="${(1 + r() * 1.5).toFixed(1)}" rx="1" fill="${night ? '#cfe2ff' : '#ffd2a0'}" opacity="${(0.08 + r() * 0.22).toFixed(2)}"/>`;
  }
  let wires = '', bulbs = '';
  for (const [x1, y1, x2, y2, sag] of STRANDS) wires += `<path d="M${x1} ${y1} Q${(x1 + x2) / 2} ${(y1 + y2) / 2 + sag * 2} ${x2} ${y2}" stroke="#0e0906" stroke-width="2.2" fill="none"/>`;
  for (const b of BULBS) {
    bulbs += `<circle cx="${b.x.toFixed(1)}" cy="${(b.y + 7).toFixed(1)}" r="16" fill="#ffc870" opacity="0.28" filter="url(#sBlur)"/>
      <rect x="${(b.x - 2.6).toFixed(1)}" y="${(b.y - 1).toFixed(1)}" width="5.2" height="5" rx="1" fill="#3a3430"/>
      <ellipse cx="${b.x.toFixed(1)}" cy="${(b.y + 8).toFixed(1)}" rx="4.6" ry="6" fill="url(#bulb)"/>`;
  }
  const farD = 'M0 560 L120 470 L210 500 L330 400 L450 470 L560 430 L690 360 L800 450 L930 410 L1060 470 L1180 380 L1300 440 L1420 400 L1560 470 L1680 420 L1800 470 L1920 440 L1920 600 L0 600 Z';
  const midD = 'M0 590 L160 520 L300 560 L440 500 L600 560 L760 520 L900 570 L1060 520 L1220 570 L1380 510 L1540 560 L1700 520 L1920 560 L1920 610 L0 610 Z';
  const ridgeD = 'M0 640 Q180 620 340 690 Q520 770 760 800 Q960 820 1160 800 Q1400 770 1580 700 Q1760 630 1920 650 L1920 1080 L0 1080 Z';
  const far = night ? '#13233c' : '#4a4070';
  const mid = night ? '#0b1828' : '#2e2c52';
  const horizon = night ? '#1d4062' : '#e0805a';
  const shore = night ? '#07101c' : '#1a2034';
  const trees = night ? '#030807' : '#07100c';
  const ridgeL = night ? '#0a1814' : '#17291f';
  const ridgeD2 = night ? '#040a08' : '#0b1511';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">${sky}</linearGradient>
    <linearGradient id="lake" x1="0" y1="0" x2="0" y2="1">${lake}</linearGradient>
    <radialGradient id="sun" cx="0.5" cy="0.5"><stop offset="0" stop-color="${night ? '#6ea0d0' : '#ffc070'}" stop-opacity="${night ? 0.16 : 0.8}"/><stop offset="1" stop-color="${night ? '#6ea0d0' : '#ff8040'}" stop-opacity="0"/></radialGradient>
    <linearGradient id="haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0.35" stop-color="${horizon}" stop-opacity="0"/><stop offset="1" stop-color="${horizon}" stop-opacity="${night ? 0.45 : 0.6}"/></linearGradient>
    <linearGradient id="hazeMid" x1="0" y1="0" x2="0" y2="1"><stop offset="0.3" stop-color="${horizon}" stop-opacity="0"/><stop offset="1" stop-color="${horizon}" stop-opacity="${night ? 0.3 : 0.4}"/></linearGradient>
    <linearGradient id="rg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${ridgeL}"/><stop offset="0.5" stop-color="${ridgeD2}"/><stop offset="1" stop-color="#050807"/></linearGradient>
    <linearGradient id="cloudTint" x1="0" y1="0" x2="0" y2="1">${night
      ? '<stop offset="0" stop-color="#1a2a4a"/><stop offset="1" stop-color="#2a4a6e"/>'
      : '<stop offset="0" stop-color="#3a2c58"/><stop offset="0.6" stop-color="#9a5070"/><stop offset="1" stop-color="#ffa868"/>'}</linearGradient>
    <radialGradient id="fireLight" cx="0.5" cy="0.5"><stop offset="0" stop-color="#ff8a3a" stop-opacity="0.38"/><stop offset="1" stop-color="#ff8a3a" stop-opacity="0"/></radialGradient>
    <radialGradient id="bulb" cx="0.4" cy="0.35"><stop offset="0" stop-color="#fffbe8"/><stop offset="0.5" stop-color="#ffd27a"/><stop offset="1" stop-color="#c8781e"/></radialGradient>
    <radialGradient id="vig" cx="0.5" cy="0.48" r="0.75"><stop offset="0.6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.55"/></radialGradient>
    <filter id="sBlur" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="4"/></filter>
    <filter id="mwBlur" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="40"/></filter>
    <filter id="reflBlur" x="0" y="-5%" width="100%" height="110%"><feGaussianBlur stdDeviation="2 5"/></filter>
    <!-- clouds: stretched fractal noise turned into a soft mask -->
    <filter id="cloudNoise" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.0018 0.007" numOctaves="5" seed="${night ? 23 : 8}"/>
      <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  ${night ? '2.2 0 0 0 -1.15' : '2.6 0 0 0 -1.2'}"/>
    </filter>
    <mask id="cloudMask" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">
      <rect x="0" y="30" width="${W}" height="${night ? 380 : 470}" filter="url(#cloudNoise)"/>
    </mask>
    <!-- craggy ridgelines -->
    <filter id="crag" x="-2%" y="-10%" width="104%" height="120%">
      <feTurbulence type="fractalNoise" baseFrequency="0.012 0.02" numOctaves="4" seed="31" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="34" xChannelSelector="R" yChannelSelector="G" result="d"/>
      <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="3" seed="33" result="t"/>
      <feColorMatrix in="t" type="matrix" values="0.3 0.3 0.3 0 0.55  0.3 0.3 0.3 0 0.55  0.3 0.3 0.3 0 0.55  0 0 0 0 1" result="tg"/>
      <feComposite in="d" in2="tg" operator="arithmetic" k1="1" k2="0" k3="0" k4="0"/>
    </filter>
    <!-- needled pine edges -->
    <filter id="needles" x="-5%" y="-3%" width="110%" height="106%">
      <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="3" seed="41" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="9" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <!-- grass on the ridge -->
    <filter id="grass" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.25 0.04" numOctaves="3" seed="51" result="n"/>
      <feColorMatrix in="n" type="matrix" values="0.3 0.3 0.3 0 0.6  0.3 0.3 0.3 0 0.62  0.3 0.3 0.3 0 0.58  0 0 0 0 1" result="g"/>
      <feComposite in="SourceGraphic" in2="g" operator="arithmetic" k1="1" k2="0" k3="0" k4="0"/>
    </filter>
    <!-- water: long horizontal streaks -->
    <filter id="water" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.0025 0.14" numOctaves="3" seed="61"/>
      <feColorMatrix type="matrix" values="0 0 0 0 ${night ? '0.8 0 0 0 0 0.88 0 0 0 0 1' : '1 0 0 0 0 0.85 0 0 0 0 0.65'}  2.4 0 0 0 -1.45"/>
    </filter>
    <filter id="grain" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="71"/>
      <feColorMatrix type="matrix" values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.06"/>
    </filter>
    <clipPath id="lakeClip"><rect x="0" y="588" width="${W}" height="260"/></clipPath>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#sky)"/>
  ${stars}
  ${night ? `<path d="M-100 440 Q500 170 1100 120 T2100 -40" stroke="#c8d8ff" stroke-width="260" fill="none" opacity="0.035" filter="url(#mwBlur)"/>
  <path d="M-100 440 Q500 170 1100 120 T2100 -40" stroke="#e8eeff" stroke-width="90" fill="none" opacity="0.045" filter="url(#mwBlur)"/>` : ''}'}
  <rect x="0" y="0" width="${W}" height="${H}" fill="url(#cloudTint)" mask="url(#cloudMask)" opacity="${night ? 0.35 : 0.85}"/>
  <ellipse cx="1250" cy="560" rx="640" ry="270" fill="url(#sun)"/>
  <g filter="url(#crag)"><path d="${farD}" fill="${far}"/><path d="${farD}" fill="url(#haze)"/></g>
  <g filter="url(#crag)"><path d="${midD}" fill="${mid}"/><path d="${midD}" fill="url(#hazeMid)"/></g>
  <rect x="0" y="588" width="${W}" height="260" fill="url(#lake)"/>
  <g clip-path="url(#lakeClip)" opacity="${night ? 0.35 : 0.42}" filter="url(#reflBlur)">
    <g transform="translate(0 1188) scale(1 -1)"><path d="${farD}" fill="${far}"/><path d="${midD}" fill="${mid}"/></g>
  </g>
  <rect x="0" y="588" width="${W}" height="260" filter="url(#water)" opacity="0.5"/>
  ${shimmer}
  ${night ? '' : '<ellipse cx="1250" cy="640" rx="280" ry="42" fill="#ffb070" opacity="0.22" filter="url(#sBlur)"/>'}
  <g filter="url(#needles)">${treeLine(596, -20, W + 20, 24, 46, shore, 3, 18)}</g>
  <g filter="url(#grass)"><path d="${ridgeD}" fill="url(#rg)"/></g>
  <ellipse cx="1600" cy="790" rx="460" ry="210" fill="url(#fireLight)"/>
  <path d="M296 706 L362 624 L428 706 Z" fill="${night ? '#1a120c' : '#3a2416'}"/>
  <path d="M362 624 L428 706 L400 706 Z" fill="#000" opacity="0.3"/>
  <path d="M362 654 L350 706 L374 706 Z" fill="#ffb060" opacity="${night ? 0.5 : 0.35}"/>
  <g filter="url(#needles)">
    ${treeLine(700, 1500, 1920, 120, 220, trees, 41, 46)}
    ${treeLine(720, -40, 300, 120, 240, trees, 43, 46)}
    ${pine(70, 1100, 1000, 300, trees, 5)}${pine(230, 1100, 820, 240, trees, 6)}
    ${pine(1850, 1100, 1000, 300, trees, 8)}${pine(1690, 1100, 800, 230, trees, 9)}
  </g>
  ${wires}${bulbs}
  <rect width="${W}" height="${H}" fill="url(#vig)"/>
  <rect width="${W}" height="${H}" filter="url(#grain)"/>
  </svg>`;
}

/** Portrait only: a foreground stretch of the ridge for the campfire to sit on (the wide scene is cropped there). */
export function portraitGroundSvg() {
  const W = 1080, H = 1200;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs><linearGradient id="gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16271f"/><stop offset="0.35" stop-color="#0e1a16"/><stop offset="1" stop-color="#070d0b"/></linearGradient></defs>
  <path d="M0 150 Q260 70 520 96 Q800 124 1080 60 L1080 ${H} L0 ${H} Z" fill="url(#gr)"/>
  <path d="M0 150 Q260 70 520 96 Q800 124 1080 60" stroke="#4a3a3a" stroke-width="3" fill="none" opacity="0.6"/>
  <path d="M470 196 L548 98 L626 196 Z" fill="#3a2416" stroke="#0a0604" stroke-width="3"/>
  <path d="M548 98 L626 196 L592 196 Z" fill="#000" opacity="0.3"/>
  <path d="M548 132 L534 196 L562 196 Z" fill="#ffb060" opacity="0.35"/>
  ${pine(70, 760, 820, 260, '#08120e', 51)}
  ${pine(1010, 720, 760, 250, '#08120e', 53)}
  </svg>`;
}

/** A northern-lights ribbon: a soft band with a wavy top, bright at the base and fading upward (tinted per sprite). */
export function auroraSvg(seed = 1) {
  const r = rand(seed);
  const W = 900, H = 360;
  let top = `M0 ${H}`;
  for (let i = 0; i <= 12; i++) top += ` L${(i / 12) * W} ${(60 + r() * 120).toFixed(0)}`;
  top += ` L${W} ${H} Z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="a" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffffff" stop-opacity="0"/><stop offset="0.2" stop-color="#ffffff" stop-opacity="0.9"/><stop offset="0.55" stop-color="#ffffff" stop-opacity="0.35"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient>
    <linearGradient id="e" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000"/><stop offset="0.15" stop-color="#fff"/><stop offset="0.85" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>
    <mask id="m"><rect width="${W}" height="${H}" fill="url(#e)"/></mask>
    <filter id="b" x="-5%" y="-10%" width="110%" height="120%"><feGaussianBlur stdDeviation="14"/></filter>
  </defs>
  <g mask="url(#m)" filter="url(#b)"><path d="${top}" fill="url(#a)"/></g>
  ${Array.from({ length: 26 }, (_, i) => `<rect x="${(i / 26) * W + r() * 20}" y="${80 + r() * 80}" width="${3 + r() * 5}" height="${150 + r() * 120}" fill="#fff" opacity="${(0.08 + r() * 0.12).toFixed(2)}" filter="url(#b)"/>`).join('')}
  </svg>`;
}

/** Shooting star: a bright head with a long fading tail pointing left. */
export function streakSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="40" viewBox="0 0 420 40">
  <defs>
    <linearGradient id="t" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#bfe6ff" stop-opacity="0"/><stop offset="0.7" stop-color="#e8f6ff" stop-opacity="0.6"/><stop offset="1" stop-color="#ffffff" stop-opacity="1"/></linearGradient>
    <radialGradient id="h"><stop offset="0" stop-color="#ffffff"/><stop offset="0.4" stop-color="#fff6c0"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>
  </defs>
  <path d="M0 20 L392 14 L392 26 Z" fill="url(#t)"/>
  <circle cx="394" cy="20" r="20" fill="url(#h)"/>
  </svg>`;
}
