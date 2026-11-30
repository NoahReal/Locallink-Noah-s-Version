import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ErrorBox, Spinner } from '../components/ui'
import { api } from '../lib/api'
import { t } from '../lib/i18n'

/** /start?step=N: signs a visitor in as a guest (if needed) and opens the 10 questions at that step. */
export default function Start() {
  const [params] = useSearchParams()
  const [err, setErr] = useState(null)
  useEffect(() => {
    const step = Math.min(9, Math.max(0, parseInt(params.get('step') || '0', 10) || 0))
    ;(async () => {
      try {
        const me = await api('/auth/me')
        if (!me) await api('/auth/guest', { method: 'POST' })
        else if (me.role !== 'customer') { window.location.assign('/login'); return }
        window.location.replace(`/setup?step=${step}`)
      } catch (e) { setErr(e) }
    })()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return err ? <ErrorBox error={err} /> : <Spinner label={t('Opening the 10 questions…')} />
}
