// Shared drawing kit for the README artwork: MR UNDER design tokens, outlined text and SVG output.
// Text is converted to outlines, so Orbitron and IBM Plex render anywhere GitHub shows the image.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import opentype from 'opentype.js';
import wawoff2 from 'wawoff2';

const here = dirname(fileURLToPath(import.meta.url));

// Design system palette, mode "Noite".
export const C = {
  void: '#080a22', base: '#0e1943', raised: '#291e54', line: '#3b2f75', lineStrong: '#8a7dd0',
  ink: '#f3eeff', ink2: '#b9aee0', accent: '#f119ed', violet: '#9831dd', blue: '#4d7cff',
  lilac: '#e9dcff', signal: '#5cc8ff', lamp: '#fbe575',
};

async function font(pkg, file) {
  const woff2 = readFileSync(join(here, 'node_modules', '@fontsource', pkg, 'files', `${file}.woff2`));
  const ttf = await wawoff2.decompress(woff2);
  return opentype.parse(Uint8Array.from(ttf).buffer);
}
export const F = {
  black: await font('orbitron', 'orbitron-latin-900-normal'),
  mono: await font('ibm-plex-mono', 'ibm-plex-mono-latin-500-normal'),
};

export const n = (v) => +v.toFixed(2);

/** Lays out a string glyph by glyph: [{ ch, x, glyph }], plus the total width. */
export function layout(f, str, size, track = 0) {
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
export const width = (f, str, size, track) => layout(f, str, size, track).width;

export function text(f, str, x, y, size, fill, { track = 0, anchor = 'start', extra = '' } = {}) {
  const l = layout(f, str, size, track);
  const x0 = anchor === 'end' ? x - l.width : anchor === 'middle' ? x - l.width / 2 : x;
  const d = l.glyphs.map((g) => g.glyph.getPath(x0 + g.x, y, size).toPathData(1)).join('');
  return `<path d="${d}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`;
}

/** Overline label: "// TEXT". */
export const label = (str, x, y, size, fill) =>
  text(F.mono, '//', x, y, size, C.accent) + text(F.mono, str.toUpperCase(), x + size * 1.7, y, size, fill, { track: size * 0.16 });

export const cut = (x, y, w, h, c) => `M${x} ${y}H${x + w - c}L${x + w} ${y + c}V${y + h}H${x + c}L${x} ${y + h - c}Z`;

const neon = (w) => `<linearGradient id="neon" gradientUnits="userSpaceOnUse" x1="0" x2="${w}"><stop stop-color="${C.accent}"/><stop offset=".5" stop-color="${C.violet}"/><stop offset="1" stop-color="${C.blue}"/></linearGradient>`;

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
export function save(name, w, h, title, body, defs = '', out = join(here, '..', 'assets')) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img"><title>${esc(title)}</title><defs>${neon(w)}${defs}</defs>${body}</svg>\n`;
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, name), svg);
  console.log(name, `${(svg.length / 1024).toFixed(1)} KB`);
}
