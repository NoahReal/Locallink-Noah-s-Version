import { ArrowUp, Loader2, MessageCircle, Sparkles, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useApp } from '../lib/app'
import { getLang, t } from '../lib/i18n'

const STARTERS = [
  "What's for dinner today?",
  'Swap Thursday',
  'Am I under budget?',
  'Add breakfasts',
  'Is the peanut noodles dish safe for peanuts?',
  'What can I make tonight?',
]

/** "Ask Family Table": chat that answers from the shopper's own plan and can change it. */
export default function Assistant() {
  const { me, tourStep } = useApp()
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const [msgs, setMsgs] = useState([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const end = useRef(null)
  const field = useRef(null)

  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [msgs, busy])
  useEffect(() => { if (open) field.current?.focus() }, [open])
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  if (me?.role !== 'customer') return null

  const handle = (r) => {
    setMsgs((m) => [...m, { role: 'assistant', content: r.reply, actions: r.actions || [], source: r.source }])
    if (r.plan_changed) window.dispatchEvent(new Event('plan-changed'))
  }

  const send = async (text) => {
    const msg = (text ?? input).trim()
    if (!msg || busy) return
    setInput('')
    const history = msgs.map(({ role, content }) => ({ role, content }))
    setMsgs((m) => [...m, { role: 'user', content: msg }])
    setBusy(true)
    try { handle(await api('/assistant/chat', { method: 'POST', body: { message: msg, history, lang: getLang() } })) }
    catch (e) {
      // network hiccup or server restarting: say so plainly and offer the same question again
      const down = !e.status || e.status >= 500
      setMsgs((m) => [...m, {
        role: 'assistant',
        content: down ? t("I couldn't reach the server just now. It may be restarting; try again in a few seconds.") : (e.message || t('Something went wrong. Try again.')),
        actions: down ? [{ label: t('Try again'), ask: msg }] : [],
      }])
    }
    finally { setBusy(false) }
  }

  const runAction = async (a) => {
    if (a.to) { nav(a.to); return }
    if (a.ask) { send(a.ask); return }
    if (a.do) {
      setMsgs((m) => [...m, { role: 'user', content: a.label }])
      setBusy(true)
      try { handle(await api('/assistant/do', { method: 'POST', body: { action: a.do, lang: getLang() } })) }
      catch (e) { setMsgs((m) => [...m, { role: 'assistant', content: !e.status || e.status >= 500 ? t("I couldn't reach the server just now. It may be restarting; try again in a few seconds.") : e.message, actions: [] }]) }
      finally { setBusy(false) }
    }
  }

  return (
    <div className={`no-print fixed right-4 z-[1600] ${tourStep != null ? 'bottom-40 sm:bottom-36' : 'bottom-4'}`}>
      {open && (
        <section role="dialog" aria-label={t('Ask Family Table')}
          className="card anim-pop mb-3 flex h-[min(560px,calc(100dvh-8rem))] w-[min(390px,calc(100vw-2rem))] flex-col overflow-hidden" style={{ transformOrigin: 'bottom right' }}>
          <header className="flex items-center justify-between gap-3 border-b border-line bg-primary px-4 py-3 text-surface">
            <div className="flex items-center gap-2">
              <span className="grid size-8 place-items-center rounded-full bg-white/15"><Sparkles className="size-4" /></span>
              <div><div className="font-serif text-lg font-semibold leading-tight">{t('Ask Family Table')}</div>
                <div className="text-xs opacity-80">{t('Knows your week, your store and your allergies')}</div></div>
            </div>
            <button onClick={() => setOpen(false)} aria-label={t('Close')} className="rounded-md p-1.5 hover:bg-white/10"><X className="size-5" /></button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
            {msgs.length === 0 && (
              <div className="anim-fade">
                <p className="text-sm text-muted">{t('Ask about your plan, swap a dinner, check an allergy, or find deals. Try:')}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {STARTERS.map((s) => (
                    <button key={s} onClick={() => send(t(s))} className="rounded-full border border-line-strong px-3 py-1.5 text-left text-sm hover:border-primary hover:text-primary">{t(s)}</button>
                  ))}
                </div>
              </div>
            )}
            {msgs.map((m, i) => (
              <div key={i} className={`anim-fade flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div data-role={m.role === "user" ? "user-msg" : "assistant-msg"} className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${m.role === 'user' ? 'rounded-br-md bg-primary text-surface' : 'rounded-bl-md bg-surface-2'}`}>
                  <p className="whitespace-pre-line">{m.content}</p>
                  {m.source === 'ai' && <p className="mt-1 text-[0.7rem] opacity-60">{t('Answered by AI from your plan')}</p>}
                  {m.actions?.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {m.actions.map((a, j) => (
                        <button key={j} onClick={() => runAction(a)} disabled={busy}
                          className="rounded-full bg-surface px-3 py-1 text-xs font-semibold text-primary ring-1 ring-line-strong hover:ring-primary disabled:opacity-50">{a.label}</button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {busy && <div className="flex items-center gap-2 text-sm text-muted"><Loader2 className="size-4 animate-spin" />{t('Thinking…')}</div>}
            <div ref={end} />
          </div>

          <form onSubmit={(e) => { e.preventDefault(); send() }} className="flex items-center gap-2 border-t border-line p-3">
            <label htmlFor="assistant-input" className="sr-only">{t('Message')}</label>
            <input id="assistant-input" ref={field} value={input} onChange={(e) => setInput(e.target.value)} maxLength={500}
              placeholder={t('Ask anything about your week…')} className="h-11 min-w-0 flex-1 rounded-lg border border-line-strong bg-surface px-3 outline-none focus:border-primary" />
            <button type="submit" disabled={!input.trim() || busy} aria-label={t('Send')} className="grid size-11 place-items-center rounded-lg bg-accent text-white hover:bg-accent-strong disabled:opacity-40"><ArrowUp className="size-5" /></button>
          </form>
        </section>
      )}
      <button onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? t('Close assistant') : t('Ask Family Table')}
        className="ml-auto flex h-14 items-center gap-2 rounded-full bg-primary pl-4 pr-5 font-semibold text-surface shadow-xl transition hover:-translate-y-0.5 hover:bg-primary-strong">
        {open ? <X className="size-5" /> : <MessageCircle className="size-5" />}<span className="hidden sm:inline">{open ? t('Close') : t('Ask Family Table')}</span>
      </button>
    </div>
  )
}
