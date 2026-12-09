import { useState } from 'react'
import type { LevelledEntry } from '../../../lib/catalog'
import type { NpcBackground } from '../../../lib/manage'
import { Options, Pips } from './Controls'

/** Habilidad con la que se activa cada trasfondo. */
const ROLL: Record<string, string> = {
  Biblioteca: 'Investigación',
  Influencia: 'Intimidación',
  Informantes: 'Empatía',
  Seguidores: 'Coordinación',
}

interface Props {
  types: LevelledEntry[]
  categories: { kind: 'knowledge' | 'social'; group_name: string; name: string }[]
  value: NpcBackground[]
  onChange: (value: NpcBackground[]) => void
}

// Cada categoría general aparece una sola vez, con sus usos por misión;
// las específicas cuelgan de ella y cada una da su bono a la tirada.
export default function Backgrounds({ types, categories, value, onChange }: Props) {
  const [type, setType] = useState('Biblioteca')

  // La Biblioteca trata de saberes; los demás, de grupos de personas.
  const kind = type === 'Biblioteca' ? 'knowledge' : 'social'
  const ofKind = categories.filter((c) => c.kind === kind)
  const chosen = value.filter((b) => b.type === type)
  const free = [...new Set(ofKind.map((c) => c.group_name))].filter((g) => !chosen.some((b) => b.group === g))

  /** Cambia (o quita, con null) una categoría general. */
  function update(old: NpcBackground, next: NpcBackground | null) {
    onChange(value.flatMap((b) => (b !== old ? [b] : next ? [next] : [])))
  }

  return (
    <>
      <Options
        label="Trasfondo"
        options={types.map((t) => {
          const count = value.filter((b) => b.type === t.name).length
          return [t.name, count ? <>{t.name} <small>{count}</small></> : t.name] as const
        })}
        value={type}
        onChange={setType}
      />
      <p className="subtitle">Se activa con una tirada de {ROLL[type]}.</p>

      {chosen.map((background) => {
        const specifics = background.specifics ?? []
        const remaining = ofKind.filter(
          (c) => c.group_name === background.group && !specifics.some((s) => s.name === c.name),
        )
        const setSpecifics = (next: typeof specifics) => update(background, { ...background, specifics: next })
        return (
          <section className="background" key={background.group}>
            <header>
              <h4>{background.group}</h4>
              <button type="button" aria-label={`Quitar ${background.group}`} onClick={() => update(background, null)}>
                ✕
              </button>
            </header>
            <div className="level-row">
              <span>Usos por misión</span>
              <Pips
                label={`Usos de ${background.group}`}
                value={background.uses}
                max={5}
                onChange={(n) => update(background, { ...background, uses: n || 1 })}
              />
              <b>{background.uses}</b>
            </div>
            {specifics.map((specific) => (
              <div className="level-row specific" key={specific.name}>
                <span>{specific.name}</span>
                <Pips
                  label={`Bono de ${specific.name}`}
                  value={specific.bonus}
                  max={5}
                  onChange={(n) => setSpecifics(specifics.map((s) => (s === specific ? { ...s, bonus: n || 1 } : s)))}
                />
                <b>+{specific.bonus}</b>
                <button
                  type="button"
                  aria-label={`Quitar ${specific.name}`}
                  onClick={() => setSpecifics(specifics.filter((s) => s !== specific))}
                >
                  ✕
                </button>
              </div>
            ))}
            {remaining.length > 0 && (
              <select
                aria-label={`Añadir específica de ${background.group}`}
                value=""
                onChange={(e) => setSpecifics([...specifics, { name: e.target.value, bonus: 1 }])}
              >
                <option value="">Añadir específica (opcional)</option>
                {remaining.map((c) => (
                  <option key={c.name}>{c.name}</option>
                ))}
              </select>
            )}
          </section>
        )
      })}

      {free.length > 0 && (
        <select
          aria-label="Añadir categoría general"
          value=""
          onChange={(e) => onChange([...value, { type, group: e.target.value, uses: 1 }])}
        >
          <option value="">Añadir categoría general</option>
          {free.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
      )}
    </>
  )
}
