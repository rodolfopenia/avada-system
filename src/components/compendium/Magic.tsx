import { useState } from 'react'
import { getArcana, type Arcana, type ArcanaType, type Tier } from '../../lib/catalog'
import ArcanaGrid, { TIERS } from './ArcanaGrid'
import { ForumRules, Load } from './shared'

/** Direcciones de cada estantería: #/arcanos/hechizos, etc. */
const SHELVES: { slug: string; label: string; type: ArcanaType | null }[] = [
  { slug: '', label: 'Todos', type: null },
  { slug: 'hechizos', label: 'Hechizos', type: 'spell' },
  { slug: 'pociones', label: 'Pociones', type: 'potion' },
  { slug: 'rituales', label: 'Rituales', type: 'ritual' },
  { slug: 'objetos', label: 'Objetos', type: 'item' },
]

const plain = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

export default function Magic({ shelf = '' }: { shelf?: string }) {
  return (
    <>
      <Load from={getArcana}>{(arcana) => <Library arcana={arcana} shelf={shelf} />}</Load>
      <ForumRules slug="magic" />
    </>
  )
}

function Library({ arcana, shelf }: { arcana: Arcana[]; shelf: string }) {
  const [search, setSearch] = useState('')
  const [tier, setTier] = useState<Tier | null>(null)

  const current = SHELVES.find((s) => s.slug === shelf) ?? SHELVES[0]
  const onShelf = arcana.filter(
    (a) => (!current.type || a.type === current.type) && plain(a.name).includes(plain(search)),
  )
  const found = tier ? onShelf.filter((a) => a.tier === tier) : onShelf

  return (
    <>
      <nav className="shelves" aria-label="Tipos de arcano">
        {SHELVES.map((s) => (
          <a key={s.slug} href={`#/arcanos${s.slug && `/${s.slug}`}`} aria-current={s === current ? 'page' : undefined}>
            {s.label}
            <small>{arcana.filter((a) => !s.type || a.type === s.type).length}</small>
          </a>
        ))}
      </nav>

      <input
        type="search"
        className="search"
        placeholder="Busca un arcano por su nombre"
        aria-label="Buscar por nombre"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      {/* La leyenda de colores sirve también de filtro por nivel */}
      <div className="tier-filter" role="group" aria-label="Filtrar por nivel">
        {TIERS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`tier-${id}`}
            aria-pressed={tier === id}
            onClick={() => setTier(tier === id ? null : id)}
          >
            {label} <small>{onShelf.filter((a) => a.tier === id).length}</small>
          </button>
        ))}
      </div>

      {found.length ? (
        <ArcanaGrid arcana={found} showType={!current.type} />
      ) : (
        <p className="panel">No hay arcanos con esa búsqueda. Prueba otro nombre o quita el filtro de nivel.</p>
      )}
    </>
  )
}
