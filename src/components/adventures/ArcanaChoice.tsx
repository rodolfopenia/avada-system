// Elegir un arcano sin una lista interminable: primero el tipo, luego el nivel
// y por último la lista, ya corta. Ya elegido, queda como una sola línea.
import { useState } from 'react'
import type { Arcana, Tier } from '../../lib/catalog'
import { TIERS } from '../compendium/ArcanaGrid'
import { Options } from './npc/Controls'

export interface Item {
  name: string
  id?: string | null
  type?: string
}

const PLURAL: Record<string, string> = { spell: 'Hechizos', potion: 'Pociones', ritual: 'Rituales', item: 'Objetos' }
const TYPES = Object.keys(PLURAL)

export default function ArcanaChoice({
  items, catalog, value, onPick,
}: {
  items: Item[]
  catalog: Arcana[]
  /** Posición del elegido en "items", o vacío. */
  value: string
  onPick: (index: string) => void
}) {
  const tierOf = (item: Item): Tier | 'other' => catalog.find((a) => a.id === item.id)?.tier ?? 'other'
  const typeOf = (item: Item) => item.type ?? 'spell'
  const types = TYPES.filter((t) => items.some((i) => typeOf(i) === t))
  const [type, setType] = useState(types[0] ?? 'spell')
  const ofType = items.map((item, index) => ({ item, index })).filter(({ item }) => typeOf(item) === type)
  const tiers = [...TIERS.map(([id, name]) => [id as Tier | 'other', name] as const), ['other', 'Otros'] as const].filter(
    ([id]) => ofType.some(({ item }) => tierOf(item) === id),
  )
  const [tier, setTier] = useState<Tier | 'other'>(tiers[0]?.[0] ?? 'basic')
  const shown = ofType.filter(({ item }) => tierOf(item) === (tiers.some(([id]) => id === tier) ? tier : tiers[0]?.[0]))

  if (!items.length) return null
  if (value !== '')
    return (
      <ul className="picked">
        <li>
          <span>{items[Number(value)].name}</span>
          <button type="button" aria-label="Quitar el arcano" onClick={() => onPick('')}>
            ✕
          </button>
        </li>
      </ul>
    )

  return (
    <div className="stack">
      <Options
        label="Tipo de arcano"
        options={types.map((t) => [t, PLURAL[t]] as const)}
        value={type}
        onChange={(t) => {
          setType(t)
          const first = TIERS.map(([id]) => id as Tier | 'other')
            .concat('other')
            .find((id) => items.some((i) => typeOf(i) === t && tierOf(i) === id))
          if (first) setTier(first)
        }}
      />
      {tiers.length > 1 && (
        <Options
          label="Nivel"
          options={tiers.map(([id, name]) => [
            id,
            <span key={id} className={`tier-dot tier-${id}`}>
              {name} <small>{ofType.filter(({ item }) => tierOf(item) === id).length}</small>
            </span>,
          ])}
          value={tiers.some(([id]) => id === tier) ? tier : tiers[0][0]}
          onChange={setTier}
        />
      )}
      <select aria-label="Elegir arcano" value="" onChange={(e) => onPick(e.target.value)}>
        <option value="">Elige para usar</option>
        {shown.map(({ item, index }) => (
          <option key={index} value={index}>
            {item.name}
          </option>
        ))}
      </select>
    </div>
  )
}
