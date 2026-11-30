/**
 * Dish illustrations, flat-lay style: every dish is drawn from directly above, sitting in a real vessel on a
 * linen tablecloth, with soft shadows and fine tone-on-tone outlines. Food is clipped inside its vessel and
 * scattered with a seeded spacing algorithm, so toppings never pile up or spill over the edge.
 *
 * Each recipe is described by a small spec in dishes.js ({ v: 'pizza' }, { v: 'plate', p: 'salmon', s: [...] }...).
 */
import { useId } from 'react'
import { DISH } from './dishes'

// ------------------------------------------------------------------ colour + randomness helpers
const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)))
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16)
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255]
  const f = (c) => (amt < 0 ? c * (1 + amt) : c + (255 - c) * amt)
  return `#${[r, g, b].map((c) => clamp(f(c)).toString(16).padStart(2, '0')).join('')}`
}
const line = (fill) => shade(fill, -0.38)

export const hash = (s) => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)
function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
/** Evenly spread points inside a circle (Poisson-disc style rejection). Deterministic per seed. */
function scatter(rand, n, R, minD, avoid = []) {
  const pts = []
  for (let tries = 0; pts.length < n && tries < n * 60; tries++) {
    const a = rand() * Math.PI * 2
    const d = Math.sqrt(rand()) * R
    const p = [Math.cos(a) * d, Math.sin(a) * d]
    if (pts.every((q) => (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 >= minD * minD) &&
        avoid.every(([x, y, r]) => (x - p[0]) ** 2 + (y - p[1]) ** 2 >= r * r)) pts.push(p)
  }
  return pts
}
/** A softly irregular closed blob (for cheese, sauce, mash, fillings). */
function blob(rand, r, wobble = 0.12, n = 14) {
  const pts = [...Array(n)].map((_, i) => {
    const a = (i / n) * Math.PI * 2
    const rr = r * (1 - wobble + rand() * wobble * 2)
    return [Math.cos(a) * rr, Math.sin(a) * rr]
  })
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
  let d = `M${mid(pts[n - 1], pts[0]).join(' ')}`
  pts.forEach((p, i) => { const m = mid(p, pts[(i + 1) % n]); d += ` Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${m[0].toFixed(1)} ${m[1].toFixed(1)}` })
  return d + 'Z'
}

const CX = 160
const CY = 122
const TABLE = [
  ['#efe6d6', '#e4d8c3'], ['#e3ebdf', '#d3e0cc'], ['#f2e1dc', '#e7cfc8'], ['#e2e8ee', '#d1dbe4'], ['#f3ead2', '#e8dcb8'],
]

// ------------------------------------------------------------------ small foods (drawn at the origin, top-down)
const F = {
  broccoli: (s = 1) => (
    <g transform={`scale(${s})`}>
      <path d="M-2 4 L2 4 L3 13 L-3 13 Z" fill="#8cbf5a" stroke="#5e8f3a" strokeWidth=".8" />
      {[[-6, -2, 6], [5, -3, 6.5], [0, -8, 6], [-3, 3, 5], [5, 4, 5]].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill={['#3f7f35', '#4c8f3d', '#2f6b2a', '#4c8f3d', '#3f7f35'][i]} stroke="#24521f" strokeWidth=".8" />
      ))}
      {[[-4, -4], [4, -6], [1, -1], [6, 1], [-6, 2]].map(([x, y], i) => <circle key={'h' + i} cx={x} cy={y} r="1.2" fill="#7fbf5a" opacity=".8" />)}
    </g>
  ),
  cauliflower: (s = 1) => (
    <g transform={`scale(${s})`}>
      {[[-5, -2, 6], [5, -3, 6], [0, -8, 5.5], [-2, 4, 5.5], [6, 4, 5]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#fbf6e6" stroke="#d6cbaa" strokeWidth=".8" />)}
    </g>
  ),
  carrot: () => <g><circle r="6.5" fill="#f08a2c" stroke="#b85f17" strokeWidth=".9" /><circle r="3.6" fill="#f6a654" /><circle r="1" fill="#f9c48a" /></g>,
  pea: () => <g><circle r="3.4" fill="#79b84a" stroke="#4d8530" strokeWidth=".7" /><circle cx="-1" cy="-1" r="1" fill="#b7e08a" /></g>,
  corn: () => <rect x="-2.6" y="-2.4" width="5.2" height="4.8" rx="1.6" fill="#f6cf3e" stroke="#c99a1c" strokeWidth=".6" />,
  bean: () => <g><ellipse rx="4.2" ry="2.8" fill="#3b2a2a" stroke="#1f1515" strokeWidth=".6" /><ellipse cx="-1" cy="-.8" rx="1.4" ry=".6" fill="#6b5050" /></g>,
  chickpea: () => <g><circle r="4.3" fill="#e2bd78" stroke="#b18a45" strokeWidth=".7" /><path d="M-1.8 -2 q2 2 0 4" stroke="#c39a55" strokeWidth=".7" fill="none" /></g>,
  tomato: () => (
    <g><circle r="6.5" fill="#d9412f" stroke="#9e2a1d" strokeWidth=".9" /><circle r="4.4" fill="#ee6a52" />
      {[0, 120, 240].map((a) => <ellipse key={a} cx={Math.cos(a * Math.PI / 180) * 2.2} cy={Math.sin(a * Math.PI / 180) * 2.2} rx="1.4" ry=".8" fill="#f8d28a" transform={`rotate(${a})`} />)}</g>
  ),
  cucumber: () => (
    <g><circle r="7" fill="#3f7f35" stroke="#2a5a24" strokeWidth=".8" /><circle r="5.8" fill="#d8eeb8" /><circle r="3" fill="#c3e09c" />
      {[0, 72, 144, 216, 288].map((a) => <circle key={a} cx={Math.cos(a * Math.PI / 180) * 2} cy={Math.sin(a * Math.PI / 180) * 2} r=".7" fill="#f4f8e8" />)}</g>
  ),
  feta: () => <g><rect x="-4.5" y="-4.5" width="9" height="9" rx="1.6" fill="#fffdf5" stroke="#d8d1bd" strokeWidth=".8" /><circle cx="-1" cy="1" r=".6" fill="#e6dfcb" /></g>,
  olive: () => <g><ellipse rx="4.6" ry="3.8" fill="#3b2b44" stroke="#22182a" strokeWidth=".7" /><ellipse rx="1.6" ry="1.2" fill="#6b5a76" /></g>,
  avocado: () => <path d="M-11 0 A11 7 0 0 0 11 0 A11 4.5 0 0 1 -11 0 Z" fill="#b9d870" stroke="#4f7a2a" strokeWidth="1.1" />,
  egg: () => <g><path d={blob(rng(7), 11, 0.18)} fill="#fffdf6" stroke="#e1d9c6" strokeWidth=".8" /><circle cx="1" cy="-1" r="4.5" fill="#f6b52e" stroke="#d08f12" strokeWidth=".7" /><circle cx="0" cy="-2.2" r="1.2" fill="#fbd77a" /></g>,
  scramble: () => <g>{[[-6, -2, 6], [4, -5, 6.5], [7, 4, 5.5], [-2, 5, 6]].map(([x, y, r], i) => <path key={i} transform={`translate(${x} ${y})`} d={blob(rng(31 + i), r, 0.2, 9)} fill="#f8d65a" stroke="#d5ab2b" strokeWidth=".7" />)}</g>,
  tofu: () => <g><rect x="-6" y="-6" width="12" height="12" rx="2" fill="#f3e3b8" stroke="#c9a96a" strokeWidth=".9" /><rect x="-6" y="-6" width="12" height="3" rx="1.5" fill="#dcb56a" opacity=".7" /></g>,
  chicken: () => <g><path d={blob(rng(11), 8, 0.22, 10)} fill="#e3a453" stroke="#a9692a" strokeWidth=".9" /><path d="M-5 -2 L4 -4 M-4 2 L5 0" stroke="#a9692a" strokeWidth="1.1" strokeLinecap="round" opacity=".7" /></g>,
  beef: () => <g><rect x="-9" y="-3.5" width="18" height="7" rx="3" fill="#7a3a22" stroke="#4e2213" strokeWidth=".8" /><rect x="-7" y="-1.6" width="14" height="3.2" rx="1.6" fill="#b55a44" /></g>,
  salmon: () => <g><rect x="-8" y="-5.5" width="16" height="11" rx="3" fill="#f08a62" stroke="#b5532f" strokeWidth=".9" />{[-3, 1.5, 6].map((x) => <path key={x} d={`M${x - 2} -5 q3 5 0 10`} stroke="#fbd0b8" strokeWidth="1" fill="none" />)}</g>,
  shrimp: () => (
    <g><path d="M-6 6 C -12 -4, -2 -12, 7 -7 C 3 -5, -1 -3, -1 3 Z" fill="#f4946e" stroke="#bd5a37" strokeWidth=".9" />
      <path d="M-5 0 l4 -2 M-3 -5 l4 -1" stroke="#fbc4a8" strokeWidth=".9" /></g>
  ),
  sausage: () => <g><circle r="5.6" fill="#a8482e" stroke="#6e2a18" strokeWidth=".8" /><circle r="3.8" fill="#c9705a" /><circle cx="-1" cy="1" r=".7" fill="#f1c6b6" /><circle cx="1.4" cy="-1" r=".6" fill="#f1c6b6" /></g>,
  greenonion: () => <g><circle r="3" fill="none" stroke="#7fbf4a" strokeWidth="1.8" /><circle r="3" fill="none" stroke="#4f8a2a" strokeWidth=".5" /></g>,
  herb: () => <path d="M0 -4 C 3 -2, 3 2, 0 4 C -3 2, -3 -2, 0 -4 Z" fill="#4f9a3a" stroke="#2f6b22" strokeWidth=".5" />,
  pepper: (c = '#d9412f') => <path d="M-9 -2 Q0 -6 9 -2 L9 2 Q0 -2 -9 2 Z" fill={c} stroke={line(c)} strokeWidth=".8" />,
  mushroom: () => <g><path d="M-7 1 A7 7 0 0 1 7 1 Z" fill="#e8d6ba" stroke="#a8916c" strokeWidth=".8" /><rect x="-2" y="1" width="4" height="5" rx="1" fill="#efe2cb" stroke="#a8916c" strokeWidth=".7" /></g>,
  spinach: () => <g><path d="M0 -9 C 7 -6, 7 5, 0 9 C -7 5, -7 -6, 0 -9 Z" fill="#2f6b2a" stroke="#1f4a1c" strokeWidth=".8" /><path d="M0 -8 L0 8" stroke="#4f8a3a" strokeWidth=".8" /></g>,
  lettuce: (c = '#7cbf4a') => (
    <g><path d="M0 -18 C 10 -16, 16 -6, 14 4 C 12 14, 4 18, 0 18 C -4 18, -12 14, -14 4 C -16 -6, -10 -16, 0 -18 Z" fill={c} stroke={shade(c, -0.35)} strokeWidth="1" />
      <path d="M0 -16 L0 16 M0 -6 L8 -10 M0 2 L-9 -2 M0 8 L8 5" stroke={shade(c, 0.35)} strokeWidth="1" fill="none" /></g>
  ),
  lemon: () => (
    <g><path d="M-11 0 A11 11 0 0 1 11 0 Z" fill="#f7d443" stroke="#c9a21a" strokeWidth="1" /><path d="M-8.5 0 A8.5 8.5 0 0 1 8.5 0 Z" fill="#fbe98a" />
      {[30, 60, 90, 120, 150].map((a) => <line key={a} x1="0" y1="0" x2={Math.cos(a * Math.PI / 180) * -8} y2={Math.sin(a * Math.PI / 180) * -8} stroke="#f2cf3a" strokeWidth=".7" />)}</g>
  ),
  blueberry: () => <g><circle r="4" fill="#3a4a9c" stroke="#232f6b" strokeWidth=".7" /><path d="M-1 -1 l2 2 m0 -2 l-2 2" stroke="#8a96d4" strokeWidth=".6" /></g>,
  banana: () => <g><circle r="6" fill="#fff1b8" stroke="#d5be6a" strokeWidth=".8" /><circle r="1.4" fill="#cdb26a" opacity=".7" /></g>,
  oats: () => <ellipse rx="3" ry="1.8" fill="#d8b97a" stroke="#a8874a" strokeWidth=".5" />,
  cereal: () => <circle r="3.6" fill="none" stroke="#d99a3e" strokeWidth="2.4" />,
  strawberry: () => (
    <g><path d="M0 9 C -8 4, -9 -4, -5 -7 C -2 -9, 2 -9, 5 -7 C 9 -4, 8 4, 0 9 Z" fill="#d93a44" stroke="#9e1f2a" strokeWidth=".9" />
      <path d="M-5 -7 L0 -4 L5 -7 L2 -9 L0 -7 L-2 -9 Z" fill="#4f9a3a" />{[[-2, -1], [2, 1], [-1, 4], [3, -3]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r=".7" fill="#ffe27a" />)}</g>
  ),
  potato: () => <g><path d={blob(rng(5), 8, 0.18, 9)} fill="#e7bf6a" stroke="#ad8434" strokeWidth=".9" /><path d={blob(rng(6), 5, 0.2, 8)} fill="#f4dd99" /></g>,
  squash: () => <g><rect x="-5" y="-5" width="10" height="10" rx="2" fill="#f0a23a" stroke="#b8711a" strokeWidth=".8" /><rect x="-3" y="-3" width="6" height="2" rx="1" fill="#f8c46e" /></g>,
  cream: () => <path d="M-10 0 C -10 -8, 8 -9, 8 -1 C 8 5, -4 6, -4 0 C -4 -4, 3 -4, 3 -1" stroke="#fffdf3" strokeWidth="2.4" fill="none" strokeLinecap="round" />,
  fish: () => <g><path d={blob(rng(12), 7, 0.2, 9)} fill="#fbf3e0" stroke="#d6c49a" strokeWidth=".8" /><path d="M-3 -2 q3 2 0 5 M1 -4 q3 2 0 5" stroke="#e8d7b0" strokeWidth=".8" fill="none" /></g>,
  parmesan: () => <rect x="-1.4" y="-.8" width="2.8" height="1.6" rx=".6" fill="#fff6d8" />,
}
const TOPPING_ALIASES = { parsley: 'herb', potato: 'potato', peas: 'pea', beans: 'bean', spinach: 'spinach', egg: 'egg' }

function Food({ kind, x = 0, y = 0, r = 0, s = 1, c }) {
  const f = F[TOPPING_ALIASES[kind] || kind]
  if (!f) return null
  const colourable = kind === 'pepper' || kind === 'lettuce'
  return <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${Math.round(r)}) scale(${s})`}>{colourable ? f(c) : f()}</g>
}

/** Scatter n pieces of one food inside radius R around (x, y). */
function Sprinkle({ kind, n, R, minD, x = 0, y = 0, rand, s = 1, c, avoid }) {
  return scatter(rand, n, R, minD, avoid).map(([px, py], i) => (
    <Food key={i} kind={kind} x={x + px} y={y + py} r={rand() * 360} s={s * (0.9 + rand() * 0.2)} c={c} />
  ))
}

// ------------------------------------------------------------------ mains (top-down, larger)
const MAIN = {
  chicken: (rand) => (
    <g>
      <path d={blob(rand, 34, 0.14, 12)} transform="scale(1.25 .9)" fill="#d99448" stroke="#9b5c24" strokeWidth="1.2" />
      <path d={blob(rand, 24, 0.18, 10)} transform="scale(1.25 .9)" fill="#e9ad5c" opacity=".7" />
      {[-18, -6, 6, 18].map((x) => <path key={x} d={`M${x - 8} -14 L${x + 6} 14`} stroke="#8a4f1c" strokeWidth="2.6" strokeLinecap="round" opacity=".55" />)}
      <Food kind="herb" x={-8} y={-6} r={20} /><Food kind="herb" x={10} y={4} r={-40} />
    </g>
  ),
  salmon: () => (
    <g>
      <rect x="-40" y="-22" width="80" height="44" rx="14" fill="#ee8459" stroke="#b04f2a" strokeWidth="1.2" />
      <rect x="-40" y="-22" width="80" height="44" rx="14" fill="url(#glaze)" opacity=".5" />
      {[-24, -10, 4, 18, 30].map((x) => <path key={x} d={`M${x} -20 q9 20 0 40`} stroke="#fbd3bd" strokeWidth="2" fill="none" opacity=".9" />)}
      <path d="M-40 14 Q0 26 40 14 L40 8 Q0 18 -40 8 Z" fill="#7a4a3a" opacity=".35" />
    </g>
  ),
  whitefish: () => (
    <g>
      <path d="M-44 -6 C -40 -22, 30 -24, 44 -8 C 48 6, 34 22, 0 22 C -30 22, -46 10, -44 -6 Z" fill="#f2dfae" stroke="#b9995a" strokeWidth="1.2" />
      {[-26, -12, 2, 16, 28].map((x) => <path key={x} d={`M${x} -16 q7 14 0 30`} stroke="#e2c98c" strokeWidth="1.6" fill="none" />)}
      {[[-20, -6], [6, 4], [22, -8], [-6, 10]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.6" fill="#c99a4a" opacity=".6" />)}
    </g>
  ),
  pork: () => (
    <g>
      <path d="M-42 -10 C -38 -28, 28 -30, 40 -12 C 48 4, 36 24, 4 26 C -10 27, -16 18, -26 18 C -40 18, -46 4, -42 -10 Z" fill="#d79a6c" stroke="#9a5f36" strokeWidth="1.2" />
      <path d="M-42 -10 C -38 -28, 28 -30, 40 -12" stroke="#f6e6d0" strokeWidth="4" fill="none" opacity=".8" />
      {[-20, -4, 12, 26].map((x) => <path key={x} d={`M${x - 8} -12 L${x + 6} 14`} stroke="#8a5028" strokeWidth="2.4" strokeLinecap="round" opacity=".55" />)}
    </g>
  ),
  porkslices: () => (
    <g>{[-30, -12, 6, 24].map((x, i) => (
      <g key={x} transform={`translate(${x} ${i % 2 ? 4 : -4}) rotate(${i * 8 - 12})`}>
        <ellipse rx="15" ry="17" fill="#c98058" stroke="#8e4f2c" strokeWidth="1.1" /><ellipse rx="11" ry="13" fill="#efc7a4" />
        <ellipse rx="5" ry="6" fill="#f3d6bb" opacity=".8" />
      </g>))}
    </g>
  ),
  beef: () => (
    <g>{[-30, -15, 0, 15, 30].map((x, i) => (
      <g key={x} transform={`translate(${x} ${Math.abs(i - 2) * 3}) rotate(${(i - 2) * 8})`}>
        <rect x="-8" y="-24" width="16" height="48" rx="5" fill="#6e3220" stroke="#43190d" strokeWidth="1" />
        <rect x="-5.5" y="-20" width="11" height="40" rx="4" fill="#c45a52" /><rect x="-3" y="-14" width="6" height="28" rx="3" fill="#d97a6e" />
      </g>))}
      <Food kind="herb" x={-6} y={-28} /><Food kind="herb" x={20} y={26} r={60} />
    </g>
  ),
  scallops: () => (
    <g>{[[-26, -6], [0, 8], [26, -6], [0, -22]].map(([x, y], i) => (
      <g key={i} transform={`translate(${x} ${y})`}>
        <circle r="13" fill="#f8ead0" stroke="#c9ad7a" strokeWidth="1" /><circle r="9.5" fill="#e3a245" opacity=".85" /><circle r="5" fill="#efbe6e" />
      </g>))}
    </g>
  ),
  wholechicken: () => (
    <g>
      <ellipse cx="-30" cy="22" rx="15" ry="10" transform="rotate(30 -30 22)" fill="#cf8a3e" stroke="#8e5520" strokeWidth="1.1" />
      <ellipse cx="30" cy="22" rx="15" ry="10" transform="rotate(-30 30 22)" fill="#cf8a3e" stroke="#8e5520" strokeWidth="1.1" />
      <ellipse rx="40" ry="32" fill="#d8953f" stroke="#8e5520" strokeWidth="1.2" />
      <path d="M0 -30 L0 30" stroke="#b77630" strokeWidth="1.6" />
      <ellipse cx="-14" cy="-6" rx="14" ry="18" fill="#e8ad5a" opacity=".7" /><ellipse cx="14" cy="-6" rx="14" ry="18" fill="#e8ad5a" opacity=".7" />
      {[[-20, -14], [16, -18], [-8, 12], [22, 8]].map(([x, y], i) => <Food key={i} kind="herb" x={x} y={y} r={i * 50} />)}
    </g>
  ),
  stuffedpeppers: () => (
    <g>{[[-22, '#d9412f'], [22, '#f2b632']].map(([x, c]) => (
      <g key={x} transform={`translate(${x} 0)`}>
        <ellipse rx="22" ry="28" fill={c} stroke={line(c)} strokeWidth="1.2" /><ellipse rx="17" ry="22" fill="#c98a5a" />
        {[[-6, -8], [5, -2], [-4, 8], [6, 10], [0, -14]].map(([a, b], i) => <circle key={i} cx={a} cy={b} r="2.6" fill={i % 2 ? '#8a4a2a' : '#f3e3b8'} />)}
        <rect x="-3" y="-34" width="6" height="8" rx="2" fill="#4f8a2a" />
      </g>))}
    </g>
  ),
}

// ------------------------------------------------------------------ sides (cluster around the origin)
function Side({ kind, rand }) {
  switch (kind) {
    case 'rice': case 'quinoa': {
      const c = kind === 'rice' ? '#fbf8ee' : '#efe0b8'
      return <g><path d={blob(rand, 24, 0.12)} fill={c} stroke={shade(c, -0.2)} strokeWidth="1" />
        {scatter(rand, 26, 20, 4).map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx="2.2" ry="1" transform={`rotate(${(i * 47) % 180} ${x} ${y})`} fill={shade(c, -0.12)} />)}
        {kind === 'rice' && <Food kind="greenonion" x={4} y={-4} />}</g>
    }
    case 'mash':
      return <g><path d={blob(rand, 24, 0.1)} fill="#f8ecc8" stroke="#d6c08a" strokeWidth="1" />
        <path d="M-12 0 C -12 -10, 10 -12, 10 -2 C 10 6, -4 8, -4 0" stroke="#e8d6a0" strokeWidth="1.8" fill="none" />
        <rect x="-4" y="-6" width="9" height="7" rx="1.5" fill="#ffe27a" stroke="#d9b42f" strokeWidth=".8" /></g>
    case 'broccoli': return <g>{scatter(rand, 4, 14, 13).map(([x, y], i) => <Food key={i} kind="broccoli" x={x} y={y} r={rand() * 360} s={1.05} />)}</g>
    case 'carrot': return <Sprinkle kind="carrot" n={7} R={18} minD={11} rand={rand} />
    case 'potato': return <Sprinkle kind="potato" n={5} R={18} minD={14} rand={rand} />
    case 'greenbeans':
      return <g>{[...Array(7)].map((_, i) => <rect key={i} x={-26} y={-12 + i * 3.6} width="52" height="4.4" rx="2.2" transform={`rotate(${-8 + i * 2.5})`} fill={i % 2 ? '#4f9a3a' : '#5fae44'} stroke="#2f6b22" strokeWidth=".6" />)}</g>
    case 'apple':
      return <g>{[-14, 0, 14].map((x, i) => <g key={x} transform={`translate(${x} ${i === 1 ? -4 : 2}) rotate(${(i - 1) * 25})`}>
        <path d="M-12 4 A12 12 0 0 1 12 4 Z" fill="#fff1cf" stroke="#b8312a" strokeWidth="2.4" /><circle cx="-2" cy="-1" r=".9" fill="#5a3a22" /><circle cx="2" cy="-1" r=".9" fill="#5a3a22" /></g>)}</g>
    case 'squash': return <Sprinkle kind="squash" n={7} R={18} minD={11} rand={rand} />
    case 'fiddlehead':
      return <g>{scatter(rand, 4, 14, 13).map(([x, y], i) => <path key={i} transform={`translate(${x} ${y}) rotate(${i * 70})`} d="M0 0 C 0 -6, 6 -6, 6 0 C 6 5, -2 5, -2 -1 M-2 -1 C -2 -10, 14 -10, 14 2" stroke="#3f8a35" strokeWidth="2.6" fill="none" strokeLinecap="round" />)}</g>
    case 'lemon': return <Food kind="lemon" r={-20} s={1.2} />
    case 'salad':
      return <g>{scatter(rand, 4, 12, 11).map(([x, y], i) => <Food key={i} kind="lettuce" x={x} y={y} r={rand() * 360} s={0.75} c={i % 2 ? '#7cbf4a' : '#5ea83c'} />)}
        <Food kind="tomato" x={-6} y={4} s={0.8} /><Food kind="cucumber" x={8} y={-6} s={0.8} /></g>
    case 'fries':
      return <g>{[...Array(11)].map((_, i) => <rect key={i} x={-3} y={-20} width="6.5" height="40" rx="1.6" transform={`rotate(${-50 + i * 11} 0 0) translate(${(i % 3) * 4 - 4} 0)`} fill={i % 2 ? '#f5c84a' : '#f0bb36'} stroke="#c78f1a" strokeWidth=".7" />)}</g>
    default: return null
  }
}

// ------------------------------------------------------------------ vessels
function Shadow({ r, rx, ry, x = 0, y = 0, sid }) {
  return <ellipse cx={x + 4} cy={y + 7} rx={rx || r} ry={ry || r} fill="#3a2a1a" opacity=".18" filter={`url(#${sid}-soft)`} />
}

function Plate({ sid, children, r = 92, rim = '#fbfaf6' }) {
  return (
    <g transform={`translate(${CX} ${CY})`}>
      <Shadow r={r} sid={sid} />
      <circle r={r} fill={rim} stroke="#d9d3c6" strokeWidth="1" />
      <circle r={r} fill={`url(#${sid}-rim)`} />
      <circle r={r - 18} fill="#ffffff" stroke="#e6e0d3" strokeWidth="1" />
      <g clipPath={`url(#${sid}-well)`}>{children}</g>
    </g>
  )
}

const BOWL_COLORS = ['#f4efe4', '#dfeee8', '#f6e3d6', '#e1e8f2', '#f3ead0', '#2f3a36']
function Bowl({ sid, seed, fill, children, r = 88 }) {
  const c = BOWL_COLORS[seed % BOWL_COLORS.length]
  return (
    <g transform={`translate(${CX} ${CY})`}>
      <Shadow r={r} sid={sid} />
      <circle r={r} fill={c} stroke={shade(c, -0.25)} strokeWidth="1.2" />
      <circle r={r} fill={`url(#${sid}-rim)`} />
      <circle r={r - 14} fill={shade(c, -0.08)} />
      <circle r={r - 16} fill={fill} stroke={shade(fill, -0.18)} strokeWidth="1" />
      <circle r={r - 16} fill={`url(#${sid}-liquid)`} />
      <g clipPath={`url(#${sid}-bowl)`}>{children}</g>
    </g>
  )
}

function Spoon({ x = 96, y = -40, r = 35 }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r})`}>
      <ellipse cx="0" cy="0" rx="10" ry="14" fill="#d9d6cf" stroke="#9e9a90" strokeWidth="1" />
      <ellipse cx="-2" cy="-3" rx="4" ry="6" fill="#f3f1ec" opacity=".8" />
      <rect x="-3" y="12" width="6" height="58" rx="3" fill="#d9d6cf" stroke="#9e9a90" strokeWidth="1" />
    </g>
  )
}
function Chopsticks() {
  return <g transform="translate(-30 -96) rotate(28)">{[0, 9].map((o) => <rect key={o} x={o} y="0" width="5" height="150" rx="2.5" fill="#c08a52" stroke="#86592c" strokeWidth=".9" />)}</g>
}
function Cutlery() {
  return (
    <g>
      <g transform="translate(36 48)">
        <rect x="-3" y="0" width="6" height="150" rx="3" fill="#cfccc4" stroke="#9e9a90" strokeWidth=".9" />
        {[-6, -2, 2, 6].map((x) => <rect key={x} x={x - 1} y="-26" width="2" height="30" rx="1" fill="#cfccc4" stroke="#9e9a90" strokeWidth=".6" />)}
      </g>
      <g transform="translate(286 30)">
        <path d="M-4 0 L4 0 L5 96 C 5 112, -5 112, -5 96 Z" fill="#dcd9d2" stroke="#9e9a90" strokeWidth=".9" />
        <rect x="-3.5" y="100" width="7" height="90" rx="3.5" fill="#cfccc4" stroke="#9e9a90" strokeWidth=".9" />
      </g>
    </g>
  )
}
function Board({ sid, w = 236, h = 168, round = false, children }) {
  return (
    <g transform={`translate(${CX} ${CY})`}>
      {round ? <Shadow r={96} sid={sid} /> : <Shadow rx={w / 2} ry={h / 2} sid={sid} />}
      {round ? (
        <g><rect x="80" y="-11" width="70" height="22" rx="11" fill="#c08850" stroke="#8a5a2c" strokeWidth="1.1" />
          <circle r="96" fill="#c99358" stroke="#8a5a2c" strokeWidth="1.2" /><circle r="96" fill={`url(#${sid}-grain)`} /></g>
      ) : (
        <g><rect x={-w / 2} y={-h / 2} width={w} height={h} rx="16" fill="#cf9a5e" stroke="#8a5a2c" strokeWidth="1.2" />
          <rect x={-w / 2} y={-h / 2} width={w} height={h} rx="16" fill={`url(#${sid}-grain)`} />
          <circle cx={w / 2 - 16} cy={-h / 2 + 16} r="5" fill="#8a5a2c" opacity=".5" /></g>
      )}
      {children}
    </g>
  )
}
function Skillet({ sid, children }) {
  return (
    <g transform={`translate(${CX - 10} ${CY})`}>
      <Shadow r={90} sid={sid} />
      <rect x="80" y="-10" width="80" height="20" rx="10" fill="#2b2826" stroke="#151312" strokeWidth="1" />
      <circle r="90" fill="#33302d" stroke="#151312" strokeWidth="1.2" />
      <circle r="78" fill="#4a4642" />
      <g clipPath={`url(#${sid}-pan)`}>{children}</g>
    </g>
  )
}
function BakingDish({ sid, children }) {
  return (
    <g transform={`translate(${CX} ${CY})`}>
      <Shadow rx={130} ry={80} sid={sid} />
      {[-138, 118].map((x) => <rect key={x} x={x} y="-22" width="20" height="44" rx="8" fill="#f1ece2" stroke="#b9b1a0" strokeWidth="1" />)}
      <rect x="-124" y="-84" width="248" height="168" rx="22" fill="#f6f2ea" stroke="#b9b1a0" strokeWidth="1.2" />
      <rect x="-108" y="-68" width="216" height="136" rx="14" fill="#e4dccb" />
      {children}
    </g>
  )
}

// ------------------------------------------------------------------ dish bodies
function PlateDish({ d, sid, rand }) {
  const sides = d.s || []
  const spots = [[-40, -26], [-34, 36], [34, -44]]
  return (
    <Plate sid={sid}>
      {sides.slice(0, 3).map((k, i) => <g key={i} transform={`translate(${spots[i][0]} ${spots[i][1]})`}><Side kind={k} rand={rand} /></g>)}
      <g transform="translate(16 12) scale(1.18)">
        <ellipse cx="3" cy="5" rx="40" ry="26" fill="#3a2a1a" opacity=".12" />
        {MAIN[d.p]?.(rand)}
      </g>
    </Plate>
  )
}

function SoupDish({ d, sid, seed, rand }) {
  const bits = (d.bits || []).filter((b) => b !== 'cream' && b !== 'parsley' && b !== 'spinach')
  const R = 56
  return (
    <g>
      <Bowl sid={sid} seed={seed} fill={d.top || '#f3d58a'}>
        {bits.map((b, i) => <Sprinkle key={b + i} kind={b} n={b === 'oats' || b === 'cereal' ? 14 : 6} R={R} minD={12} rand={rand} />)}
        {(d.bits || []).includes('cream') && <g transform="translate(-6 -4)"><Food kind="cream" s={2.2} /></g>}
        {(d.bits || []).some((b) => b === 'parsley' || b === 'spinach') && <Sprinkle kind="herb" n={9} R={R} minD={9} rand={rand} s={0.8} />}
      </Bowl>
      <g transform={`translate(${CX} ${CY})`}><Spoon x={94} y={-34} r={40} /></g>
    </g>
  )
}

function PastaDish({ d, sid, seed, rand }) {
  const sauce = d.sauce || '#c8442b'
  const penne = d.shape === 'penne'
  return (
    <Bowl sid={sid} seed={seed + 2} fill="#f1dc9a">
      {penne
        ? scatter(rand, 34, 60, 10).map(([x, y], i) => (
          <g key={i} transform={`translate(${x} ${y}) rotate(${rand() * 180})`}>
            <rect x="-9" y="-3.6" width="18" height="7.2" rx="1.5" fill={i % 3 ? '#f1cf6a' : shade(sauce, 0.35)} stroke="#c49a30" strokeWidth=".7" />
            <path d="M-6 -3.6 L-8 3.6 M0 -3.6 L-2 3.6 M6 -3.6 L4 3.6" stroke="#d9b24c" strokeWidth=".6" />
          </g>))
        : [...Array(9)].map((_, i) => <circle key={i} r={8 + i * 6.5} fill="none" stroke={i % 2 ? '#efd27c' : '#e6c462'} strokeWidth="3.2" strokeDasharray={`${30 + i * 8} ${8 + (i % 3) * 5}`} transform={`rotate(${i * 37})`} />)}
      <path d={blob(rand, penne ? 22 : 30, 0.22)} fill={sauce} stroke={shade(sauce, -0.25)} strokeWidth="1" opacity={penne ? 0.55 : 0.95} />
      {(d.extra || []).map((x, i) => {
        if (x === 'chicken') return <Sprinkle key={i} kind="chicken" n={5} R={36} minD={16} rand={rand} />
        if (x === 'sausage') return <Sprinkle key={i} kind="sausage" n={6} R={36} minD={13} rand={rand} />
        if (x === 'shrimp') return <Sprinkle key={i} kind="shrimp" n={5} R={34} minD={16} rand={rand} />
        if (x === 'broccoli') return <Sprinkle key={i} kind="broccoli" n={4} R={40} minD={18} rand={rand} s={0.8} />
        if (x === 'spinach') return <Sprinkle key={i} kind="spinach" n={5} R={42} minD={14} rand={rand} s={0.8} />
        if (x === 'tomato') return <Sprinkle key={i} kind="tomato" n={5} R={40} minD={14} rand={rand} s={0.8} />
        if (x === 'pepper') return <Sprinkle key={i} kind="pepper" n={5} R={38} minD={14} rand={rand} c="#f2b632" />
        if (x === 'parsley') return <Sprinkle key={i} kind="herb" n={8} R={30} minD={8} rand={rand} />
        return null
      })}
      <Sprinkle kind="parmesan" n={24} R={34} minD={4} rand={rand} />
    </Bowl>
  )
}

/** Poke-style: rice in the middle, each topping in its own wedge around it. */
function RiceBowl({ d, sid, seed, rand, noodles }) {
  const tops = (d.top || []).slice(0, 4)
  return (
    <g>
      <Bowl sid={sid} seed={seed} fill={noodles ? '#f0dfb0' : '#fbf8ee'}>
        {noodles
          ? [...Array(13)].map((_, i) => <path key={i} d={`M-80 ${-60 + i * 10} q10 -6 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0`} stroke={i % 2 ? '#e7cf8c' : '#f3e1aa'} strokeWidth="4" fill="none" />)
          : scatter(rand, 70, 70, 6).map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx="2.4" ry="1.1" transform={`rotate(${(i * 53) % 180} ${x} ${y})`} fill="#e9e2cf" />)}
        {tops.map((k, i) => {
          const a = (i / tops.length) * Math.PI * 2 - Math.PI / 2
          const cx = Math.cos(a) * 38, cy = Math.sin(a) * 38
          const kind = { beef: 'beef', chicken: 'chicken', salmon: 'salmon', pepper: 'pepper' }[k] || k
          return <Sprinkle key={k} kind={kind} n={kind === 'corn' || kind === 'pea' || kind === 'bean' || kind === 'peas' || kind === 'beans' ? 14 : 5} R={18} minD={kind === 'corn' || kind === 'peas' || kind === 'beans' ? 6 : 11} x={cx} y={cy} rand={rand} c={i % 2 ? '#f2b632' : '#d9412f'} />
        })}
        <Sprinkle kind="greenonion" n={5} R={14} minD={7} rand={rand} />
      </Bowl>
      <g transform={`translate(${CX} ${CY})`}><Chopsticks /></g>
    </g>
  )
}

function SaladDish({ d, sid, seed, rand }) {
  return (
    <Bowl sid={sid} seed={seed + 1} fill="#dfeccb">
      {scatter(rand, 9, 50, 18).map(([x, y], i) => <Food key={i} kind="lettuce" x={x} y={y} r={rand() * 360} s={1.05} c={['#7cbf4a', '#5ea83c', '#94cf62'][i % 3]} />)}
      {(d.top || []).map((k, i) => {
        const kind = { chicken: 'chicken', beef: 'beef', salmon: 'salmon' }[k] || k
        return <Sprinkle key={i} kind={kind} n={kind === 'chickpea' ? 9 : 5} R={46} minD={12} rand={rand} />
      })}
      {(d.top || []).includes('feta') && <Sprinkle kind="olive" n={4} R={44} minD={14} rand={rand} />}
    </Bowl>
  )
}

function TacoDish({ d, sid, rand }) {
  return (
    <Plate sid={sid}>
      {[-34, 0, 34].map((x, i) => (
        <g key={x} transform={`translate(${x} ${i === 1 ? -4 : 4}) rotate(-12)`}>
          <ellipse cx="3" cy="4" rx="18" ry="50" fill="#3a2a1a" opacity=".12" />
          <ellipse rx="18" ry="50" fill="#f2c45a" stroke="#c18f24" strokeWidth="1.1" />
          <ellipse rx="11" ry="44" fill={d.slaw ? '#eef5d6' : '#7cbf4a'} />
          {scatter(rand, 7, 9, 6).map(([a, b], j) => <circle key={j} cx={a * 0.7} cy={b * 4} r="3.6" fill={d.meat || '#9a5a33'} stroke={shade(d.meat || '#9a5a33', -0.3)} strokeWidth=".6" />)}
          {d.slaw ? [...Array(5)].map((_, j) => <path key={j} d={`M-6 ${-30 + j * 14} l10 4`} stroke="#9a4ab0" strokeWidth="1.8" strokeLinecap="round" />)
            : [-24, 0, 22].map((b) => <Food key={b} kind="tomato" x={2} y={b} s={0.55} />)}
          <path d="M-18 0 A18 50 0 0 1 18 0" fill="none" stroke="#e5b444" strokeWidth="1" opacity=".7" />
        </g>
      ))}
      <Food kind="lemon" x={46} y={-46} r={150} />
    </Plate>
  )
}

function BoardDish({ d, sid, rand }) {
  return (
    <Board sid={sid}>
      {d.fill === 'quesadilla'
        ? [[-60, 0, 0], [0, 0, 180], [60, 0, 0]].map(([x, y, r]) => (
          <g key={x} transform={`translate(${x} ${y}) rotate(${r})`}>
            <path d="M-34 30 L0 -38 L34 30 Z" fill="#3a2a1a" opacity=".14" transform="translate(3 4)" />
            <path d="M-34 30 L0 -38 L34 30 Z" fill="#efcf86" stroke="#b98a35" strokeWidth="1.2" strokeLinejoin="round" />
            {scatter(rand, 6, 14, 8).map(([a, b], i) => <circle key={i} cx={a} cy={b + 8} r="2.2" fill="#c98b4d" opacity=".7" />)}
            <path d="M-30 28 Q-14 34 0 28 Q14 34 30 28" stroke="#f6c94a" strokeWidth="3" fill="none" />
          </g>))
        : [[-44, -4], [44, 4]].map(([x, y], i) => (
          <g key={x} transform={`translate(${x} ${y}) rotate(${i ? 8 : -8})`}>
            <rect x="-26" y="-50" width="52" height="100" rx="24" fill="#3a2a1a" opacity=".12" transform="translate(3 4)" />
            <rect x="-26" y="-50" width="52" height="100" rx="24" fill="#f1dca4" stroke="#b9995a" strokeWidth="1.2" />
            <circle cy={i ? 46 : -46} r="22" fill="#f1dca4" stroke="#b9995a" strokeWidth="1" />
            <circle cy={i ? 46 : -46} r="17" fill="#8a4a2b" />
            {scatter(rand, 6, 13, 6).map(([a, b], j) => <circle key={j} cx={a} cy={(i ? 46 : -46) + b} r="3" fill={['#f6cf3e', '#3b2a2a', '#f2f0e4', '#7cbf4a'][j % 4]} />)}
          </g>))}
      <g transform="translate(82 -50)"><circle r="20" fill="#f6f2ea" stroke="#b9b1a0" strokeWidth="1" /><circle r="15" fill="#c8442b" />
        {scatter(rand, 5, 10, 5).map(([a, b], i) => <circle key={i} cx={a} cy={b} r="1.8" fill="#f7d98a" />)}</g>
    </Board>
  )
}

function PizzaDish({ sid, rand }) {
  const cheese = blob(rand, 64, 0.06, 18)
  const toppings = [
    ...scatter(rand, 7, 50, 20).map((p) => ['mushroom', ...p]),
  ]
  const avoid = toppings.map(([, x, y]) => [x, y, 15])
  const peppers = scatter(rand, 6, 52, 18, avoid).map((p) => ['pepper', ...p])
  const avoid2 = [...avoid, ...peppers.map(([, x, y]) => [x, y, 14])]
  const olives = scatter(rand, 7, 54, 14, avoid2).map((p) => ['olive', ...p])
  const avoid3 = [...avoid2, ...olives.map(([, x, y]) => [x, y, 10])]
  const basil = scatter(rand, 5, 50, 16, avoid3).map((p) => ['basil', ...p])
  return (
    <Board sid={sid} round>
      <circle r="80" fill="#3a2a1a" opacity=".15" transform="translate(3 4)" />
      <circle r="80" fill="#e3a858" stroke="#a96f2a" strokeWidth="1.2" />
      {scatter(rand, 28, 76, 9).filter(([x, y]) => x * x + y * y > 66 * 66).map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2" fill="#b97a34" opacity=".55" />)}
      <circle r="68" fill="#c9442e" />
      <path d={cheese} fill="#f8dc8a" />
      {scatter(rand, 16, 56, 12).map(([x, y], i) => <path key={i} transform={`translate(${x} ${y})`} d={blob(rand, 5, 0.3, 7)} fill="#f2c45a" opacity=".7" />)}
      {[...toppings, ...peppers, ...olives].map(([k, x, y], i) => (
        <Food key={i} kind={k} x={x} y={y} r={rand() * 360} s={k === 'pepper' ? 0.8 : 1} c={i % 2 ? '#3f8a35' : '#d9412f'} />
      ))}
      {basil.map(([, x, y], i) => <g key={'b' + i} transform={`translate(${x} ${y}) rotate(${rand() * 360})`}><path d="M0 -8 C 6 -5, 6 4, 0 8 C -6 4, -6 -5, 0 -8 Z" fill="#3f8a35" stroke="#24521f" strokeWidth=".7" /><path d="M0 -7 L0 7" stroke="#6fb05a" strokeWidth=".7" /></g>)}
      {[0, 60, 120].map((r) => <line key={r} x1="-80" y1="0" x2="80" y2="0" transform={`rotate(${r + 15})`} stroke="#8a4a20" strokeWidth="1" opacity=".35" />)}
    </Board>
  )
}

function BurgerDish({ sid, rand }) {
  return (
    <Plate sid={sid}>
      <g transform="translate(36 22)"><Side kind="fries" rand={rand} /></g>
      <g transform="translate(-22 -8)">
        <circle r="46" fill="#3a2a1a" opacity=".16" transform="translate(4 5)" />
        <path d={blob(rand, 48, 0.08, 16)} fill="#7cbf4a" stroke="#4f8a2a" strokeWidth="1" />
        <path d="M-36 20 L-10 46 L-40 40 Z" fill="#f6c94a" stroke="#c99a1c" strokeWidth=".8" />
        <circle r="42" fill="#d98e3e" stroke="#9b5c1e" strokeWidth="1.2" />
        <circle r="42" fill="url(#glaze)" opacity=".55" />
        {scatter(rand, 22, 34, 9).map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx="2.4" ry="1.3" transform={`rotate(${(i * 41) % 180} ${x} ${y})`} fill="#fff6dc" stroke="#d9c39a" strokeWidth=".4" />)}
      </g>
      <g transform="translate(-44 46)"><circle r="14" fill="#f6f2ea" stroke="#b9b1a0" strokeWidth="1" /><circle r="10" fill="#c8302a" /></g>
    </Plate>
  )
}

function MusselsDish({ sid, rand }) {
  return (
    <g transform={`translate(${CX} ${CY})`}>
      <Shadow r={92} sid={sid} />
      {[-104, 86].map((x) => <rect key={x} x={x} y="-12" width="18" height="24" rx="8" fill="#26292c" stroke="#111" strokeWidth="1" />)}
      <circle r="92" fill="#2f3337" stroke="#111" strokeWidth="1.2" />
      <circle r="82" fill="#efd8a0" />
      <g clipPath={`url(#${sid}-pot)`}>
        {scatter(rand, 20, 72, 22).map(([x, y], i) => (
          <g key={i} transform={`translate(${x} ${y}) rotate(${rand() * 360})`}>
            <ellipse cx="2" cy="3" rx="13" ry="7" fill="#3a2a1a" opacity=".2" />
            <ellipse rx="13" ry="7.5" fill="#26243a" stroke="#0f0e1a" strokeWidth=".8" />
            <ellipse rx="10" ry="5" fill="#f2a865" /><ellipse cx="-2" cy="-1" rx="5" ry="2" fill="#f8c78f" />
          </g>))}
        <Sprinkle kind="herb" n={12} R={70} minD={14} rand={rand} />
        <Food kind="lemon" x={30} y={-40} r={200} s={1.2} />
      </g>
    </g>
  )
}

function SkilletDish({ d, sid, rand }) {
  return (
    <Skillet sid={sid}>
      {d.fill === 'frittata' ? (
        <g>
          <circle r="74" fill="#f2c94e" />
          {scatter(rand, 18, 66, 9).map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4" fill="#e3a83a" opacity=".55" />)}
          <Sprinkle kind="spinach" n={6} R={58} minD={20} rand={rand} s={0.9} />
          <Sprinkle kind="potato" n={5} R={56} minD={22} rand={rand} s={0.8} />
          <Sprinkle kind="tomato" n={5} R={58} minD={20} rand={rand} s={0.8} />
          {[30, 90, 150].map((r) => <line key={r} x1="-74" y1="0" x2="74" y2="0" transform={`rotate(${r})`} stroke="#c9952a" strokeWidth="1.2" opacity=".6" />)}
        </g>
      ) : (
        <g>
          {scatter(rand, 9, 54, 30).map(([x, y], i) => (
            <g key={i} transform={`translate(${x} ${y}) rotate(${rand() * 360})`}>
              <path d="M-18 6 A18 16 0 0 1 18 6 Z" fill="#3a2a1a" opacity=".2" transform="translate(2 3)" />
              <path d="M-18 6 A18 16 0 0 1 18 6 Z" fill="#f1d08e" stroke="#b98a35" strokeWidth="1" />
              <path d="M-15 4 Q0 -8 15 4" stroke="#d9a650" strokeWidth="2" fill="none" />
              <path d="M-12 -2 Q-6 -8 0 -6" stroke="#c48a3a" strokeWidth="1.4" fill="none" opacity=".6" />
            </g>))}
          <Sprinkle kind="greenonion" n={10} R={62} minD={12} rand={rand} />
          <Sprinkle kind="sausage" n={6} R={60} minD={20} rand={rand} />
          <g transform="translate(-34 -38)"><path d={blob(rand, 12, 0.2)} fill="#fffdf3" stroke="#e1d9c6" strokeWidth=".8" /></g>
        </g>
      )}
    </Skillet>
  )
}

function CasseroleDish({ sid, rand }) {
  return (
    <BakingDish sid={sid}>
      <rect x="-104" y="-64" width="208" height="128" rx="12" fill="#f1d796" />
      {[...Array(60)].map((_, i) => {
        const x = -92 + (i % 10) * 20.5 + (Math.floor(i / 10) % 2) * 9 + (rand() - 0.5) * 6
        const y = -54 + Math.floor(i / 10) * 21.5 + (rand() - 0.5) * 6
        return (
          <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
            <path d={blob(rand, 10, 0.25, 8)} fill="#ecc46e" />
            <path d={blob(rand, 5, 0.3, 7)} transform="translate(-2 -2)" fill={rand() > 0.5 ? '#c98a36' : '#b8742a'} opacity=".75" />
          </g>
        )
      })}
      <Sprinkle kind="herb" n={8} R={56} minD={18} rand={rand} />
    </BakingDish>
  )
}

function ParfaitDish({ sid, rand }) {
  return (
    <g transform={`translate(${CX} ${CY})`}>
      <Shadow r={70} sid={sid} />
      <circle r="70" fill="#e8f2f6" stroke="#a9c3cf" strokeWidth="1.4" />
      <circle r="70" fill="url(#glassShine)" />
      <circle r="62" fill="#fffaf0" />
      <path d={blob(rand, 30, 0.2)} fill="#d6a85e" transform="translate(-14 10)" />
      {scatter(rand, 12, 26, 7).map(([x, y], i) => <circle key={i} cx={x - 14} cy={y + 10} r="3" fill="#b07a32" />)}
      <Sprinkle kind="blueberry" n={9} R={50} minD={11} rand={rand} />
      <Sprinkle kind="strawberry" n={3} R={36} minD={22} x={14} y={-12} rand={rand} />
      <Spoon x={62} y={-50} r={40} />
    </g>
  )
}

function SnackBowl({ d, sid, seed, rand }) {
  const popcorn = d.fill === 'popcorn'
  return (
    <Bowl sid={sid} seed={seed} fill={popcorn ? '#f3dca0' : '#d9b47a'}>
      {popcorn
        ? scatter(rand, 40, 66, 13).map(([x, y], i) => (
          <g key={i} transform={`translate(${x} ${y}) rotate(${rand() * 360})`}>
            {[[0, 0, 6], [6, -3, 5], [-5, -3, 4.8], [2, 5, 4.4]].map(([a, b, r], j) => <circle key={j} cx={a} cy={b} r={r} fill={j % 2 ? '#fff6d6' : '#fffbea'} stroke="#cdbb86" strokeWidth=".7" />)}
            <circle cx="1" cy="1" r="2" fill="#e8a83a" /><circle cx="-3" cy="-4" r="1" fill="#f2c45a" />
          </g>))
        : scatter(rand, 46, 66, 10).map(([x, y], i) => {
          const k = i % 5
          return k === 0 ? <rect key={i} x={x - 4} y={y - 4} width="8" height="8" rx="2" fill={['#d9412f', '#f2b632', '#3a7ac8'][i % 3]} stroke="#333" strokeWidth=".4" />
            : <ellipse key={i} cx={x} cy={y} rx={k === 1 ? 6 : 4.5} ry={k === 1 ? 4 : 3} transform={`rotate(${rand() * 180} ${x} ${y})`} fill={['', '#c98b4d', '#e9c27a', '#7b4a2a', '#5f9a4a'][k]} stroke="#6b4a2a" strokeWidth=".5" />
        })}
    </Bowl>
  )
}

// ---- spread: lunchbox and breakfast pieces, laid out on a plate or board
const PIECE = {
  toast: ({ top }) => (
    <g><path d="M-26 22 L-26 -12 C -32 -28, -12 -34, 0 -28 C 12 -34, 32 -28, 26 -12 L26 22 Z" fill="#c9843e" stroke="#8e5520" strokeWidth="1.1" strokeLinejoin="round" />
      <path d="M-21 18 L-21 -10 C -25 -22, -10 -28, 0 -22 C 10 -28, 25 -22, 21 -10 L21 18 Z" fill={top || '#f2d49a'} /></g>
  ),
  banana: () => <g transform="scale(1.4)">{F.banana()}</g>,
  scramble: () => <g transform="scale(1.6)">{F.scramble()}</g>,
  bagel: ({ top = '#d6303f' }) => (
    <g><circle r="30" fill="#c98438" stroke="#8e5520" strokeWidth="1.1" /><circle r="24" fill={top} opacity=".92" />
      <circle r="8" fill="#f4ead6" stroke="#8e5520" strokeWidth="1" /></g>
  ),
  wrap: ({ fill = ['#5fb04a', '#f7d27a', '#e8473a'] }) => (
    <g><circle r="22" fill="#f1dca4" stroke="#b9995a" strokeWidth="1.1" /><circle r="17" fill="#f6e7c1" />
      {fill.map((c, i) => <path key={i} d={blob(rng(i + 3), 6.5, 0.3, 7)} transform={`translate(${[-6, 5, 0][i]} ${[-3, -3, 6][i]})`} fill={c} />)}
      <path d="M-22 0 A22 22 0 0 1 0 -22" stroke="#e6c98a" strokeWidth="1.2" fill="none" /></g>
  ),
  sandwich: ({ layer = '#f3b2a6' }) => (
    <g><path d="M-30 26 L-30 -26 L30 26 Z" fill="#7cbf4a" transform="translate(-3 -3)" />
      <path d="M-30 26 L-30 -26 L30 26 Z" fill="#e9c98a" stroke="#a9813a" strokeWidth="1.1" strokeLinejoin="round" />
      <path d="M-25 21 L-25 -14 L16 21 Z" fill="#f8e6c0" /><path d="M-30 26 L30 26" stroke={layer} strokeWidth="4" /></g>
  ),
  apple: () => <g transform="scale(1.3)"><path d="M-12 4 A12 12 0 0 1 12 4 Z" fill="#fff1cf" stroke="#b8312a" strokeWidth="2.4" /><circle cx="-2" cy="-1" r=".9" fill="#5a3a22" /><circle cx="2" cy="-1" r=".9" fill="#5a3a22" /></g>,
  cheesestring: () => <rect x="-5" y="-28" width="10" height="56" rx="5" fill="#fbf2d6" stroke="#cfbf8a" strokeWidth="1" />,
  carrot: () => <rect x="-4.5" y="-22" width="9" height="44" rx="4.5" fill="#f08a2c" stroke="#b85f17" strokeWidth="1" />,
  dip: ({ c = '#ead3a2' }) => (
    <g><circle r="24" fill="#f6f2ea" stroke="#b9b1a0" strokeWidth="1.1" /><circle r="19" fill={c} />
      <path d="M-10 -2 C -10 -10, 8 -11, 8 -3 C 8 3, -2 4, -2 -1" stroke={shade(c, -0.15)} strokeWidth="1.6" fill="none" /><circle cx="2" cy="2" r="2.4" fill="#b0602a" /></g>
  ),
  cracker: () => <g><rect x="-17" y="-17" width="34" height="34" rx="3" fill="#e6b465" stroke="#a9762e" strokeWidth="1" />{[[-8, -8], [8, -8], [-8, 8], [8, 8], [0, 0]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.6" fill="#b07a32" />)}</g>,
  ricecake: ({ top }) => (
    <g><circle r="28" fill="#f6ecd2" stroke="#cdb88a" strokeWidth="1" />{top && <path d={blob(rng(9), 20, 0.15)} fill={top} />}
      {[[-14, -8], [8, -14], [16, 6], [-4, 12], [-18, 8]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.6" fill="#e0cfa4" />)}</g>
  ),
  cup: ({ c = '#f7a8be' }) => <g><circle r="21" fill="#fffaf0" stroke="#cfc6b2" strokeWidth="1.1" /><circle r="17" fill={c} /><path d="M-8 -6 C -8 -12, 8 -12, 8 -4" stroke={shade(c, 0.3)} strokeWidth="2" fill="none" /></g>,
  strawberry: () => <g transform="scale(1.5)">{F.strawberry()}</g>,
  wholebanana: () => <path d="M-40 -8 C -24 18, 24 18, 40 -8 C 36 -4, 30 -2, 26 0 C 10 8, -10 8, -26 0 C -32 -2, -36 -4, -40 -8 Z" fill="#f6d34a" stroke="#b9952a" strokeWidth="1.1" />,
  popcorn: () => <g transform="scale(1.6)">{[[0, 0, 5], [5, -3, 4.2], [-4, -3, 4]].map(([a, b, r], j) => <circle key={j} cx={a} cy={b} r={r} fill="#fffbea" stroke="#d9cfae" strokeWidth=".6" />)}</g>,
  cheesecube: () => <g><rect x="-7" y="-7" width="14" height="14" rx="2" fill="#f2a83a" stroke="#b9761a" strokeWidth="1" /><rect x="-7" y="-7" width="14" height="4" rx="2" fill="#f7c46e" /></g>,
  grilledcheese: () => (
    <g><path d="M-30 26 L-30 -26 L30 26 Z" fill="#d9944a" stroke="#9a5c22" strokeWidth="1.1" strokeLinejoin="round" />
      <path d="M-30 26 L30 26" stroke="#f6c43a" strokeWidth="5" />{[[-20, 10], [-14, -4], [-4, 14]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.4" fill="#a9682a" opacity=".6" />)}</g>
  ),
}

const PIECE_SIZE = { banana: 7, popcorn: 9, cheesecube: 8, strawberry: 11, apple: 13, cheesestring: 6, carrot: 5, cracker: 17, toast: 24, bagel: 28, wrap: 21, sandwich: 22, dip: 22, ricecake: 26, cup: 20, wholebanana: 20, grilledcheese: 22, scramble: 14 }

function SpreadDish({ d, sid, seed, rand }) {
  const items = d.items || []
  // re-centre the layout on the vessel and keep every piece inside it
  const cx = items.reduce((a, it) => a + it[1], 0) / (items.length || 1)
  const cy = items.reduce((a, it) => a + it[2], 0) / (items.length || 1)
  const maxR = Math.max(1, ...items.map((it) => Math.hypot(it[1] - cx, it[2] - cy)))
  const onBoard = d.on === 'board' || d.on === 'soupside' || d.on === 'roundboard'
  const fit = Math.min(1.25, (onBoard ? 70 : 46) / maxR)
  const grow = onBoard ? 1.3 : 1.18
  const pieces = items.map(([kind, x, y, extra = {}], i) => {
    const P = PIECE[kind]
    if (!P) return null
    const px = (x - cx) * fit * (onBoard ? 1.25 : 1)
    const py = (y - cy) * fit
    const size = PIECE_SIZE[kind] || 16
    return (
      <g key={i} transform={`translate(${px.toFixed(1)} ${py.toFixed(1)}) rotate(${extra.r || 0}) scale(${grow})`}>
        <ellipse cx="2" cy="3" rx={size} ry={size * 0.9} fill="#3a2a1a" opacity=".16" filter={size > 10 ? `url(#${sid}-soft)` : undefined} />
        {P(extra)}
      </g>
    )
  })
  if (d.on === 'board' || d.on === 'roundboard') return <Board sid={sid} round={d.on === 'roundboard'}>{pieces}</Board>
  if (d.on === 'soupside') {
    return (
      <Board sid={sid}>
        <g transform="translate(-58 0)">
          <circle r="46" fill="#3a2a1a" opacity=".16" transform="translate(3 4)" />
          <circle r="46" fill="#f6f2ea" stroke="#b9b1a0" strokeWidth="1.1" /><circle r="38" fill="#c9442e" />
          <g transform="translate(-4 -2)"><Food kind="cream" s={1.4} /></g><Food kind="herb" x={10} y={10} />
        </g>
        <g transform="translate(40 0)">{pieces}</g>
      </Board>
    )
  }
  return <Plate sid={sid}>{pieces}</Plate>
}

function DishBody({ d, sid, seed }) {
  const rand = rng(seed)
  switch (d.v) {
    case 'plate': return <PlateDish d={d} sid={sid} rand={rand} />
    case 'soup': return <SoupDish d={d} sid={sid} seed={seed} rand={rand} />
    case 'pasta': return <PastaDish d={d} sid={sid} seed={seed} rand={rand} />
    case 'ricebowl': return <RiceBowl d={d} sid={sid} seed={seed} rand={rand} />
    case 'noodles': return <RiceBowl d={d} sid={sid} seed={seed} rand={rand} noodles />
    case 'salad': return <SaladDish d={d} sid={sid} seed={seed} rand={rand} />
    case 'taco': return <TacoDish d={d} sid={sid} rand={rand} />
    case 'board': return <BoardDish d={d} sid={sid} rand={rand} />
    case 'pizza': return <PizzaDish sid={sid} rand={rand} />
    case 'burger': return <BurgerDish sid={sid} rand={rand} />
    case 'mussels': return <MusselsDish sid={sid} rand={rand} />
    case 'pan': return <SkilletDish d={d} sid={sid} rand={rand} />
    case 'dish': return <CasseroleDish sid={sid} rand={rand} />
    case 'parfait': return <ParfaitDish sid={sid} rand={rand} />
    case 'snackbowl': return <SnackBowl d={d} sid={sid} seed={seed} rand={rand} />
    case 'spread': return <SpreadDish d={d} sid={sid} seed={seed} rand={rand} />
    default: return <PlateDish d={{ p: 'chicken', s: ['rice', 'broccoli'] }} sid={sid} rand={rand} />
  }
}

const NEEDS_CUTLERY = new Set(['plate', 'taco', 'burger', 'spread'])

export function DishArt({ k, className = '' }) {
  const raw = useId()
  const sid = 'd' + raw.replace(/[^a-zA-Z0-9]/g, '')
  const seed = hash(k)
  const d = DISH[k] || { v: 'plate', p: 'chicken', s: ['rice', 'broccoli'] }
  const [cloth, weave] = TABLE[seed % TABLE.length]
  return (
    <svg viewBox="0 0 320 240" className={className} role="img" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <defs>
        <filter id={`${sid}-soft`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5" /></filter>
        <pattern id={`${sid}-linen`} width="6" height="6" patternUnits="userSpaceOnUse">
          <path d="M0 3 H6 M3 0 V6" stroke={weave} strokeWidth="1" opacity=".55" />
        </pattern>
        <pattern id={`${sid}-grain`} width="240" height="10" patternUnits="userSpaceOnUse">
          <path d="M0 5 Q60 2 120 5 T240 5" stroke="#9e6a36" strokeWidth=".9" fill="none" opacity=".35" />
        </pattern>
        <radialGradient id={`${sid}-rim`} cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#ffffff" stopOpacity=".55" /><stop offset=".7" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="1" stopColor="#000000" stopOpacity=".08" />
        </radialGradient>
        <radialGradient id={`${sid}-liquid`} cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor="#ffffff" stopOpacity=".28" /><stop offset=".6" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="1" stopColor="#000000" stopOpacity=".12" />
        </radialGradient>
        <linearGradient id="glaze" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffffff" stopOpacity=".5" /><stop offset=".5" stopColor="#ffffff" stopOpacity="0" /></linearGradient>
        <radialGradient id="glassShine" cx="35%" cy="30%" r="70%"><stop offset="0" stopColor="#ffffff" stopOpacity=".7" /><stop offset=".5" stopColor="#ffffff" stopOpacity="0" /></radialGradient>
        <clipPath id={`${sid}-well`}><circle r="73" /></clipPath>
        <clipPath id={`${sid}-bowl`}><circle r="72" /></clipPath>
        <clipPath id={`${sid}-pan`}><circle r="78" /></clipPath>
        <clipPath id={`${sid}-pot`}><circle r="82" /></clipPath>
      </defs>
      <rect width="320" height="240" fill={cloth} />
      <rect width="320" height="240" fill={`url(#${sid}-linen)`} />
      {NEEDS_CUTLERY.has(d.v) && d.on !== 'board' && d.on !== 'roundboard' && d.on !== 'soupside' && (
        <g>
          <rect x="-20" y="150" width="90" height="110" rx="6" transform="rotate(-8 25 205)" fill="#fbf8f1" stroke={weave} strokeWidth="1" />
          <Cutlery />
        </g>
      )}
      <DishBody d={d} sid={sid} seed={seed} />
    </svg>
  )
}
