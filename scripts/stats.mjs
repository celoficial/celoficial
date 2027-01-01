// Draws the last 12 months of contributions as a city at night, one building per week.
// Usage: GITHUB_TOKEN=... GITHUB_USER=... node stats.mjs <output dir>
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { C, F, cut, label, n, save, text, width } from './kit.mjs';

// What I have been coding in lately. Edit by hand.
// Frameworks over languages: a language is listed only when it backs more than one of them.
// Each entry is [name, simple-icons slug].
const TECH = [
  ['.NET', 'dotnet'], ['TypeScript', 'typescript'], ['React', 'react'], ['Next.js', 'nextdotjs'], ['Rust', 'rust'],
  ['Tauri', 'tauri'], ['PostgreSQL', 'postgresql'], ['Docker', 'docker'], ['Terraform', 'terraform'], ['AWS', 'amazonaws'],
];
const icon = (slug) => readFileSync(new URL(`./node_modules/simple-icons/icons/${slug}.svg`, import.meta.url), 'utf8').match(/<path d="([^"]+)"/)[1];

const { GITHUB_TOKEN, GITHUB_USER } = process.env;
const query = 'query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{totalContributions weeks{firstDay contributionDays{contributionCount}}}}}}';
const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { authorization: `bearer ${GITHUB_TOKEN}`, 'content-type': 'application/json', 'user-agent': 'profile-stats' },
  body: JSON.stringify({ query, variables: { login: GITHUB_USER } }),
});
const json = await res.json();
if (!json.data?.user) throw new Error(`GitHub API ${res.status}: ${JSON.stringify(json.errors ?? json)}`);
const calendar = json.data.user.contributionsCollection.contributionCalendar;

const weeks = calendar.weeks.map((w) => w.contributionDays.map((d) => d.contributionCount));
const days = weeks.flat();
const totals = weeks.map((w) => w.reduce((a, b) => a + b, 0));
let streak = 0, run = 0;
for (const d of days) streak = Math.max(streak, (run = d ? run + 1 : 0));

const W = 1200, P = 44, ground = 424;
const COLS = 5, GAP = 12, TILE = 46, techY = ground + 108;
const H = techY + Math.ceil(TECH.length / COLS) * (TILE + GAP) - GAP + P;
const stats = [
  [calendar.totalContributions.toLocaleString('en-US'), 'Contributions'],
  [String(days.filter(Boolean).length), 'Active days'],
  [String(streak), 'Longest streak'],
  [String(Math.max(...days)), 'Best day'],
];
const head = stats.map(([value, name], i) => {
  const x = P + i * 284;
  return text(F.black, value, x, 128, 50, C.lilac) + text(F.mono, name.toUpperCase(), x + 2, 160, 17, C.ink2, { track: 2.2 });
}).join('');

// Square root scale, so quiet weeks still show next to the busy ones.
const peak = Math.max(...totals, 1);
const step = (W - P * 2) / totals.length;
const bw = step - 1.5;
let city = '', callout = '', lights = { signal: '', lamp: '', accent: '' };
totals.forEach((t, i) => {
  const x = P + i * step;
  const h = 10 + Math.sqrt(t / peak) * 168;
  const top = ground - h;
  const isPeak = t === peak;
  city += `<rect x="${n(x)}" y="${n(top)}" width="${n(bw)}" height="${n(h)}" fill="${[C.raised, C.line, '#231a4c'][i % 3]}"/>`;
  if (isPeak) {
    const note = `BEST WEEK: ${t}`;
    const half = width(F.mono, note, 18, 1.4) / 2;
    const cx = Math.min(Math.max(x + bw / 2, P + half), W - P - half);
    callout = text(F.mono, note, cx, top - 30, 18, C.ink, { track: 1.4, anchor: 'middle' });
  }
  if (isPeak) lights.accent += `M${n(x)} ${n(top - 3)}h${n(bw)}v3h-${n(bw)}zM${n(x + bw / 2 - 1)} ${n(top - 20)}h2v18h-2z`;
  if (!t) return;
  for (let row = 0, y = top + 8; y < ground - 8; row++, y += 11) {
    for (let col = 0; col < 3; col++) {
      const r = (i * 31 + row * 17 + col * 53 + row * col * 7) % 10;
      if (r > 5) continue;
      lights[isPeak ? 'accent' : r === 0 ? 'lamp' : 'signal'] += `M${n(x + 3.2 + col * 5.4)} ${n(y)}h3v4.5h-3z`;
    }
  }
});

// Month names under the first week of each month; the last building is the current week.
let axis = text(F.mono, 'NOW', W - P, ground + 30, 18, C.signal, { track: 1.4, anchor: 'end' });
let lastLabel = -9;
calendar.weeks.forEach((w, i) => {
  const month = w.firstDay.slice(5, 7);
  if (i && month === calendar.weeks[i - 1].firstDay.slice(5, 7)) return;
  if (i - lastLabel < 3 || i > totals.length - 5) return;
  if (!i && calendar.weeks[2].firstDay.slice(5, 7) !== month) return;
  lastLabel = i;
  const name = new Date(`${w.firstDay}T00:00:00Z`).toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
  axis += text(F.mono, name.toUpperCase(), P + i * step, ground + 30, 18, C.ink2, { track: 1.4 });
});

// Tech tiles. Icons are 24px glyphs recolored with the brand palette.
const tw = (W - P * 2 - GAP * (COLS - 1)) / COLS;
const tech = TECH.map(([name, slug], i) => {
  const x = P + (i % COLS) * (tw + GAP);
  const y = techY + Math.floor(i / COLS) * (TILE + GAP);
  return `<path d="${cut(n(x), y, n(tw), TILE, 9)}" fill="${C.raised}" stroke="${C.line}" stroke-width="1.5"/><path transform="translate(${n(x + 12)} ${y + 12}) scale(.917)" d="${icon(slug)}" fill="${C.signal}"/>`
    + text(F.mono, name, x + 42, y + 29.5, 17.5, C.ink);
}).join('');

const defs = `<linearGradient id="bg" x2="0" y2="1"><stop stop-color="${C.void}"/><stop offset="1" stop-color="${C.base}"/></linearGradient><radialGradient id="haze" cx=".5" cy="1" r=".5"><stop stop-color="${C.violet}" stop-opacity=".55"/><stop offset="1" stop-color="${C.violet}" stop-opacity="0"/></radialGradient><clipPath id="frame"><path d="${cut(0, 0, W, H, 22)}"/></clipPath><filter id="glow" x="-50%" y="-20%" width="200%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>`;
const body = `<g clip-path="url(#frame)"><path d="M0 0h${W}v${H}H0z" fill="url(#bg)"/><rect x="0" y="210" width="${W}" height="${ground - 210}" fill="url(#haze)"/><path d="M0 ${ground}h${W}V${H}H0z" fill="${C.void}"/>
${label('Last 12 months', P, 52, 18, C.ink2)}${head}
${callout}
${city}<path d="${lights.signal}" fill="${C.signal}" opacity=".8"/><path d="${lights.lamp}" fill="${C.lamp}"/><path d="${lights.accent}" fill="${C.accent}" filter="url(#glow)"/><path d="${lights.accent}" fill="${C.accent}"/>
<path d="M${P} ${ground}H${W - P}" stroke="url(#neon)" stroke-width="2.5"/>${axis}
${label('Coding in', P, techY - 20, 18, C.ink2)}${tech}</g>`;
save('stats.svg', W, H, `Last 12 months: ${stats.map(([v, l]) => `${v} ${l.toLowerCase()}`).join(', ')}. Coding in ${TECH.map(([name]) => name).join(', ')}`, body, defs, resolve(process.argv[2] ?? 'dist'));
