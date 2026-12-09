import { useEffect, useRef, useState } from 'react'
import { getArcanaDescription, type Arcana, type ArcanaType, type Tier } from '../../lib/catalog'
import { Load } from './shared'

/** En orden de jerarquía: así se muestran siempre. El color de cada nivel está en styles.css. */
export const TIERS: [Tier, string, string][] = [
  ['domestic', 'Doméstico', 'Domésticos'],
  ['basic', 'Básico', 'Básicos'],
  ['intermediate', 'Intermedio', 'Intermedios'],
  ['advanced', 'Avanzado', 'Avanzados'],
  ['legendary', 'Legendario', 'Legendarios'],
]

export const TYPE_NAMES: Record<ArcanaType, string> = {
  spell: 'Hechizo',
  potion: 'Poción',
  ritual: 'Ritual',
  item: 'Objeto',
}

const tierName = (tier: Tier) => TIERS.find(([id]) => id === tier)![1]

export default function ArcanaGrid({ arcana, showType = false }: { arcana: Arcana[]; showType?: boolean }) {
  const [selected, setSelected] = useState<Arcana | null>(null)

  return (
    <>
      {TIERS.map(([tier, , plural]) => {
        const group = arcana.filter((a) => a.tier === tier)
        if (!group.length) return null
        return (
          <section key={tier} className={`tier-section tier-${tier}`}>
            <h3 className="tier-title">
              {plural} <small>{group.length}</small>
            </h3>
            <div className="arcana-grid">
              {group.map((a) => (
                <button key={a.id} type="button" className="arcana-card" onClick={() => setSelected(a)}>
                  <strong>{a.name}</strong>
                  <span>{[showType && TYPE_NAMES[a.type], ...a.categories].filter(Boolean).join(', ')}</span>
                  <small>
                    {tierName(a.tier)}
                    {a.is_invented && <em>Inventado</em>}
                  </small>
                </button>
              ))}
            </div>
          </section>
        )
      })}
      {selected && <ArcanaDialog key={selected.id} arcana={selected} onClose={() => setSelected(null)} />}
    </>
  )
}

// La descripción solo se pide al abrir el arcano.
function ArcanaDialog({ arcana, onClose }: { arcana: Arcana; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal()
  }, [])

  return (
    <dialog
      ref={ref}
      className={`arcana-dialog tier-${arcana.tier}`}
      aria-labelledby="arcana-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
    >
      <div>
        <h2 id="arcana-title">{arcana.name}</h2>
        <p className="chips">
          <span className="tier-chip">{tierName(arcana.tier)}</span>
          <span>{TYPE_NAMES[arcana.type]}</span>
          {arcana.categories.map((c) => (
            <span key={c}>{c}</span>
          ))}
        </p>
        {arcana.requirements.length > 0 && <p className="subtitle">Requiere: {arcana.requirements.join(', ')}</p>}
        {arcana.author_name && <p className="subtitle">Creado por {arcana.author_name}</p>}
        <Load from={() => getArcanaDescription(arcana.id)}>
          {({ description }) => <p className="prose">{description}</p>}
        </Load>
        <button type="button" onClick={() => ref.current?.close()}>
          Cerrar
        </button>
      </div>
    </dialog>
  )
}
