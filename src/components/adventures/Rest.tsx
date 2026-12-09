// Descanso: se recuperan los Puntos de Aguante, y el master puede curar heridas.
import { useState } from 'react'
import { addRecord, type Hit } from '../../lib/rolls'
import type { Combatants } from './combatants'
import type { Change } from './Turns'

export default function Rest({
  adventureId, turn, combatants, change,
}: {
  adventureId: number
  turn: number
  combatants: Combatants
  change: Change
}) {
  const [off, setOff] = useState<string[]>([])
  const [edits, setEdits] = useState<Record<string, { pa?: string; wounds?: string }>>({})

  const rows = combatants.options.flatMap((o) => {
    const now = combatants.state(o.key)
    if (now.lost <= 0 && now.wounds <= 0) return []
    const edit = edits[o.key] ?? {}
    const cured = Math.min(now.wounds, Math.max(0, Number(edit.wounds ?? 0) || 0))
    // Cada herida deja sin poder recuperar tantos PA como el Umbral de Heridas.
    const kept = (combatants.limits(o.key).threshold ?? 0) * (now.wounds - cured)
    const proposed = Math.max(0, now.lost - kept)
    const pa = Math.min(now.lost, Math.max(0, Number(edit.pa ?? proposed) || 0))
    const max = combatants.limits(o.key).stamina
    const ceiling = max === null ? null : Math.max(0, max - kept)
    return [{ key: o.key, name: o.name, now, edit, proposed, pa, cured, ceiling }]
  })
  const chosen = rows.filter((r) => !off.includes(r.key) && (r.pa > 0 || r.cured > 0))
  const set = (key: string, patch: { pa?: string; wounds?: string }) => setEdits({ ...edits, [key]: { ...edits[key], ...patch } })

  function rest() {
    const results: Hit[] = chosen.map((r) => ({ key: r.key, name: r.name, pa: -r.pa, wounds: -r.cured }))
    if (!confirm(`¿Confirmar el descanso de ${results.map((r) => r.name).join(', ')}?`)) return
    change(() =>
      addRecord(
        adventureId,
        turn,
        { kind: 'rest', actor: results.map((r) => r.name).join(', '), cast: results.map((r) => r.name), skill: '', base: 0, modifiers: [], bonus: 0, wounds: 0 },
        '',
        results,
      ),
    ).then((ok) => ok && setEdits({}))
  }

  return (
    <section className="panel">
      <h2>Descanso</h2>
      {!rows.length && <p className="subtitle">Nadie ha perdido Aguante ni tiene heridas.</p>}
      {rows.map((r) => (
        <div key={r.key} className="level-row">
          <label className="choice">
            <input
              type="checkbox"
              checked={!off.includes(r.key)}
              onChange={(e) => setOff(e.target.checked ? off.filter((k) => k !== r.key) : [...off, r.key])}
            />
            {r.name}
          </label>
          <small>
            Perdió {r.now.lost} PA{r.now.wounds > 0 && `, ${r.now.wounds} ${r.now.wounds === 1 ? 'herida' : 'heridas'}`}
          </small>
          <label>
            PA que recupera
            <input type="number" min={0} max={r.now.lost} value={r.edit.pa ?? r.proposed} onChange={(e) => set(r.key, { pa: e.target.value })} />
          </label>
          {r.now.wounds > 0 && (
            <label>
              Heridas curadas
              <input type="number" min={0} max={r.now.wounds} value={r.edit.wounds ?? 0} onChange={(e) => set(r.key, { wounds: e.target.value })} />
            </label>
          )}
        </div>
      ))}
      {rows
        .filter((r) => r.now.wounds - r.cured > 0 && r.ceiling !== null)
        .map((r) => (
          <p key={r.key} className="subtitle">
            Por sus heridas, {r.name} solo puede recuperarse hasta {r.ceiling} PA.
          </p>
        ))}
      {rows.length > 0 && (
        <button type="button" className="start" disabled={!chosen.length} onClick={rest}>
          Confirmar descanso
        </button>
      )}
    </section>
  )
}
