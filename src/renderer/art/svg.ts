/**
 * All Ember Ridge art as code-generated SVG: palette, the 13 symbols, the carved-wood
 * reel frame, the burned-wood logo, the campfire, particles and the ridge scenes.
 * Symbols are drawn on a 200x200 canvas; a warm rim light from the right ties them to the fire.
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

const O = PAL.ink;
/**
 * Painted finish for every symbol, for a more realistic look than flat cartoon fills:
 * thinner, soft dark-brown outlines instead of heavy black ones, a fine paint grain,
 * so the symbols read as painted objects rather than flat stickers.
 */
const PAINT = `
  <filter id="paint" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="5" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 0 1" result="ng"/>
    <feComponentTransfer in="ng" result="grain"><feFuncR type="linear" slope="0.3" intercept="0.78"/><feFuncG type="linear" slope="0.3" intercept="0.78"/><feFuncB type="linear" slope="0.3" intercept="0.78"/></feComponentTransfer>
    <feBlend in="SourceGraphic" in2="grain" mode="multiply" result="grained"/>
    <feComposite in="grained" in2="SourceGraphic" operator="in"/>
  </filter>`;
/** Softer, thinner outlines (heavy black outlines are what read as "cartoon"). */
const soften = (s: string) => s
  .replace(/stroke="#1a110a"/g, 'stroke="#2b1a0e" stroke-opacity="0.85"')
  .replace(/stroke-width="(\d+(?:\.\d+)?)"/g, (_, w) => `stroke-width="${Math.max(1.2, Number(w) * 0.55).toFixed(1)}"`);
const sym = (defs: string, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><defs>${defs}${PAINT}</defs>
    <g filter="url(#paint)">${soften(body)}</g>
  </svg>`;
const g = (body: string, sw = 5) => `<g stroke="${O}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round">${body}</g>`;
/** soft glow plate behind a symbol */
const halo = (id: string, color: string, op = 0.55, r = 92) =>
  [`<radialGradient id="${id}"><stop offset="0" stop-color="${color}" stop-opacity="${op}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`,
    `<circle cx="100" cy="100" r="${r}" fill="url(#${id})"/>`];
/** warm campfire rim light on the right edge of a shape */
const rim = (d: string, w = 6, op = 0.65) => `<path d="${d}" fill="none" stroke="${PAL.amber}" stroke-width="${w}" stroke-linecap="round" opacity="${op}"/>`;
export const DISPLAY_FONT = "'Bahnschrift Condensed', Bahnschrift, 'DIN Condensed', 'Arial Narrow', sans-serif";
/** banner ribbon with a word (WILD, BONUS) */
const ribbon = (word: string, fill: string, y = 158) => `
  <path d="M22 ${y} L40 ${y - 14} L160 ${y - 14} L178 ${y} L160 ${y + 14} L40 ${y + 14} Z" fill="${fill}" stroke="${O}" stroke-width="4" stroke-linejoin="round"/>
  <text x="100" y="${y + 9}" text-anchor="middle" font-family="${DISPLAY_FONT}" font-weight="700" font-size="28" letter-spacing="4" fill="#ffe9b0" stroke="${O}" stroke-width="1.5">${word}</text>`;

// ======================= high symbols =======================

export function bearSymbol() {
  return sym(
    `<radialGradient id="fur" cx="0.45" cy="0.4" r="0.7"><stop offset="0" stop-color="#4b3b33"/><stop offset="1" stop-color="#1c1512"/></radialGradient>
     <radialGradient id="muz" cx="0.5" cy="0.35"><stop offset="0" stop-color="#d9ad7c"/><stop offset="1" stop-color="#a8774a"/></radialGradient>`,
    g(`
      <circle cx="54" cy="56" r="27" fill="#2b211c"/><circle cx="146" cy="56" r="27" fill="#2b211c"/>
      <circle cx="54" cy="58" r="13" fill="#7a5236" stroke="none"/><circle cx="146" cy="58" r="13" fill="#7a5236" stroke="none"/>
      <path d="M100 40 C150 40 176 74 174 112 C172 152 140 176 100 176 C60 176 28 152 26 112 C24 74 50 40 100 40 Z" fill="url(#fur)"/>
      <ellipse cx="100" cy="134" rx="38" ry="30" fill="url(#muz)"/>
      <path d="M85 117 Q100 108 115 117 Q109 132 100 133 Q91 132 85 117 Z" fill="#120c09"/>
      <path d="M100 133 V142 M100 142 Q91 150 83 145 M100 142 Q109 150 117 145" fill="none" stroke-width="4"/>
      <circle cx="72" cy="98" r="8" fill="#120c09" stroke="none"/><circle cx="128" cy="98" r="8" fill="#120c09" stroke="none"/>
      <path d="M60 84 Q72 78 84 84 M116 84 Q128 78 140 84" fill="none" stroke-width="4"/>`) +
    `<circle cx="75" cy="95" r="2.8" fill="#fff"/><circle cx="131" cy="95" r="2.8" fill="#fff"/>
     <path d="M92 114 Q98 111 104 113" stroke="#6b5a50" stroke-width="3" fill="none" stroke-linecap="round"/>` +
    rim('M150 52 C170 72 174 104 166 136', 6) + rim('M160 40 C170 46 174 56 172 64', 4),
  );
}

export function tentSymbol() {
  return sym(
    `<linearGradient id="tg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f59a45"/><stop offset="1" stop-color="#b8501c"/></linearGradient>
     <linearGradient id="tin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1b0"/><stop offset="1" stop-color="#ff9b3a"/></linearGradient>`,
    `<ellipse cx="100" cy="170" rx="88" ry="10" fill="#000" opacity="0.35"/>
     <path d="M36 150 L10 176 M164 150 L190 176" stroke="#e2d2ae" stroke-width="2.5"/>` +
    g(`
      <path d="M18 168 L100 36 L182 168 Z" fill="url(#tg)"/>
      <path d="M100 36 L182 168 L146 168 Z" fill="#8f3c14" opacity="0.55" stroke="none"/>
      <path d="M100 74 L70 168 L130 168 Z" fill="url(#tin)"/>
      <path d="M100 74 L70 168 L86 168 Z" fill="#d36a2c"/><path d="M100 74 L130 168 L114 168 Z" fill="#c25a22"/>
      <path d="M100 36 V20" fill="none"/>
      <path d="M100 20 L128 27 L100 34 Z" fill="#3f8f5a" stroke-width="3.5"/>`) +
    `<path d="M100 36 L18 168" stroke="#ffc98a" stroke-width="3" opacity="0.6"/>
     <path d="M54 110 L64 120 M44 128 L56 138" stroke="#7a3412" stroke-width="2" opacity="0.5"/>` +
    rim('M106 44 L176 158', 5, 0.55),
  );
}

export function canoeSymbol() {
  return sym(
    `<linearGradient id="hull" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9503a"/><stop offset="1" stop-color="#7d2416"/></linearGradient>
     <linearGradient id="pad" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e2b06a"/><stop offset="1" stop-color="#9a6630"/></linearGradient>`,
    `<path d="M24 168 Q50 160 76 168 T128 168 T180 168" stroke="#7fc4d8" stroke-width="4" fill="none" opacity="0.7"/>
     <path d="M40 182 Q66 174 92 182 T144 182" stroke="#5ea7c0" stroke-width="3" fill="none" opacity="0.5"/>` +
    g(`
      <path d="M150 24 L60 160" fill="none" stroke-width="10"/>
      <path d="M150 24 L60 160" fill="none" stroke="url(#pad)" stroke-width="5"/>
      <path d="M54 150 Q42 172 52 184 Q68 186 74 164 Z" fill="url(#pad)"/>
    `, 4) +
    `<g transform="rotate(-14 100 112)">` +
    g(`
      <path d="M8 90 Q16 112 34 118 Q100 146 166 118 Q184 112 192 90 Q150 106 100 106 Q50 106 8 90 Z" fill="url(#hull)"/>
      <path d="M8 90 Q50 106 100 106 Q150 106 192 90" fill="none" stroke="#f0cf8a" stroke-width="7"/>
      <path d="M8 90 Q50 106 100 106 Q150 106 192 90" fill="none" stroke-width="2.5"/>
      <path d="M70 106 L74 128 M100 107 V134 M130 106 L126 128" fill="none" stroke="#5a1a0e" stroke-width="3"/>
    `, 4.5) + rim('M150 116 Q176 108 186 96', 5, 0.6) + `</g>`,
  );
}

export function bootsSymbol() {
  const boot = (fill: string) => `
    <path d="M52 34 L104 34 L108 96 Q124 108 160 114 Q182 118 182 140 L182 150 L44 150 L44 118 Q38 74 52 34 Z" fill="${fill}"/>
    <path d="M48 26 Q78 18 108 26 L106 40 Q78 34 50 40 Z" fill="#b5352a"/>
    <path d="M44 150 L182 150 L184 166 L42 166 Z" fill="#2a1d14"/>
    <path d="M56 166 V158 M76 166 V158 M96 166 V158 M116 166 V158 M136 166 V158 M156 166 V158 M172 166 V158" stroke-width="3"/>
    <path d="M132 112 Q164 118 172 134 L182 136" fill="none" stroke-width="3.5"/>
    <path d="M86 42 L110 50 M110 42 L86 50 M88 58 L112 66 M112 58 L88 66 M90 74 L112 82 M112 74 L90 82" fill="none" stroke="#f3e3c3" stroke-width="3"/>`;
  return sym(
    `<linearGradient id="lea" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a5703f"/><stop offset="1" stop-color="#5b3a20"/></linearGradient>
     <linearGradient id="lea2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a5230"/><stop offset="1" stop-color="#3d2614"/></linearGradient>`,
    `<ellipse cx="108" cy="172" rx="82" ry="9" fill="#000" opacity="0.35"/>
     <g transform="translate(-24 -8) scale(0.98)">${g(boot('url(#lea2)'), 4.5)}</g>
     <g transform="translate(8 6) scale(0.94)">${g(boot('url(#lea)'), 4.5)}</g>` +
    rim('M122 112 Q160 116 176 130', 5, 0.6),
  );
}

// ======================= low symbols =======================

export function mugSymbol() {
  const r = rand(4);
  let specks = '';
  for (let i = 0; i < 16; i++) specks += `<circle cx="${58 + r() * 74}" cy="${80 + r() * 78}" r="${1.2 + r() * 2.2}" fill="#e9f1f7" opacity="0.8"/>`;
  return sym(
    `<linearGradient id="enm" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1f4f7a"/><stop offset="0.45" stop-color="#3f7fb4"/><stop offset="1" stop-color="#173a5c"/></linearGradient>`,
    `<path d="M80 58 Q70 44 82 32 Q92 20 84 8 M102 58 Q92 42 104 30 Q114 18 106 6 M124 58 Q116 46 126 34" stroke="#f3eee3" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.55"/>
     <ellipse cx="96" cy="172" rx="62" ry="8" fill="#000" opacity="0.35"/>` +
    g(`
      <path d="M138 86 Q176 86 174 118 Q172 148 136 146" fill="none" stroke-width="16"/>
      <path d="M138 86 Q176 86 174 118 Q172 148 136 146" fill="none" stroke="#1f4f7a" stroke-width="7"/>
      <path d="M52 68 L140 68 L136 158 Q136 168 124 168 L68 168 Q56 168 56 158 Z" fill="url(#enm)"/>
      <ellipse cx="96" cy="68" rx="44" ry="10" fill="#0d2238"/>
      <path d="M56 158 Q56 168 68 168 L124 168 Q136 168 136 158" fill="none" stroke="#0d2238" stroke-width="7"/>`) +
    specks +
    `<path d="M66 80 L64 150" stroke="#9fd0f5" stroke-width="6" stroke-linecap="round" opacity="0.4"/>` +
    rim('M134 78 L130 156', 5, 0.6),
  );
}

export function flashlightSymbol() {
  return sym(
    `<linearGradient id="beam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff3b0" stop-opacity="0.9"/><stop offset="1" stop-color="#fff3b0" stop-opacity="0"/></linearGradient>
     <linearGradient id="body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4f8a5c"/><stop offset="1" stop-color="#1f4a2c"/></linearGradient>
     <linearGradient id="head" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9e6dc"/><stop offset="1" stop-color="#8e8a7e"/></linearGradient>`,
    `<g transform="rotate(-32 100 100)">
      <path d="M148 84 L200 40 L200 172 L148 128 Z" fill="url(#beam)"/>` +
    g(`
      <rect x="20" y="88" width="98" height="36" rx="10" fill="url(#body)"/>
      <path d="M36 88 V124 M48 88 V124 M60 88 V124" fill="none" stroke="#173a22" stroke-width="3"/>
      <rect x="78" y="80" width="16" height="10" rx="3" fill="#ff8c2a" stroke-width="3.5"/>
      <path d="M116 86 L150 72 L150 140 L116 126 Z" fill="url(#head)"/>
      <ellipse cx="150" cy="106" rx="8" ry="34" fill="#fff6c8"/>`, 4.5) +
    rim('M24 122 L114 122', 4, 0.5) + `</g>`,
  );
}

export function compassSymbol() {
  let ticks = '';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, r1 = 50, r2 = i % 4 === 0 ? 40 : 45;
    ticks += `<line x1="${100 + Math.sin(a) * r1}" y1="${108 - Math.cos(a) * r1}" x2="${100 + Math.sin(a) * r2}" y2="${108 - Math.cos(a) * r2}" stroke="#5a4020" stroke-width="${i % 4 === 0 ? 3 : 1.6}"/>`;
  }
  const L = (t: string, x: number, y: number) => `<text x="${x}" y="${y}" text-anchor="middle" font-family="${DISPLAY_FONT}" font-weight="700" font-size="17" fill="#5a4020">${t}</text>`;
  return sym(
    `<radialGradient id="brass" cx="0.4" cy="0.35"><stop offset="0" stop-color="#f5d27a"/><stop offset="0.6" stop-color="#c8963c"/><stop offset="1" stop-color="#7a5418"/></radialGradient>
     <radialGradient id="face" cx="0.45" cy="0.4"><stop offset="0" stop-color="#fbf3dc"/><stop offset="1" stop-color="#e0cfa3"/></radialGradient>`,
    g(`<circle cx="100" cy="26" r="11" fill="none" stroke-width="5"/><circle cx="100" cy="26" r="11" fill="none" stroke="#c8963c" stroke-width="2.5"/>
       <circle cx="100" cy="108" r="72" fill="url(#brass)"/>
       <circle cx="100" cy="108" r="58" fill="url(#face)" stroke-width="4"/>`) +
    ticks + L('N', 100, 82) + L('S', 100, 146) + L('E', 134, 114) + L('W', 66, 114) +
    g(`<path d="M100 66 L110 108 L100 112 L90 108 Z" fill="#d23a2a" stroke-width="3"/>
       <path d="M100 150 L110 108 L100 104 L90 108 Z" fill="#f4efe3" stroke-width="3"/>
       <circle cx="100" cy="108" r="6" fill="#c8963c" stroke-width="3"/>`) +
    `<path d="M62 72 Q80 56 104 56" stroke="#fff" stroke-width="4" fill="none" opacity="0.5" stroke-linecap="round"/>` +
    rim('M156 74 Q176 108 158 146', 6, 0.6),
  );
}

export function acornSymbol() {
  let hatch = '';
  for (let i = 0; i < 9; i++) hatch += `<path d="M${50 + i * 12} 72 L${42 + i * 12} 102" stroke="#4a2e14" stroke-width="2.5" opacity="0.6"/><path d="M${42 + i * 12} 72 L${52 + i * 12} 102" stroke="#4a2e14" stroke-width="2.5" opacity="0.6"/>`;
  return sym(
    `<linearGradient id="nut" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e0a35a"/><stop offset="1" stop-color="#7a451c"/></linearGradient>
     <linearGradient id="cap" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a6a3a"/><stop offset="1" stop-color="#5a3a1c"/></linearGradient>
     <clipPath id="capc"><path d="M40 100 Q38 64 100 60 Q162 64 160 100 Z"/></clipPath>`,
    `<ellipse cx="100" cy="182" rx="44" ry="7" fill="#000" opacity="0.35"/>` +
    g(`<path d="M58 96 Q56 150 100 178 Q144 150 142 96 Z" fill="url(#nut)"/>
       <path d="M100 62 Q104 40 118 30" fill="none" stroke-width="8"/>
       <path d="M100 62 Q104 40 118 30" fill="none" stroke="#7a4a20" stroke-width="3.5"/>
       <path d="M40 100 Q38 64 100 60 Q162 64 160 100 Z" fill="url(#cap)"/>`) +
    `<g clip-path="url(#capc)">${hatch}</g>
     <path d="M72 112 Q70 146 94 164" stroke="#fff2d0" stroke-width="6" fill="none" opacity="0.45" stroke-linecap="round"/>` +
    rim('M140 106 Q140 144 108 170', 6, 0.6),
  );
}

export function pineconeSymbol() {
  let scales = '';
  const rows = 8;
  for (let i = 0; i < rows; i++) {
    const y = 58 + i * 15;
    const half = Math.sin(((i + 0.8) / (rows + 0.6)) * Math.PI) * 46;
    const n = Math.max(2, Math.round(half / 13));
    for (let k = 0; k < n * 2; k++) {
      const x = 100 - half + (k + 0.5) * ((half * 2) / (n * 2)) + (i % 2 ? 5 : -5);
      scales += `<path d="M${x - 11} ${y} Q${x} ${y + 20} ${x + 11} ${y} Q${x} ${y + 6} ${x - 11} ${y} Z" fill="#9a6232" stroke="${O}" stroke-width="2.5" stroke-linejoin="round"/>`;
    }
  }
  return sym(
    `<radialGradient id="pc" cx="0.4" cy="0.35"><stop offset="0" stop-color="#8a5a30"/><stop offset="1" stop-color="#3e2410"/></radialGradient>`,
    `<path d="M70 44 L36 20 M76 40 L52 12 M126 42 L160 18 M122 38 L146 10 M100 38 L100 8" stroke="#2f6b3e" stroke-width="5" stroke-linecap="round"/>
     <path d="M70 44 L36 20 M76 40 L52 12 M126 42 L160 18 M122 38 L146 10 M100 38 L100 8" stroke="#5fae6c" stroke-width="2" stroke-linecap="round"/>
     <ellipse cx="100" cy="186" rx="40" ry="6" fill="#000" opacity="0.35"/>` +
    g(`<path d="M100 40 C146 50 152 112 128 158 C116 178 84 178 72 158 C48 112 54 50 100 40 Z" fill="url(#pc)"/>`) +
    scales +
    rim('M136 70 C150 104 144 140 124 164', 6, 0.6),
  );
}

// ======================= specials =======================

export function wildSymbol() {
  const [hd, hc] = halo('wh', PAL.amber, 0.6, 96);
  return sym(
    `${hd}<linearGradient id="felt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c9a46a"/><stop offset="1" stop-color="#7d5c30"/></linearGradient>
     <linearGradient id="brim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b48e55"/><stop offset="1" stop-color="#6e4f26"/></linearGradient>`,
    hc +
    g(`<ellipse cx="100" cy="112" rx="92" ry="26" fill="url(#brim)"/>
       <path d="M52 112 Q50 70 66 48 L84 30 Q100 22 116 30 L134 48 Q150 70 148 112 Z" fill="url(#felt)"/>
       <path d="M100 26 L100 58 M84 32 L92 60 M116 32 L108 60" fill="none" stroke="#5a3e1a" stroke-width="3.5"/>
       <path d="M52 96 Q100 106 148 96 L148 112 Q100 122 52 112 Z" fill="#4a3018"/>`) +
    `<path d="M88 100 L100 84 L112 100 Z" fill="#e8c25a" stroke="${O}" stroke-width="2.5"/>
     <path d="M62 54 Q70 40 86 32" stroke="#f3dca8" stroke-width="5" fill="none" opacity="0.5" stroke-linecap="round"/>` +
    rim('M140 56 Q152 80 148 104', 5, 0.6) +
    ribbon('WILD', '#2f6b3e', 160),
  );
}

export function moonSymbol() {
  const [hd, hc] = halo('mh', '#fff1c4', 0.7, 98);
  const r = rand(11);
  let stars = '';
  for (let i = 0; i < 7; i++) stars += `<circle cx="${14 + r() * 172}" cy="${10 + r() * 70}" r="${1 + r() * 1.8}" fill="#fff8e0" opacity="${0.5 + r() * 0.5}"/>`;
  return sym(
    `${hd}<radialGradient id="md" cx="0.42" cy="0.38"><stop offset="0" stop-color="#fffdf0"/><stop offset="0.7" stop-color="#f1e6bf"/><stop offset="1" stop-color="#d6c48e"/></radialGradient>`,
    hc + stars +
    `<circle cx="100" cy="94" r="66" fill="url(#md)" stroke="#8a7a4a" stroke-width="3"/>
     <circle cx="78" cy="78" r="13" fill="#d9cb98" opacity="0.7"/><circle cx="122" cy="104" r="17" fill="#d9cb98" opacity="0.6"/>
     <circle cx="92" cy="122" r="8" fill="#d9cb98" opacity="0.7"/><circle cx="124" cy="68" r="7" fill="#d9cb98" opacity="0.6"/>
     <path d="M18 196 L46 120 L74 196 Z M60 196 L92 104 L124 196 Z M112 196 L146 128 L182 196 Z" fill="#0f1f1a" stroke="#06100c" stroke-width="3" stroke-linejoin="round"/>
     <path d="M46 120 L46 196 M92 104 L92 196 M146 128 L146 196" stroke="#1d3a2c" stroke-width="2" opacity="0.8"/>`,
  );
}

export function mapSymbol() {
  return sym(
    `<linearGradient id="parch" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4e2b2"/><stop offset="1" stop-color="#c9a466"/></linearGradient>`,
    `<g transform="rotate(-6 100 96)">` +
    g(`<path d="M22 28 L56 22 L70 30 L104 20 L132 28 L176 22 L172 58 L180 88 L170 122 L176 146 L136 152 L112 144 L80 154 L48 146 L20 152 L26 116 L18 86 L28 58 Z" fill="url(#parch)" stroke="#6e4418" stroke-width="5"/>`) +
    `<path d="M40 112 Q60 96 80 108 T120 100 T164 110 M38 70 Q62 58 86 68 T136 62" stroke="#a88352" stroke-width="2" fill="none" opacity="0.7"/>
     <path d="M52 96 L70 62 L88 96 Z M80 96 L102 52 L124 96 Z" fill="#7f9a6a" stroke="#4a3418" stroke-width="2.5" stroke-linejoin="round"/>
     <path d="M96 60 L102 52 L108 60 Z" fill="#fff"/>
     <path d="M36 134 Q60 118 84 124 Q112 132 128 112 Q142 94 150 76" stroke="#9a2a18" stroke-width="4" fill="none" stroke-dasharray="7 6" stroke-linecap="round"/>
     <path d="M142 66 L160 84 M160 66 L142 84" stroke="#c8241a" stroke-width="6" stroke-linecap="round"/>
     <circle cx="44" cy="46" r="10" fill="none" stroke="#6e4418" stroke-width="2"/><path d="M44 34 L44 58 M32 46 L56 46" stroke="#6e4418" stroke-width="2"/>
     </g>` +
    ribbon('BONUS', '#8a2a1a', 166),
  );
}

/** Ember Coin face; the value / jackpot label is drawn on top as text by the renderer. */
export function coinSymbol() {
  const [hd, hc] = halo('ch', PAL.ember, 0.75, 98);
  let notches = '';
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    notches += `<line x1="${100 + Math.cos(a) * 66}" y1="${100 + Math.sin(a) * 66}" x2="${100 + Math.cos(a) * 74}" y2="${100 + Math.sin(a) * 74}" stroke="#7a2e08" stroke-width="3"/>`;
  }
  return sym(
    `${hd}<radialGradient id="cf" cx="0.4" cy="0.35"><stop offset="0" stop-color="#ffe6a0"/><stop offset="0.55" stop-color="#ffa53a"/><stop offset="1" stop-color="#b8420e"/></radialGradient>
     <radialGradient id="ci" cx="0.5" cy="0.4"><stop offset="0" stop-color="#ffcf6e"/><stop offset="1" stop-color="#d9661c"/></radialGradient>`,
    hc +
    `<circle cx="100" cy="100" r="76" fill="url(#cf)" stroke="${O}" stroke-width="5"/>` + notches +
    `<circle cx="100" cy="100" r="60" fill="url(#ci)" stroke="#8a3208" stroke-width="3"/>
     <path d="M100 46 C110 56 112 62 106 70 C114 68 116 60 114 54 C122 62 122 74 112 80 C104 84 96 84 88 80 C80 74 82 64 88 58 C88 64 92 68 96 68 C92 60 94 52 100 46 Z" fill="#fff1c0" stroke="#8a3208" stroke-width="2.5" stroke-linejoin="round"/>
     <path d="M58 78 Q70 52 100 46" stroke="#fff6d8" stroke-width="5" fill="none" opacity="0.55" stroke-linecap="round"/>`,
  );
}

export const SYMBOL_SVGS = [
  bearSymbol, tentSymbol, canoeSymbol, bootsSymbol,
  mugSymbol, flashlightSymbol, compassSymbol, acornSymbol, pineconeSymbol,
  wildSymbol, moonSymbol, mapSymbol, coinSymbol,
];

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

/** The ridge campsite at dusk (night = the starry free-spins sky, used from Phase 4). */
export function sceneSvg(night = false) {
  const W = 1920, H = 1080;
  const r = rand(night ? 99 : 7);
  let stars = '';
  const nStars = night ? 260 : 60;
  for (let i = 0; i < nStars; i++) {
    const y = r() * (night ? 560 : 320);
    stars += `<circle cx="${(r() * W).toFixed(0)}" cy="${y.toFixed(0)}" r="${(0.6 + r() * (night ? 1.8 : 1.2)).toFixed(1)}" fill="#fff6e0" opacity="${((night ? 0.4 : 0.15) + r() * 0.5 * (1 - y / 600)).toFixed(2)}"/>`;
  }
  const sky = night
    ? `<stop offset="0" stop-color="#03060f"/><stop offset="0.35" stop-color="#081430"/><stop offset="0.75" stop-color="#11284a"/><stop offset="1" stop-color="#1b3a5a"/>`
    : `<stop offset="0" stop-color="#141a35"/><stop offset="0.3" stop-color="#2d2b52"/><stop offset="0.58" stop-color="#6e3f62"/><stop offset="0.8" stop-color="#d4704a"/><stop offset="0.93" stop-color="#f2a85a"/>`;
  const lake = night
    ? `<stop offset="0" stop-color="#1b3a5a"/><stop offset="0.5" stop-color="#0c1c34"/><stop offset="1" stop-color="#050a16"/>`
    : `<stop offset="0" stop-color="#e48a52"/><stop offset="0.25" stop-color="#8a4a5e"/><stop offset="0.7" stop-color="#2d2b52"/><stop offset="1" stop-color="#141a35"/>`;
  let shimmer = '';
  for (let i = 0; i < 26; i++) {
    const y = 600 + r() * 150, x = 300 + r() * 1300, w = 30 + r() * 140;
    shimmer += `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${w.toFixed(0)}" height="2" rx="1" fill="${night ? '#cfe2ff' : '#ffd2a0'}" opacity="${(0.12 + r() * 0.25).toFixed(2)}"/>`;
  }
  let wires = '', bulbs = '';
  for (const [x1, y1, x2, y2, sag] of STRANDS) wires += `<path d="M${x1} ${y1} Q${(x1 + x2) / 2} ${(y1 + y2) / 2 + sag * 2} ${x2} ${y2}" stroke="#120c08" stroke-width="2.5" fill="none"/>`;
  for (const b of BULBS) bulbs += `<circle cx="${b.x.toFixed(1)}" cy="${(b.y + 6).toFixed(1)}" r="5.5" fill="#ffd98a" stroke="#3a2a10" stroke-width="1.5"/><rect x="${(b.x - 2.5).toFixed(1)}" y="${(b.y - 1).toFixed(1)}" width="5" height="5" fill="#2a2420"/>`;
  const far = night ? '#0f1d33' : '#3e3a64';
  const mid = night ? '#0b1626' : '#2b2a4c';
  const shore = night ? '#07101c' : '#1d2436';
  const ridge = night ? '#050c0c' : '#0e1a16';
  const ridgeL = night ? '#081412' : '#15261f';
  const trees = night ? '#030807' : '#08120e';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">${sky}</linearGradient>
    <linearGradient id="lake" x1="0" y1="0" x2="0" y2="1">${lake}</linearGradient>
    <radialGradient id="sun" cx="0.5" cy="0.5"><stop offset="0" stop-color="${night ? '#6ea0d0' : '#ffc070'}" stop-opacity="${night ? 0.18 : 0.75}"/><stop offset="1" stop-color="${night ? '#6ea0d0' : '#ff8040'}" stop-opacity="0"/></radialGradient>
    <linearGradient id="rg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${ridgeL}"/><stop offset="1" stop-color="${ridge}"/></linearGradient>
    <radialGradient id="fireLight" cx="0.5" cy="0.5"><stop offset="0" stop-color="#ff8a3a" stop-opacity="0.35"/><stop offset="1" stop-color="#ff8a3a" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#sky)"/>
  ${stars}
  ${night ? '<path d="M-100 420 Q500 160 1100 120 T2100 -40" stroke="#c8d8ff" stroke-width="160" fill="none" opacity="0.05"/><path d="M-100 420 Q500 160 1100 120 T2100 -40" stroke="#e0e8ff" stroke-width="60" fill="none" opacity="0.05"/>' : ''}
  <ellipse cx="1250" cy="560" rx="620" ry="260" fill="url(#sun)"/>
  <path d="M0 560 L120 470 L210 500 L330 400 L450 470 L560 430 L690 360 L800 450 L930 410 L1060 470 L1180 380 L1300 440 L1420 400 L1560 470 L1680 420 L1800 470 L1920 440 L1920 600 L0 600 Z" fill="${far}"/>
  <path d="M0 590 L160 520 L300 560 L440 500 L600 560 L760 520 L900 570 L1060 520 L1220 570 L1380 510 L1540 560 L1700 520 L1920 560 L1920 610 L0 610 Z" fill="${mid}"/>
  <rect x="0" y="588" width="${W}" height="260" fill="url(#lake)"/>
  ${shimmer}
  ${night ? '' : '<ellipse cx="1250" cy="640" rx="260" ry="40" fill="#ffb070" opacity="0.18"/>'}
  ${treeLine(596, -20, W + 20, 24, 46, shore, 3, 18)}
  <path d="M0 640 Q180 620 340 690 Q520 770 760 800 Q960 820 1160 800 Q1400 770 1580 700 Q1760 630 1920 650 L1920 1080 L0 1080 Z" fill="url(#rg)"/>
  <path d="M0 640 Q180 620 340 690 Q520 770 760 800 Q960 820 1160 800 Q1400 770 1580 700 Q1760 630 1920 650" stroke="${night ? '#1b3040' : '#4a3a3a'}" stroke-width="3" fill="none" opacity="0.6"/>
  <ellipse cx="200" cy="760" rx="420" ry="200" fill="url(#fireLight)"/>
  <path d="M296 706 L362 624 L428 706 Z" fill="${night ? '#1a120c' : '#3a2416'}" stroke="#0a0604" stroke-width="3"/>
  <path d="M362 624 L428 706 L400 706 Z" fill="#000" opacity="0.3"/>
  <path d="M362 654 L350 706 L374 706 Z" fill="#ffb060" opacity="${night ? 0.5 : 0.35}"/>
  ${treeLine(700, 1500, 1920, 120, 220, trees, 41, 46)}
  ${treeLine(720, -40, 300, 120, 240, trees, 43, 46)}
  ${pine(70, 1100, 1000, 300, trees, 5)}${pine(230, 1100, 820, 240, trees, 6)}
  ${pine(1850, 1100, 1000, 300, trees, 8)}${pine(1690, 1100, 800, 230, trees, 9)}
  ${wires}${bulbs}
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
