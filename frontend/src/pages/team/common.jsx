import { useSearchParams } from 'react-router-dom'
import { api } from '../../lib/api'
import { useApp, useLoad } from '../../lib/app'
import { t } from '../../lib/i18n'

/** Teammates are locked to their store; admins can look at any store. */
export function useStoreParam() {
  const { me } = useApp()
  const [params, setParams] = useSearchParams()
  const sid = me?.role === 'admin' ? params.get('store_id') || '' : ''
  const qs = sid ? `?store_id=${sid}` : ''
  return { qs, sid, setSid: (v) => setParams(v ? { store_id: v } : {}), isAdmin: me?.role === 'admin' }
}

export function StorePicker({ sid, setSid }) {
  const stores = useLoad(() => api('/stores'), [])
  return (
    <select value={sid} onChange={(e) => setSid(e.target.value)} aria-label={t('Store')} className="h-10 rounded-lg border border-line bg-surface px-4 font-semibold">
      <option value="">Sobeys Spring Garden</option>
      {(stores.data || []).filter((s) => s.id !== 1).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
    </select>
  )
}
