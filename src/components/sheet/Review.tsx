import { useState } from 'react'
import type { ArcanaType, ParsedSheet, SheetCatalog } from '../../lib/sheet/parseSheet'

const TYPES: Record<ArcanaType, string> = { spell: 'Hechizo', potion: 'Poción', ritual: 'Ritual', item: 'Objeto' }

interface Props {
  sheet: ParsedSheet
  catalog: SheetCatalog
  onChange: (sheet: ParsedSheet) => void
}

/** Paso de validación: el admin ve lo dudoso y lo corrige antes de guardar. */
export default function Review({ sheet, catalog, onChange }: Props) {
  const doubtful = sheet.arcana.map((a, index) => ({ ...a, index })).filter((a) => !a.id)

  const setArcana = (arcana: ParsedSheet['arcana']) => onChange({ ...sheet, arcana })
  const link = (index: number, name: string) => {
    const type = sheet.arcana[index].type
    const found = catalog.arcana.find((a) => a.type === type && a.name === name)
    if (!found) return
    const linked = { type, written: found.name, id: found.id, suggestion: null }
    setArcana(sheet.arcana.map((a, i) => (i === index ? linked : a)))
  }

  return (
    <section className="panel">
      <h2>2. Revisar</h2>
      <p>
        {Object.keys(sheet.attributes).length} atributos, {Object.keys(sheet.skills).length} habilidades,{' '}
        {sheet.arcana.length} arcanos y objetos, {sheet.backgrounds.length} trasfondos, {sheet.talents.length} talentos.
      </p>

      {sheet.issues.length > 0 && (
        <>
          <h3>Observaciones de la lectura</h3>
          <ul className="issues">
            {sheet.issues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </>
      )}

      {doubtful.length > 0 && (
        <>
          <h3>No coinciden con el catálogo ({doubtful.length})</h3>
          <p className="subtitle">Si los dejas así, se guardan tal como están escritos.</p>
          {doubtful.map((a) => (
            <div key={`${a.type}:${a.written}`} className="doubt">
              <span>
                <strong>{a.written}</strong> · {TYPES[a.type]}
              </span>
              {a.suggestion && (
                <button type="button" onClick={() => link(a.index, a.suggestion!)}>Es «{a.suggestion}»</button>
              )}
              <input
                list={`arcana-${a.type}`}
                placeholder="Buscar en el catálogo"
                aria-label={`Corregir ${a.written}`}
                onChange={(e) => link(a.index, e.target.value)}
              />
              <button
                type="button"
                className="secondary"
                onClick={() => setArcana(sheet.arcana.filter((_, i) => i !== a.index))}
              >
                Quitar
              </button>
            </div>
          ))}
        </>
      )}

      <AddArcana sheet={sheet} catalog={catalog} onAdd={(entry) => setArcana([...sheet.arcana, entry])} />

      {(Object.keys(TYPES) as ArcanaType[]).map((type) => (
        <datalist key={type} id={`arcana-${type}`}>
          {catalog.arcana.filter((a) => a.type === type).map((a) => (
            <option key={a.id} value={a.name} />
          ))}
        </datalist>
      ))}

      <details className="entry">
        <summary>Corregir atributos y habilidades</summary>
        <div className="entry-body filters">
          {catalog.attributes.map((a) => (
            <label key={a}>
              <strong>{a}</strong>
              <input
                type="number"
                min={0}
                max={8}
                value={sheet.attributes[a] ?? ''}
                onChange={(e) => onChange({ ...sheet, attributes: { ...sheet.attributes, [a]: Number(e.target.value) } })}
              />
            </label>
          ))}
          {catalog.skills.map((s) => (
            <label key={s.name}>
              {s.name}
              <select
                value={sheet.skills[s.name] ?? 0}
                onChange={(e) => onChange({ ...sheet, skills: { ...sheet.skills, [s.name]: Number(e.target.value) } })}
              >
                {catalog.skillLevels.map((l, level) => (
                  <option key={l.name} value={level}>{l.name}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </details>
    </section>
  )
}

function AddArcana({
  sheet,
  catalog,
  onAdd,
}: {
  sheet: ParsedSheet
  catalog: SheetCatalog
  onAdd: (entry: ParsedSheet['arcana'][number]) => void
}) {
  const [name, setName] = useState('')
  const [type, setType] = useState<ArcanaType>('spell')
  const found = catalog.arcana.find((a) => a.type === type && a.name === name)
  const repeated = Boolean(found) && sheet.arcana.some((a) => a.id === found!.id)

  return (
    <>
      <h3>Añadir uno que falte</h3>
      <div className="filters">
        <select aria-label="Tipo" value={type} onChange={(e) => setType(e.target.value as ArcanaType)}>
          {Object.entries(TYPES).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <input
          list={`arcana-${type}`}
          placeholder="Nombre"
          aria-label="Nombre"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button
          type="button"
          disabled={!found || repeated}
          onClick={() => {
            onAdd({ type, written: found!.name, id: found!.id, suggestion: null })
            setName('')
          }}
        >
          {repeated ? 'Ya está' : 'Añadir'}
        </button>
      </div>
    </>
  )
}
