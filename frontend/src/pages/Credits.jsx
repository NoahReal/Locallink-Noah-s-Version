import { Card, PageHeader, Spinner } from '../components/ui'
import { useCredits } from '../components/FoodImg'

export default function Credits() {
  const credits = useCredits()
  if (!credits) return <Spinner />
  const rows = Object.entries(credits).sort(([a], [b]) => a.localeCompare(b))
  return (
    <div>
      <PageHeader eyebrow="Attribution" title="Image & map credits">
        Photos are local copies of freely licensed images from Wikimedia Commons, used under the licence shown.
        Maps use OpenStreetMap data and tiles (© OpenStreetMap contributors, ODbL).
      </PageHeader>
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-muted">
            <tr><th className="p-3">Used for</th><th className="p-3">File</th><th className="p-3">Author</th><th className="p-3">Licence</th></tr>
          </thead>
          <tbody>
            {rows.map(([id, c]) => (
              <tr key={id} className="border-t border-line">
                <td className="p-3 font-mono text-xs">{id}</td>
                <td className="p-3"><a className="text-primary underline" href={c.page} target="_blank" rel="noreferrer">{c.title.replace(/^File:/, '')}</a></td>
                <td className="p-3">{c.artist}</td>
                <td className="p-3">{c.license_url ? <a className="text-primary underline" href={c.license_url} target="_blank" rel="noreferrer">{c.license}</a> : c.license}</td>
              </tr>
            ))}
            {!rows.length && <tr><td className="p-6 text-muted" colSpan={4}>No images imported yet.</td></tr>}
          </tbody>
        </table>
      </Card>
    </div>
  )
}
