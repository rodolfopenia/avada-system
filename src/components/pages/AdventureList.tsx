import type { Adventure } from '../../lib/characters'
import { formatDate } from '../../lib/format'

export default function AdventureList({ adventures, empty }: { adventures: Adventure[]; empty: string }) {
  if (!adventures.length) return <p className="subtitle">{empty}</p>
  return (
    <ul className="adventures">
      {adventures.map((a) => (
        <li key={a.id}>
          <span>{a.title}</span>
          <time dateTime={a.starts_on}>{formatDate(a.starts_on)}</time>
          {a.status === 'finished' && <small>Finalizada</small>}
        </li>
      ))}
    </ul>
  )
}
