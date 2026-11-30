export { DishArt } from './dishart'
import { EXTRA_DISH } from './dishes_extra'

/**
 * Hand-built SVG food illustrations (outlined, flat colour, friendly). Every recipe is composed
 * from a vessel (plate, bowl, pan, board...) plus the foods in it, so the art always matches the dish
 * and stays crisp at any size. No external images needed.
 */

const O = '#2b2622' // outline
const SW = 2.6

const BG = ['#e6f6d5', '#d9f3e6', '#fde6d4', '#fbefc6', '#dcecf7', '#f8dfe6']
const BOWLS = [['#f7a8be', '#e8879f'], ['#fffaf0', '#e9e1cf'], ['#8fd3c4', '#6dbaa9'], ['#ffd27a', '#f0b648'], ['#bcd8f5', '#93bde6']]
const hash = (s) => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)

// ---------------------------------------------------------------- small foods
const Broccoli = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-3 4 L-2 16 L4 16 L3 4 Z" fill="#9ccf5c" stroke={O} strokeWidth={SW} strokeLinejoin="round" />
    <g fill="#4f9a3a" stroke={O} strokeWidth={SW}>
      <circle cx="-8" cy="0" r="8" /><circle cx="8" cy="0" r="8" /><circle cx="0" cy="-7" r="9" />
    </g>
    <circle cx="-3" cy="-9" r="2" fill="#7cc057" /><circle cx="6" cy="-3" r="1.6" fill="#7cc057" />
  </g>
)
const CarrotCoin = ({ x, y, r = 6 }) => (
  <g><circle cx={x} cy={y} r={r} fill="#f28c38" stroke={O} strokeWidth={SW * 0.8} /><circle cx={x} cy={y} r={r * 0.4} fill="#f7ae6a" /></g>
)
const Pea = ({ x, y }) => <circle cx={x} cy={y} r="3.6" fill="#7cc057" stroke={O} strokeWidth="1.6" />
const Corn = ({ x, y }) => <rect x={x - 3} y={y - 3} width="6.5" height="6" rx="2" fill="#ffd24d" stroke={O} strokeWidth="1.5" />
const Cube = ({ x, y, c = '#f6e7c1', s = 9 }) => <rect x={x - s / 2} y={y - s / 2} width={s} height={s} rx="2" fill={c} stroke={O} strokeWidth="1.8" />
const Tomato = ({ x, y, r = 7 }) => (
  <g><circle cx={x} cy={y} r={r} fill="#e8473a" stroke={O} strokeWidth={SW * 0.8} /><path d={`M${x - 3} ${y - r + 1} l3 2 l3 -2`} stroke="#4f9a3a" strokeWidth="2" fill="none" /></g>
)
const Cucumber = ({ x, y, r = 7 }) => (
  <g><circle cx={x} cy={y} r={r} fill="#5aa84a" stroke={O} strokeWidth={SW * 0.8} /><circle cx={x} cy={y} r={r - 2.5} fill="#d9f2b8" /><circle cx={x} cy={y} r="1.4" fill="#8cc56a" /></g>
)
const Leaf = ({ x, y, r = 0, c = '#5fb04a', s = 1 }) => (
  <path transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`} d="M0 0 C 8 -14, 24 -12, 30 0 C 22 10, 8 10, 0 0 Z M2 0 L26 0" fill={c} stroke={O} strokeWidth={SW * 0.8} strokeLinejoin="round" />
)
const Parsley = ({ x, y }) => (
  <g transform={`translate(${x} ${y})`} fill="#3f9a3a" stroke={O} strokeWidth="1.6">
    <circle cx="-5" cy="0" r="4.5" /><circle cx="4" cy="-3" r="4.5" /><circle cx="2" cy="5" r="4.5" />
  </g>
)
const Feta = ({ x, y }) => <Cube x={x} y={y} c="#fffdf6" s={10} />
const Olive = ({ x, y }) => <g><ellipse cx={x} cy={y} rx="5" ry="4" fill="#3a2a40" stroke={O} strokeWidth="1.5" /><circle cx={x + 1.5} cy={y - 1} r="1.2" fill="#7b6a86" /></g>
const Chickpea = ({ x, y }) => <circle cx={x} cy={y} r="4.6" fill="#e9c27a" stroke={O} strokeWidth="1.6" />
const Potato = ({ x, y }) => <path transform={`translate(${x} ${y})`} d="M-9 -6 Q0 -11 9 -6 Q12 2 6 7 Q-2 10 -8 6 Q-12 0 -9 -6 Z" fill="#f2cf6b" stroke={O} strokeWidth="2" />
const Lemon = ({ x, y }) => (
  <g transform={`translate(${x} ${y})`}><path d="M-12 0 A12 12 0 0 1 12 0 Z" fill="#ffe266" stroke={O} strokeWidth="2" /><path d="M-8 -1 L0 -9 L8 -1" stroke="#f2c230" strokeWidth="1.5" fill="none" /></g>
)
const Steam = ({ x, y }) => (
  <g stroke={O} strokeWidth="2.4" fill="none" strokeLinecap="round" opacity=".85">
    {[-18, 0, 18].map((dx, i) => <path key={i} d={`M${x + dx} ${y} q-6 -8 0 -16 q6 -8 0 -16`} />)}
  </g>
)
const Heart = ({ x, y, c = '#e84d75', s = 1 }) => (
  <path transform={`translate(${x} ${y}) scale(${s})`} d="M0 6 C -10 -2, -8 -10, -2 -8 C 0 -7, 0 -5, 0 -4 C 0 -5, 0 -7, 2 -8 C 8 -10, 10 -2, 0 6 Z" fill={c} stroke={O} strokeWidth="1.6" />
)

// ---------------------------------------------------------------- proteins (drawn around 0,0)
const PROTEIN = {
  chicken: <g><path d="M-38 6 C -40 -14, -10 -24, 22 -16 C 44 -10, 44 12, 24 18 C 0 26, -34 24, -38 6 Z" fill="#e9a24e" stroke={O} strokeWidth={SW} />
    {[-20, -6, 8, 22].map((x) => <path key={x} d={`M${x} -14 l-12 28`} stroke="#9a5a1f" strokeWidth="3.4" strokeLinecap="round" />)}</g>,
  salmon: <g><path d="M-40 -6 C -30 -22, 30 -22, 40 -6 C 42 10, 30 20, 0 20 C -30 20, -42 10, -40 -6 Z" fill="#f5875e" stroke={O} strokeWidth={SW} />
    {[-22, -8, 6, 20].map((x) => <path key={x} d={`M${x} -14 q6 14 0 28`} stroke="#ffd2bd" strokeWidth="3" fill="none" />)}
    <path d="M-30 -8 Q0 -18 30 -8" stroke="#c9532f" strokeWidth="3" fill="none" opacity=".6" /></g>,
  whitefish: <g><path d="M-42 -4 C -30 -20, 30 -20, 42 -4 C 44 10, 30 18, 0 18 C -30 18, -44 10, -42 -4 Z" fill="#f3d79a" stroke={O} strokeWidth={SW} />
    <path d="M-34 -6 Q0 -16 34 -6" stroke="#d8a64a" strokeWidth="5" fill="none" strokeLinecap="round" /></g>,
  pork: <g><path d="M-40 -4 C -38 -22, 24 -24, 36 -8 C 46 6, 30 22, 4 22 C -26 22, -42 12, -40 -4 Z" fill="#d98a5a" stroke={O} strokeWidth={SW} />
    <path d="M-30 4 C -18 12, 10 14, 26 4" stroke="#fff1e0" strokeWidth="5" fill="none" strokeLinecap="round" />
    <path d="M24 -16 l10 -4" stroke={O} strokeWidth="2" /></g>,
  porkslices: <g>{[-24, -6, 12].map((x, i) => <ellipse key={i} cx={x} cy={i * 2} rx="13" ry="16" fill="#e7a07a" stroke={O} strokeWidth={SW} />)}
    {[-24, -6, 12].map((x, i) => <ellipse key={'i' + i} cx={x} cy={i * 2} rx="7" ry="9" fill="#f6c9ad" />)}
    <path d="M-36 -14 Q-6 -24 26 -12" stroke="#b5562a" strokeWidth="4" fill="none" strokeLinecap="round" opacity=".8" /></g>,
  beef: <g>{[[-26, -4, -20], [-6, 6, 10], [14, -6, -8], [28, 8, 18], [-14, 14, 4]].map(([x, y, r], i) =>
    <rect key={i} x={x - 13} y={y - 5} width="26" height="10" rx="5" transform={`rotate(${r} ${x} ${y})`} fill="#8a4a2b" stroke={O} strokeWidth="2.2" />)}</g>,
  scallops: <g>{[-26, 0, 26].map((x) => <g key={x}><rect x={x - 12} y="-10" width="24" height="20" rx="9" fill="#fbecd2" stroke={O} strokeWidth={SW} /><ellipse cx={x} cy="-8" rx="11" ry="4" fill="#e2a24c" /></g>)}</g>,
  wholechicken: <g><path d="M-44 8 C -46 -22, 30 -34, 42 -6 C 50 14, 26 30, -6 30 C -34 30, -42 22, -44 8 Z" fill="#dd9846" stroke={O} strokeWidth={SW} />
    <path d="M34 -4 l18 -10 m-18 22 l18 4" stroke={O} strokeWidth="3" strokeLinecap="round" /><circle cx="52" cy="-14" r="4" fill="#fff" stroke={O} strokeWidth="2" /><circle cx="52" cy="12" r="4" fill="#fff" stroke={O} strokeWidth="2" />
    <path d="M-30 -6 Q0 -22 28 -8" stroke="#f0bf73" strokeWidth="5" fill="none" strokeLinecap="round" /></g>,
  stuffedpeppers: <g>{[[-24, '#e8473a'], [22, '#f2b632']].map(([x, c]) => <g key={x}>
    <path d={`M${x - 22} -6 C ${x - 24} 18, ${x + 24} 18, ${x + 22} -6 Z`} fill={c} stroke={O} strokeWidth={SW} />
    <ellipse cx={x} cy="-6" rx="22" ry="8" fill="#9b5a36" stroke={O} strokeWidth="2" /><ellipse cx={x} cy="-9" rx="14" ry="4" fill="#fff6c9" /></g>)}</g>,
}

// rice / quinoa / mash mound
const Mound = ({ x, y, kind = 'rice', w = 46 }) => {
  const fill = { rice: '#fff3d1', quinoa: '#ecd9a6', mash: '#fbe7a8' }[kind] || '#fff3d1'
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d={`M${-w} 12 C ${-w} -18, ${-w * 0.4} -30, 0 -30 C ${w * 0.4} -30, ${w} -18, ${w} 12 Z`} fill={fill} stroke={O} strokeWidth={SW} />
      {kind !== 'mash' && [...Array(9)].map((_, i) => <path key={i} d={`M${-w * 0.6 + (i % 5) * w * 0.3} ${-14 + Math.floor(i / 5) * 12} l5 -2`} stroke={kind === 'quinoa' ? '#b28d45' : '#d9c38f'} strokeWidth="2" strokeLinecap="round" />)}
    </g>
  )
}

const SIDE = {
  rice: (x, y) => <Mound x={x} y={y} />, quinoa: (x, y) => <Mound x={x} y={y} kind="quinoa" />, mash: (x, y) => <Mound x={x} y={y} kind="mash" />,
  broccoli: (x, y) => <g><Broccoli x={x - 12} y={y} s={0.9} /><Broccoli x={x + 12} y={y + 4} s={0.8} /></g>,
  carrot: (x, y) => <g>{[[0, 0], [14, 4], [-12, 6], [4, 12]].map(([dx, dy], i) => <CarrotCoin key={i} x={x + dx} y={y + dy} />)}</g>,
  potato: (x, y) => <g>{[[0, 0], [16, 6], [-14, 6], [2, 14]].map(([dx, dy], i) => <Potato key={i} x={x + dx} y={y + dy} />)}</g>,
  greenbeans: (x, y) => <g>{[-10, -4, 2, 8, 14].map((dx, i) => <rect key={i} x={x + dx - 3} y={y - 16} width="5" height="34" rx="2.5" transform={`rotate(${-30 + i * 6} ${x + dx} ${y})`} fill="#5fb04a" stroke={O} strokeWidth="1.6" />)}</g>,
  apple: (x, y) => <g>{[0, 12, 24].map((dx) => <path key={dx} transform={`translate(${x + dx - 12} ${y})`} d="M-8 0 A8 8 0 0 1 8 0 Z" fill="#fff3d6" stroke="#d6453a" strokeWidth="2.4" />)}</g>,
  squash: (x, y) => <g>{[[0, 0], [12, 6], [-12, 4], [4, 12], [-4, -8]].map(([dx, dy], i) => <Cube key={i} x={x + dx} y={y + dy} c="#f5a33a" s={11} />)}</g>,
  fiddlehead: (x, y) => <g>{[[0, 0], [16, 6], [-14, 6]].map(([dx, dy], i) => <path key={i} transform={`translate(${x + dx} ${y + dy})`} d="M0 10 C 0 -2, 10 -6, 10 0 C 10 6, 2 6, 2 2" stroke="#3f8a35" strokeWidth="4" fill="none" strokeLinecap="round" />)}</g>,
  lemon: (x, y) => <Lemon x={x} y={y} />,
  salad: (x, y) => <g><Leaf x={x - 20} y={y} r={-20} /><Leaf x={x - 8} y={y + 4} r={10} c="#7cc057" /><Tomato x={x + 6} y={y - 2} r={5} /><Cucumber x={x + 16} y={y + 6} r={6} /></g>,
  fries: (x, y) => <g>{[-10, -4, 2, 8, 14, 20].map((dx, i) => <rect key={i} x={x + dx} y={y - 26 + (i % 2) * 6} width="7" height="34" rx="2" transform={`rotate(${-12 + i * 5} ${x + dx} ${y})`} fill="#ffd24d" stroke={O} strokeWidth="1.8" />)}</g>,
}

// ---------------------------------------------------------------- vessels
function Plate({ children }) {
  return (
    <g>
      <ellipse cx="160" cy="158" rx="126" ry="60" fill="#9fd0f0" stroke={O} strokeWidth={SW} />
      <ellipse cx="160" cy="154" rx="104" ry="46" fill="#ffffff" stroke={O} strokeWidth="1.6" />
      {children}
    </g>
  )
}

function Bowl({ seed, top, steam = true, spoon = true, glass = false, chopsticks = false, children }) {
  const [c, d] = glass ? ['#dff1fb', '#b9dcef'] : BOWLS[seed % BOWLS.length]
  return (
    <g>
      {steam && <Steam x={150} y={62} />}
      <ellipse cx="160" cy="208" rx="46" ry="9" fill={d} stroke={O} strokeWidth={SW} />
      <path d="M56 118 C 56 196, 110 210, 160 210 C 210 210, 264 196, 264 118 Z" fill={c} stroke={O} strokeWidth={SW} opacity={glass ? 0.92 : 1} />
      <path d="M70 150 C 90 176, 230 176, 250 150" stroke={d} strokeWidth="9" fill="none" opacity=".7" />
      {!glass && <Heart x={160} y={176} s={1.4} />}
      <ellipse cx="160" cy="118" rx="104" ry="22" fill={d} stroke={O} strokeWidth={SW} />
      <ellipse cx="160" cy="118" rx="94" ry="16" fill={top || '#fff8e6'} stroke={O} strokeWidth="1.6" />
      {children}
      {spoon && <g><path d="M222 104 L262 46" stroke="#b9b6b0" strokeWidth="7" strokeLinecap="round" /><path d="M222 104 L262 46" stroke={O} strokeWidth="1.6" fill="none" opacity=".5" />
        <ellipse cx="216" cy="112" rx="14" ry="8" transform="rotate(-50 216 112)" fill="#cfccc6" stroke={O} strokeWidth="2" /></g>}
      {chopsticks && <g stroke={O} strokeWidth="1.8">{[0, 9].map((o) => <rect key={o} x={200 + o} y="30" width="5" height="96" rx="2" transform={`rotate(28 ${202 + o} 78)`} fill="#c98b4d" />)}</g>}
    </g>
  )
}

function Pan({ children, dish = false }) {
  return dish ? (
    <g>
      <rect x="40" y="96" width="240" height="108" rx="22" fill="#f4f0ea" stroke={O} strokeWidth={SW} />
      <rect x="54" y="106" width="212" height="86" rx="14" fill="#e8e1d6" stroke={O} strokeWidth="1.6" />
      <rect x="24" y="130" width="20" height="30" rx="8" fill="#f4f0ea" stroke={O} strokeWidth={SW} />
      <rect x="276" y="130" width="20" height="30" rx="8" fill="#f4f0ea" stroke={O} strokeWidth={SW} />
      {children}
    </g>
  ) : (
    <g>
      <rect x="244" y="138" width="70" height="16" rx="8" fill="#3d3a38" stroke={O} strokeWidth={SW} transform="rotate(-8 244 146)" />
      <ellipse cx="150" cy="150" rx="112" ry="60" fill="#3d3a38" stroke={O} strokeWidth={SW} />
      <ellipse cx="150" cy="146" rx="98" ry="50" fill="#5a5653" stroke={O} strokeWidth="1.6" />
      {children}
    </g>
  )
}

function Board({ round = false, children }) {
  return round ? (
    <g><circle cx="160" cy="138" r="96" fill="#c98b4d" stroke={O} strokeWidth={SW} /><rect x="250" y="128" width="54" height="20" rx="10" fill="#c98b4d" stroke={O} strokeWidth={SW} />{children}</g>
  ) : (
    <g><rect x="36" y="88" width="248" height="122" rx="20" fill="#d39a5c" stroke={O} strokeWidth={SW} />
      {[110, 140, 170].map((y) => <path key={y} d={`M56 ${y} Q160 ${y - 6} 264 ${y}`} stroke="#b67b3d" strokeWidth="2" fill="none" opacity=".6" />)}{children}</g>
  )
}


// ---------------------------------------------------------------- breakfast, lunch and snack pieces (centred at x,y)
const Toast = ({ x, y, r = 0, top }) => (
  <g transform={`translate(${x} ${y}) rotate(${r})`}>
    <path d="M-30 26 L-30 -12 C -38 -30, -14 -40, 0 -32 C 14 -40, 38 -30, 30 -12 L30 26 Z" fill="#d9944a" stroke={O} strokeWidth={SW} strokeLinejoin="round" />
    <path d="M-23 20 L-23 -10 C -28 -22, -12 -30, 0 -24 C 12 -30, 28 -22, 23 -10 L23 20 Z" fill={top || '#f6d9a0'} />
  </g>
)
const BananaCoin = ({ x, y }) => <g><circle cx={x} cy={y} r="7" fill="#fff4bf" stroke={O} strokeWidth="1.6" /><circle cx={x} cy={y} r="1.6" fill="#c9a24a" /></g>
const Scramble = ({ x, y }) => (
  <g transform={`translate(${x} ${y})`}>{[[-14, 0, 13], [4, -6, 14], [16, 6, 11], [-2, 8, 12]].map(([dx, dy, r], i) =>
    <circle key={i} cx={dx} cy={dy} r={r} fill="#ffe27a" stroke={O} strokeWidth="1.8" />)}
    <circle cx="-6" cy="-2" r="2" fill="#5fb04a" /><circle cx="10" cy="4" r="2" fill="#5fb04a" />
  </g>
)
const BagelHalf = ({ x, y, top = '#d6303f' }) => (
  <g transform={`translate(${x} ${y})`}>
    <ellipse rx="32" ry="22" fill="#d38a3e" stroke={O} strokeWidth={SW} />
    <ellipse rx="25" ry="16" fill={top} opacity=".92" />
    <ellipse rx="8" ry="5" fill="#f4ead6" stroke={O} strokeWidth="1.8" />
  </g>
)
const WrapHalf = ({ x, y, r = 0, fill = ['#5fb04a', '#f7d27a', '#e8473a'] }) => (
  <g transform={`translate(${x} ${y}) rotate(${r})`}>
    <path d="M-20 -26 L20 -26 L16 30 L-16 30 Z" fill="#f2dda6" stroke={O} strokeWidth={SW} strokeLinejoin="round" />
    <ellipse cx="0" cy="-26" rx="20" ry="9" fill="#f6e7c1" stroke={O} strokeWidth="2" />
    {fill.map((c, i) => <circle key={i} cx={-9 + i * 9} cy={-26 + (i % 2) * 2} r="5" fill={c} />)}
  </g>
)
const SandwichHalf = ({ x, y, r = 0, layer = '#f3b2a6' }) => (
  <g transform={`translate(${x} ${y}) rotate(${r})`}>
    <path d="M-34 24 L0 -30 L34 24 Z" fill="#f6e3b8" stroke={O} strokeWidth={SW} strokeLinejoin="round" />
    <path d="M-30 20 L30 20" stroke={layer} strokeWidth="6" />
    <path d="M-26 14 L26 14" stroke="#7cc057" strokeWidth="4" />
    <path d="M-34 24 L34 24" stroke="#ffcf4d" strokeWidth="4" />
  </g>
)
const AppleSlice = ({ x, y, r = 0 }) => (
  <g transform={`translate(${x} ${y}) rotate(${r})`}><path d="M-16 0 A16 16 0 0 1 16 0 Z" fill="#fff3d6" stroke="#d6453a" strokeWidth="4" /><circle cx="-4" cy="-6" r="1.6" fill="#6b4a2a" /><circle cx="4" cy="-6" r="1.6" fill="#6b4a2a" /></g>
)
const CheeseString = ({ x, y, r = 0 }) => <rect x={x - 6} y={y - 30} width="12" height="60" rx="6" fill="#fff6dc" stroke={O} strokeWidth="2.2" transform={`rotate(${r} ${x} ${y})`} />
const CarrotStick = ({ x, y, r = 0 }) => <rect x={x - 5} y={y - 22} width="10" height="44" rx="5" fill="#f28c38" stroke={O} strokeWidth="2" transform={`rotate(${r} ${x} ${y})`} />
const Dip = ({ x, y, c = '#ead3a2' }) => (
  <g transform={`translate(${x} ${y})`}><ellipse rx="34" ry="20" fill="#fffaf0" stroke={O} strokeWidth={SW} /><ellipse rx="26" ry="13" fill={c} />
    <path d="M-14 -2 q14 -8 28 0" stroke="#c9a46a" strokeWidth="2.4" fill="none" /><circle cx="0" cy="2" r="3" fill="#b0702a" /></g>
)
const Cracker = ({ x, y, r = 0 }) => (
  <g transform={`translate(${x} ${y}) rotate(${r})`}><rect x="-18" y="-18" width="36" height="36" rx="4" fill="#e9b867" stroke={O} strokeWidth="2.2" />
    {[[-8, -8], [8, -8], [-8, 8], [8, 8], [0, 0]].map(([dx, dy], i) => <circle key={i} cx={dx} cy={dy} r="1.8" fill="#b47a32" />)}</g>
)
const RiceCake = ({ x, y, top }) => (
  <g transform={`translate(${x} ${y})`}><ellipse rx="30" ry="20" fill="#f7ecd2" stroke={O} strokeWidth={SW} />
    {top && <ellipse rx="22" ry="13" fill={top} />}
    {[[-14, -6], [6, -10], [14, 4], [-4, 8], [-18, 6]].map(([dx, dy], i) => <circle key={i} cx={dx} cy={dy} r="1.8" fill="#e3d2a8" />)}</g>
)
const YogurtCup = ({ x, y, c = '#f7a8be' }) => (
  <g transform={`translate(${x} ${y})`}><path d="M-20 -22 L20 -22 L15 26 L-15 26 Z" fill="#fffaf0" stroke={O} strokeWidth={SW} strokeLinejoin="round" />
    <rect x="-18" y="-6" width="35" height="14" fill={c} transform="skewX(-2)" /><ellipse cx="0" cy="-22" rx="20" ry="5" fill={c} stroke={O} strokeWidth="2" /></g>
)
const Strawberry = ({ x, y, r = 0 }) => (
  <g transform={`translate(${x} ${y}) rotate(${r})`}><path d="M-11 -6 C -12 10, -2 18, 0 18 C 2 18, 12 10, 11 -6 C 6 -10, -6 -10, -11 -6 Z" fill="#e23b45" stroke={O} strokeWidth="1.8" />
    <path d="M-8 -8 l8 4 l8 -4 l-4 -4 l-4 3 l-4 -3 Z" fill="#4f9a3a" stroke={O} strokeWidth="1.2" />{[[-4, 2], [4, 4], [0, 10]].map(([a, b], i) => <circle key={i} cx={a} cy={b} r="1.2" fill="#ffe27a" />)}</g>
)
const Banana = ({ x, y, r = 0 }) => (
  <path transform={`translate(${x} ${y}) rotate(${r})`} d="M-40 -8 C -24 18, 24 18, 40 -8 C 36 -4, 30 -2, 26 0 C 10 8, -10 8, -26 0 C -32 -2, -36 -4, -40 -8 Z" fill="#ffd84a" stroke={O} strokeWidth={SW} strokeLinejoin="round" />
)
const Popcorn = ({ x, y }) => <g transform={`translate(${x} ${y})`}>{[[0, 0, 7], [6, -4, 6], [-5, -4, 6], [2, 5, 5]].map(([a, b, r], i) => <circle key={i} cx={a} cy={b} r={r} fill="#fffbe9" stroke={O} strokeWidth="1.3" />)}<circle cx="1" cy="2" r="2" fill="#f2c230" /></g>
const Nut = ({ x, y, c }) => <ellipse cx={x} cy={y} rx="5.5" ry="4" fill={c} stroke={O} strokeWidth="1.3" />
const CerealO = ({ x, y, c }) => <circle cx={x} cy={y} r="5" fill="none" stroke={c} strokeWidth="3.6" />
const CheeseCube = ({ x, y }) => <Cube x={x} y={y} c="#ffb53d" s={15} />
const GrilledCheese = ({ x, y, r = 0 }) => (
  <g transform={`translate(${x} ${y}) rotate(${r})`}><path d="M-32 26 L0 -28 L32 26 Z" fill="#e0a04a" stroke={O} strokeWidth={SW} strokeLinejoin="round" />
    <path d="M-30 22 L30 22" stroke="#ffcf3d" strokeWidth="6" /><path d="M-14 6 l6 -2 M4 -6 l6 -2" stroke="#b8702a" strokeWidth="2.4" /></g>
)

const PIECE = { toast: Toast, banana: BananaCoin, scramble: Scramble, bagel: BagelHalf, wrap: WrapHalf, sandwich: SandwichHalf, apple: AppleSlice,
  cheesestring: CheeseString, carrot: CarrotStick, dip: Dip, cracker: Cracker, ricecake: RiceCake, cup: YogurtCup, strawberry: Strawberry,
  wholebanana: Banana, popcorn: Popcorn, cheesecube: CheeseCube, grilledcheese: GrilledCheese }

function Spread({ d, seed }) {
  const items = d.items.map(([kind, x, y, extra], i) => {
    const P = PIECE[kind]
    return <P key={i} x={x} y={y} {...(extra || {})} />
  })
  const k = d.scale || 1.22
  const big = <g transform={`translate(160 150) scale(${k}) translate(-160 -150)`}>{items}</g>
  if (d.on === 'board') return <Board>{big}</Board>
  if (d.on === 'roundboard') return <Board round>{big}</Board>
  if (d.on === 'soupside') {
    return (
      <g>
        <Board>{items}</Board>
        <g transform="translate(96 78) scale(.52)"><Bowl seed={seed} top="#d8452f" spoon={false}><SoupBits bits={['cream', 'parsley']} /></Bowl></g>
      </g>
    )
  }
  return <Plate>{big}</Plate>
}

// a glass with layers (parfait)
function Parfait() {
  return (
    <g>
      <path d="M104 52 L216 52 L200 204 L120 204 Z" fill="#eef7fb" stroke={O} strokeWidth={SW} strokeLinejoin="round" />
      <path d="M118 176 L202 176 L200 202 L120 202 Z" fill="#fffaf0" />
      <path d="M115 142 L205 142 L202 176 L118 176 Z" fill="#c85a8a" />
      <path d="M112 112 L208 112 L205 142 L115 142 Z" fill="#fffaf0" />
      <path d="M109 84 L211 84 L208 112 L112 112 Z" fill="#e0b46a" />
      {[[124, 96], [146, 100], [170, 94], [192, 100], [134, 160], [182, 162]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.4" fill="#b47a32" />)}
      <path d="M104 52 L216 52 L200 204 L120 204 Z" fill="none" stroke={O} strokeWidth={SW} strokeLinejoin="round" />
      <ellipse cx="160" cy="52" rx="56" ry="10" fill="#fffaf0" stroke={O} strokeWidth="2" />
      {[[140, 46], [162, 40], [182, 48]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="8" fill="#4a5ab8" stroke={O} strokeWidth="1.8" />)}
      <Strawberry x={150} y={38} r={-20} />
      <path d="M200 70 L236 20" stroke="#cfccc6" strokeWidth="6" strokeLinecap="round" />
    </g>
  )
}

function SnackBowl({ seed, fill }) {
  const pts = [...Array(18)].map((_, i) => [96 + ((i * 37) % 128), 88 + ((i * 53) % 30) - (i % 3) * 8])
  return (
    <Bowl seed={seed} top="#fff8e6" steam={false} spoon={false}>
      <path d="M68 118 C 76 70, 244 70, 252 118 Z" fill={fill === 'popcorn' ? '#fff3c4' : '#c98b4d'} stroke={O} strokeWidth="2" />
      {fill === 'popcorn'
        ? pts.map(([x, y], i) => <Popcorn key={i} x={x} y={y} />)
        : pts.map(([x, y], i) => i % 4 === 0 ? <rect key={i} x={x - 5} y={y - 5} width="10" height="10" rx="2" fill={['#e8473a', '#f2b632', '#4a90c8'][i % 3]} stroke={O} strokeWidth="1.2" />
          : <Nut key={i} x={x} y={y} c={['#c98b4d', '#e9c27a', '#7b4a2a', '#5fb04a'][i % 4]} />)}
    </Bowl>
  )
}

// ---------------------------------------------------------------- dish recipes
const DISH = {
  sheet_pan_chicken: { v: 'plate', p: 'chicken', s: ['potato', 'carrot', 'broccoli'] },
  chicken_quesadillas: { v: 'board', fill: 'quesadilla' },
  haddock_chowder: { v: 'soup', top: '#f7ecd0', bits: ['potato', 'carrot', 'fish', 'parsley'] },
  beef_broccoli: { v: 'plate', p: 'beef', s: ['rice', 'broccoli'] },
  spaghetti_bolognese: { v: 'pasta', sauce: '#c8442b', extra: ['parsley'] },
  pork_chops_apples: { v: 'plate', p: 'pork', s: ['potato', 'greenbeans', 'apple'] },
  salmon_maple: { v: 'plate', p: 'salmon', s: ['rice', 'broccoli'] },
  chickpea_curry: { v: 'soup', top: '#e8a23e', bits: ['chickpea', 'spinach'] },
  lentil_soup: { v: 'soup', top: '#e9803f', bits: ['carrot', 'parsley'] },
  tofu_stirfry: { v: 'ricebowl', top: ['tofu', 'pepper', 'broccoli'] },
  turkey_tacos: { v: 'taco', meat: '#9a5a33' },
  burrito_bowls: { v: 'ricebowl', top: ['beef', 'corn', 'beans', 'avocado'] },
  pei_mussels: { v: 'mussels' },
  shrimp_penne: { v: 'pasta', sauce: '#fbe6b8', shape: 'penne', extra: ['shrimp', 'spinach'] },
  creamy_chicken_pasta: { v: 'pasta', sauce: '#fbe9c4', shape: 'penne', extra: ['chicken', 'broccoli'] },
  butter_chicken: { v: 'soup', top: '#ec8a3e', bits: ['chicken', 'cream', 'parsley'] },
  shawarma_bowls: { v: 'ricebowl', top: ['chicken', 'cucumber', 'tomato'] },
  roast_chicken: { v: 'plate', p: 'wholechicken', s: ['squash', 'carrot'] },
  beef_stew: { v: 'soup', top: '#93522f', bits: ['beef', 'carrot', 'potato', 'peas'] },
  sausage_penne: { v: 'pasta', sauce: '#d0472f', shape: 'penne', extra: ['sausage', 'pepper'] },
  pierogi_skillet: { v: 'pan', fill: 'pierogi' },
  veggie_pizza: { v: 'pizza' },
  burgers_fries: { v: 'burger' },
  fish_tacos: { v: 'taco', meat: '#f1cf86', slaw: true },
  salmon_quinoa: { v: 'salad', top: ['salmon', 'cucumber', 'feta'] },
  frittata: { v: 'pan', fill: 'frittata' },
  bean_burritos: { v: 'board', fill: 'burrito' },
  peanut_noodles: { v: 'noodles', top: ['pepper', 'carrot', 'greenonion'] },
  pesto_chicken_pasta: { v: 'pasta', sauce: '#7fb348', shape: 'penne', extra: ['chicken', 'tomato'] },
  chickpea_bowls: { v: 'salad', top: ['chickpea', 'tomato', 'cucumber', 'feta'] },
  egg_fried_rice: { v: 'ricebowl', top: ['egg', 'peas', 'carrot'] },
  scallops_fiddleheads: { v: 'plate', p: 'scallops', s: ['potato', 'fiddlehead', 'lemon'] },
  honey_garlic_pork: { v: 'plate', p: 'porkslices', s: ['rice', 'greenbeans'] },
  squash_soup: { v: 'soup', top: '#f2a63c', bits: ['cream', 'parsley'] },
  rice_noodle_bowls: { v: 'noodles', top: ['chicken', 'cucumber', 'carrot'] },
  stuffed_peppers: { v: 'plate', p: 'stuffedpeppers', s: ['salad'] },
  cauliflower_dal: { v: 'soup', top: '#e8b84a', bits: ['cauliflower', 'spinach'] },
  shepherds_pie: { v: 'dish', fill: 'pie' },
  // breakfasts
  oatmeal_blueberry: { v: 'soup', top: '#ead9b0', bits: ['blueberry', 'oats', 'blueberry'] },
  eggs_toast: { v: 'spread', items: [['toast', 116, 150, { r: -8 }], ['scramble', 208, 152]] },
  yogurt_parfait: { v: 'parfait' },
  pb_banana_toast: { v: 'spread', items: [['toast', 120, 150, { r: -6, top: '#c98b4d' }], ['toast', 206, 150, { r: 7, top: '#c98b4d' }], ['banana', 108, 140], ['banana', 126, 156], ['banana', 116, 168], ['banana', 196, 140], ['banana', 214, 156], ['banana', 202, 168]] },
  cereal_bowl: { v: 'soup', top: '#fdf8ec', bits: ['cereal', 'banana', 'cereal', 'cereal'] },
  bagel_jam: { v: 'spread', items: [['bagel', 118, 152], ['bagel', 204, 150, { top: '#e8a23e' }]] },
  breakfast_wraps: { v: 'spread', on: 'board', items: [['wrap', 122, 146, { r: -10, fill: ['#ffe27a', '#ffcf4d', '#5fb04a'] }], ['wrap', 196, 150, { r: 12, fill: ['#ffe27a', '#e8473a', '#ffcf4d'] }]] },
  // lunches
  turkey_sandwich: { v: 'spread', items: [['sandwich', 124, 148, { r: -8 }], ['sandwich', 198, 152, { r: 10, layer: '#f0c9a8' }]] },
  ham_wraps: { v: 'spread', on: 'roundboard', items: [['wrap', 122, 146, { r: -10, fill: ['#f3a2a6', '#3f8a35', '#f3a2a6'] }], ['wrap', 196, 150, { r: 12, fill: ['#3f8a35', '#f3a2a6', '#ffcf4d'] }]] },
  hummus_wraps: { v: 'spread', on: 'board', items: [['dip', 214, 160], ['wrap', 112, 146, { r: -10, fill: ['#ead3a2', '#f28c38', '#4f9a3a'] }], ['wrap', 160, 140, { r: 12, fill: ['#e8473a', '#ead3a2', '#4f9a3a'] }]] },
  chicken_caesar_wraps: { v: 'spread', items: [['wrap', 122, 146, { r: -10, fill: ['#7cc057', '#f3c07a', '#fffaf0'] }], ['wrap', 196, 150, { r: 12, fill: ['#f3c07a', '#7cc057', '#f3c07a'] }]] },
  tomato_soup_grilled_cheese: { v: 'spread', on: 'soupside', scale: 1, items: [['grilledcheese', 196, 160, { r: 6 }], ['grilledcheese', 236, 140, { r: -14 }]] },
  // snacks
  apples_cheese: { v: 'spread', on: 'board', items: [['apple', 96, 132, { r: -10 }], ['apple', 128, 150, { r: 8 }], ['apple', 100, 176, { r: -4 }], ['cheesestring', 190, 148, { r: 70 }], ['cheesestring', 214, 168, { r: 64 }]] },
  carrots_hummus: { v: 'spread', on: 'board', items: [['dip', 116, 150], ['carrot', 186, 148, { r: 60 }], ['carrot', 208, 132, { r: 70 }], ['carrot', 214, 168, { r: 54 }], ['carrot', 236, 150, { r: 76 }]] },
  yogurt_berries: { v: 'spread', items: [['cup', 116, 136], ['cup', 166, 140, { c: '#f2c86a' }], ['strawberry', 214, 156, { r: 20 }], ['strawberry', 236, 140, { r: -10 }], ['strawberry', 108, 176, { r: -30 }]] },
  popcorn_snack: { v: 'snackbowl', fill: 'popcorn' },
  trail_mix_bananas: { v: 'snackbowl', fill: 'trail' },
  crackers_cheddar: { v: 'spread', on: 'board', items: [['cracker', 96, 136, { r: -8 }], ['cracker', 130, 150, { r: 10 }], ['cracker', 98, 176, { r: 4 }], ['cheesecube', 190, 138], ['cheesecube', 212, 150], ['cheesecube', 194, 164], ['cheesecube', 226, 174]] },
  rice_cakes_sunbutter: { v: 'spread', items: [['ricecake', 120, 146, { top: '#d6a24a' }], ['ricecake', 200, 152, { top: '#d6a24a' }], ['banana', 110, 142], ['banana', 128, 150], ['banana', 196, 146]] },
}

// toppings that sit on a bowl surface (cx 160, cy ~112)
Object.assign(DISH, EXTRA_DISH)

function Toppings({ items }) {
  const spots = [[118, 110], [146, 104], [176, 108], [204, 112], [132, 122], [190, 124]]
  return items.flatMap((t, i) => {
    const [x, y] = spots[i % spots.length]
    const k = `${t}${i}`
    switch (t) {
      case 'tofu': return [<Cube key={k} x={x} y={y} c="#fbf1d2" s={13} />, <Cube key={k + 'b'} x={x + 12} y={y + 6} c="#fbf1d2" s={12} />]
      case 'pepper': return [<rect key={k} x={x - 12} y={y - 4} width="24" height="7" rx="3.5" fill="#e8473a" stroke={O} strokeWidth="1.6" transform={`rotate(-20 ${x} ${y})`} />,
        <rect key={k + 'y'} x={x - 4} y={y + 4} width="22" height="7" rx="3.5" fill="#f2b632" stroke={O} strokeWidth="1.6" transform={`rotate(15 ${x} ${y})`} />]
      case 'broccoli': return [<Broccoli key={k} x={x} y={y - 4} s={0.75} />]
      case 'beef': return [<g key={k} transform={`translate(${x} ${y}) scale(.55)`}>{PROTEIN.beef}</g>]
      case 'chicken': return [<g key={k} transform={`translate(${x} ${y}) scale(.5)`}>{PROTEIN.chicken}</g>]
      case 'salmon': return [<g key={k} transform={`translate(${x} ${y - 2}) scale(.55)`}>{PROTEIN.salmon}</g>]
      case 'corn': return [<g key={k}>{[0, 7, 14, 4, 11].map((d, j) => <Corn key={j} x={x - 6 + d} y={y + (j > 2 ? 7 : 0)} />)}</g>]
      case 'beans': return [<g key={k}>{[0, 8, 16, 4, 12].map((d, j) => <ellipse key={j} cx={x - 8 + d} cy={y + (j > 2 ? 7 : 0)} rx="4" ry="3" fill="#3a2a2a" stroke={O} strokeWidth="1.2" />)}</g>]
      case 'avocado': return [<g key={k}>{[0, 10].map((d) => <path key={d} transform={`translate(${x + d} ${y})`} d="M-9 0 A9 7 0 0 1 9 0 Z" fill="#b6d872" stroke="#4a7a2a" strokeWidth="2.4" />)}</g>]
      case 'cucumber': return [<Cucumber key={k} x={x} y={y} r={7} />, <Cucumber key={k + 'b'} x={x + 13} y={y + 5} r={6} />]
      case 'tomato': return [<Tomato key={k} x={x} y={y} r={6} />, <Tomato key={k + 'b'} x={x + 12} y={y + 4} r={5} />]
      case 'egg': return [<path key={k} transform={`translate(${x} ${y})`} d="M-12 0 Q-10 -9 0 -8 Q11 -9 12 0 Q4 6 -12 0 Z" fill="#ffe27a" stroke={O} strokeWidth="1.6" />]
      case 'peas': return [<g key={k}>{[0, 8, 16, 4, 12].map((d, j) => <Pea key={j} x={x - 8 + d} y={y + (j > 2 ? 6 : 0)} />)}</g>]
      case 'carrot': return [<CarrotCoin key={k} x={x} y={y} r={5} />, <CarrotCoin key={k + 'b'} x={x + 11} y={y + 5} r={5} />]
      case 'feta': return [<Feta key={k} x={x} y={y} />, <Feta key={k + 'b'} x={x + 12} y={y + 5} />]
      case 'chickpea': return [<g key={k}>{[0, 9, 18, 5, 13].map((d, j) => <Chickpea key={j} x={x - 8 + d} y={y + (j > 2 ? 7 : 0)} />)}</g>]
      case 'greenonion': return [<g key={k}>{[0, 7, 14].map((d) => <circle key={d} cx={x + d} cy={y} r="3.4" fill="#9ccf5c" stroke={O} strokeWidth="1.4" />)}</g>]
      default: return []
    }
  })
}

function SoupBits({ bits }) {
  const out = []
  bits.forEach((b, i) => {
    const x = 116 + i * 26
    const y = 116 + (i % 2) * 6
    if (b === 'potato') out.push(<Cube key={i} x={x} y={y} c="#f7e2a3" />, <Cube key={i + 'b'} x={x + 12} y={y - 6} c="#f7e2a3" s={8} />)
    if (b === 'carrot') out.push(<CarrotCoin key={i} x={x} y={y} r={5} />, <CarrotCoin key={i + 'b'} x={x + 12} y={y + 3} r={4.5} />)
    if (b === 'fish') out.push(<Cube key={i} x={x} y={y} c="#fffaf0" s={11} />)
    if (b === 'chickpea') out.push(<Chickpea key={i} x={x} y={y} />, <Chickpea key={i + 'b'} x={x + 9} y={y + 4} />, <Chickpea key={i + 'c'} x={x - 6} y={y + 5} />)
    if (b === 'spinach' || b === 'parsley') out.push(<Parsley key={i} x={x} y={y - 2} />)
    if (b === 'beef') out.push(<Cube key={i} x={x} y={y} c="#7b3f22" s={11} />, <Cube key={i + 'b'} x={x + 13} y={y + 2} c="#7b3f22" s={10} />)
    if (b === 'peas') out.push(<Pea key={i} x={x} y={y} />, <Pea key={i + 'b'} x={x + 8} y={y + 4} />)
    if (b === 'chicken') out.push(<Cube key={i} x={x} y={y} c="#f3c07a" s={12} />, <Cube key={i + 'b'} x={x + 14} y={y + 3} c="#f3c07a" s={11} />)
    if (b === 'cream') out.push(<path key={i} d={`M${x - 10} ${y} q10 -10 20 0 q-10 8 -20 0`} stroke="#fffaf0" strokeWidth="4" fill="none" />)
    if (b === 'blueberry') out.push(<g key={i}>{[0, 9, 4].map((d, j) => <circle key={j} cx={x + d} cy={y + (j === 2 ? 7 : 0)} r="5" fill="#4a5ab8" stroke={O} strokeWidth="1.4" />)}</g>)
    if (b === 'oats') out.push(<path key={i} d={`M${x - 14} ${y} q14 -10 28 0`} stroke="#c9782a" strokeWidth="4" fill="none" strokeLinecap="round" />)
    if (b === 'cereal') out.push(<g key={i}>{[0, 11, 5].map((d, j) => <CerealO key={j} x={x + d} y={y + (j === 2 ? 7 : -1)} c={['#e0a04a', '#d38a3e', '#e9b867'][j]} />)}</g>)
    if (b === 'banana') out.push(<BananaCoin key={i} x={x} y={y} />, <BananaCoin key={i + 'b'} x={x + 13} y={y + 4} />)
    if (b === 'cauliflower') out.push(<g key={i}>{[0, 7, 14].map((d) => <circle key={d} cx={x + d - 7} cy={y - (d === 7 ? 4 : 0)} r="5" fill="#fffbe9" stroke={O} strokeWidth="1.4" />)}</g>)
  })
  return out
}

function Pasta({ d, seed }) {
  return (
    <Bowl seed={seed} top="#f6e3b0" steam spoon={false}>
      <path d="M78 118 C 84 74, 236 74, 242 118 Z" fill="#f6dc8a" stroke={O} strokeWidth={SW} />
      {d.shape === 'penne'
        ? [...Array(12)].map((_, i) => <rect key={i} x={96 + (i % 6) * 22} y={88 + Math.floor(i / 6) * 14} width="20" height="9" rx="2" transform={`rotate(${(i * 37) % 60 - 30} ${106 + (i % 6) * 22} ${92 + Math.floor(i / 6) * 14})`} fill="#f2cf6b" stroke={O} strokeWidth="1.5" />)
        : [...Array(7)].map((_, i) => <path key={i} d={`M${92 + i * 16} 112 C ${80 + i * 16} 94, ${120 + i * 16} 88, ${108 + i * 16} 104`} stroke="#d9b24c" strokeWidth="2.4" fill="none" />)}
      <path d="M118 96 C 126 80, 196 80, 202 98 C 190 108, 130 108, 118 96 Z" fill={d.sauce} stroke={O} strokeWidth="2" opacity=".95" />
      {(d.extra || []).includes('parsley') && <><Parsley x={150} y={88} /><circle cx="176" cy="90" r="3" fill="#fff" /><circle cx="134" cy="94" r="2.6" fill="#fff" /></>}
      {(d.extra || []).includes('shrimp') && [130, 172].map((x) => <path key={x} transform={`translate(${x} 92)`} d="M-10 4 C -12 -10, 10 -12, 12 0 C 6 -4, -2 -2, -4 6 Z" fill="#f59a7a" stroke={O} strokeWidth="1.8" />)}
      {(d.extra || []).includes('chicken') && <g transform="translate(150 92) scale(.45)">{PROTEIN.chicken}</g>}
      {(d.extra || []).includes('sausage') && [128, 156, 184].map((x) => <circle key={x} cx={x} cy="92" r="8" fill="#b4523a" stroke={O} strokeWidth="1.8" />)}
      {(d.extra || []).includes('broccoli') && <Broccoli x={192} y={88} s={0.7} />}
      {(d.extra || []).includes('spinach') && <Leaf x={182} y={92} r={-10} s={0.7} />}
      {(d.extra || []).includes('tomato') && <><Tomato x={182} y={92} r={6} /><Tomato x={122} y={96} r={5} /></>}
      {(d.extra || []).includes('pepper') && <rect x="170" y="86" width="24" height="7" rx="3.5" fill="#f2b632" stroke={O} strokeWidth="1.6" />}
    </Bowl>
  )
}

function DishBody({ k, seed }) {
  const d = DISH[k] || { v: 'plate', p: 'chicken', s: ['rice', 'broccoli'] }
  switch (d.v) {
    case 'plate':
      return (
        <Plate>
          <g transform="translate(160 152) scale(1.22) translate(-160 -152)">
            {d.s[0] && SIDE[d.s[0]]?.(118, 154)}
            {d.s[1] && SIDE[d.s[1]]?.(170, 128)}
            {d.s[2] && SIDE[d.s[2]]?.(212, 168)}
            <g transform="translate(178 166) scale(1.08)">{PROTEIN[d.p]}</g>
            <Parsley x={142} y={130} />
          </g>
        </Plate>
      )
    case 'soup':
      return <Bowl seed={seed} top={d.top}><SoupBits bits={d.bits} /></Bowl>
    case 'pasta':
      return <Pasta d={d} seed={seed} />
    case 'ricebowl':
      return (
        <Bowl seed={seed} top="#fffdf5" steam={false} spoon={false} chopsticks>
          <Mound x={160} y={110} w={74} />
          <Toppings items={d.top} />
        </Bowl>
      )
    case 'noodles':
      return (
        <Bowl seed={seed} top="#f3e2b8" steam chopsticks spoon={false}>
          {[...Array(7)].map((_, i) => <path key={i} d={`M${86 + i * 21} 120 q8 -16 0 -30 q-8 -12 2 -22`} stroke="#f0d79a" strokeWidth="5" fill="none" strokeLinecap="round" />)}
          {[...Array(7)].map((_, i) => <path key={'o' + i} d={`M${86 + i * 21} 120 q8 -16 0 -30 q-8 -12 2 -22`} stroke={O} strokeWidth="1" fill="none" opacity=".4" />)}
          <Toppings items={d.top} />
        </Bowl>
      )
    case 'salad':
      return (
        <Bowl seed={seed} glass steam={false} spoon={false}>
          {[[96, 104, -30], [120, 96, -10], [150, 92, 5], [176, 96, 20], [200, 104, 35], [110, 112, 0], [186, 112, 10]].map(([x, y, r], i) =>
            <Leaf key={i} x={x - 10} y={y} r={r} c={i % 2 ? '#7cc057' : '#4f9a3a'} />)}
          <Toppings items={d.top} />
          {d.top.includes('feta') && <><Olive x={150} y={112} /><Olive x={202} y={102} /></>}
          <g><path d="M226 100 L268 44" stroke="#b9b6b0" strokeWidth="6" strokeLinecap="round" /><path d="M222 104 l-8 10 m12 -6 l-6 12 m12 -8 l-4 12" stroke="#b9b6b0" strokeWidth="3" strokeLinecap="round" /></g>
        </Bowl>
      )
    case 'taco':
      return (
        <Plate>
          {[110, 160, 210].map((x, i) => (
            <g key={x} transform={`translate(${x} ${150 - (i === 1 ? 8 : 0)})`}>
              <path d="M-30 14 A30 30 0 0 1 30 14 Z" fill="#f5c64f" stroke={O} strokeWidth={SW} />
              <path d="M-24 6 q8 -14 16 -4 q8 -14 16 -2 q6 -10 14 4" fill={d.slaw ? '#e6f3c9' : '#7cc057'} stroke={O} strokeWidth="1.6" />
              <path d="M-20 10 q20 -16 40 0" fill={d.meat} stroke={O} strokeWidth="1.6" />
              {d.slaw ? <path d="M-12 2 l8 -4 m4 6 l8 -5" stroke="#b05ab8" strokeWidth="2.4" /> : <><Tomato x={-6} y={4} r={3.6} /><Tomato x={8} y={2} r={3.4} /></>}
            </g>
          ))}
          <Lemon x={226} y={186} />
        </Plate>
      )
    case 'board':
      return (
        <Board>
          {d.fill === 'quesadilla'
            ? [[100, 150, 0], [160, 140, 180], [220, 150, 0]].map(([x, y, r]) => (
              <g key={x} transform={`translate(${x} ${y}) rotate(${r})`}>
                <path d="M-34 20 L0 -26 L34 20 Z" fill="#f2d48a" stroke={O} strokeWidth={SW} strokeLinejoin="round" />
                <path d="M-26 18 L0 -16 L26 18" stroke="#f2b632" strokeWidth="4" fill="none" />
                {[-10, 4].map((dx) => <circle key={dx} cx={dx} cy="8" r="3" fill="#c98b4d" />)}
              </g>))
            : [120, 200].map((x) => (
              <g key={x} transform={`translate(${x} 148) rotate(-15)`}>
                <rect x="-46" y="-20" width="92" height="40" rx="20" fill="#f2dda6" stroke={O} strokeWidth={SW} />
                <ellipse cx="44" cy="0" rx="8" ry="18" fill="#8a4a2b" stroke={O} strokeWidth="1.8" />
                <path d="M-30 -18 q10 10 0 36 M-8 -20 q10 10 0 40 M14 -20 q10 10 0 40" stroke="#e2c27a" strokeWidth="2" fill="none" />
              </g>))}
          <g transform="translate(250 112)"><ellipse rx="18" ry="10" fill="#e8473a" stroke={O} strokeWidth="2" /><ellipse rx="14" ry="6" fill="#f07a5a" /></g>
        </Board>
      )
    case 'pizza':
      return (
        <Board round>
          <circle cx="160" cy="138" r="80" fill="#f2c46a" stroke={O} strokeWidth={SW} />
          <circle cx="160" cy="138" r="66" fill="#e0533a" />
          <circle cx="160" cy="138" r="64" fill="#fbe3a0" opacity=".85" />
          {[[130, 112], [190, 120], [150, 160], [184, 170], [124, 150], [168, 96]].map(([x, y], i) => i % 2
            ? <rect key={i} x={x - 9} y={y - 3} width="18" height="6" rx="3" fill="#5fb04a" stroke={O} strokeWidth="1.4" transform={`rotate(${i * 30} ${x} ${y})`} />
            : <g key={i}><circle cx={x} cy={y} r="8" fill="#e8f0e2" stroke={O} strokeWidth="1.4" /><circle cx={x} cy={y} r="3" fill="#a98f7a" /></g>)}
          {[[150, 130], [200, 146], [120, 128]].map(([x, y], i) => <path key={i} d={`M${x - 8} ${y} q8 -8 16 0`} stroke="#8e3fa3" strokeWidth="3" fill="none" />)}
          {[0, 60, 120].map((r) => <line key={r} x1="160" y1="58" x2="160" y2="218" transform={`rotate(${r} 160 138)`} stroke="#d8a64a" strokeWidth="1.5" />)}
        </Board>
      )
    case 'burger':
      return (
        <Plate>
          {SIDE.fries(206, 150)}
          <g transform="translate(130 140)">
            <path d="M-44 0 C -44 -40, 44 -40, 44 0 Z" fill="#e9a24e" stroke={O} strokeWidth={SW} />
            {[-20, -6, 8, 22].map((x, i) => <ellipse key={x} cx={x} cy={-18 - (i % 2) * 6} rx="2.2" ry="1.4" fill="#fffaf0" />)}
            <path d="M-48 4 q12 10 24 0 q12 10 24 0 q12 10 24 0 q12 10 24 0" fill="#7cc057" stroke={O} strokeWidth="1.8" />
            <path d="M-44 4 L44 4 L36 12 L-36 12 Z" fill="#ffd24d" stroke={O} strokeWidth="1.6" />
            <rect x="-44" y="10" width="88" height="14" rx="7" fill="#7b3f22" stroke={O} strokeWidth={SW} />
            <rect x="-44" y="24" width="88" height="14" rx="7" fill="#e9a24e" stroke={O} strokeWidth={SW} />
          </g>
        </Plate>
      )
    case 'mussels':
      return (
        <g>
          <Steam x={150} y={58} />
          <path d="M52 112 L268 112 L254 200 Q160 216 66 200 Z" fill="#3d3a38" stroke={O} strokeWidth={SW} />
          <rect x="30" y="106" width="30" height="14" rx="7" fill="#3d3a38" stroke={O} strokeWidth={SW} />
          <rect x="260" y="106" width="30" height="14" rx="7" fill="#3d3a38" stroke={O} strokeWidth={SW} />
          <ellipse cx="160" cy="112" rx="108" ry="18" fill="#f4e3b4" stroke={O} strokeWidth={SW} />
          {[[92, 100], [118, 92], [146, 98], [174, 90], [202, 98], [228, 104], [132, 112], [190, 112], [160, 104]].map(([x, y], i) => (
            <g key={i} transform={`translate(${x} ${y}) rotate(${(i * 47) % 80 - 40})`}>
              <path d="M0 0 C -6 -18, 6 -24, 10 -12 C 12 -4, 6 4, 0 0 Z" fill="#2f2a3a" stroke={O} strokeWidth="1.6" />
              <path d="M0 0 C 6 -18, 18 -14, 16 -4 C 14 4, 6 4, 0 0 Z" fill="#f2b67a" stroke={O} strokeWidth="1.4" />
            </g>))}
          <Parsley x={150} y={86} /><Lemon x={224} y={90} />
        </g>
      )
    case 'pan':
      return (
        <Pan>
          {d.fill === 'frittata' ? (
            <g>
              <ellipse cx="150" cy="146" rx="90" ry="44" fill="#ffd96a" stroke={O} strokeWidth="2" />
              {[[118, 136], [170, 130], [150, 160], [196, 154]].map(([x, y], i) => <Leaf key={i} x={x} y={y} r={i * 40} s={0.6} />)}
              {[[136, 150], [180, 144], [110, 158]].map(([x, y], i) => <Potato key={i} x={x} y={y} />)}
              <path d="M150 146 L240 146 A90 44 0 0 0 214 116 Z" fill="#f7c64a" stroke={O} strokeWidth="1.6" opacity=".8" />
            </g>
          ) : (
            <g>
              {[[106, 140, -20], [146, 126, 10], [190, 138, -5], [124, 164, 15], [172, 166, -15]].map(([x, y, r], i) => (
                <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}>
                  <path d="M-24 6 A24 18 0 0 1 24 6 Z" fill="#f4d79a" stroke={O} strokeWidth="2" />
                  <path d="M-20 4 Q0 -6 20 4" stroke="#d9a650" strokeWidth="3" fill="none" />
                </g>))}
              {[[120, 124], [200, 160], [150, 150]].map(([x, y], i) => <rect key={i} x={x - 8} y={y - 3} width="16" height="6" rx="3" fill="#b4523a" stroke={O} strokeWidth="1.3" />)}
              {[[96, 160], [210, 122]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4" fill="#9ccf5c" stroke={O} strokeWidth="1.3" />)}
            </g>
          )}
        </Pan>
      )
    case 'spread':
      return <Spread d={d} seed={seed} />
    case 'parfait':
      return <Parfait />
    case 'snackbowl':
      return (
        <g>
          <SnackBowl seed={seed} fill={d.fill} />
          {d.fill === 'trail' && <Banana x={240} y={196} r={-12} />}
        </g>
      )
    case 'dish':
      return (
        <Pan dish>
          <rect x="62" y="112" width="196" height="72" rx="10" fill="#fbe2a0" />
          {[...Array(6)].map((_, i) => <path key={i} d={`M${74 + i * 32} 128 q12 -10 24 0 q-12 10 -24 0`} stroke="#e7b553" strokeWidth="4" fill="none" />)}
          {[...Array(5)].map((_, i) => <path key={'b' + i} d={`M${88 + i * 34} 160 q12 -10 24 0`} stroke="#d9963a" strokeWidth="4" fill="none" />)}
          <Parsley x={160} y={146} />
        </Pan>
      )
    default:
      return null
  }
}

function OldDishArt({ k, className = '' }) {
  const seed = hash(k)
  const bg = BG[seed % BG.length]
  return (
    <svg viewBox="0 0 320 240" className={className} role="img" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <rect width="320" height="240" fill={bg} />
      <circle cx={seed % 2 ? 56 : 270} cy="44" r="70" fill="#ffffff" opacity=".35" />
      <ellipse cx="160" cy="214" rx="130" ry="18" fill="#000" opacity=".06" />
      <DishBody k={k} seed={seed} />
    </svg>
  )
}

// ---------------------------------------------------------------- ingredients (64x64)
const ING = {
  carrot: <g><path d="M20 46 L44 20 C 50 16, 52 22, 48 26 L24 50 C 20 52, 18 50, 20 46 Z" fill="#f28c38" stroke={O} strokeWidth="2.4" /><path d="M46 18 l6 -8 m-2 12 l8 -4 m-12 -2 l2 -8" stroke="#4f9a3a" strokeWidth="3" strokeLinecap="round" /></g>,
  onion: <g><path d="M32 14 C 48 22, 52 46, 32 52 C 12 46, 16 22, 32 14 Z" fill="#e7b26a" stroke={O} strokeWidth="2.4" /><path d="M32 14 l0 -6 M26 28 q6 14 0 22 M38 28 q-6 14 0 22" stroke="#b07a3a" strokeWidth="2" fill="none" /></g>,
  potato: <g><path d="M14 30 Q18 14 36 16 Q54 20 50 36 Q46 52 28 50 Q12 46 14 30 Z" fill="#d9a85a" stroke={O} strokeWidth="2.4" />{[[26, 28], [38, 32], [30, 40]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.6" fill="#9a6b2a" />)}</g>,
  garlic: <g><path d="M32 12 C 50 24, 52 46, 32 50 C 12 46, 14 24, 32 12 Z" fill="#fbf4e4" stroke={O} strokeWidth="2.4" /><path d="M32 18 Q24 34 32 50 M32 18 Q40 34 32 50" stroke="#d9cdb2" strokeWidth="2" fill="none" /></g>,
  broccoli: <g transform="translate(32 30) scale(1.3)"><Broccoli x={0} y={0} /></g>,
  pepper: <g><path d="M18 22 C 16 46, 26 54, 32 50 C 38 54, 48 46, 46 22 C 40 16, 24 16, 18 22 Z" fill="#e8473a" stroke={O} strokeWidth="2.4" /><path d="M32 18 l0 -8 l6 -2" stroke="#4f9a3a" strokeWidth="3" fill="none" strokeLinecap="round" /></g>,
  greens: <g><Leaf x={12} y={40} r={-35} s={1.2} /><Leaf x={18} y={46} r={-10} s={1.2} c="#7cc057" /></g>,
  tomato: <g transform="translate(32 34)"><circle r="18" fill="#e8473a" stroke={O} strokeWidth="2.4" /><path d="M-8 -16 l8 4 l8 -4 M0 -14 l0 -6" stroke="#4f9a3a" strokeWidth="3" fill="none" strokeLinecap="round" /><ellipse cx="-7" cy="-5" rx="4" ry="2.4" fill="#f28a7a" /></g>,
  cucumber: <g><rect x="10" y="24" width="44" height="18" rx="9" fill="#4f9a3a" stroke={O} strokeWidth="2.4" transform="rotate(-25 32 33)" /><path d="M18 40 l26 -12" stroke="#8cc56a" strokeWidth="2" /></g>,
  apple: <g><path d="M32 22 C 18 12, 8 30, 16 44 C 22 54, 30 50, 32 48 C 34 50, 42 54, 48 44 C 56 30, 46 12, 32 22 Z" fill="#e8473a" stroke={O} strokeWidth="2.4" /><path d="M32 22 l2 -10" stroke={O} strokeWidth="2.4" /><Leaf x={34} y={14} r={-20} s={0.5} /></g>,
  citrus: <g transform="translate(32 34)"><circle r="18" fill="#ffd24d" stroke={O} strokeWidth="2.4" /><circle r="12" fill="#fff2a6" />{[0, 60, 120].map((r) => <line key={r} x1="-12" y1="0" x2="12" y2="0" transform={`rotate(${r})`} stroke="#f2c230" strokeWidth="1.6" />)}</g>,
  herb: <g><path d="M32 54 L32 22" stroke="#4f9a3a" strokeWidth="3" /><Parsley x={26} y={22} /><Parsley x={38} y={16} /><Parsley x={32} y={30} /></g>,
  mushroom: <g><path d="M12 32 C 12 14, 52 14, 52 32 Z" fill="#e9d8c0" stroke={O} strokeWidth="2.4" /><rect x="26" y="32" width="12" height="18" rx="5" fill="#fbf4e4" stroke={O} strokeWidth="2.4" /></g>,
  squash: <g><path d="M26 14 C 22 24, 24 30, 18 38 C 12 50, 26 56, 32 52 C 38 56, 52 50, 46 38 C 40 30, 42 24, 38 14 Z" fill="#f2b65a" stroke={O} strokeWidth="2.4" /><path d="M32 14 l0 -6" stroke="#6b8a2a" strokeWidth="3" /></g>,
  avocado: <g><path d="M32 10 C 44 18, 50 40, 32 54 C 14 40, 20 18, 32 10 Z" fill="#4f7a2a" stroke={O} strokeWidth="2.4" /><path d="M32 16 C 40 22, 44 40, 32 48 C 20 40, 24 22, 32 16 Z" fill="#c9e08a" /><circle cx="32" cy="38" r="6" fill="#8a5a2a" stroke={O} strokeWidth="1.6" /></g>,
  berries: <g>{[[24, 30], [38, 28], [30, 40], [44, 40], [20, 42]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="7" fill="#4a5ab8" stroke={O} strokeWidth="2" />)}</g>,
  green_beans: <g>{[0, 6, 12].map((d) => <rect key={d} x={16 + d} y="14" width="6" height="38" rx="3" transform={`rotate(-20 ${19 + d} 33)`} fill="#5fb04a" stroke={O} strokeWidth="1.8" />)}</g>,
  chicken: <g><path d="M22 40 C 10 30, 22 10, 40 16 C 54 22, 50 40, 38 44 L 30 52 L 26 48 Z" fill="#e9a24e" stroke={O} strokeWidth="2.4" /><circle cx="24" cy="52" r="4" fill="#fff" stroke={O} strokeWidth="1.8" /></g>,
  whole_chicken: <g transform="translate(32 34) scale(.55)">{PROTEIN.wholechicken}</g>,
  ground_meat: <g><ellipse cx="32" cy="38" rx="22" ry="12" fill="#f4f0ea" stroke={O} strokeWidth="2.4" />{[[22, 34], [30, 30], [38, 34], [28, 40], [40, 40], [34, 36]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4.6" fill="#b4523a" stroke={O} strokeWidth="1.2" />)}</g>,
  beef_cut: <g><path d="M12 30 C 14 16, 50 14, 52 30 C 54 46, 18 50, 12 30 Z" fill="#b4523a" stroke={O} strokeWidth="2.4" /><path d="M20 30 Q32 22 44 30" stroke="#f6d5c4" strokeWidth="3" fill="none" /></g>,
  pork_cut: <g transform="translate(32 32) scale(.6)">{PROTEIN.pork}</g>,
  bacon: <g>{[0, 10].map((d) => <path key={d} d={`M10 ${24 + d} q8 -6 16 0 q8 6 16 0 q8 -6 12 0`} stroke="#c9533a" strokeWidth="7" fill="none" strokeLinecap="round" />)}</g>,
  sausage: <g><rect x="8" y="26" width="48" height="14" rx="7" fill="#b4523a" stroke={O} strokeWidth="2.4" transform="rotate(-15 32 33)" /></g>,
  white_fish: <g transform="translate(32 34) scale(.6)">{PROTEIN.whitefish}</g>,
  salmon: <g transform="translate(32 34) scale(.6)">{PROTEIN.salmon}</g>,
  shrimp: <g><path d="M20 44 C 8 26, 30 8, 46 22 C 40 22, 32 26, 34 38 Z" fill="#f59a7a" stroke={O} strokeWidth="2.4" /><path d="M24 30 l6 -4 m0 10 l6 -4" stroke="#d9654a" strokeWidth="2" /></g>,
  mussels: <g><path d="M22 46 C 14 22, 30 10, 38 24 C 44 34, 34 50, 22 46 Z" fill="#2f2a3a" stroke={O} strokeWidth="2.4" /><path d="M24 44 C 34 22, 50 22, 50 34 C 50 44, 36 48, 24 44 Z" fill="#f2b67a" stroke={O} strokeWidth="2" /></g>,
  scallops: <g>{[22, 42].map((x) => <g key={x}><rect x={x - 10} y="24" width="20" height="18" rx="8" fill="#fbecd2" stroke={O} strokeWidth="2.2" /><ellipse cx={x} cy="26" rx="9" ry="3.5" fill="#e2a24c" /></g>)}</g>,
  tofu: <g><Cube x={24} y={38} c="#fbf1d2" s={20} /><Cube x={42} y={30} c="#fbf1d2" s={18} /></g>,
  legume: <g><rect x="16" y="12" width="32" height="42" rx="6" fill="#d9dcd6" stroke={O} strokeWidth="2.4" /><rect x="16" y="22" width="32" height="20" fill="#e8b84a" stroke={O} strokeWidth="1.6" />{[24, 32, 40].map((x) => <circle key={x} cx={x} cy="32" r="3" fill="#a8742a" />)}</g>,
  lentil: <g><path d="M14 22 L50 22 L46 54 L18 54 Z" fill="#f3e6c4" stroke={O} strokeWidth="2.4" />{[[24, 36], [32, 40], [40, 36], [28, 46], [36, 48]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.4" fill="#e9803f" />)}</g>,
  eggs: <g>{[[22, 36], [40, 34]].map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx="11" ry="14" fill={i ? '#f2d6b0' : '#fffaf0'} stroke={O} strokeWidth="2.4" />)}</g>,
  milk: <g><path d="M20 22 L32 12 L44 22 L44 54 L20 54 Z" fill="#fffaf0" stroke={O} strokeWidth="2.4" strokeLinejoin="round" /><rect x="20" y="32" width="24" height="12" fill="#9fd0f0" /></g>,
  butter: <g><rect x="12" y="26" width="40" height="18" rx="3" fill="#ffe27a" stroke={O} strokeWidth="2.4" /><path d="M12 34 L52 34" stroke="#f2c230" strokeWidth="2" /></g>,
  cheese: <g><path d="M10 42 L52 42 L52 28 L18 20 Z" fill="#ffcf4d" stroke={O} strokeWidth="2.4" strokeLinejoin="round" />{[[24, 34], [40, 36], [34, 28]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.6" fill="#e8a92a" />)}</g>,
  hard_cheese: <g><path d="M10 42 L52 42 L52 28 L18 20 Z" fill="#f6d36a" stroke={O} strokeWidth="2.4" strokeLinejoin="round" /></g>,
  feta: <g><Feta x={26} y={36} /><Feta x={38} y={32} /><Feta x={36} y={44} /></g>,
  sour_cream: <g><path d="M16 26 L48 26 L44 52 L20 52 Z" fill="#fffaf0" stroke={O} strokeWidth="2.4" /><ellipse cx="32" cy="26" rx="16" ry="5" fill="#f3f0e8" stroke={O} strokeWidth="2" /></g>,
  cream: <g><path d="M22 20 L42 20 L44 54 L20 54 Z" fill="#fffaf0" stroke={O} strokeWidth="2.4" /><rect x="22" y="12" width="20" height="8" rx="2" fill="#9fd0f0" stroke={O} strokeWidth="2" /></g>,
  bread: <g><path d="M10 36 C 10 20, 54 20, 54 36 L50 50 L14 50 Z" fill="#d9944a" stroke={O} strokeWidth="2.4" />{[22, 32, 42].map((x) => <path key={x} d={`M${x - 4} 30 l8 -6`} stroke="#f2c27a" strokeWidth="2.4" />)}</g>,
  wrap: <g><circle cx="32" cy="34" r="20" fill="#f2dda6" stroke={O} strokeWidth="2.4" />{[[24, 28], [38, 30], [30, 42]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.4" fill="#c98b4d" />)}</g>,
  buns: <g><path d="M12 36 C 12 18, 52 18, 52 36 Z" fill="#e9a24e" stroke={O} strokeWidth="2.4" /><rect x="12" y="38" width="40" height="10" rx="5" fill="#e9a24e" stroke={O} strokeWidth="2.4" />{[24, 32, 40].map((x) => <ellipse key={x} cx={x} cy="28" rx="1.6" ry="1" fill="#fff" />)}</g>,
  flatbread: <g><ellipse cx="32" cy="36" rx="22" ry="14" fill="#f2cf8a" stroke={O} strokeWidth="2.4" />{[[24, 32], [36, 38], [40, 30]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.4" fill="#c98b4d" />)}</g>,
  dough: <g><path d="M14 40 C 10 26, 26 18, 34 22 C 46 18, 56 30, 50 42 C 44 50, 20 50, 14 40 Z" fill="#f6e6c4" stroke={O} strokeWidth="2.4" /></g>,
  pasta: <g>{[0, 1, 2, 3].map((i) => <rect key={i} x={14 + i * 9} y="22" width="8" height="24" rx="2" transform={`rotate(${-20 + i * 12} ${18 + i * 9} 34)`} fill="#f2cf6b" stroke={O} strokeWidth="1.8" />)}</g>,
  rice: <g><path d="M16 20 L48 20 L44 54 L20 54 Z" fill="#fffaf0" stroke={O} strokeWidth="2.4" /><rect x="16" y="28" width="32" height="10" fill="#e8473a" opacity=".8" />{[24, 32, 40].map((x) => <path key={x} d={`M${x} 46 l3 -1`} stroke="#d8cfb8" strokeWidth="2" />)}</g>,
  noodle: <g>{[0, 6, 12, 18].map((d) => <path key={d} d={`M${18 + d} 14 q6 10 0 20 q-6 10 0 20`} stroke="#f0d79a" strokeWidth="4" fill="none" />)}</g>,
  tomato_sauce: <g><path d="M22 18 L42 18 L46 54 L18 54 Z" fill="#c8442b" stroke={O} strokeWidth="2.4" /><rect x="22" y="10" width="20" height="8" rx="2" fill="#4f9a3a" stroke={O} strokeWidth="2" /><rect x="20" y="30" width="24" height="12" fill="#fffaf0" /></g>,
  canned_tomato: <g><rect x="16" y="16" width="32" height="38" rx="4" fill="#d9dcd6" stroke={O} strokeWidth="2.4" /><rect x="16" y="24" width="32" height="20" fill="#e8473a" stroke={O} strokeWidth="1.6" /></g>,
  coconut: <g><rect x="16" y="16" width="32" height="38" rx="4" fill="#d9dcd6" stroke={O} strokeWidth="2.4" /><rect x="16" y="24" width="32" height="20" fill="#8a5a3a" stroke={O} strokeWidth="1.6" /><circle cx="32" cy="34" r="6" fill="#fffaf0" /></g>,
  broth: <g><rect x="18" y="14" width="28" height="40" rx="4" fill="#f2b65a" stroke={O} strokeWidth="2.4" /><rect x="18" y="26" width="28" height="14" fill="#fffaf0" /></g>,
  soy_sauce: <g><path d="M26 12 L38 12 L38 22 L44 30 L44 54 L20 54 L20 30 L26 22 Z" fill="#3a2a22" stroke={O} strokeWidth="2.4" strokeLinejoin="round" /><rect x="20" y="36" width="24" height="10" fill="#e8473a" /></g>,
  nut_butter: <g><rect x="16" y="22" width="32" height="32" rx="6" fill="#c98b4d" stroke={O} strokeWidth="2.4" /><rect x="14" y="14" width="36" height="10" rx="3" fill="#e8473a" stroke={O} strokeWidth="2.4" /></g>,
  flavour_oil: <g><path d="M26 10 L38 10 L38 20 L44 28 L44 54 L20 54 L20 28 L26 20 Z" fill="#d9a03a" stroke={O} strokeWidth="2.4" strokeLinejoin="round" /></g>,
  curry: <g><rect x="18" y="22" width="28" height="32" rx="6" fill="#e05a3a" stroke={O} strokeWidth="2.4" /><rect x="16" y="14" width="32" height="10" rx="3" fill="#f2b632" stroke={O} strokeWidth="2.4" /></g>,
  spice: <g><rect x="16" y="14" width="32" height="40" rx="4" fill="#e9803f" stroke={O} strokeWidth="2.4" /><path d="M16 26 L48 26" stroke={O} strokeWidth="1.6" /></g>,
  sweetener: <g><path d="M24 12 L40 12 L40 20 C 50 26, 50 54, 32 54 C 14 54, 14 26, 24 20 Z" fill="#c9782a" stroke={O} strokeWidth="2.4" strokeLinejoin="round" /><path d="M28 36 l4 -6 l4 6 l-4 6 Z" fill="#e8473a" /></g>,
  flour: <g><path d="M16 20 L48 20 L46 54 L18 54 Z" fill="#fffaf0" stroke={O} strokeWidth="2.4" /><path d="M24 30 q8 10 16 0" stroke="#e9c27a" strokeWidth="3" fill="none" /></g>,
  salsa: <g><rect x="18" y="22" width="28" height="32" rx="6" fill="#d9533a" stroke={O} strokeWidth="2.4" /><rect x="16" y="14" width="32" height="10" rx="3" fill="#4f9a3a" stroke={O} strokeWidth="2.4" /></g>,
  pesto: <g><rect x="18" y="22" width="28" height="32" rx="6" fill="#6aa83a" stroke={O} strokeWidth="2.4" /><rect x="16" y="14" width="32" height="10" rx="3" fill="#2b2622" stroke={O} strokeWidth="2.4" /></g>,
  mustard: <g><path d="M24 54 L22 22 L28 12 L36 12 L42 22 L40 54 Z" fill="#f2c230" stroke={O} strokeWidth="2.4" strokeLinejoin="round" /></g>,
  frozen_veg: <g><path d="M14 16 L50 16 L48 54 L16 54 Z" fill="#9fd0f0" stroke={O} strokeWidth="2.4" /><Pea x={26} y={36} /><Corn x={36} y={40} /><CarrotCoin x={32} y={30} r={4} /></g>,
  fries: <g>{[0, 7, 14, 21].map((d, i) => <rect key={d} x={18 + d} y="14" width="6" height="30" rx="2" transform={`rotate(${-10 + i * 6} ${21 + d} 30)`} fill="#ffd24d" stroke={O} strokeWidth="1.6" />)}<path d="M14 36 L50 36 L46 54 L18 54 Z" fill="#e8473a" stroke={O} strokeWidth="2.4" /></g>,
  pierogi: <g>{[[24, 38], [40, 32]].map(([x, y], i) => <path key={i} transform={`translate(${x} ${y})`} d="M-14 4 A14 11 0 0 1 14 4 Z" fill="#f4d79a" stroke={O} strokeWidth="2.2" />)}</g>,
  cereal: <g><rect x="14" y="10" width="36" height="46" rx="3" fill="#e8a23e" stroke={O} strokeWidth="2.4" /><ellipse cx="32" cy="36" rx="12" ry="9" fill="#fffaf0" stroke={O} strokeWidth="1.6" />{[[28, 34], [36, 37], [31, 40]].map(([x, y], i) => <CerealO key={i} x={x} y={y} c="#c9782a" />)}</g>,
  granola: <g><path d="M16 18 L48 18 L46 54 L18 54 Z" fill="#fffaf0" stroke={O} strokeWidth="2.4" />{[[24, 34], [32, 30], [40, 36], [28, 44], [38, 46], [32, 40]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.6" fill={i % 2 ? '#c98b4d' : '#e0b46a'} stroke={O} strokeWidth="1" />)}</g>,
  banana: <g transform="translate(32 34) scale(.6)"><Banana x={0} y={0} r={-20} /><Banana x={4} y={10} r={-14} /></g>,
  bagel: <g transform="translate(32 34) scale(.72)"><BagelHalf x={0} y={0} top="#e0b46a" /></g>,
  jam: <g><rect x="16" y="22" width="32" height="32" rx="6" fill="#c8303f" stroke={O} strokeWidth="2.4" /><rect x="14" y="14" width="36" height="10" rx="3" fill="#f4f0ea" stroke={O} strokeWidth="2.4" /><rect x="20" y="32" width="24" height="12" fill="#fffaf0" /></g>,
  deli: <g>{[0, 6, 12].map((d) => <ellipse key={d} cx={26 + d} cy={36 - d / 2} rx="16" ry="11" fill="#f3b2a6" stroke={O} strokeWidth="2" />)}</g>,
  dip: <g transform="translate(32 36) scale(.7)"><Dip x={0} y={0} /></g>,
  crackers: <g transform="translate(32 34) scale(.75)"><Cracker x={-6} y={4} r={-10} /><Cracker x={8} y={-6} r={12} /></g>,
  popcorn: <g><path d="M18 28 L46 28 L42 56 L22 56 Z" fill="#e8473a" stroke={O} strokeWidth="2.4" /><path d="M27 28 L26 56 M37 28 L38 56" stroke="#fffaf0" strokeWidth="3" />{[[22, 24], [30, 20], [38, 22], [44, 26], [34, 14], [26, 16]].map(([x, y], i) => <Popcorn key={i} x={x} y={y} />)}</g>,
  cheese_snack: <g><CheeseString x={26} y={34} r={-14} /><CheeseString x={40} y={34} r={10} /></g>,
  yogurt_cup: <g transform="translate(32 34) scale(.85)"><YogurtCup x={0} y={0} /></g>,
  nuts: <g>{[[22, 30, '#c98b4d'], [32, 26, '#e9c27a'], [42, 32, '#7b4a2a'], [26, 40, '#5fb04a'], [38, 42, '#c98b4d'], [32, 34, '#e9c27a']].map(([x, y, c], i) => <Nut key={i} x={x} y={y} c={c} />)}</g>,
  whole: <g transform="translate(32 32)"><circle r="18" fill="#e9c27a" stroke={O} strokeWidth="2.4" /></g>,
}
const CATEGORY_FALLBACK = { Produce: 'greens', 'Meat & Seafood': 'beef_cut', 'Dairy & Eggs': 'milk', Bakery: 'bread', Pantry: 'spice', Frozen: 'frozen_veg' }
const KEY_OVERRIDES = { strawberries: 'berries', baby_carrots: 'carrot', whole_chicken: 'whole_chicken', blueberries: 'berries', cauliflower: 'whole', fiddleheads: 'green_beans', quinoa: 'rice', mozzarella: 'cheese', greek_yogurt: 'sour_cream', oat_milk: 'milk', gf_bread: 'bread', corn_tortillas: 'wrap', tortillas: 'wrap', lemons: 'citrus', limes: 'citrus', red_onion: 'onion', zucchini: 'cucumber', ginger: 'potato', cabbage: 'greens', romaine: 'greens', spinach: 'greens', cilantro: 'herb', green_onion: 'herb' }

export function IngredientArt({ k, group, category, className = '' }) {
  const seed = hash(k)
  const art = ING[KEY_OVERRIDES[k]] || ING[group] || ING[k] || ING[CATEGORY_FALLBACK[category]] || ING.whole
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-hidden="true" preserveAspectRatio="xMidYMid meet">
      <rect width="64" height="64" fill={BG[seed % BG.length]} />
      <g transform="translate(4 4) scale(.875)">{art}</g>
    </svg>
  )
}

// ---------------------------------------------------------------- city postcard
export function CityArt({ k, className = '' }) {
  const seed = hash(k)
  const sky = ['#cfe8f5', '#f8dfcf', '#e2ecd0', '#e6def3'][seed % 4]
  const hills = ['#8fc58a', '#7fb7a0', '#a3c77a'][seed % 3]
  const houses = ['#e8473a', '#f2b632', '#4a90c8', '#5fb04a', '#f59a7a', '#8e6fc0']
  return (
    <svg viewBox="0 0 320 200" className={className} role="img" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <rect width="320" height="200" fill={sky} />
      <circle cx={60 + (seed % 200)} cy="46" r="18" fill="#ffe27a" stroke={O} strokeWidth="2" />
      <path d="M0 120 C 60 90, 120 110, 180 96 C 240 82, 290 100, 320 92 L320 200 L0 200 Z" fill={hills} stroke={O} strokeWidth="2" />
      {[...Array(7)].map((_, i) => {
        const x = 20 + i * 40 + (seed % 10)
        const h = 26 + ((seed >> i) % 18)
        return (
          <g key={i}>
            <rect x={x} y={140 - h} width="30" height={h} fill={houses[(seed + i) % houses.length]} stroke={O} strokeWidth="2" />
            <path d={`M${x - 3} ${140 - h} L${x + 15} ${126 - h} L${x + 33} ${140 - h} Z`} fill="#4a3a34" stroke={O} strokeWidth="2" strokeLinejoin="round" />
            <rect x={x + 10} y={140 - h + 8} width="9" height="9" fill="#fffaf0" stroke={O} strokeWidth="1.4" />
          </g>
        )
      })}
      <g transform={`translate(${seed % 2 ? 268 : 36} 0)`}>
        <path d="M-8 140 L-5 84 L5 84 L8 140 Z" fill="#fffaf0" stroke={O} strokeWidth="2" />
        <rect x="-5" y="98" width="10" height="9" fill="#e8473a" /><rect x="-6" y="120" width="12" height="9" fill="#e8473a" />
        <rect x="-8" y="76" width="16" height="9" rx="2" fill="#ffe27a" stroke={O} strokeWidth="2" />
        <path d="M-9 76 L0 66 L9 76 Z" fill="#e8473a" stroke={O} strokeWidth="2" strokeLinejoin="round" />
      </g>
      <path d="M0 140 L320 140 L320 200 L0 200 Z" fill="#7fb7d9" stroke={O} strokeWidth="2" />
      {[30, 110, 200, 270].map((x, i) => <path key={i} d={`M${x} ${158 + (i % 2) * 14} q8 -6 16 0 q8 6 16 0`} stroke="#fffaf0" strokeWidth="2.4" fill="none" />)}
      <g transform={`translate(${120 + (seed % 60)} 160)`}><path d="M-22 0 L22 0 L16 10 L-16 10 Z" fill="#e8473a" stroke={O} strokeWidth="2" /><path d="M0 0 L0 -26 L14 -6 Z" fill="#fffaf0" stroke={O} strokeWidth="2" /></g>
    </svg>
  )
}
