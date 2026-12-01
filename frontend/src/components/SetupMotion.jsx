import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ALLERGEN_LABELS, money0 } from '../lib/format'
import { getLang, t } from '../lib/i18n'

/** A checkmark that draws itself. */
export function AnimatedCheck({ className = 'size-3.5' }) {
  return (
    <motion.svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden
      initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 600, damping: 18 }}>
      <motion.path d="M5 12.5l4.5 4.5L19 7" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.28, ease: 'easeOut' }} />
    </motion.svg>
  )
}

/** Odometer-style number: each digit rolls to its new value. */
export function RollingNumber({ value, className = '' }) {
  const reduce = useReducedMotion()
  const digits = String(Math.round(value)).split('')
  const fr = getLang() === 'fr'
  return (
    <span className={`inline-flex items-baseline ${className}`} aria-label={money0(value)}>
      {!fr && <span aria-hidden>$</span>}
      {digits.map((d, i) => (
        <span key={digits.length - i} aria-hidden className="relative inline-block h-[1em] w-[0.6em] overflow-hidden leading-none tabular-nums">
          <motion.span className="absolute inset-x-0 top-0 flex flex-col items-center" animate={{ y: `${-Number(d)}em` }} initial={false}
            transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 300, damping: 28 }}>
            {[...Array(10)].map((_, n) => <span key={n} className="block h-[1em] leading-none">{n}</span>)}
          </motion.span>
        </span>
      ))}
      {fr && <span aria-hidden className="ml-[0.2em]">$</span>}
    </span>
  )
}

/** Ten segments; finished ones fill with a little overshoot. */
export function QuestionProgress({ total, step, answered, onGo }) {
  return (
    <div className="mt-2 grid grid-cols-10 gap-1" aria-hidden>
      {[...Array(total)].map((_, i) => {
        const done = i < step || answered.has(i)
        const current = i === step
        return (
          <button key={i} tabIndex={-1} onClick={() => onGo(i)} className="relative h-1.5 overflow-hidden rounded-full bg-line-strong">
            <motion.span className={`absolute inset-0 origin-left rounded-full ${done ? 'bg-primary' : 'bg-accent'}`}
              initial={false} animate={{ scaleX: done || current ? 1 : 0, opacity: done || current ? 1 : 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: done ? 14 : 24 }} />
          </button>
        )
      })}
    </div>
  )
}

/** Slides each question in from the side you're moving towards. */
export function StepSlide({ step, dir, children }) {
  return (
    <AnimatePresence mode="wait" initial={false} custom={dir}>
      <motion.section key={step} custom={dir} className="mt-10"
        variants={{
          enter: (d) => ({ opacity: 0, x: d > 0 ? 48 : -48 }),
          center: { opacity: 1, x: 0 },
          exit: (d) => ({ opacity: 0, x: d > 0 ? -36 : 36 }),
        }}
        initial="enter" animate="center" exit="exit" transition={{ duration: 0.24, ease: [0.2, 0.8, 0.2, 1] }}>
        {children}
      </motion.section>
    </AnimatePresence>
  )
}

const pop = { initial: { scale: 0, opacity: 0 }, animate: { scale: 1, opacity: 1 }, exit: { scale: 0, opacity: 0 }, transition: { type: 'spring', stiffness: 420, damping: 22 } }


function People({ seats, n, front }) {
  return (
    <AnimatePresence>
      {seats.map((kind, i) => {
        // up to five sit along the back edge; anyone else sits on the near side, facing the table
        const back = Math.min(n, 5)
        const isFront = i >= back
        if (isFront !== front) return null
        const k = isFront ? i - back : i
        const m = isFront ? n - back : back
        const a = isFront ? (Math.PI * (0.25 + 0.5 * (k + 0.5) / m)) : (Math.PI * (1.12 + 0.76 * (k + 0.5) / m))
        const x = 180 + Math.cos(a) * 112
        const y = (isFront ? 112 : 104) + Math.sin(a) * (isFront ? 44 : 40)
        const s = kind === 'k' ? 0.72 : 1
        return (
          <motion.g key={`${kind}${i}`} {...pop} style={{ originX: `${x}px`, originY: `${y}px` }}>
            <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s})`}>
              <path d="M-16 22 C -16 6, 16 6, 16 22 Z" fill={['#1f4d3a', '#b53a22', '#2f5d8a', '#7a5608', '#5a4aa0'][i % 5]} opacity=".9" />
              <circle cy="-2" r="10" fill="#e8c4a0" stroke="#b58a62" strokeWidth="1" />
              <path d="M-10 -5 C -9 -14, 9 -14, 10 -5 C 6 -9, -6 -9, -10 -5 Z" fill={['#3a2a1a', '#8a5a2c', '#2b2622', '#c98b4d', '#5a3a22'][i % 5]} />
            </g>
          </motion.g>
        )
      })}
    </AnimatePresence>
  )
}

/**
 * "Your table so far" as a drawing that fills in as you answer: the people around the table, the plates for
 * each dinner, an allergy shield, the budget tag, the meals beyond dinner and a pin for the store.
 */
export function TableSketch({ h, store, answered }) {
  const seats = [...Array(h.adults).fill('a'), ...Array(h.kids).fill('k')].slice(0, 10)
  const n = seats.length || 1
  const plates = Math.min(7, h.dinners_per_week || 0)
  const extras = [h.plan_breakfast && 'B', h.plan_lunch && 'L', h.plan_snacks && 'S'].filter(Boolean)
  return (
    <svg viewBox="0 0 360 200" className="mx-auto h-auto w-full max-w-xl" role="img" aria-label={t('Your table so far')}>
      <ellipse cx="180" cy="150" rx="118" ry="12" fill="var(--line)" opacity=".6" />
      <People seats={seats} n={n} front={false} />
      {/* table */}
      <ellipse cx="180" cy="110" rx="104" ry="36" fill="#c99358" stroke="#8a5a2c" strokeWidth="1.5" />
      <ellipse cx="180" cy="106" rx="98" ry="31" fill="#d6a46a" />
      <People seats={seats} n={n} front />
      <AnimatePresence>
        {[...Array(plates)].map((_, i) => {
          const x = 180 + (i - (plates - 1) / 2) * 24
          return (
            <motion.g key={`p${i}`} {...pop} transition={{ ...pop.transition, delay: i * 0.04 }} style={{ originX: `${x}px`, originY: '102px' }}>
              <ellipse cx={x} cy="102" rx="10" ry="5" fill="#fffdf6" stroke="#cfc6b2" strokeWidth=".8" />
              <ellipse cx={x} cy="101" rx="5" ry="2.4" fill={['#e9a24e', '#7cbf4a', '#d9412f', '#f2c45a', '#c98058', '#3f7f35', '#f08a62'][i]} />
            </motion.g>
          )
        })}
      </AnimatePresence>
      <AnimatePresence>
        {extras.map((x, i) => (
          <motion.g key={x} {...pop} style={{ originX: `${150 + i * 30}px`, originY: '122px' }}>
            <circle cx={150 + i * 30} cy="122" r="8" fill="#fffaf0" stroke="#cfc6b2" strokeWidth=".8" />
            <text x={150 + i * 30} y="125.5" textAnchor="middle" fontSize="9" fontWeight="700" fill="#1f4d3a" fontFamily="DM Sans, sans-serif">{x}</text>
          </motion.g>
        ))}
      </AnimatePresence>
      {/* budget tag */}
      <AnimatePresence>
        {answered.has(1) && (
          <motion.g key="budget" initial={{ rotate: -40, opacity: 0 }} animate={{ rotate: [-40, 14, -6, 0], opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.9 }} style={{ originX: '300px', originY: '20px' }}>
            <path d="M297 20 L297 32" stroke="#8a5a2c" strokeWidth="1" />
            <rect x="268" y="32" width="58" height="22" rx="5" fill="#fffaf0" stroke="var(--accent)" strokeWidth="1.2" />
            <text x="297" y="47" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--accent)" fontFamily="DM Sans, sans-serif">{money0(h.budget_weekly)}</text>
          </motion.g>
        )}
      </AnimatePresence>
      {/* allergy shield */}
      <AnimatePresence>
        {answered.has(3) && (
          <motion.g key="shield" {...pop} style={{ originX: '330px', originY: '172px' }}>
            <g transform="translate(290 138)">
            <path d="M40 14 L58 20 L58 34 C 58 46, 48 52, 40 56 C 32 52, 22 46, 22 34 L22 20 Z" fill={h.allergens.length ? '#fde7e2' : '#e3f1e6'} stroke={h.allergens.length ? '#b42318' : '#2f7a4a'} strokeWidth="1.5" />
            <path d="M33 34 l5 5 l9 -10" stroke={h.allergens.length ? '#b42318' : '#2f7a4a'} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <text x="16" y="30" textAnchor="end" fontSize="10.5" fontWeight="700" fill="var(--text)" fontFamily="DM Sans, sans-serif">
              {h.allergens.length ? t(ALLERGEN_LABELS[h.allergens[0]] || h.allergens[0]) + (h.allergens.length > 1 ? ` +${h.allergens.length - 1}` : '') : t('No allergies')}
            </text>
            <text x="16" y="43" textAnchor="end" fontSize="9" fill="var(--muted)" fontFamily="DM Sans, sans-serif">{t('checked on every item')}</text>
            </g>
          </motion.g>
        )}
      </AnimatePresence>
      {/* cook-time clock: the hand sweeps to the longest cook time */}
      <AnimatePresence>
        {answered.has(6) && (
          <motion.g key="clock" {...pop} style={{ originX: '34px', originY: '34px' }}>
            <circle cx="34" cy="34" r="15" fill="#fffaf0" stroke="var(--text)" strokeWidth="1.2" />
            <path d={`M34 34 L34 22 A12 12 0 ${h.max_cook_min > 30 ? 1 : 0} 1 ${(34 + 12 * Math.sin((Math.min(h.max_cook_min, 60) / 60) * 2 * Math.PI)).toFixed(1)} ${(34 - 12 * Math.cos((Math.min(h.max_cook_min, 60) / 60) * 2 * Math.PI)).toFixed(1)} Z`}
              fill="var(--accent)" opacity=".25" />
            <line x1="34" y1="34" x2={(34 + 11 * Math.sin((Math.min(h.max_cook_min, 60) / 60) * 2 * Math.PI)).toFixed(1)} y2={(34 - 11 * Math.cos((Math.min(h.max_cook_min, 60) / 60) * 2 * Math.PI)).toFixed(1)}
              stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
            <circle cx="34" cy="34" r="1.8" fill="var(--text)" />
            <text x="56" y="31" fontSize="10.5" fontWeight="700" fill="var(--text)" fontFamily="DM Sans, sans-serif">{t('{n} min', { n: h.max_cook_min })}</text>
            <text x="56" y="43" fontSize="9" fill="var(--muted)" fontFamily="DM Sans, sans-serif">{t('longest cook')}</text>
          </motion.g>
        )}
      </AnimatePresence>
      {/* pantry jar: how many staples are already at home */}
      <AnimatePresence>
        {answered.has(7) && h.pantry.length > 0 && (
          <motion.g key="jar" {...pop} style={{ originX: '136px', originY: '26px' }}>
            <rect x="127" y="10" width="18" height="5" rx="1.5" fill="#8a5a2c" />
            <rect x="125" y="14" width="22" height="24" rx="5" fill="#fffaf0" stroke="var(--text)" strokeWidth="1.1" opacity=".95" />
            <rect x="127" y="24" width="18" height="12" rx="3" fill="#f2c45a" opacity=".75" />
            <text x="153" y="24" fontSize="10.5" fontWeight="700" fill="var(--text)" fontFamily="DM Sans, sans-serif">{t('{n} at home', { n: h.pantry.length })}</text>
            <text x="153" y="36" fontSize="9" fill="var(--muted)" fontFamily="DM Sans, sans-serif">{t('not bought again')}</text>
          </motion.g>
        )}
      </AnimatePresence>
      {/* priorities as a column of little badges beside the budget tag */}
      <AnimatePresence>
        {answered.has(9) && [h.prefer_local && ['L', '#a0521d', t('Local')], h.prefer_points && ['+', '#a67c00', t('Scene+')], h.reduce_waste && ['W', '#2f7a4a', t('Less waste')], h.kid_friendly && ['K', '#2f5d8a', t('Kids')], h.healthy && ['H', '#6a8f2a', t('Healthier')]]
          .filter(Boolean).map(([k, c, name], i) => (
            <motion.g key={`pr${k}`} {...pop} transition={{ ...pop.transition, delay: i * 0.06 }} style={{ originX: '346px', originY: `${22 + i * 16}px` }}>
              <title>{name}</title>
              <circle cx="346" cy={22 + i * 16} r="7" fill={c} />
              <text x="346" y={25.5 + i * 16} textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#fff" fontFamily="DM Sans, sans-serif">{k}</text>
            </motion.g>
          ))}
      </AnimatePresence>
      {/* store pin */}
      <AnimatePresence>
        {store && (
          <motion.g key={store.id} initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 16 }}>
            <path d="M28 150 C 28 140, 44 140, 44 150 C 44 158, 36 166, 36 170 C 36 166, 28 158, 28 150 Z" fill="var(--accent)" stroke="#7a2412" strokeWidth="1" />
            <circle cx="36" cy="150" r="3.4" fill="#fffaf0" />
            <text x="50" y="160" fontSize="10.5" fontWeight="700" fill="var(--text)" fontFamily="DM Sans, sans-serif">{store.name.replace(' (Demo)', '')}</text>
          </motion.g>
        )}
      </AnimatePresence>
    </svg>
  )
}
