// Después de tirar: lo que se decidió para este resultado, para revisar y aplicar.
import { useState } from 'react'
import { woundsFrom } from '../../lib/combat'
import { addEffects, appliesName, signed } from '../../lib/effects'
import { applyAttack, degrees, explainRoll, outcome, rollTotal, type Roll } from '../../lib/rolls'
import type { Combatants } from './combatants'
import type { Change } from './Turns'

export default function Consequence({
  adventureId, roll, combatants, change, justification, consequence,
}: {
  adventureId: number
  roll: Roll
  combatants: Combatants
  change: Change
  /** Lo que haya escrito en la tarjeta: se guarda al aplicar. */
  justification: string
  consequence: string
}) {
  const { data } = roll
  const plan = data.plan!
  const success = Boolean(outcome(roll).success)
  const grades = success || roll.die === null ? 0 : degrees(rollTotal(roll), data.difficulty!)
  const proposed = success ? 0 : plan.paFail + plan.paGrade * grades
  const planned = plan.effects.filter((e) => e.when === 'always' || e.when === (success ? 'success' : 'fail'))
  const [edits, setEdits] = useState<Record<string, { pa?: string; wounds?: string }>>({})
  const [skipped, setSkipped] = useState<number[]>([])

  if (data.applied) {
    const hurt = data.applied.filter((a) => a.pa || a.wounds)
    return (
      <p className="subtitle">
        Consecuencia aplicada.
        {hurt.map((a) => ` ${a.name} pierde ${a.pa} PA${a.wounds ? ` y sufre ${a.wounds} ${a.wounds === 1 ? 'herida' : 'heridas'}` : ''}.`)}
      </p>
    )
  }

  const people = [{ key: data.actorKey!, name: data.actor }, ...(data.supporters ?? [])]
  const rows = people.map((person, i) => {
    const edit = edits[person.key] ?? {}
    const pa = Math.max(0, Number(edit.pa ?? (i === 0 ? proposed : 0)) || 0)
    const max = combatants.limits(person.key)
    const now = combatants.state(person.key)
    const left = max.stamina === null ? null : max.stamina - now.lost
    const suggested = left === null || max.threshold === null ? 0 : woundsFrom(left, max.threshold, pa)
    const wounds = Math.max(0, Number(edit.wounds ?? suggested) || 0)
    return { ...person, pa, wounds, edit, suggested, left }
  })
  const set = (key: string, patch: { pa?: string; wounds?: string }) => setEdits({ ...edits, [key]: { ...edits[key], ...patch } })
  const nameOf = (target: string) => (target === 'self' ? data.actor : (combatants.find(target)?.name ?? 'Alguien'))

  const apply = () =>
    change(async () => {
      await applyAttack(roll.id, rows.map(({ key, name, pa, wounds }) => ({ key, name, pa, wounds })))
      const effects = planned
        .filter((_, i) => !skipped.includes(i))
        .map(({ label, value, applies, target, turns, next }) => {
          const starts = roll.turn + (next ? 1 : 0)
          return {
            label: label.trim() || `Tirada de ${data.skill}`,
            value,
            applies,
            turn: roll.turn,
            target_key: target === 'self' ? data.actorKey! : target,
            starts,
            ends: turns ? starts + turns - 1 : null,
            roll_id: roll.id,
          }
        })
      if (effects.length) await addEffects(adventureId, effects)
      await explainRoll(roll.id, { justification, consequence })
    })

  return (
    <div className="damage">
      {rows.map((r) => (
        <div key={r.key} className="level-row">
          <span>{r.name}</span>
          <label>
            PA que pierde
            <input type="number" min={0} max={999} value={r.edit.pa ?? r.pa} onChange={(e) => set(r.key, { pa: e.target.value })} />
          </label>
          <label>
            Heridas
            <input type="number" min={0} max={20} value={r.edit.wounds ?? r.suggested} onChange={(e) => set(r.key, { wounds: e.target.value })} />
          </label>
          {r.left !== null && <small>Le quedarían {r.left - r.pa} PA</small>}
        </div>
      ))}
      {planned.map((e, i) => (
        <label key={i} className="choice">
          <input
            type="checkbox"
            checked={!skipped.includes(i)}
            onChange={(event) => setSkipped(event.target.checked ? skipped.filter((s) => s !== i) : [...skipped, i])}
          />
          {nameOf(e.target)}: {signed(e.value)} a {appliesName(e.applies)}
          {e.label && ` (${e.label})`}, {e.turns ? `${e.turns} ${e.turns === 1 ? 'turno' : 'turnos'}` : 'hasta quitarlo'}
          {e.next ? ' desde el siguiente' : ''}
        </label>
      ))}
      <button type="button" className="start" onClick={apply}>
        Aplicar consecuencia
      </button>
    </div>
  )
}
