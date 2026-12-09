// Efectos puestos sobre alguien, y el control para escribir un bono o penalizador.
import { useState } from 'react'
import { addEffects, APPLIES, appliesName, removeEffect, signed, type Modifier } from '../../lib/effects'
import type { SheetCatalog } from '../../lib/sheet/parseSheet'
import type { Combatants } from './combatants'
import type { Change } from './Turns'

/** Cuánto, a qué y por qué. */
export function ModifierFields({
  value, catalog, onChange,
}: {
  value: Modifier
  catalog: SheetCatalog
  onChange: (value: Modifier) => void
}) {
  return (
    <>
      <label>
        Motivo
        <input maxLength={100} value={value.label} onChange={(e) => onChange({ ...value, label: e.target.value })} />
      </label>
      <label>
        Bono o penalizador
        <select value={value.value} onChange={(e) => onChange({ ...value, value: Number(e.target.value) })}>
          {[...new Set([7, 4, 2, 1, -1, -2, -4, -7, value.value])]
            .sort((a, b) => b - a)
            .map((n) => (
              <option key={n} value={n}>
                {signed(n)}
              </option>
            ))}
        </select>
      </label>
      <label>
        A qué
        <select value={value.applies} onChange={(e) => onChange({ ...value, applies: e.target.value })}>
          {Object.entries(APPLIES).map(([key, name]) => (
            <option key={key} value={key}>
              {name}
            </option>
          ))}
          {catalog.skills
            .filter((s) => s.name !== 'Iniciativa')
            .map((s) => (
              <option key={s.name}>{s.name}</option>
            ))}
        </select>
      </label>
    </>
  )
}

const EMPTY: Modifier = { label: '', value: -2, applies: 'all' }

/** Efectos de quienes están en la escena, y de los PNJ que tengan alguno. */
export default function Effects({
  adventureId, turn, scene, combatants, catalog, change,
}: {
  adventureId: number
  turn: number
  scene: string[]
  combatants: Combatants
  catalog: SheetCatalog
  change: Change
}) {
  const [target, setTarget] = useState(`pc:${scene[0]}`)
  const [modifier, setModifier] = useState(EMPTY)
  const [turns, setTurns] = useState(0)
  const active = combatants.options.flatMap((o) => combatants.effectsOn(o.key).map((effect) => ({ effect, name: o.name })))

  async function add() {
    const ok = await change(() =>
      addEffects(adventureId, [
        { ...modifier, label: modifier.label.trim(), turn, target_key: target, starts: turn, ends: turns ? turn + turns - 1 : null },
      ]),
    )
    if (ok) setModifier(EMPTY)
  }

  return (
    <details className="entry">
      <summary>
        Bonos y penalizadores que arrastran
        {active.length > 0 && <small>{active.length}</small>}
      </summary>
      <div className="entry-body">
        <p className="subtitle">
          Lo que dejó un hechizo, una poción o una tirada para los turnos siguientes. Se suma solo a las tiradas a las
          que afecta, y puedes quitarlo cuando termine.
        </p>
        {active.length > 0 && (
          <ul className="picked">
            {active.map(({ effect, name }) => (
              <li key={effect.id}>
                <span>
                  {name}: {effect.label}
                </span>
                <small>
                  {signed(effect.value)} {appliesName(effect.applies)}
                </small>
                <small>{effect.ends === null ? 'Hasta quitarlo' : `Hasta el turno ${effect.ends}`}</small>
                <button
                  type="button"
                  aria-label={`Quitar ${effect.label} de ${name}`}
                  onClick={() => change(() => removeEffect(effect, turn))}
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="filters">
          <label>
            Sobre quién
            <select value={target} onChange={(e) => setTarget(e.target.value)}>
              {combatants.options.map((o) => (
                <option key={o.key} value={o.key}>
                  {o.name}
                </option>
              ))}
            </select>
          </label>
          <ModifierFields value={modifier} catalog={catalog} onChange={setModifier} />
          <label>
            Duración
            <select value={turns} onChange={(e) => setTurns(Number(e.target.value))}>
              <option value={0}>Hasta quitarlo</option>
              <option value={1}>Solo este turno</option>
              <option value={2}>2 turnos</option>
              <option value={3}>3 turnos</option>
            </select>
          </label>
        </div>
        <button type="button" className="secondary start" disabled={!modifier.label.trim()} onClick={add}>
          Añadir bono o penalizador
        </button>
      </div>
    </details>
  )
}
