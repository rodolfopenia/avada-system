import type { Arcana } from '../../../lib/catalog'
import type { NpcData } from '../../../lib/manage'
import type { Damage, quickAccess } from '../../../lib/npc'
import QuickAccess from './QuickAccess'

interface Props {
  name: string
  image: string
  data: NpcData
  stats: ReturnType<typeof quickAccess>
  arcana: Arcana[]
  damage?: Damage
}

/** La tarjeta del PNJ tal como queda, con su "acceso rápido" ya calculado. */
export default function Preview({ name, image, data, stats, arcana, damage }: Props) {
  const picked = (data.arcana ?? []).map((n) => ({ name: n, found: arcana.find((a) => a.name === n) }))
  const own = picked.filter((a) => !a.found && data.arcanaNotes?.[a.name]?.trim())

  return (
    <aside className="panel preview" aria-label="Vista previa">
      {image.startsWith('https://') ? (
        <img className="portrait" src={image} alt="" />
      ) : (
        <div className="portrait" aria-hidden="true">
          {name.trim()[0] ?? '?'}
        </div>
      )}
      <h2>{name.trim() || 'Sin nombre'}</h2>
      {!!data.tags?.length && (
        <p className="chips">
          {data.tags.map((t, i) => (
            <span key={i}>{t}</span>
          ))}
        </p>
      )}

      {data.physical?.trim() && (
        <section>
          <h3>Descripción física</h3>
          <p className="prose">{data.physical}</p>
        </section>
      )}
      {data.psychological?.trim() && (
        <section>
          <h3>Descripción psicológica</h3>
          <p className="prose">{data.psychological}</p>
        </section>
      )}

      <QuickAccess stats={stats} damage={damage} overrides={data.overrides} formulas />

      {picked.length > 0 && (
        <>
          <h3 className="divider">Arcanos</h3>
          <p className="chips">
            {picked.map((a) => (
              <span key={a.name} className={a.found ? `tier-chip tier-${a.found.tier}` : undefined}>
                {a.name}
              </span>
            ))}
          </p>
          {own.length > 0 && (
            <section>
              {own.map((a) => (
                <p key={a.name} className="prose">
                  <strong>{a.name}:</strong> {data.arcanaNotes![a.name]}
                </p>
              ))}
            </section>
          )}
        </>
      )}
    </aside>
  )
}
