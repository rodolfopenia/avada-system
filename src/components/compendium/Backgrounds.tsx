import { getAdvantages, getBackgroundCategories, getBackgrounds, type LevelledEntry } from '../../lib/catalog'
import { Entry, Load } from './shared'

function Levelled({ entries }: { entries: LevelledEntry[] }) {
  return entries.map((entry) => (
    <Entry key={entry.name} title={entry.name}>
      <p className="prose">{entry.description}</p>
      {[...entry.levels]
        .sort((a, b) => a.level - b.level)
        .map((l) => (
          <p key={l.level}>
            <strong>{l.name ?? `Nivel ${l.level}`}.</strong> {l.description}
          </p>
        ))}
    </Entry>
  ))
}

export function Backgrounds() {
  return (
    <>
      <Load from={getBackgrounds}>{(entries) => <Levelled entries={entries} />}</Load>
      <h3>Categorías</h3>
      <Load from={getBackgroundCategories}>
        {(categories) =>
          (['knowledge', 'social'] as const).map((kind) => (
            <Entry key={kind} title={kind === 'knowledge' ? 'De conocimiento' : 'Sociales'}>
              {[...new Set(categories.filter((c) => c.kind === kind).map((c) => c.group_name))].map((group) => (
                <p key={group}>
                  <strong>{group}:</strong>{' '}
                  {categories
                    .filter((c) => c.kind === kind && c.group_name === group)
                    .map((c) => c.name)
                    .join(', ')}
                </p>
              ))}
            </Entry>
          ))
        }
      </Load>
    </>
  )
}

export function Advantages() {
  return <Load from={getAdvantages}>{(entries) => <Levelled entries={entries} />}</Load>
}
