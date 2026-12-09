import { useState } from 'react'
import type { Attribute } from '../../../lib/catalog'
import type { NpcData } from '../../../lib/manage'
import { Pips } from './Controls'

interface Props {
  data: NpcData
  attributes: Attribute[]
  skillLevels: { name: string; bonus: number }[]
  set: (patch: Partial<NpcData>) => void
}

/** Atributos con sus habilidades dentro, como el árbol de un juego de rol. */
export default function Stats({ data, attributes, skillLevels, set }: Props) {
  const [open, setOpen] = useState<string>()
  const levelNames = skillLevels.slice(1).map((l) => `${l.name} (+${l.bonus})`)
  /** El nivel más alto que cabe en un bono guardado. */
  const levelOf = (bonus: number) => skillLevels.reduce((found, l, i) => (bonus >= l.bonus ? i : found), 0)

  const setIn = (group: 'attributes' | 'skills', key: string, value: number) => {
    const values = { ...data[group] }
    if (value) values[key] = value
    else delete values[key]
    set({ [group]: values })
  }

  return (
    <div className="stat-tree">
      {attributes.map((attribute) => {
        const value = data.attributes?.[attribute.name] ?? 0
        const skills = [...attribute.skills].sort((a, b) => a.sort_order - b.sort_order)
        const trained = skills.filter((s) => data.skills?.[s.name]).length
        const expanded = open === attribute.name
        return (
          <div key={attribute.name} className="stat-block">
            <div className="stat-head">
              <button
                type="button"
                className="stat-name"
                aria-expanded={expanded}
                onClick={() => setOpen(expanded ? undefined : attribute.name)}
              >
                {attribute.name}
                {trained > 0 && <small>{trained}</small>}
              </button>
              <Pips label={attribute.name} value={value} max={Math.max(8, value)} onChange={(n) => setIn('attributes', attribute.name, n)} />
              <b className="stat-value">{value}</b>
              {/* Un PNJ no tiene tope. */}
              <button
                type="button"
                className="stat-more"
                aria-label={`Subir ${attribute.name} por encima de ${Math.max(8, value)}`}
                title="Subir un punto"
                onClick={() => setIn('attributes', attribute.name, value + 1)}
              >
                +
              </button>
            </div>
            {expanded && (
              <ul className="skill-list">
                {skills.map((skill) => {
                  const bonus = data.skills?.[skill.name] ?? 0
                  const level = levelOf(bonus)
                  return (
                    <li key={skill.name}>
                      <span>{skill.name}</span>
                      <Pips
                        label={skill.name}
                        value={level}
                        max={skillLevels.length - 1}
                        names={levelNames}
                        onChange={(n) => setIn('skills', skill.name, skillLevels[n]?.bonus ?? 0)}
                      />
                      <small>{skillLevels[level]?.name}</small>
                      <b>+{bonus}</b>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )
      })}
    </div>
  )
}
