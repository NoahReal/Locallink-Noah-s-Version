import { Check, Tag } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { t } from '../lib/i18n'
import FoodImg from './FoodImg'

/** Splits text into words that rise in one after another. */
export function WordReveal({ text, delay = 0, step = 0.06, className = '' }) {
  const reduce = useReducedMotion()
  const words = text.split(' ')
  if (reduce) return <span className={className}>{text}</span>
  return (
    <span className={className}>
      {words.map((w, i) => (
        <span key={i} className="inline-block overflow-hidden align-bottom pb-[0.08em] -mb-[0.08em]">
          <motion.span className="inline-block" initial={{ y: '105%' }} animate={{ y: 0 }}
            transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1], delay: delay + i * step }}>
            {w}{i < words.length - 1 ? ' ' : ''}
          </motion.span>
        </span>
      ))}
    </span>
  )
}

/** A little price tag hanging off a phrase, swinging into place like it was just clipped on. */
export function PriceTagSwing({ children, delay = 0.7 }) {
  return (
    <span className="relative inline-block">
      {children}
      <motion.span aria-hidden className="absolute -right-2 -top-3 inline-flex origin-top-left sm:-right-4 sm:-top-4"
        initial={{ rotate: -70, opacity: 0 }} animate={{ rotate: [-70, 24, -14, 8, -4, 0], opacity: 1 }}
        transition={{ duration: 1.4, delay, times: [0, 0.3, 0.5, 0.7, 0.85, 1], ease: 'easeOut' }}>
        <span className="flex items-center gap-1 rounded-md border border-accent/40 bg-surface px-1.5 py-0.5 font-sans text-[0.75rem] font-bold not-italic text-accent shadow-sm sm:text-sm">
          <Tag className="size-3" />{t('Save')}
        </span>
      </motion.span>
    </span>
  )
}

const STORY = [
  { key: 'deal', label: 'This week’s flyer' },
  { key: 'plate', label: 'Becomes Thursday’s dinner' },
  { key: 'list', label: 'Lands on your list, aisle by aisle' },
]

/** The product story on loop: a flyer deal turns into a plate, which turns into a list item (about 4 s). */
export function StoryLoop({ className = '' }) {
  const reduce = useReducedMotion()
  const [i, setI] = useState(0)
  useEffect(() => {
    if (reduce) return
    const id = setInterval(() => setI((x) => (x + 1) % STORY.length), 1400)
    return () => clearInterval(id)
  }, [reduce])
  const s = STORY[i]
  return (
    <div className={`card overflow-hidden ${className}`}>
      <div className="flex items-center justify-between border-b border-line px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted">
        <span>{t('How a deal becomes dinner')}</span>
        <span className="flex gap-1">{STORY.map((x, j) => <span key={x.key} className={`h-1.5 rounded-full transition-all duration-300 ${j === i ? 'w-5 bg-accent' : 'w-1.5 bg-line-strong'}`} />)}</span>
      </div>
      <div className="relative h-[168px]">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div key={s.key} className="absolute inset-0 grid place-items-center p-4"
            initial={{ opacity: 0, scale: 0.9, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.94, y: -10 }}
            transition={{ type: 'spring', stiffness: 260, damping: 24 }}>
            {s.key === 'deal' && (
              <div className="w-full max-w-[220px] rounded-xl border-2 border-dashed border-accent/50 bg-accent-soft/60 p-3">
                <div className="text-xs font-bold uppercase tracking-wide text-accent">{t('Flyer')}</div>
                <div className="mt-1 font-serif text-lg font-semibold leading-tight">{t('Atlantic Salmon Fillets')}</div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-serif text-2xl font-semibold text-accent">$9.99</span>
                  <span className="relative text-sm text-muted">$13.99
                    <motion.span className="absolute left-0 top-1/2 h-[2px] w-full origin-left bg-danger" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.35, duration: 0.3 }} />
                  </span>
                </div>
              </div>
            )}
            {s.key === 'plate' && <FoodImg k="salmon_maple" alt="" className="h-full w-full max-w-[240px] border-2 border-ink/80" rounded="rounded-xl" />}
            {s.key === 'list' && (
              <div className="w-full max-w-[240px] rounded-xl border border-line bg-surface p-3 text-sm">
                <div className="text-xs font-semibold uppercase tracking-wide text-muted">{t('Seafood counter')}</div>
                {[['Atlantic Salmon Fillets', '$9.99', true], ['Pure Maple Syrup, NB', t('pantry'), false], ['Broccoli Crowns', '$2.49', false]].map(([n, p, hot], j) => (
                  <motion.div key={n} className="mt-2 flex items-center gap-2" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 + j * 0.12 }}>
                    <span className={`grid size-5 place-items-center rounded border ${hot ? 'border-primary bg-primary text-surface' : 'border-line-strong'}`}>{hot && <Check className="size-3.5" />}</span>
                    <span className={`flex-1 truncate ${hot ? 'font-semibold' : ''}`}>{t(n)}</span><span className="num text-muted">{p}</span>
                  </motion.div>
                ))}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="border-t border-line px-4 py-2 text-sm font-semibold" aria-live="polite">{t(s.label)}</div>
    </div>
  )
}

/** Moves its children at a different speed to the page while the hero scrolls past. */
export function Parallax({ speed = 0.15, className = '', children }) {
  const ref = useRef(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], [`${speed * 100}px`, `${-speed * 100}px`])
  return <motion.div ref={ref} style={reduce ? undefined : { y }} className={className}>{children}</motion.div>
}

/** Cards that deal onto the table one by one when they scroll into view. */
export function DealOut({ children, className = '', as = 'ol' }) {
  const Tag = motion[as]
  return (
    <Tag className={className} initial="hidden" whileInView="shown" viewport={{ once: true, margin: '0px 0px -12% 0px' }}
      variants={{ shown: { transition: { staggerChildren: 0.09 } } }}>
      {children}
    </Tag>
  )
}
export function DealCard({ children, i = 0, className = '' }) {
  return (
    <motion.li className={className}
      variants={{
        hidden: { opacity: 0, y: 60, x: -40 + i * 4, rotate: -10 + i * 3, scale: 0.92 },
        shown: { opacity: 1, y: 0, x: 0, rotate: 0, scale: 1, transition: { type: 'spring', stiffness: 220, damping: 22 } },
      }}>
      {children}
    </motion.li>
  )
}
