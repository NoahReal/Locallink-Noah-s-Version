import { createContext, Fragment, useContext, useEffect, useState } from 'react'
import { FR } from './fr'

// English text is the key; FR maps it to French. Missing entries fall back to English, so nothing breaks.
// `t` is a plain function (usable anywhere at render time); switching language re-renders the whole app.
let current = 'en'

export function t(s, vars) {
  let out = current === 'fr' ? (FR[s] ?? s) : s
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.replaceAll(`{${k}}`, v)
  return out
}

/**
 * Translate a whole sentence whose placeholders are React elements (bold amounts, counters...), so every
 * language gets one grammatical sentence with its own word order. tx('You save {x}.', { x: <b>$5</b> })
 */
export function tx(s, nodes) {
  const text = current === 'fr' ? (FR[s] ?? s) : s
  return text.split(/(\{\w+\})/).map((part, i) => {
    const m = part.match(/^\{(\w+)\}$/)
    return m && nodes[m[1]] !== undefined ? <Fragment key={i}>{nodes[m[1]]}</Fragment> : part
  })
}

export const getLang = () => current

const Ctx = createContext({ lang: 'en', setLang: () => {} })

function read() {
  try {
    const saved = localStorage.getItem('ft-lang')
    if (saved === 'en' || saved === 'fr') return saved
  } catch { /* storage unavailable */ }
  return (navigator.language || '').toLowerCase().startsWith('fr') ? 'fr' : 'en'
}

export function LangProvider({ children }) {
  const [lang, setLangState] = useState(() => (current = read()))
  current = lang
  useEffect(() => { document.documentElement.lang = lang === 'fr' ? 'fr-CA' : 'en-CA' }, [lang])
  const setLang = (l) => {
    current = l
    setLangState(l)
    try { localStorage.setItem('ft-lang', l) } catch { /* ignore */ }
  }
  // keyed Fragment: every component re-renders with the new language
  return <Ctx.Provider value={{ lang, setLang }}><Fragment key={lang}>{children}</Fragment></Ctx.Provider>
}

export const useLang = () => useContext(Ctx)
