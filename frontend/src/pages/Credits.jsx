import { useCityPhotos } from '../components/CityPhoto'
import { useCredits } from '../components/FoodImg'
import { Card, PageHeader, Spinner } from '../components/ui'
import { label } from '../lib/format'
import { t } from '../lib/i18n'

const link = 'text-primary underline underline-offset-2'

export default function Credits() {
  const credits = useCredits()
  const towns = useCityPhotos()
  if (!credits || !towns) return <Spinner />
  const rows = Object.entries(credits).sort(([a], [b]) => a.localeCompare(b))
  return (
    <div>
      <PageHeader eyebrow={t('Attribution')} title={t('Credits')}>
        {t('Dish and ingredient illustrations are drawn for this prototype. City photos come from Wikimedia Commons under the licence shown. Maps use OpenStreetMap data and tiles (© OpenStreetMap contributors, ODbL).')}
      </PageHeader>
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-muted">
            <tr><th className="p-3">Used for</th><th className="p-3">Photo</th><th className="p-3">Credit</th><th className="p-3">Licence</th></tr>
          </thead>
          <tbody>
            {rows.map(([id, c]) => (
              <tr key={id} className="border-t border-line align-top">
                <td className="p-3">{label(id.split('/')[1])}</td>
                <td className="p-3"><a className={link} href={c.page} target="_blank" rel="noreferrer">{c.title.replace(/^File:/, '')}</a></td>
                <td className="p-3">
                  Photo by {c.artist_url ? <a className={link} href={c.artist_url} target="_blank" rel="noreferrer">{c.artist}</a> : c.artist}
                  {' '}on {c.source_url ? <a className={link} href={c.source_url} target="_blank" rel="noreferrer">{c.source}</a> : c.source || 'Wikimedia Commons'}
                </td>
                <td className="p-3">{c.license_url ? <a className={link} href={c.license_url} target="_blank" rel="noreferrer">{c.license}</a> : c.license}</td>
              </tr>
            ))}
            {!rows.length && <tr><td className="p-6 text-muted" colSpan={4}>No photos added yet.</td></tr>}
          </tbody>
        </table>
      </Card>
      <h2 className="mt-10 font-serif text-2xl font-semibold">{t('Town photos')}</h2>
      <p className="mt-1 text-sm text-muted">{t('Lead images of each town\'s Wikipedia article, hosted on Wikimedia Commons.')}</p>
      <Card className="mt-4 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-muted">
            <tr><th className="p-3">{t('Town')}</th><th className="p-3">{t('Photo')}</th><th className="p-3">{t('Credit')}</th><th className="p-3">{t('Licence')}</th></tr>
          </thead>
          <tbody>
            {Object.entries(towns).sort(([a], [b]) => a.localeCompare(b)).map(([key, c]) => (
              <tr key={key} className="border-t border-line align-top">
                <td className="p-3">{key.replace('|', ', ')}</td>
                <td className="p-3"><a className={link} href={c.page} target="_blank" rel="noreferrer">{c.file.replace(/_/g, ' ')}</a></td>
                <td className="p-3">{c.artist}</td>
                <td className="p-3">{c.license_url ? <a className={link} href={c.license_url} target="_blank" rel="noreferrer">{c.license}</a> : c.license}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  )
}
