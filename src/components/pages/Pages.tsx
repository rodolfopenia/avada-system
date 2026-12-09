import { getMyCharacters, type Adventure } from '../../lib/characters'
import { Load } from '../compendium/shared'
import AdventureList from './AdventureList'

export function ComingSoon({ title }: { title: string }) {
  return (
    <>
      <h1>{title}</h1>
      <p className="panel">Este pergamino todavía se está escribiendo.</p>
    </>
  )
}

export function AdventuresPage({ userId, kind }: { userId: string; kind: Adventure['kind'] }) {
  const title = kind === 'mission' ? 'Misiones' : 'Acontecimientos'
  return (
    <>
      <h1>{title}</h1>
      <Load from={() => getMyCharacters(userId)} error="No se pudieron consultar las aventuras.">
        {(characters) =>
          characters.length ? (
            characters.map((c) => (
              <section key={c.id} className="panel">
                <h2>{c.name}</h2>
                <AdventureList adventures={c.adventures.filter((a) => a.kind === kind)} empty="Nada por ahora." />
              </section>
            ))
          ) : (
            <p className="panel">Todavía no tienes personajes registrados.</p>
          )
        }
      </Load>
    </>
  )
}
