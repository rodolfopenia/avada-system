import type { Character } from '../../lib/characters'
import { formatNumber } from '../../lib/format'
import AdventureList from './AdventureList'

export default function CharacterCard({ character }: { character: Character }) {
  const active = character.adventures.filter((a) => a.status === 'active')
  return (
    <article className="panel character">
      <header>
        {character.avatar_url ? (
          <img className="avatar" src={character.avatar_url} alt="" width="72" height="72" loading="lazy" />
        ) : (
          <span className="avatar" aria-hidden="true">{character.name.charAt(0)}</span>
        )}
        <h2>{character.name}</h2>
        <a className="button" href={`#/ficha/${character.id}`}>Ver ficha</a>
      </header>

      <div className="columns">
        <section>
          <h3>Bóveda</h3>
          <dl className="beans">
            <div>
              <dt>Grageas actuales</dt>
              <dd>{formatNumber(character.current_beans)}</dd>
            </div>
            <div>
              <dt>Grageas totales</dt>
              <dd>{formatNumber(character.total_beans)}</dd>
            </div>
          </dl>
        </section>
        <section>
          <h3>Misiones</h3>
          <AdventureList adventures={active.filter((a) => a.kind === 'mission')} empty="Sin misiones en curso." />
        </section>
        <section>
          <h3>Acontecimientos</h3>
          <AdventureList adventures={active.filter((a) => a.kind === 'event')} empty="Sin acontecimientos en curso." />
        </section>
      </div>
    </article>
  )
}
