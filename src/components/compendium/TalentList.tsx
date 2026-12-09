import type { Talent } from '../../lib/catalog'
import { Entry } from './shared'

export default function TalentList({ talents }: { talents: Talent[] }) {
  return talents.map((talent) => (
    <Entry
      key={talent.name}
      title={talent.name}
      meta={`${talent.price} grageas${talent.legendary_points ? ` · ${talent.legendary_points} PL` : ''}`}
    >
      {talent.requirements.length > 0 && <p className="subtitle">Requiere: {talent.requirements.join(', ')}</p>}
      <p className="prose">{talent.description}</p>
    </Entry>
  ))
}
