// Generates the README artwork in ../assets from the MR UNDER design system.
// Text is converted to outlines, so Orbitron and IBM Plex render anywhere GitHub shows the image.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import opentype from 'opentype.js';
import wawoff2 from 'wawoff2';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '..', 'assets');
mkdirSync(out, { recursive: true });

// Design system palette, mode "Noite".
const C = {
  void: '#080a22', base: '#0e1943', raised: '#291e54', line: '#3b2f75', lineStrong: '#8a7dd0',
  ink: '#f3eeff', ink2: '#b9aee0', accent: '#f119ed', violet: '#9831dd', blue: '#4d7cff',
  lilac: '#e9dcff', signal: '#5cc8ff', lamp: '#fbe575',
};

async function font(pkg, file) {
  const woff2 = readFileSync(join(here, 'node_modules', '@fontsource', pkg, 'files', `${file}.woff2`));
  const ttf = await wawoff2.decompress(woff2);
  return opentype.parse(Uint8Array.from(ttf).buffer);
}
const F = {
  black: await font('orbitron', 'orbitron-latin-900-normal'),
  mono: await font('ibm-plex-mono', 'ibm-plex-mono-latin-500-normal'),
};

const n = (v) => +v.toFixed(2);

/** Lays out a string glyph by glyph: [{ ch, x, glyph }], plus the total width. */
function layout(f, str, size, track = 0) {
  const k = size / f.unitsPerEm;
  let x = 0;
  let prev = null;
  const glyphs = [...str].map((ch) => {
    const glyph = f.charToGlyph(ch);
    if (glyph.index === 0) throw new Error(`Missing glyph "${ch}" in "${str}"`);
    if (prev) x += f.getKerningValue(prev, glyph) * k;
    const at = x;
    x += glyph.advanceWidth * k + track;
    prev = glyph;
    return { ch, x: at, glyph, w: glyph.advanceWidth * k };
  });
  return { glyphs, width: x - track };
}
const width = (f, str, size, track) => layout(f, str, size, track).width;

function text(f, str, x, y, size, fill, { track = 0, anchor = 'start', extra = '' } = {}) {
  const l = layout(f, str, size, track);
  const x0 = anchor === 'end' ? x - l.width : anchor === 'middle' ? x - l.width / 2 : x;
  const d = l.glyphs.map((g) => g.glyph.getPath(x0 + g.x, y, size).toPathData(1)).join('');
  return `<path d="${d}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`;
}

/** Overline label: "// TEXT". */
const label = (str, x, y, size, fill) =>
  text(F.mono, '//', x, y, size, C.accent) + text(F.mono, str.toUpperCase(), x + size * 1.7, y, size, fill, { track: size * 0.16 });

const cut = (x, y, w, h, c) => `M${x} ${y}H${x + w - c}L${x + w} ${y + c}V${y + h}H${x + c}L${x} ${y + h - c}Z`;

const neon = (w) => `<linearGradient id="neon" gradientUnits="userSpaceOnUse" x1="0" x2="${w}"><stop stop-color="${C.accent}"/><stop offset=".5" stop-color="${C.violet}"/><stop offset="1" stop-color="${C.blue}"/></linearGradient>`;

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
function save(name, w, h, title, body, defs = '') {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img"><title>${esc(title)}</title><defs>${neon(w)}${defs}</defs>${body}</svg>\n`;
  writeFileSync(join(out, name), svg);
  console.log(name, `${(svg.length / 1024).toFixed(1)} KB`);
}

// ---------------------------------------------------------------- hero
// Scrambled characters resolve into MR UNDER as an unlit sign, then the letters and the glasses light up.
function hero() {
  const W = 1200, H = 360;
  const X = 84, size = 110, track = 5, baseY = 252;
  const POOL = '#%&$?/01<>+=XZ7';
  const FRAMES = 5, STEP = 0.07;

  let unlit = '', lit = '', scramble = '';
  layout(F.black, 'MR UNDER', size, track).glyphs.filter((g) => g.ch !== ' ').forEach((g, i) => {
    const d = g.glyph.getPath(X + g.x, baseY, size).toPathData(1);
    const solved = 0.7 + i * 0.22;
    const on = 2.5 + i * 0.11;
    unlit += `<path class="u" style="animation-delay:${n(solved)}s" d="${d}"/>`;
    lit += `<g class="lit" style="animation-delay:${n(on)}s" fill="${i < 2 ? C.ink : C.accent}"><path d="${d}" filter="url(#neonglow)" opacity=".55"/><path d="${d}"/></g>`;
    const cycle = FRAMES * STEP;
    let frames = '';
    for (let f = 0; f < FRAMES; f++) {
      const ch = POOL[(i * 4 + f * 7) % POOL.length];
      const w = width(F.black, ch, size * 0.8);
      frames += `<path class="f" style="animation-delay:${n(f * STEP)}s;animation-iteration-count:${Math.ceil(solved / cycle) + 1}" d="${F.black.getPath(ch, X + g.x + (g.w - w) / 2, baseY - 7, size * 0.8).toPathData(1)}"/>`;
    }
    scramble += `<g class="s" style="animation-duration:${n(solved)}s">${frames}</g>`;
  });

  // Skyline reflected in the lenses, as on the site's neon glasses.
  const city = [[15, 9, 31], [24, 8, 20], [32, 10, 35], [42, 11, 26], [67, 9, 29], [76, 8, 18], [84, 10, 33], [94, 11, 24]]
    .map(([x, w, y], i) => {
      let win = '';
      for (let wy = y + 2.5; wy < 48; wy += 4) for (let wx = x + 1.6; wx < x + w - 1.5; wx += 2.8) if ((wx * 7 + wy * 13 + i) % 5 < 2.4) win += `M${n(wx)} ${n(wy)}h1.2v1.6h-1.2z`;
      return `<rect x="${x}" y="${y}" width="${w}" height="${50 - y}" fill="${i % 2 ? C.raised : C.base}"/><path d="${win}" fill="${i % 3 ? C.signal : C.lamp}" opacity=".75"/>`;
    }).join('');
  const lens = (cx) => `<circle cx="${cx}" cy="30" r="17" fill="url(#sky)"/>`;
  const tubes = `<path d="M6 25 14.5 22.5" stroke="${C.accent}"/><circle cx="34" cy="30" r="19" stroke="${C.accent}"/><path d="M53 25Q60 18 67 25" stroke="url(#br)"/><circle cx="86" cy="30" r="19" stroke="${C.lilac}"/><path d="M105.5 22.5 114 25" stroke="${C.lilac}"/>`;
  const glasses = `<g transform="translate(836 105) scale(2.5)" fill="none" stroke-linecap="round" stroke-width="5"><g stroke="${C.line}"><circle cx="34" cy="30" r="19"/><circle cx="86" cy="30" r="19"/></g><g class="lit" style="animation-delay:3.5s">${lens(34)}${lens(86)}<g clip-path="url(#lenses)" stroke="none">${city}</g><g filter="url(#glow)" opacity=".75">${tubes}</g>${tubes}</g></g>`;

  const style = `<style>
.u{animation:show .01s linear both}
.s{opacity:0;animation:hold 1s linear}
.f{opacity:0;animation:flick ${n(FRAMES * STEP)}s steps(1)}
.lit{animation:lit .9s steps(1) both}
@keyframes show{from{opacity:0}to{opacity:1}}
@keyframes hold{from,to{opacity:1}}
@keyframes flick{0%{opacity:1}${100 / FRAMES}%,to{opacity:0}}
@keyframes lit{0%{opacity:0}10%{opacity:1}18%{opacity:.12}34%{opacity:1}42%{opacity:.25}58%,to{opacity:1}}
@media (prefers-reduced-motion:reduce){.u,.s,.f,.lit{animation:none!important}}
</style>`;
  const defs = `<radialGradient id="o1"><stop stop-color="${C.accent}" stop-opacity=".34"/><stop offset="1" stop-color="${C.accent}" stop-opacity="0"/></radialGradient><radialGradient id="o2"><stop stop-color="${C.violet}" stop-opacity=".5"/><stop offset="1" stop-color="${C.violet}" stop-opacity="0"/></radialGradient><linearGradient id="bg" x2="1" y2="1"><stop stop-color="${C.void}"/><stop offset="1" stop-color="${C.base}"/></linearGradient><linearGradient id="br"><stop stop-color="${C.accent}"/><stop offset="1" stop-color="${C.lilac}"/></linearGradient><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${C.void}"/><stop offset="1" stop-color="${C.violet}"/></linearGradient><clipPath id="lenses"><circle cx="34" cy="30" r="17"/><circle cx="86" cy="30" r="17"/></clipPath><filter id="glow" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="3.2"/></filter><filter id="neonglow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="9"/></filter><clipPath id="frame"><path d="${cut(0, 0, W, H, 28)}"/></clipPath>`;
  const body = `${style}<g clip-path="url(#frame)"><path d="M0 0h${W}v${H}H0z" fill="url(#bg)"/><circle cx="90" cy="40" r="360" fill="url(#o1)"/><circle cx="980" cy="180" r="380" fill="url(#o2)"/>
${text(F.black, '</>', 560, 345, 330, C.lilac, { extra: 'opacity=".035"' })}
<path d="M40 74V40H74" fill="none" stroke="${C.accent}" stroke-width="2.5"/><path d="M${W - 40} ${H - 74}V${H - 40}H${W - 74}" fill="none" stroke="${C.signal}" stroke-width="2.5"/>
${label('Software architecture & engineering', X + 2, 134, 20, C.ink2)}
<g fill="${C.line}">${unlit}</g><g fill="${C.signal}">${scramble}</g>${lit}
${glasses}<path d="M0 ${H - 2}h${W}" stroke="url(#neon)" stroke-width="4"/></g>`;
  save('hero.svg', W, H, 'MR UNDER. Software architecture and engineering.', body, defs);
}

// ---------------------------------------------------------------- buttons
function button(name, str, primary) {
  const size = 17, track = 2.6, H = 56;
  const w = Math.ceil(width(F.mono, str.toUpperCase(), size, track)) + 60;
  const body = `<path d="${cut(1, 1, w - 2, H - 2, 12)}" fill="${primary ? C.accent : C.base}" stroke="${primary ? C.accent : C.lineStrong}" stroke-width="1.5"/>`
    + text(F.mono, str.toUpperCase(), 30, 34, size, primary ? C.void : C.ink, { track });
  save(name, w, H, str, body);
}

hero();
button('btn-x.svg', 'X / Twitter', true);
