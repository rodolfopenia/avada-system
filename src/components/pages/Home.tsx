import { getMyCharacters, type Character } from '../../lib/characters'
import { formatNumber } from '../../lib/format'
import { Load } from '../compendium/shared'
import CharacterCard from './CharacterCard'

export default function Home({ userId }: { userId: string }) {
  return (
    <>
      <h1>Mis personajes</h1>
      <Load from={() => getMyCharacters(userId)} error="No se pudieron consultar tus personajes.">
        {(characters) =>
          characters.length ? (
            <>
              <Stats characters={characters} />
              {characters.map((c) => (
                <CharacterCard key={c.id} character={c} />
              ))}
            </>
          ) : (
            <p className="panel">Todavía no tienes personajes registrados. Pídele a la administración que los añada.</p>
          )
        }
      </Load>
    </>
  )
}

function Stats({ characters }: { characters: Character[] }) {
  // Dos personajes pueden compartir aventura: se cuenta una sola vez.
  const active = new Map(
    characters.flatMap((c) => c.adventures).filter((a) => a.status === 'active').map((a) => [a.id, a.kind]),
  )
  const count = (kind: string) => [...active.values()].filter((k) => k === kind).length
  const stats = [
    ['Personajes', characters.length],
    ['Grageas actuales', characters.reduce((sum, c) => sum + c.current_beans, 0)],
    ['Misiones en curso', count('mission')],
    ['Acontecimientos en curso', count('event')],
  ] as const

  return (
    <dl className="stats">
      {stats.map(([label, value]) => (
        <div key={label} className="panel">
          <dt>{label}</dt>
          <dd>{formatNumber(value)}</dd>
        </div>
      ))}
    </dl>
  )
}
