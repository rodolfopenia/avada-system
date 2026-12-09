import { useState } from 'react'
import type { Arcana, ArcanaType, Tier } from '../../../lib/catalog'
import { TIERS } from '../../compendium/ArcanaGrid'
import { Options } from './Controls'

const TYPES: [ArcanaType, string][] = [
  ['spell', 'Hechizos'],
  ['potion', 'Pociones'],
  ['ritual', 'Rituales'],
  ['item', 'Objetos'],
]

/** Primero el tipo, luego el nivel y por último la lista, ya corta. */
export default function ArcanaPicker({
  arcana, selected, notes, onChange,
}: {
  arcana: Arcana[]
  /** Nombres elegidos. */
  selected: string[]
  /** Descripción de los poderes propios, por nombre. */
  notes: Record<string, string>
  onChange: (selected: string[], notes: Record<string, string>) => void
}) {
  const [type, setType] = useState<ArcanaType>('spell')
  const [tier, setTier] = useState<Tier>('basic')
  const [own, setOwn] = useState('')
  const [description, setDescription] = useState('')

  const ofType = arcana.filter((a) => a.type === type)
  const list = ofType.filter((a) => a.tier === tier)
  const add = (name: string) => name && !selected.includes(name) && onChange([...selected, name], notes)
  const addOwn = () => {
    const name = own.trim()
    if (!selected.includes(name)) onChange([...selected, name], { ...notes, [name]: description.trim() })
    setOwn('')
    setDescription('')
  }
  const removeArcana = (name: string) => {
    const rest = { ...notes }
    delete rest[name]
    onChange(selected.filter((x) => x !== name), rest)
  }

  return (
    <>
      <Options label="Tipo de arcano" options={TYPES} value={type} onChange={setType} />
      <Options
        label="Nivel"
        options={TIERS.map(([id, name]) => [
          id,
          <span key={id} className={`tier-dot tier-${id}`}>
            {name} <small>{ofType.filter((a) => a.tier === id).length}</small>
          </span>,
        ])}
        value={tier}
        onChange={setTier}
      />
      <select aria-label="Añadir arcano" value="" disabled={!list.length} onChange={(e) => add(e.target.value)}>
        <option value="">{list.length ? 'Elige para añadir' : 'No hay arcanos de ese tipo y nivel'}</option>
        {list.map((a) => (
          <option key={a.id} value={a.name} disabled={selected.includes(a.name)}>
            {a.name}
            {a.categories.length > 0 && ` · ${a.categories.join(', ')}`}
          </option>
        ))}
      </select>

      {selected.length > 0 && (
        <ul className="picked">
          {selected.map((name) => {
            const found = arcana.find((a) => a.name === name)
            return (
              <li key={name} className={found ? `tier-${found.tier}` : undefined}>
                <span>{name}</span>
                {found ? (
                  found.categories.map((c) => <small key={c}>{c}</small>)
                ) : (
                  <small>Propio</small>
                )}
                <button type="button" aria-label={`Quitar ${name}`} onClick={() => removeArcana(name)}>
                  ✕
                </button>
                {!found && (
                  <textarea
                    aria-label={`Descripción de ${name}`}
                    placeholder="Describe qué hace"
                    required
                    rows={2}
                    maxLength={1000}
                    value={notes[name] ?? ''}
                    onChange={(e) => onChange(selected, { ...notes, [name]: e.target.value })}
                  />
                )}
              </li>
            )
          })}
        </ul>
      )}

      {/* Las criaturas suelen tener poderes que no están en el catálogo. */}
      <fieldset className="own-power">
        <legend>Poder propio, fuera del catálogo</legend>
        <input aria-label="Nombre del poder" placeholder="Nombre" maxLength={150} value={own} onChange={(e) => setOwn(e.target.value)} />
        <textarea
          aria-label="Descripción del poder"
          placeholder="Describe qué hace"
          rows={2}
          maxLength={1000}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <button type="button" className="secondary start" disabled={!own.trim() || !description.trim()} onClick={addOwn}>
          Añadir poder
        </button>
      </fieldset>
    </>
  )
}
