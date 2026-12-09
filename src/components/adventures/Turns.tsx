import { useState } from 'react'
import { getArcana, getAttributes } from '../../lib/catalog'
import {
  closeTurn, createTurn, deleteTurn, getEntries, getNpcs, getParticipants, getScenarios, getTurnRows, getTurns,
  saveTurnRows, startingResources, updateTurn, useData,
} from '../../lib/manage'
import { getEffects } from '../../lib/effects'
import { damageOf, getRolls } from '../../lib/rolls'
import { getSheetCatalog } from '../../lib/sheets'
import { nameOf } from './combatants'
import TurnBoard from './TurnBoard'

const DAY = 86_400_000

/** Fecha guardada → valor de un campo de fecha y hora, en la hora de quien mira. */
const toInput = (iso: string) => {
  const date = new Date(iso)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

const when = (iso: string) =>
  new Date(iso).toLocaleString('es', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export type Change = (action: () => Promise<unknown>) => Promise<boolean>

export default function Turns({ adventureId }: { adventureId: number }) {
  const { data, failed, change } = useData(async () => {
    const [turns, rows, participants, scenarios, entries, arcana, rolls, npcs, catalog, attributes, effects] = await Promise.all([
      
      getTurns(adventureId),
      getTurnRows(adventureId),
      getParticipants(adventureId),
      getScenarios(adventureId),
      getEntries(adventureId),
      getArcana(),
      getRolls(adventureId),
      getNpcs(adventureId),
      getSheetCatalog(),
      getAttributes(),
      getEffects(adventureId),
    ])
    participants.sort((a, b) => nameOf(a).localeCompare(nameOf(b)))
    return { turns, rows, participants, scenarios, entries, arcana, rolls, npcs, catalog, attributes, effects }
  })
  const [selected, setSelected] = useState<number>()
  const [creating, setCreating] = useState(false)
  /** Turno cuyas fechas se están corrigiendo. */
  const [editing, setEditing] = useState<number>()

  const error = failed && (
    <p className="error" role="alert">
      No se pudo guardar. Revisa tu conexión y que el cierre sea posterior al inicio.
    </p>
  )
  if (!data) return error || <p role="status">Girando el reloj de arena…</p>

  const last = data.turns.at(-1)
  const turn = data.turns.find((t) => t.number === selected) ?? last
  const rows = data.rows.filter((r) => r.turn === turn?.number)
  // En el turno aparecen quienes siguen en la misión. Un retirado, solo donde tenga posteo o acciones.
  const present = data.participants.filter(
    (p) =>
      !p.retired ||
      rows.some((r) => r.character_id === p.character_id && r.status) ||
      data.entries.some((e) => e.turn === turn?.number && e.character_id === p.character_id),
  )

  const closed = Boolean(turn?.closed_at)
  // El Destino usado cuenta aunque su turno siga abierto.
  const destinyLeft: Record<string, number | null> = {}
  for (const p of data.participants) {
    const start = p.snapshot ? startingResources(p.snapshot.sheet, data.catalog).destiny_points : null
    const used = data.entries
      .filter((e) => e.character_id === p.character_id && e.resource === 'destiny_points')
      .reduce((sum, e) => sum + e.amount, 0)
    destinyLeft[p.character_id] = start === null ? null : start - used
  }

  function close() {
    const here = data!.rolls.filter((r) => r.turn === turn!.number && !r.voided && ['skill', 'attack'].includes(r.data.kind))
    const unwritten = here.filter((r) => !r.consequence).length
    const unapplied = here.filter((r) => {
      if (r.data.kind !== 'attack' || r.data.applied) return false
      const damage = damageOf(r)
      return damage.target + damage.attacker > 0
    }).length
    const unresolved = here.filter((r) => r.data.plan && !r.data.applied).length
    const warning =
      (unapplied ? ` Ataques con el daño sin aplicar: ${unapplied}.` : '') +
      (unresolved ? ` Tiradas con la consecuencia sin aplicar: ${unresolved}.` : '') +
      (unwritten ? ` Tiradas sin consecuencia escrita: ${unwritten}.` : '')
    if (confirm(`¿Cerrar el turno ${turn!.number}? Se aplican los gastos y las grageas.${warning}`))
      change(() => closeTurn(adventureId, turn!.number, true))
  }

  async function addTurn(start: string, end: string) {
    const number = (last?.number ?? 0) + 1
    const ok = await change(async () => {
      await createTurn(adventureId, { number, starts_at: start, ends_at: end })
      // El turno nuevo empieza con los mismos grupos y escenarios que el anterior.
      const previous = data!.rows.filter(
        (r) => r.turn === last?.number && data!.participants.some((p) => p.character_id === r.character_id && !p.retired),
      )
      if (previous.length)
        await saveTurnRows(
          adventureId,
          previous.map(({ character_id, group_no, scenario_id }) => ({ turn: number, character_id, group_no, scenario_id })),
        )
    })
    if (ok) {
      setSelected(number)
      setCreating(false)
    }
  }

  return (
    <>
      {error}
      <nav className="tabs" aria-label="Turnos">
        {data.turns.map((t) => (
          <button
            key={t.number}
            type="button"
            aria-current={!creating && t === turn ? 'page' : undefined}
            onClick={() => {
              setSelected(t.number)
              setCreating(false)
            }}
          >
            Turno {t.number}
          </button>
        ))}
        <button type="button" aria-current={creating ? 'page' : undefined} onClick={() => setCreating(true)}>
          Nuevo turno
        </button>
      </nav>

      {creating || !turn ? (
        <TurnDates
          key="new"
          title={`Turno ${(last?.number ?? 0) + 1}`}
          start={new Date().toISOString()}
          end={new Date(Date.now() + 3 * DAY).toISOString()}
          action="Crear turno"
          onSave={addTurn}
        />
      ) : (
        <>
          <header className="panel turn-state">
            <div>
              <h2>Turno {turn.number}</h2>
              <p className="subtitle">
                {when(turn.starts_at)} – {when(turn.ends_at)}
              </p>
              <p className="subtitle">
                {closed
                  ? 'Cerrado: sus cambios ya están aplicados.'
                  : 'Abierto: es un borrador y nada se aplica hasta que lo cierres.'}
              </p>
            </div>
            <div className="actions">
              {closed ? (
                <button
                  type="button"
                  className="secondary"
                  onClick={() =>
                    confirm('¿Reabrir? Sus cambios dejan de contar hasta que lo vuelvas a cerrar.') &&
                    change(() => closeTurn(adventureId, turn.number, false))
                  }
                >
                  Reabrir turno
                </button>
              ) : (
                <>
                  <button type="button" className="secondary" onClick={() => setEditing(editing === turn.number ? undefined : turn.number)}>
                    Editar fechas
                  </button>
                  <button type="button" onClick={close}>
                    Cerrar turno y aplicar
                  </button>
                </>
              )}
            </div>
          </header>
          {editing === turn.number && !closed && (
            <TurnDates
              key={`${turn.number}-${turn.starts_at}-${turn.ends_at}`}
              title={`Fechas del turno ${turn.number}`}
              start={turn.starts_at}
              end={turn.ends_at}
              action="Guardar fechas"
              onSave={async (starts_at, ends_at) => {
                if (await change(() => updateTurn(adventureId, { number: turn.number, starts_at, ends_at })))
                  setEditing(undefined)
              }}
              onCancel={() => setEditing(undefined)}
              onDelete={
                turn === last
                  ? () =>
                      confirm(`¿Borrar el turno ${turn.number}? Se borra todo lo anotado en él.`) &&
                      change(() => deleteTurn(adventureId, turn.number))
                  : undefined
              }
            />
          )}
          {present.length ? (
            <TurnBoard
              key={turn.number}
              adventureId={adventureId}
              turn={turn}
              rows={rows}
              participants={present}
              scenarios={data.scenarios}
              npcs={data.npcs}
              catalog={data.catalog}
              attributes={data.attributes}
              arcana={data.arcana}
              entries={data.entries}
              rolls={data.rolls}
              effects={data.effects}
              destinyLeft={destinyLeft}
              change={change}
            />
          ) : (
            <p className="panel">Primero agrega participantes a la misión.</p>
          )}
        </>
      )}
    </>
  )
}

function TurnDates({
  title, start, end, action, onSave, onCancel, onDelete,
}: {
  title: string
  start: string
  end: string
  action: string
  onSave: (start: string, end: string) => unknown
  onCancel?: () => void
  onDelete?: () => unknown
}) {
  const [from, setFrom] = useState(toInput(start))
  const [to, setTo] = useState(toInput(end))
  return (
    <form
      className="panel"
      onSubmit={(e) => {
        e.preventDefault()
        onSave(new Date(from).toISOString(), new Date(to).toISOString())
      }}
    >
      <h2>{title}</h2>
      <div className="filters">
        <label>
          Inicio
          <input type="datetime-local" required value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          Cierre
          <input type="datetime-local" required min={from} value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>
      <div className="actions">
        <button>{action}</button>
        {onCancel && (
          <button type="button" className="secondary" onClick={onCancel}>
            Cancelar
          </button>
        )}
        {onDelete && (
          <button type="button" className="secondary" onClick={onDelete}>
            Borrar turno
          </button>
        )}
      </div>
    </form>
  )
}
