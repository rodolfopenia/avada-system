import { useState } from 'react'
import type { Arcana } from '../../lib/catalog'
import { combatValues, type ParsedSheet, type SheetCatalog } from '../../lib/sheet/parseSheet'
import ArcanaGrid from '../compendium/ArcanaGrid'
import { Entry } from '../compendium/shared'

const TABS = { summary: 'Características', magic: 'Magia', perks: 'Trasfondos y canjes', story: 'Historia' }
const TYPES = { spell: 'Hechizos', potion: 'Pociones', ritual: 'Rituales', item: 'Objetos' }
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI']
const DATA = [
  'Nombre y Apellido', 'Avatar/PB', 'Fecha de Nacimiento', 'Edad', 'Etapa', 'Lugar de Nacimiento',
  'Lugar de Residencia', 'Clase Social', 'Tipo de Sangre', 'Raza', 'Orientación Sexual', 'Casa', 'Curso',
  'Facción', 'Equipo de Quidditch', 'Multicuenta',
]
const STORY = [
  'Descripción Física', 'Descripción Psicológica', 'Punto Fuerte', 'Punto Débil', 'Gustos/Aficiones',
  'Fobias/manías', 'Historia', 'Familia', 'Mascota',
]

interface Props {
  name: string
  avatarUrl: string | null
  sheet: ParsedSheet
  catalog: SheetCatalog
  arcana: Arcana[]
}

export default function SheetView({ name, avatarUrl, sheet, catalog, arcana }: Props) {
  const [tab, setTab] = useState<keyof typeof TABS>('summary')
  const age = sheet.fields['Edad']?.trim()
  const chips = [
    sheet.fields['Casa'],
    sheet.fields['Etapa'],
    age && `${age} años`,
    sheet.fields['Lugar de Residencia'],
    ...Object.entries(sheet.specializations).map(([s, level]) => `${s} ${level}`),
  ].filter(Boolean) as string[]

  return (
    <>
      <header className="panel sheet-header">
        {avatarUrl ? (
          <img className="avatar large" src={avatarUrl} alt="" width="120" height="120" />
        ) : (
          <span className="avatar large" aria-hidden="true">{name.charAt(0)}</span>
        )}
        <div>
          <h1>{name}</h1>
          <p className="chips">
            {chips.map((chip) => (
              <span key={chip}>{chip}</span>
            ))}
          </p>
        </div>
      </header>

      <nav className="tabs" aria-label="Partes de la ficha">
        {Object.entries(TABS).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-current={key === tab ? 'page' : undefined}
            onClick={() => setTab(key as keyof typeof TABS)}
          >
            {label}
          </button>
        ))}
      </nav>

      {tab === 'summary' && <Summary sheet={sheet} catalog={catalog} />}
      {tab === 'magic' && <Spells sheet={sheet} arcana={arcana} />}
      {tab === 'perks' && <Perks sheet={sheet} />}
      {tab === 'story' && <Story sheet={sheet} />}
    </>
  )
}

function Summary({ sheet, catalog }: { sheet: ParsedSheet; catalog: SheetCatalog }) {
  const stage = catalog.stages[sheet.fields['Etapa']?.trim()]
  const bonus = (skill: string) => catalog.skillLevels[sheet.skills[skill] ?? 0]?.bonus ?? 0
  const points = (skill: string) => (sheet.attributes['Poder'] ?? 0) + bonus(skill)
  const destiny = (sheet.fields['Puntos de Destino Actuales'] ?? sheet.fields['Puntos de Destino'])?.match(/\d+/)?.[0]

  // Se calcula siempre a partir de atributos y habilidades, no se copia de la ficha.
  const combat = stage && combatValues(sheet, catalog.skillLevels, stage)
  const values = combat && {
    ...combat,
    'Lucha Física': Math.round((combat['Ataque Físico'] + combat.Defensa - 5 + combat.Iniciativa) / 3),
    'Lucha Mágica': Math.round((combat['Ataque Mágico'] + combat.Defensa - 5 + combat.Iniciativa) / 3),
    'Puntos de Pociones': points('Pociones'),
    'Puntos de Rituales': points('Rituales'),
    'Puntos de Destino': destiny ?? '–',
  }

  return (
    <>
      <dl className="stats attributes">
        {catalog.attributes.map((a) => (
          <div key={a} className="panel">
            <dt>{a}</dt>
            <dd>{sheet.attributes[a] ?? '–'}</dd>
          </div>
        ))}
      </dl>

      {values && (
        <section className="panel">
          <h2>Combate</h2>
          <dl className="stats">
            {Object.entries(values).map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <div className="columns skills">
        {catalog.attributes.map((attribute) => (
          <section key={attribute} className="panel">
            <h3>{attribute}</h3>
            <table>
              <tbody>
                {catalog.skills
                  .filter((s) => s.attribute === attribute)
                  .map((s) => (
                    <tr key={s.name} className={sheet.skills[s.name] ? undefined : 'untrained'}>
                      <th>{s.name}</th>
                      <td>{catalog.skillLevels[sheet.skills[s.name] ?? 0]?.name}</td>
                      <td>+{bonus(s.name)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </section>
        ))}
      </div>
    </>
  )
}

function Spells({ sheet, arcana }: { sheet: ParsedSheet; arcana: Arcana[] }) {
  const byId = new Map(arcana.map((a) => [a.id, a]))
  return Object.entries(TYPES).map(([type, label]) => {
    const mine = sheet.arcana.filter((a) => a.type === type)
    if (!mine.length) return null
    const known = mine
      .flatMap((a) => (a.id && byId.get(a.id)) || [])
      .sort((a, b) => a.name.localeCompare(b.name))
    // Lo que no está en el catálogo (o no se puede ver) se muestra tal como estaba escrito.
    const other = mine.filter((a) => !a.id || !byId.has(a.id))
    return (
      <section key={type}>
        <h2>{label} ({mine.length})</h2>
        <ArcanaGrid arcana={known} />
        <div className="entry-grid">
          {other.map((a, i) => (
            <Entry key={i} title={a.written} meta="Fuera del catálogo">
              <p className="prose">{a.description}</p>
            </Entry>
          ))}
        </div>
      </section>
    )
  })
}

function Perks({ sheet }: { sheet: ParsedSheet }) {
  const types = [...new Set(sheet.backgrounds.map((b) => b.type))]
  const lists: [string, string[]][] = [
    ['Ventajas', Object.entries(sheet.advantages).map(([n, l]) => `${n} ${ROMAN[l]}`)],
    ['Especializaciones', Object.entries(sheet.specializations).map(([n, l]) => `${n} ${l}`)],
    ['Talentos', sheet.talents.map((t) => t.written)],
    ['Proezas', sheet.feats],
    ['Idiomas', sheet.languages.map((l) => `${l.name} (${l.level})`)],
    ['Títulos académicos', sheet.titles],
  ]
  return (
    <>
      <div className="columns">
        {lists
          .filter(([, items]) => items.length)
          .map(([title, items]) => (
            <section key={title} className="panel">
              <h3>{title}</h3>
              <ul className="plain">
                {items.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </section>
          ))}
      </div>
      {types.map((type) => (
        <section key={type}>
          <h2>{type}</h2>
          <div className="entry-grid">
            {sheet.backgrounds
              .filter((b) => b.type === type)
              .map((b, i) => (
                <Entry key={i} title={b.category} meta={`Nivel ${ROMAN[b.level]}`}>
                  <p className="prose">{b.description.trim()}</p>
                </Entry>
              ))}
          </div>
        </section>
      ))}
    </>
  )
}

function Story({ sheet }: { sheet: ParsedSheet }) {
  return (
    <>
      <section className="panel">
        <h2>Datos</h2>
        <dl className="facts">
          {DATA.filter((f) => sheet.fields[f] && sheet.fields[f] !== '-').map((f) => (
            <div key={f}>
              <dt>{f}</dt>
              <dd>{sheet.fields[f]}</dd>
            </div>
          ))}
        </dl>
      </section>
      {STORY.filter((f) => sheet.fields[f]?.trim()).map((f) => (
        <Entry key={f} title={f}>
          <p className="prose">{sheet.fields[f].trim()}</p>
        </Entry>
      ))}
    </>
  )
}
