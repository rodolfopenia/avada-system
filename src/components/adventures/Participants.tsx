import { useState } from 'react'
import type { Mission } from '../../lib/adventures'
import { getArcana, type Arcana } from '../../lib/catalog'
import {
  addParticipant, beansFor, CORE_RESOURCES, getCandidates, getEntries, getParticipants, getTurnRows, getTurns,
  removeParticipant, resourceName, setRetired, setRole, startingResources, useData, type CoreResource,
  type Participant, type ResourceEntry, type Turn, type TurnRow,
} from '../../lib/manage'
import type { SheetCatalog } from '../../lib/sheet/parseSheet'
import { getSheetCatalog } from '../../lib/sheets'
import SheetView from '../sheet/SheetView'

export default function Participants({ mission }: { mission: Mission }) {
  const { data, failed, change } = useData(async () => {
    const [participants, candidates, entries, turns, rows, catalog, arcana] = await Promise.all([
      getParticipants(mission.id),
      getCandidates(mission.id),
      getEntries(mission.id),
      getTurns(mission.id),
      getTurnRows(mission.id),
      getSheetCatalog(),
      getArcana(),
    ])
    participants.sort((a, b) => (a.snapshot?.name ?? '').localeCompare(b.snapshot?.name ?? ''))
    // Lo de un turno abierto es un borrador: no cuenta hasta cerrarlo.
    const closed = new Set(turns.filter((t) => t.closed_at).map((t) => t.number))
    return {
      participants, candidates, turns, catalog, arcana,
      entries: entries.filter((e) => closed.has(e.turn)),
      rows: rows.filter((r) => closed.has(r.turn)),
    }
  })
  const [selected, setSelected] = useState('')
  const [viewing, setViewing] = useState<Participant['snapshot']>(null)

  const error = failed && (
    <p className="error" role="alert">
      No se pudo completar la operación. Revisa tu conexión y vuelve a intentarlo.
    </p>
  )
  if (!data) return error || <p role="status">Reuniendo a los participantes…</p>

  if (viewing)
    return (
      <>
        <button type="button" className="secondary start" onClick={() => setViewing(null)}>
          Volver a los participantes
        </button>
        <SheetView
          name={viewing.name}
          avatarUrl={viewing.avatar_url}
          sheet={viewing.sheet}
          catalog={data.catalog}
          arcana={data.arcana}
        />
      </>
    )

  return (
    <>
      {error}
      <form
        className="panel filters"
        onSubmit={(e) => {
          e.preventDefault()
          change(() => addParticipant(mission.id, selected)).then((ok) => ok && setSelected(''))
        }}
      >
        <label>
          Agregar participante
          <select required value={selected} onChange={(e) => setSelected(e.target.value)}>
            <option value="">Elige un personaje con ficha</option>
            {data.candidates.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <button>Agregar</button>
      </form>

      <p className="subtitle">
        {data.participants.filter((p) => !p.retired).length} de {mission.details.slots} plazas ocupadas. Los recursos solo
        cambian desde los turnos.
      </p>

      {data.participants.map((p) => (
        <ParticipantCard
          key={p.character_id}
          participant={p}
          mission={mission}
          catalog={data.catalog}
          arcana={data.arcana}
          entries={data.entries.filter((e) => e.character_id === p.character_id)}
          turns={data.turns}
          rows={data.rows.filter((r) => r.character_id === p.character_id)}
          change={change}
          onView={() => setViewing(p.snapshot)}
        />
      ))}
    </>
  )
}

interface CardProps {
  participant: Participant
  mission: Mission
  catalog: SheetCatalog
  arcana: Arcana[]
  entries: ResourceEntry[]
  turns: Turn[]
  rows: TurnRow[]
  change: (action: () => Promise<unknown>) => Promise<boolean>
  onView: () => void
}

function ParticipantCard({ participant, mission, catalog, arcana, entries, turns, rows, change, onView }: CardProps) {
  const { character_id: id, snapshot, role, retired } = participant
  const beans = rows.reduce((sum, row) => sum + beansFor(row), 0)
  const count = (status: string) => rows.filter((r) => r.status === status).length
  const name = snapshot?.name ?? 'Personaje sin datos copiados'
  const sheet = snapshot?.sheet
  const start = sheet && startingResources(sheet, catalog)
  // Se recorre turno a turno: curarse no deja Aguante ni Heridas por encima del máximo.
  // Los puntos sí pueden superarlo (por ejemplo, con los bonos de Herbivicus).
  const spent = (resource: string) => {
    const capped = resource === 'stamina' || resource === 'wounds'
    return entries
      .filter((e) => e.resource === resource)
      .reduce((sum, e) => (capped ? Math.max(0, sum + e.amount) : sum + e.amount), 0)
  }
  const others = [...new Set(entries.map((e) => e.resource).filter((r) => !(r in CORE_RESOURCES)))]
  const wounds = spent('wounds')

  return (
    <article className="panel participant">
      <header>
        {snapshot?.avatar_url ? (
          <img className="avatar" src={snapshot.avatar_url} alt="" />
        ) : (
          <span className="avatar" aria-hidden="true">{name.charAt(0)}</span>
        )}
        <div>
          <h2>{name}</h2>
          <p className="chips">
            {[sheet?.fields['Casa'], sheet?.fields['Etapa'], wounds > 0 && `Penalizador −${wounds} por heridas`,
              retired && 'Retirado',
              `${beans} grageas ganadas`,
              count('absent') > 0 && `Ausencias: ${count('absent')}`,
              count('excused') > 0 && `Justificadas: ${count('excused')}`,
            ]
              .filter(Boolean)
              .map((chip) => (
                <span key={String(chip)}>{chip}</span>
              ))}
          </p>
        </div>
        {mission.is_trial && (
          <label>
            Rol
            <select
              value={role}
              onChange={(e) => change(() => setRole(mission.id, id, e.target.value as Participant['role']))}
            >
              <option value="player">Jugador</option>
              <option value="judge">Juez</option>
            </select>
          </label>
        )}
      </header>

      {start && (
        <div className="table-scroll">
          <table className="resources">
            <thead>
              <tr>
                <th>Recurso</th>
                <th>Empieza</th>
                <th>Gastado</th>
                <th>Queda</th>
              </tr>
            </thead>
            <tbody>
              {[...Object.keys(CORE_RESOURCES), ...others].map((resource) => {
                const initial = start[resource as CoreResource] ?? null
                const used = spent(resource)
                return (
                  <tr key={resource}>
                    <th>{resourceName(resource)}</th>
                    <td>{initial ?? '–'}</td>
                    <td>{used}</td>
                    <td className={initial !== null && initial - used <= 0 ? 'error' : undefined}>
                      {initial === null ? '–' : initial - used}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {entries.length > 0 && (
        <details className="entry">
          <summary>Historial por turnos ({entries.length})</summary>
          <div className="entry-body table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Turno</th>
                  <th>Recurso</th>
                  <th>Cambio</th>
                  <th>Detalle</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => (
                  <tr key={e.id}>
                    <td>{e.turn}</td>
                    <td>{resourceName(e.resource)}</td>
                    <td>{e.amount > 0 ? `−${e.amount}` : `+${-e.amount}`}</td>
                    <td>{e.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}

      <div className="actions">
        {sheet && (
          <button type="button" onClick={onView}>
            Ver personaje
          </button>
        )}
        {/* Con turnos ya jugados no se toca el punto de partida ni se borra el historial. */}
        {turns.length === 0 ? (
          <>
            <button type="button" className="secondary" onClick={() => change(() => addParticipant(mission.id, id))}>
              Actualizar desde su ficha
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => confirm(`¿Quitar a ${name}?`) && change(() => removeParticipant(mission.id, id))}
            >
              Quitar
            </button>
          </>
        ) : (
          <button
            type="button"
            className="secondary"
            onClick={() =>
              confirm(retired ? `¿Reincorporar a ${name}?` : `¿Retirar a ${name} de la misión? Su historial se conserva.`) &&
              change(() => setRetired(mission.id, id, !retired))
            }
          >
            {retired ? 'Reincorporar' : 'Retirar de la misión'}
          </button>
        )}
      </div>
    </article>
  )
}

