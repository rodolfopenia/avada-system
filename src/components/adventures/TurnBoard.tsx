// El turno abierto en dos columnas: a la izquierda se elige qué hacer y a la
// derecha se hace (marcar posteos, las tiradas de una escena o anotar gastos).
import { useRef, useState } from 'react'
import type { Arcana, Attribute } from '../../lib/catalog'
import type { Effect } from '../../lib/effects'
import {
  beansFor, saveTurnRows, type Npc, type Participant, type ResourceEntry, type Scenario, type Turn, type TurnRow,
} from '../../lib/manage'
import { namesIn, type Roll } from '../../lib/rolls'
import type { SheetCatalog } from '../../lib/sheet/parseSheet'
import { makeCombatants, nameOf } from './combatants'
import Declarations from './Declarations'
import Rest from './Rest'
import Rolls from './Rolls'
import type { Change } from './Turns'

const STATUS = { fast: 'Rápido', normal: 'Normal', late: 'Lento', absent: 'Ausente', excused: 'Justificada' } as const

interface Props {
  adventureId: number
  turn: Turn
  /** Posteos, grupos y escenarios de este turno. */
  rows: TurnRow[]
  participants: Participant[]
  scenarios: Scenario[]
  npcs: Npc[]
  catalog: SheetCatalog
  attributes: Attribute[]
  arcana: Arcana[]
  /** Gastos y tiradas de toda la misión. */
  entries: ResourceEntry[]
  rolls: Roll[]
  effects: Effect[]
  destinyLeft: Record<string, number | null>
  change: Change
}

/** Quienes actúan juntos: un grupo o una persona sola. */
interface Scene {
  key: string
  members: Participant[]
}

/** "Andrew, Derek y Hana": el primer nombre, o el completo si se repite. */
function sceneName(members: Participant[], everyone: Participant[]) {
  const first = (p: Participant) => nameOf(p).split(' ')[0]
  return new Intl.ListFormat('es').format(
    members.map((p) => (everyone.filter((o) => first(o) === first(p)).length > 1 ? nameOf(p) : first(p))),
  )
}

export default function TurnBoard(props: Props) {
  const { adventureId, turn, rows, participants, scenarios, change } = props
  const closed = Boolean(turn.closed_at)
  /** "posts", "expenses" o la clave de una escena. */
  const [view, setView] = useState('posts')
  const [selected, setSelected] = useState<string[]>([])
  const panel = useRef<HTMLDivElement>(null)

  const rowOf = (id: string) => rows.find((r) => r.character_id === id)
  const groups = new Map<number, Participant[]>()
  for (const p of participants) {
    const n = rowOf(p.character_id)?.group_no
    if (n) groups.set(n, [...(groups.get(n) ?? []), p])
  }
  // Un grupo de una sola persona es, en la práctica, alguien que está solo.
  const together = [...groups].filter(([, members]) => members.length > 1).sort(([a], [b]) => a - b)
  const scenes: Scene[] = [
    ...together.map(([n, members]) => ({ key: `g${n}`, members })),
    ...participants
      .filter((p) => !together.some(([, members]) => members.includes(p)))
      .map((p) => ({ key: `p${p.character_id}`, members: [p] })),
  ]
  const scene = scenes.find((s) => s.key === view)
  const marked = participants.filter((p) => rowOf(p.character_id)?.status).length

  function open(next: string) {
    setView(next)
    // En pantallas estrechas el panel queda debajo: se lleva hasta él.
    if (matchMedia('(max-width: 64rem)').matches) requestAnimationFrame(() => panel.current?.scrollIntoView())
  }

  const save = (ids: string[], values: Partial<TurnRow>) =>
    change(() => saveTurnRows(adventureId, ids.map((character_id) => ({ turn: turn.number, character_id, ...values }))))

  async function join() {
    const ids = selected.flatMap((key) => scenes.find((s) => s.key === key)?.members ?? []).map((p) => p.character_id)
    const group_no = Math.max(0, ...rows.map((r) => r.group_no ?? 0)) + 1
    // Al juntarlos comparten el escenario del primero que marcaste.
    if (await save(ids, { group_no, scenario_id: rowOf(ids[0])?.scenario_id ?? null })) {
      setSelected([])
      setView(`g${group_no}`)
    }
  }

  /** Cuántas tiradas de este turno tienen a alguien de la escena. */
  const rollCount = ({ members }: Scene) => {
    const names = members.map(nameOf)
    return props.rolls.filter(
      (r) => r.turn === turn.number && !r.voided && namesIn(r.data).some((n) => names.includes(n)),
    ).length
  }

  return (
    <div className="turn-board">
      <nav className="panel scene-list" aria-label="Qué hacer en el turno">
        <button type="button" className="pick" aria-current={view === 'posts' || undefined} onClick={() => open('posts')}>
          Posteos
          <small>
            {marked} de {participants.length}
          </small>
        </button>

        <h3>Escenas</h3>
        {scenes.map((s) => {
          const name = sceneName(s.members, participants)
          const rolled = rollCount(s)
          return (
            <div key={s.key} className={view === s.key ? 'scene current' : 'scene'}>
              <label className="choice">
                <input
                  type="checkbox"
                  disabled={closed}
                  checked={selected.includes(s.key)}
                  onChange={(e) =>
                    setSelected(e.target.checked ? [...selected, s.key] : selected.filter((k) => k !== s.key))
                  }
                />
                {name}
              </label>
              <button type="button" className="secondary" onClick={() => open(s.key)}>
                Tirada
                {rolled > 0 && <small> {rolled}</small>}
              </button>
              {s.members.length > 1 && !closed && (
                <div className="members">
                  {s.members.map((p) => (
                    <button
                      key={p.character_id}
                      type="button"
                      aria-label={`Quitar a ${nameOf(p)} del grupo`}
                      title="Quitar del grupo"
                      onClick={() => save([p.character_id], { group_no: null })}
                    >
                      {sceneName([p], participants)} ✕
                    </button>
                  ))}
                  <button type="button" onClick={() => save(s.members.map((p) => p.character_id), { group_no: null })}>
                    Separar todos
                  </button>
                </div>
              )}
            </div>
          )
        })}
        {!closed && participants.length > 1 && (
          <button type="button" disabled={selected.length < 2} onClick={join}>
            Juntar marcados
          </button>
        )}

        <button type="button" className="pick" aria-current={view === 'expenses' || undefined} onClick={() => open('expenses')}>
          Descanso y gastos
        </button>
      </nav>

      {/* Un turno cerrado se ve, pero no se puede tocar. */}
      <div ref={panel} className="turn-panel">
        <fieldset className="lock" disabled={closed}>
          {view === 'expenses' ? (
            <>
              <Rest
                adventureId={adventureId}
                turn={turn.number}
                combatants={makeCombatants({
                  participants,
                  npcs: props.npcs,
                  catalog: props.catalog,
                  entries: props.entries.filter((e) => e.turn <= turn.number),
                  history: props.rolls.filter((r) => r.turn <= turn.number),
                  effects: props.effects,
                  turn: turn.number,
                })}
                change={change}
              />
              <Declarations
                adventureId={adventureId}
                turn={turn.number}
                participants={participants}
                entries={props.entries.filter((e) => e.turn === turn.number)}
                arcana={props.arcana}
                change={change}
              />
            </>
          ) : scene ? (
            <>
              <section className="panel">
                <h2>{sceneName(scene.members, participants)}</h2>
                <label>
                  Escenario (opcional)
                  <select
                    value={rowOf(scene.members[0].character_id)?.scenario_id ?? ''}
                    onChange={(e) =>
                      save(
                        scene.members.map((p) => p.character_id),
                        { scenario_id: Number(e.target.value) || null },
                      )
                    }
                  >
                    <option value="">Sin escenario</option>
                    {scenarios.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                        {s.time_of_day && ` (${s.time_of_day})`}
                      </option>
                    ))}
                  </select>
                </label>
              </section>
              <Rolls
                key={scene.key}
                adventureId={adventureId}
                turn={turn.number}
                participants={participants}
                scene={scene.members.map((p) => p.character_id)}
                npcs={props.npcs}
                catalog={props.catalog}
                attributes={props.attributes}
                arcana={props.arcana}
                effects={props.effects}
                scenario={scenarios.find((s) => s.id === rowOf(scene.members[0].character_id)?.scenario_id)}
                rolls={props.rolls.filter((r) => r.turn === turn.number)}
                entries={props.entries.filter((e) => e.turn <= turn.number)}
                history={props.rolls.filter((r) => r.turn <= turn.number)}
                destinyLeft={props.destinyLeft}
                change={change}
              />
            </>
          ) : (
            <Posts {...props} />
          )}
        </fieldset>
      </div>
    </div>
  )
}

function Posts({ adventureId, turn, rows, participants, change }: Props) {
  // La marca se pinta al instante, sin esperar a que responda la base de datos.
  const [pending, setPending] = useState<Record<string, TurnRow['status']>>({})
  const statusOf = (id: string) =>
    id in pending ? pending[id] : (rows.find((r) => r.character_id === id)?.status ?? null)

  async function mark(ids: string[], status: TurnRow['status']) {
    setPending((p) => ({ ...p, ...Object.fromEntries(ids.map((id) => [id, status])) }))
    await change(() =>
      saveTurnRows(adventureId, ids.map((character_id) => ({ turn: turn.number, character_id, status }))),
    )
    setPending((p) => Object.fromEntries(Object.entries(p).filter(([id]) => !ids.includes(id))))
  }

  const missing = participants.map((p) => p.character_id).filter((id) => !statusOf(id))
  const at = (iso: string, hours: number) =>
    new Date(Date.parse(iso) + hours * 3_600_000).toLocaleString('es', {
      weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
    })

  return (
    <section className="panel">
      <h2>Posteos</h2>
      <p className="subtitle">
        Rápido: hasta el {at(turn.starts_at, 24)}. Lento: desde el {at(turn.ends_at, -12)}. Un clic marca y otro lo
        quita.
      </p>
      {participants.map((p) => {
        const status = statusOf(p.character_id)
        return (
          <div key={p.character_id} className="post-row" role="group" aria-label={nameOf(p)}>
            <strong>{nameOf(p)}</strong>
            <div className="marks">
              {(Object.keys(STATUS) as (keyof typeof STATUS)[]).map((value) => (
                <button
                  key={value}
                  type="button"
                  className={value}
                  aria-pressed={status === value}
                  onClick={() => mark([p.character_id], status === value ? null : value)}
                >
                  {STATUS[value]}
                  {beansFor({ status: value }) > 0 && <small> {beansFor({ status: value })}</small>}
                </button>
              ))}
            </div>
          </div>
        )
      })}
      {missing.length > 0 && (
        <button type="button" className="secondary start" onClick={() => mark(missing, 'absent')}>
          Marcar como ausentes a los que faltan ({missing.length})
        </button>
      )}
    </section>
  )
}
