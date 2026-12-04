/**
 * The campfire, painted to match the reel icons: a ring of firelit river stones, three barked
 * logs charred and glowing where they meet, and a bed of live coals and ash. The flames are
 * separate animated sprites (flameSvg, tinted and stacked by scene/background.ts).
 *
 * The same pieces draw the app icon (iconSvg): the campfire under a night sky over the ridge,
 * in a brass bezel like the HUD's.
 */

function rand(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
const f1 = (v: number) => v.toFixed(1);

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
/** A specular bevel lit from `azimuth` (degrees; 270 = from above). */
const bevel = (id: string, blur: number, surface: number, k: number, azimuth: number, color: string) =>
  `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
    <feGaussianBlur in="SourceAlpha" stdDeviation="${blur}" result="b"/>
    <feSpecularLighting in="b" surfaceScale="${surface}" specularConstant="0.8" specularExponent="16" lighting-color="${color}" result="s"><feDistantLight azimuth="${azimuth}" elevation="38"/></feSpecularLighting>
    <feComposite in="s" in2="SourceAlpha" operator="in" result="sp"/>
    <feComposite in="SourceGraphic" in2="sp" operator="arithmetic" k2="1" k3="${k}"/>
  </filter>`;

/** Shared defs for the fire pieces (prefix keeps ids unique when several drawings share a document). */
function fireDefs(p: string) {
  return `
  ${texF(p + 'rockTex', '0.09', 4, 31, 0.38)}
  ${texF(p + 'barkTex', '0.025 0.4', 3, 8, 0.6)}
  ${texF(p + 'ashTex', '0.25', 3, 14, 0.4)}
  ${bevel(p + 'rockLit', 3, 5, 0.55, 270, '#ffb070')}
  ${bevel(p + 'logLit', 2.5, 4, 0.45, 270, '#ffc890')}
  <filter id="${p}blur2" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2"/></filter>
  <filter id="${p}blur6" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="6"/></filter>
  <filter id="${p}blur14" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>
  <radialGradient id="${p}rockBack" cx="0.5" cy="0.85" r="0.9"><stop offset="0" stop-color="#c28058"/><stop offset="0.45" stop-color="#6e625a"/><stop offset="1" stop-color="#2a2622"/></radialGradient>
  <radialGradient id="${p}rockFront" cx="0.5" cy="0.05" r="0.95"><stop offset="0" stop-color="#b8805c"/><stop offset="0.35" stop-color="#6a625c"/><stop offset="1" stop-color="#1e1b18"/></radialGradient>
  <linearGradient id="${p}bark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a5a34"/><stop offset="0.45" stop-color="#4e301a"/><stop offset="1" stop-color="#1c0f07"/></linearGradient>
  <linearGradient id="${p}char" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="0.55" stop-color="#120a06" stop-opacity="0.15"/><stop offset="0.8" stop-color="#120a06" stop-opacity="0.9"/><stop offset="1" stop-color="#0a0604"/></linearGradient>
  <radialGradient id="${p}endGrain" cx="0.45" cy="0.4" r="0.6"><stop offset="0" stop-color="#e0b47c"/><stop offset="0.7" stop-color="#b08050"/><stop offset="1" stop-color="#5a3a1e"/></radialGradient>
  <radialGradient id="${p}coal" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff0a0"/><stop offset="0.35" stop-color="#ff9a2a"/><stop offset="0.75" stop-color="#d23a08"/><stop offset="1" stop-color="#5a1404"/></radialGradient>
  <radialGradient id="${p}bed" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ff7a1a" stop-opacity="0.9"/><stop offset="0.5" stop-color="#9a2a08" stop-opacity="0.7"/><stop offset="1" stop-color="#2a1610" stop-opacity="0"/></radialGradient>`;
}

/** An irregular, rounded stone around (cx, cy). */
function stone(r: () => number, cx: number, cy: number, rx: number, ry: number) {
  const n = 9, pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, k = 0.82 + r() * 0.22;
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  let d = `M${f1((pts[n - 1][0] + pts[0][0]) / 2)} ${f1((pts[n - 1][1] + pts[0][1]) / 2)}`;
  for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; d += ` Q${f1(p[0])} ${f1(p[1])} ${f1((p[0] + q[0]) / 2)} ${f1((p[1] + q[1]) / 2)}`; }
  return d + ' Z';
}

/**
 * The fire pit in a 320-wide box: the coal bed is centred on (160, 158) and the ring of stones
 * on (160, 168), as the flames' anchor in scene/background.ts expects.
 */
function firePit(p: string) {
  const r = rand(21);
  const ring = (front: boolean) => {
    let out = '';
    const n = front ? 9 : 11;
    for (let i = 0; i < n; i++) {
      const a = front ? (i / (n - 1)) * Math.PI : Math.PI + (i / (n - 1)) * Math.PI;
      const x = 160 + Math.cos(a) * (front ? 124 : 118), y = (front ? 170 : 166) + Math.sin(a) * (front ? 30 : 26);
      const rx = (front ? 21 : 18) + r() * 8, ry = (front ? 14 : 12) + r() * 4;
      const d = stone(r, x, y, rx, ry);
      out += `<path d="${d}" transform="translate(0 4)" fill="#000" opacity="0.45" filter="url(#${p}blur2)"/>
        <g filter="url(#${p}rockLit)"><g filter="url(#${p}rockTex)"><path d="${d}" fill="url(#${p}${front ? 'rockFront' : 'rockBack'})"/></g></g>`;
    }
    return out;
  };
  // coals: glowing lumps in the ash, brightest in the middle
  let coals = '';
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r());
    const x = 160 + Math.cos(a) * d * 74, y = 160 + Math.sin(a) * d * 17;
    const s = 5 + r() * 7 * (1.2 - d);
    coals += `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(s)}" ry="${f1(s * 0.6)}" fill="url(#${p}coal)" opacity="${(0.55 + (1 - d) * 0.45).toFixed(2)}"/>`;
  }
  /** A log from (x1, y1) (outer, cut end) to (x2, y2) (the charred end in the fire). */
  const log = (x1: number, y1: number, x2: number, y2: number, w: number) => {
    const L = Math.hypot(x2 - x1, y2 - y1), ang = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
    let cracks = '';
    // glowing cracks in the char: short jagged runs along the grain, more of them nearer the fire
    for (let k = 0; k < 9; k++) {
      const cx = L * (0.6 + r() * 0.36), cy = (r() - 0.5) * w * 0.7;
      cracks += `<path d="M${f1(cx)} ${f1(cy)} l${f1(4 + r() * 6)} ${f1((r() - 0.5) * 3)} l${f1(3 + r() * 5)} ${f1((r() - 0.5) * 3)}" stroke="${r() < 0.5 ? '#ff7a1a' : '#ffb040'}" stroke-width="${f1(1 + r())}" stroke-linecap="round" fill="none"/>`;
    }
    // bark ridges along the log
    let ridges = '';
    for (let k = 0; k < 4; k++) {
      const y = -w * 0.35 + k * w * 0.22 + (r() - 0.5) * 2;
      ridges += `<path d="M${f1(w * 0.3)} ${f1(y)} Q${f1(L * 0.3)} ${f1(y + (r() - 0.5) * 3)} ${f1(L * 0.62)} ${f1(y + (r() - 0.5) * 2)}" stroke="#140a04" stroke-width="1.3" fill="none" opacity="0.5"/>`;
    }
    const body = `M0 ${-w / 2} L${f1(L)} ${-w / 2} Q${f1(L + w * 0.35)} 0 ${f1(L)} ${w / 2} L0 ${w / 2} Z`;
    return `<g transform="translate(${x1} ${y1}) rotate(${f1(ang)})">
      <path d="${body}" transform="translate(0 5)" fill="#000" opacity="0.5" filter="url(#${p}blur2)"/>
      <g filter="url(#${p}logLit)"><g filter="url(#${p}barkTex)"><path d="${body}" fill="url(#${p}bark)"/>${ridges}</g>
        <path d="${body}" fill="url(#${p}char)"/></g>
      <g filter="url(#${p}blur2)">${cracks}</g>${cracks}
      <ellipse cx="${f1(L * 0.97)}" cy="0" rx="${f1(w * 0.3)}" ry="${f1(w * 0.42)}" fill="#ff7a1a" opacity="0.55" filter="url(#${p}blur2)"/>
      <g filter="url(#${p}rockTex)"><ellipse cx="0" cy="0" rx="${f1(w * 0.26)}" ry="${f1(w / 2)}" fill="url(#${p}endGrain)"/></g>
      <ellipse cx="0" cy="0" rx="${f1(w * 0.16)}" ry="${f1(w * 0.3)}" fill="none" stroke="#7a5030" stroke-width="1.2" opacity="0.7"/>
      <ellipse cx="0" cy="0" rx="${f1(w * 0.07)}" ry="${f1(w * 0.13)}" fill="none" stroke="#7a5030" stroke-width="1" opacity="0.7"/>
    </g>`;
  };
  return `
  <ellipse cx="160" cy="178" rx="156" ry="38" fill="#000" opacity="0.45" filter="url(#${p}blur6)"/>
  ${ring(false)}
  <g filter="url(#${p}ashTex)"><ellipse cx="160" cy="160" rx="98" ry="25" fill="#2a2420"/><ellipse cx="160" cy="158" rx="84" ry="20" fill="url(#${p}bed)"/></g>
  ${coals}
  ${log(72, 172, 196, 128, 24)}${log(248, 174, 124, 126, 24)}${log(104, 150, 200, 158, 20)}
  <ellipse cx="160" cy="150" rx="64" ry="18" fill="#ff8a2a" opacity="0.35" filter="url(#${p}blur6)"/>
  ${ring(true)}`;
}

/** Stone ring, logs and coals (the flames are animated sprites on top). */
export function campfireBaseSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="220" viewBox="0 0 320 220"><defs>${fireDefs('c')}</defs>${firePit('c')}</svg>`;
}

/** A flame with licking side tongues and wispy edges (tinted and scaled per sprite). */
export function flameSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="140" viewBox="0 0 80 140">
  <defs>
    <radialGradient id="f" cx="0.5" cy="0.8" r="0.78"><stop offset="0" stop-color="#fff8d8"/><stop offset="0.3" stop-color="#ffcf5a"/><stop offset="0.62" stop-color="#ff7a1e" stop-opacity="0.85"/><stop offset="1" stop-color="#c22a06" stop-opacity="0"/></radialGradient>
    <filter id="wisp" x="-20%" y="-10%" width="140%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.05 0.03" numOctaves="2" seed="3" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="9" xChannelSelector="R" yChannelSelector="G" result="d"/><feGaussianBlur in="d" stdDeviation="1.2"/></filter>
  </defs>
  <g filter="url(#wisp)">
    <path d="M40 6 C47 30 66 50 68 82 C70 116 56 134 40 134 C24 134 10 116 12 82 C14 50 33 30 40 6 Z" fill="url(#f)"/>
    <path d="M22 40 C28 58 36 70 30 96 C26 112 16 106 16 92 C16 74 24 60 22 40 Z" fill="url(#f)" opacity="0.7"/>
    <path d="M58 30 C56 52 48 66 54 90 C58 104 66 98 66 84 C66 66 60 52 58 30 Z" fill="url(#f)" opacity="0.6"/>
  </g>
  </svg>`;
}

// ======================= the camp tent =======================

/**
 * The canvas A-frame tent pitched by the trees, as an SVG fragment for the scenes: centred on
 * cx with its base at baseY, `w` wide. Seen three-quarter on: the front panels with the door
 * flaps tied back, a lantern glowing inside, the side panel running back into shadow, the ridge
 * pole, guy lines and pegs. `p` keeps its ids unique within the document.
 */
export function campTentSvg(cx: number, baseY: number, w: number, night: boolean, p: string) {
  const k = w / 160;
  const canvasHi = night ? '#6a5a44' : '#b89a68', canvasLo = night ? '#2a2218' : '#5a4428';
  const side = night ? '#1e1812' : '#4a3820';
  return `<g transform="translate(${cx} ${baseY}) scale(${f1(k)})">
  <defs>
    ${texF(p + 'weave', '0.9 0.25', 2, 19, 0.22)}
    ${texF(p + 'cloth', '0.04', 3, 23, 0.3)}
    <linearGradient id="${p}front" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${canvasHi}"/><stop offset="1" stop-color="${canvasLo}"/></linearGradient>
    <linearGradient id="${p}side" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${side}"/><stop offset="1" stop-color="#0e0a06"/></linearGradient>
    <radialGradient id="${p}lamp" cx="0.5" cy="0.75" r="0.7"><stop offset="0" stop-color="#ffe0a0"/><stop offset="0.35" stop-color="#ffa040"/><stop offset="0.8" stop-color="#7a3010"/><stop offset="1" stop-color="#2a1206"/></radialGradient>
    <radialGradient id="${p}spill" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffb060" stop-opacity="${night ? 0.55 : 0.35}"/><stop offset="1" stop-color="#ffb060" stop-opacity="0"/></radialGradient>
    <filter id="${p}tb" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5"/></filter>
  </defs>
  <ellipse cx="22" cy="4" rx="128" ry="14" fill="#000" opacity="0.5" filter="url(#${p}tb)"/>
  <ellipse cx="0" cy="8" rx="70" ry="14" fill="url(#${p}spill)"/>
  <path d="M-130 6 L-3 -100 M128 4 L34 -106 M-96 6 L-50 -48 M104 4 L70 -48" stroke="${night ? '#5a5040' : '#cfc0a0'}" stroke-width="1.2" opacity="0.55"/>
  <path d="M-133 3 l6 6 M125 1 l6 6 M-99 3 l6 6 M101 1 l6 6" stroke="#2a1a0c" stroke-width="3" stroke-linecap="round"/>
  <g filter="url(#${p}cloth)"><g filter="url(#${p}weave)">
    <path d="M0 -100 L36 -108 L118 -6 L80 0 Z" fill="url(#${p}side)"/>
    <path d="M-80 0 L0 -100 L80 0 Z" fill="url(#${p}front)"/>
  </g></g>
  <path d="M0 -94 Q-10 -50 -26 0 L26 0 Q10 -50 0 -94 Z" fill="url(#${p}lamp)"/>
  <circle cx="2" cy="-30" r="5" fill="#fff4c8"/><circle cx="2" cy="-30" r="14" fill="#ffd27a" opacity="0.35" filter="url(#${p}tb)"/>
  <g filter="url(#${p}weave)">
    <path d="M0 -94 Q-14 -52 -26 0 L-46 0 Q-30 -40 -18 -58 Q-8 -76 0 -94 Z" fill="${canvasHi}" opacity="0.92"/>
    <path d="M0 -94 Q14 -52 26 0 L44 0 Q30 -42 18 -58 Q8 -76 0 -94 Z" fill="${canvasLo}" opacity="0.95"/>
  </g>
  <path d="M-30 -40 Q-36 -36 -40 -30 M30 -40 Q36 -36 40 -30" stroke="#3a2410" stroke-width="2" fill="none"/>
  <path d="M-40 -50 L-58 -20 M40 -50 L58 -20 M-20 -76 L-34 -52" stroke="#000" stroke-width="1.4" opacity="0.18"/>
  <path d="M0 -100 L-80 0" stroke="#fff2d0" stroke-width="1.6" opacity="${night ? 0.15 : 0.35}"/>
  <path d="M0 -100 L36 -108" stroke="#2a1a0c" stroke-width="3" stroke-linecap="round"/>
  <path d="M-1 -100 V-110" stroke="#3a2410" stroke-width="3" stroke-linecap="round"/>
  </g>`;
}

// ======================= app icon =======================

/** A static, painted flame for the icon: layered tongues from deep red to a white-hot core. */
function paintedFlame(cx0: number, base: number, s: number) {
  const tongue = (w: number, h: number, lean: number, dx = 0) => {
    const cx = cx0 + dx;
    return `M${f1(cx)} ${f1(base - h)} C${f1(cx + w * 0.35 + lean)} ${f1(base - h * 0.7)} ${f1(cx + w)} ${f1(base - h * 0.45)} ${f1(cx + w * 0.9)} ${f1(base - h * 0.18)} C${f1(cx + w * 0.8)} ${f1(base + 6 * s)} ${f1(cx - w * 0.8)} ${f1(base + 6 * s)} ${f1(cx - w * 0.9)} ${f1(base - h * 0.18)} C${f1(cx - w)} ${f1(base - h * 0.45)} ${f1(cx - w * 0.35 + lean)} ${f1(base - h * 0.7)} ${f1(cx)} ${f1(base - h)} Z`;
  };
  const side = (dx: number, w: number, h: number, lean: number) => tongue(w, h, lean, dx);
  return `<g filter="url(#iWisp)">
    <path d="${side(-46 * s, 30 * s, 120 * s, -14 * s)}" fill="url(#iFlameOuter)" opacity="0.85"/>
    <path d="${side(48 * s, 28 * s, 104 * s, 12 * s)}" fill="url(#iFlameOuter)" opacity="0.8"/>
    <path d="${tongue(66 * s, 232 * s, 10 * s)}" fill="url(#iFlameOuter)"/>
    <path d="${tongue(48 * s, 176 * s, -8 * s)}" fill="url(#iFlameMid)"/>
    <path d="${side(-20 * s, 22 * s, 120 * s, -6 * s)}" fill="url(#iFlameMid)" opacity="0.8"/>
    <path d="${tongue(28 * s, 110 * s, 4 * s)}" fill="url(#iFlameCore)"/>
  </g>`;
}

/** The app icon (512x512): the campfire under the night sky over the ridge, in a brass bezel. */
export function iconSvg() {
  const r = rand(77);
  let stars = '';
  for (let i = 0; i < 40; i++) {
    const x = 70 + r() * 372, y = 60 + r() * 170;
    if (Math.hypot(x - 256, y - 256) > 200) continue;
    stars += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(0.8 + r() * 1.6)}" fill="#fff6e0" opacity="${(0.4 + r() * 0.6).toFixed(2)}"/>`;
  }
  let pines = '';
  for (let i = 0; i < 16; i++) {
    const x = 40 + i * 29 + (r() - 0.5) * 14, h = 60 + r() * 60 + (Math.abs(x - 256) > 120 ? 40 : 0), y = 318 + r() * 10;
    pines += `<path d="M${f1(x)} ${f1(y - h)} L${f1(x + h * 0.2)} ${f1(y - h * 0.55)} L${f1(x + h * 0.12)} ${f1(y - h * 0.55)} L${f1(x + h * 0.28)} ${f1(y)} L${f1(x - h * 0.28)} ${f1(y)} L${f1(x - h * 0.12)} ${f1(y - h * 0.55)} L${f1(x - h * 0.2)} ${f1(y - h * 0.55)} Z" fill="#0a1612"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    ${fireDefs('i')}
    ${texF('iGrain', '0.6', 2, 5, 0.12)}
    ${bevel('iBrassLit', 4, 6, 0.7, 225, '#fff2c8')}
    <linearGradient id="iBrass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset="0.25" stop-color="#d9a441"/><stop offset="0.55" stop-color="#6e4a10"/><stop offset="0.8" stop-color="#c8923a"/><stop offset="1" stop-color="#5a3a0c"/></linearGradient>
    <linearGradient id="iSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c1430"/><stop offset="0.5" stop-color="#2a2348"/><stop offset="0.72" stop-color="#5a2e3a"/><stop offset="1" stop-color="#14201c"/></linearGradient>
    <linearGradient id="iRidge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3a5a"/><stop offset="1" stop-color="#1a1c2a"/></linearGradient>
    <radialGradient id="iGlow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ff9a3a" stop-opacity="0.75"/><stop offset="0.5" stop-color="#ff5a14" stop-opacity="0.25"/><stop offset="1" stop-color="#ff5a14" stop-opacity="0"/></radialGradient>
    <radialGradient id="iGround" cx="0.5" cy="0.2" r="0.7"><stop offset="0" stop-color="#5a3a22"/><stop offset="0.6" stop-color="#1e1a14"/><stop offset="1" stop-color="#0c0e0c"/></radialGradient>
    <radialGradient id="iFlameOuter" cx="0.5" cy="0.85" r="0.85"><stop offset="0" stop-color="#ffb040"/><stop offset="0.55" stop-color="#ff5a14"/><stop offset="1" stop-color="#a81e04" stop-opacity="0.6"/></radialGradient>
    <radialGradient id="iFlameMid" cx="0.5" cy="0.85" r="0.8"><stop offset="0" stop-color="#fff0a0"/><stop offset="0.5" stop-color="#ffb43a"/><stop offset="1" stop-color="#ff7a1a" stop-opacity="0.7"/></radialGradient>
    <radialGradient id="iFlameCore" cx="0.5" cy="0.8" r="0.8"><stop offset="0" stop-color="#ffffff"/><stop offset="0.6" stop-color="#fff4c8"/><stop offset="1" stop-color="#ffd870" stop-opacity="0.8"/></radialGradient>
    <radialGradient id="iVignette" cx="0.5" cy="0.45" r="0.55"><stop offset="0.7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.55"/></radialGradient>
    <radialGradient id="iEmber"><stop offset="0" stop-color="#fff4c0"/><stop offset="0.35" stop-color="#ffb347"/><stop offset="1" stop-color="#ff3a00" stop-opacity="0"/></radialGradient>
    <filter id="iWisp" x="-20%" y="-10%" width="140%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.03 0.02" numOctaves="2" seed="6" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="16" xChannelSelector="R" yChannelSelector="G"/></filter>
    <filter id="iDrop" x="-10%" y="-10%" width="120%" height="125%"><feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#000" flood-opacity="0.6"/></filter>
    <clipPath id="iFace"><circle cx="256" cy="256" r="214"/></clipPath>
  </defs>
  <g filter="url(#iDrop)"><g filter="url(#iBrassLit)"><circle cx="256" cy="256" r="246" fill="url(#iBrass)"/></g></g>
  <circle cx="256" cy="256" r="216" fill="#1a1008"/>
  <g clip-path="url(#iFace)">
    <g filter="url(#iGrain)">
      <rect x="0" y="0" width="512" height="512" fill="url(#iSky)"/>
      ${stars}
      <circle cx="368" cy="128" r="26" fill="#f4ecd4"/><circle cx="378" cy="122" r="26" fill="#2a2348" opacity="0.15"/>
      <circle cx="368" cy="128" r="46" fill="#f4ecd4" opacity="0.08"/>
      <path d="M30 300 L120 216 L168 250 L240 176 L300 236 L352 196 L430 270 L490 240 L490 330 L30 330 Z" fill="url(#iRidge)"/>
      <path d="M240 176 L262 196 L250 198 L236 214 L226 192 Z M120 216 L134 228 L118 232 Z" fill="#c8c4d8" opacity="0.55"/>
      ${pines}
      <ellipse cx="256" cy="420" rx="300" ry="110" fill="url(#iGround)"/>
    </g>
    <ellipse cx="256" cy="300" rx="190" ry="170" fill="url(#iGlow)"/>
    <g transform="translate(64 196) scale(1.2)">${firePit('i')}</g>
    ${paintedFlame(256, 374, 0.8)}
    <circle cx="190" cy="168" r="9" fill="url(#iEmber)"/><circle cx="318" cy="140" r="7" fill="url(#iEmber)"/><circle cx="226" cy="112" r="6" fill="url(#iEmber)"/><circle cx="300" cy="200" r="8" fill="url(#iEmber)"/><circle cx="276" cy="90" r="5" fill="url(#iEmber)"/>
    <circle cx="256" cy="256" r="216" fill="url(#iVignette)"/>
  </g>
  <circle cx="256" cy="256" r="216" fill="none" stroke="#1a1008" stroke-width="4"/>
  <circle cx="256" cy="256" r="244" fill="none" stroke="#3a2406" stroke-width="2" opacity="0.6"/>
  </svg>`;
}
