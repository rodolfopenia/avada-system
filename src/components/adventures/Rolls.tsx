import { useState } from 'react'
import type { Arcana, Attribute } from '../../lib/catalog'
import type { Effect } from '../../lib/effects'
import type { Npc, Participant, ResourceEntry, Scenario } from '../../lib/manage'
import {
  addRecord, explainRoll, makeRoll, namesIn, outcome, rollTotal, rollWithCosts, voidRoll, type Roll, type RollData,
} from '../../lib/rolls'
import type { SheetCatalog } from '../../lib/sheet/parseSheet'
import { AttackForm, DamagePanel } from './Attack'
import { makeCombatants, type Combatants } from './combatants'
import Consequence from './Consequence'
import Effects from './Effects'
import SimpleRoll from './SimpleRoll'
import type { Change } from './Turns'

interface Props {
  adventureId: number
  turn: number
  participants: Participant[]
  /** Ids de los personajes de la escena que se está resolviendo. */
  scene: string[]
  scenario?: Scenario
  npcs: Npc[]
  catalog: SheetCatalog
  attributes: Attribute[]
  arcana: Arcana[]
  rolls: Roll[]
  /** Gastos y tiradas hasta este turno, incluido: de ahí salen las heridas. */
  entries: ResourceEntry[]
  history: Roll[]
  effects: Effect[]
  /** Puntos de destino que le quedan, contando lo usado en este turno. */
  destinyLeft: Record<string, number | null>
  change: Change
}

const KINDS = { none: 'Ninguna', simple: 'Simple', combat: 'Combate' } as const
const COMBAT = { initiative: 'Iniciativa', attack: 'Ataque' } as const

export default function Rolls(props: Props) {
  const { adventureId, turn, rolls, change } = props
  const combatants = makeCombatants(props)
  const [kind, setKind] = useState<keyof typeof KINDS>('simple')
  const [step, setStep] = useState<keyof typeof COMBAT>('initiative')
  // Se ocultan las tiradas que son de otra escena. Las que solo tienen PNJ salen en todas.
  const inScene = new Set(props.scene.map((id) => combatants.find(`pc:${id}`)?.name))
  const others = new Set(combatants.options.filter((o) => o.participant && !inScene.has(o.name)).map((o) => o.name))
  const belongs = (list: Roll[]) => {
    const names = list.flatMap((r) => namesIn(r.data))
    return names.some((n) => inScene.has(n)) || !names.some((n) => others.has(n))
  }
  const cards = rolls.filter((r) => r.data.kind !== 'initiative' && belongs([r]))
  const batches = [...new Set(rolls.filter((r) => r.data.kind === 'initiative' && !r.voided).map((r) => r.data.batch!))]
    .filter((batch) => belongs(rolls.filter((r) => r.data.batch === batch)))

  return (
    <section className="panel">
      <h2>Tirada</h2>
      <Effects {...props} combatants={combatants} />
      <nav className="tabs" aria-label="Tipo de tirada">
        {(Object.keys(KINDS) as (keyof typeof KINDS)[]).map((key) => (
          <button key={key} type="button" aria-current={kind === key ? 'page' : undefined} onClick={() => setKind(key)}>
            {KINDS[key]}
          </button>
        ))}
      </nav>
      {kind === 'none' && <NoteForm {...props} combatants={combatants} />}
      {kind === 'simple' && <SimpleRoll {...props} combatants={combatants} />}
      {kind === 'combat' && (
        <>
          <div className="options" role="group" aria-label="Paso del combate">
            {(Object.keys(COMBAT) as (keyof typeof COMBAT)[]).map((key) => (
              <button key={key} type="button" aria-pressed={step === key} onClick={() => setStep(key)}>
                {COMBAT[key]}
              </button>
            ))}
          </div>
          {step === 'attack' && <AttackForm {...props} combatants={combatants} />}
          {step === 'initiative' && (
            <InitiativeForm
              combatants={combatants}
              scene={props.scene}
              onRoll={(list) =>
                change(async () => {
                  for (const data of list)
                    await makeRoll({ adventureId, turn, data, justification: 'Inicio de combate' })
                })
              }
            />
          )}
        </>
      )}

      {batches.map((batch) => (
        <div key={batch} className="roll">
          <h3>Orden de actuación</h3>
          <ol>
            {rolls
              .filter((r) => r.data.batch === batch && !r.voided)
              .sort((a, b) => rollTotal(b) - rollTotal(a))
              .map((r) => (
                <li key={r.id}>
                  <strong>{r.data.actor}</strong>: {rollTotal(r)} (dado {r.die} + {r.data.base}
                  {r.data.bonus !== 0 && ` ${r.data.bonus > 0 ? '+' : '−'} ${Math.abs(r.data.bonus)}`}
                  {r.data.wounds > 0 && ` − ${r.data.wounds} por heridas`})
                </li>
              ))}
          </ol>
          <button
            type="button"
            className="secondary start"
            onClick={() =>
              confirm('¿Anular esta iniciativa?') &&
              change(async () => {
                for (const r of rolls.filter((r) => r.data.batch === batch && !r.voided)) await voidRoll(r.id)
              })
            }
          >
            Anular iniciativa
          </button>
        </div>
      ))}

      {cards.map((r) => (
        <RollCard key={`${r.id}-${r.voided}`} roll={r} combatants={combatants} {...props} />
      ))}
    </section>
  )
}

/** No hace falta tirar: solo se explica lo que pasa. */
function NoteForm({ adventureId, turn, scene, change, combatants }: Props & { combatants: Combatants }) {
  const [text, setText] = useState('')
  const cast = scene.map((id) => combatants.find(`pc:${id}`)!.name)

  async function save() {
    const data: RollData = { kind: 'note', actor: cast.join(', '), cast, skill: '', base: 0, modifiers: [], bonus: 0, wounds: 0 }
    if (await change(() => addRecord(adventureId, turn, data, text.trim()))) setText('')
  }

  return (
    <div className="entry-body">
      <label>
        Justificación: qué pasa y por qué no hace falta tirar
        <textarea rows={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <button type="button" className="start" disabled={!text.trim()} onClick={save}>
        Anotar
      </button>
    </div>
  )
}

function InitiativeForm({
  combatants,
  scene,
  onRoll,
}: {
  combatants: Combatants
  scene: string[]
  onRoll: (list: RollData[]) => Promise<boolean>
}) {
  const [selected, setSelected] = useState(() => scene.map((id) => `pc:${id}`))

  async function roll() {
    const batch = crypto.randomUUID()
    const list = selected.map((key): RollData => {
      const who = combatants.find(key)!
      return {
        kind: 'initiative',
        actor: who.name,
        actorKey: key,
        skill: 'Iniciativa',
        base: combatants.initiative(key),
        modifiers: combatants.circumstances(key, 'initiative').map(({ label, value }) => ({ label, value })),
        bonus: combatants.circumstances(key, 'initiative').reduce((sum, m) => sum + m.value, 0),
        wounds: combatants.state(key).wounds,
        batch,
      }
    })
    if (await onRoll(list)) setSelected([])
  }

  return (
    <div className="entry-body">
        <p className="subtitle">Marca a quienes combaten.</p>
        <div className="entry-grid">
          {combatants.options.map((o) => (
            <label key={o.key} className="choice">
              <input
                type="checkbox"
                checked={selected.includes(o.key)}
                onChange={(e) =>
                  setSelected(e.target.checked ? [...selected, o.key] : selected.filter((k) => k !== o.key))
                }
              />
              {o.name}
              {o.npc && ' (PNJ)'}
            </label>
          ))}
        </div>
        <button type="button" className="start" disabled={selected.length < 2} onClick={roll}>
          Lanzar iniciativa
        </button>
    </div>
  )
}

function RollCard({ roll, adventureId, turn, change, combatants }: Props & { roll: Roll; combatants: Combatants }) {
  const [justification, setJustification] = useState(roll.justification)
  const { success, text } = outcome(roll)
  const { data } = roll
  // Se propone lo que se escribió antes de tirar para este resultado.
  const [consequence, setConsequence] = useState(roll.consequence || (data.plan?.[success ? 'success' : 'fail'] ?? ''))
  const dice = data.kind !== 'note' && data.kind !== 'rest'
  const dirty = justification !== roll.justification || consequence !== roll.consequence

  return (
    <article className={roll.voided ? 'roll voided' : 'roll'}>
      <header>
        <span className={success === null ? 'die' : success ? 'die success' : 'die failure'}>
          {data.kind === 'rest' ? '☾' : data.kind === 'note' ? '✎' : (roll.die ?? '★')}
        </span>
        <div>
          <strong>{text}</strong>
          {dice && roll.die !== null && (
            <p className="subtitle">
              Dado {roll.die} + base {data.base}
              {data.bonus !== 0 && ` ${data.bonus > 0 ? '+' : '−'} bonos ${Math.abs(data.bonus)}`}
              {data.wounds > 0 && ` − heridas ${data.wounds}`} = {rollTotal(roll)}, contra {data.kind === 'attack' ? 'Defensa ' : ''}
              {data.difficulty}
            </p>
          )}
          {data.modifiers.length > 0 && (
            <p className="subtitle">{data.modifiers.map((m) => `${m.label} (${m.value})`).join(', ')}</p>
          )}
          {data.kind === 'rest' && (
            <p className="subtitle">
              {data.applied?.map((a) => `${a.name} recupera ${-a.pa} PA${a.wounds ? ` y cura ${-a.wounds}` : ''}`).join('. ')}
            </p>
          )}
          {roll.voided && <p className="subtitle">Descartada. Solo la ves tú.</p>}
        </div>
      </header>

      {!roll.voided && (
        <>
          {data.kind === 'attack' && <DamagePanel roll={roll} combatants={combatants} change={change} />}
          {data.plan && (
            <Consequence
              adventureId={adventureId}
              roll={roll}
              combatants={combatants}
              change={change}
              justification={justification}
              consequence={consequence}
            />
          )}
          <label>
            Justificación
            <textarea rows={2} maxLength={2000} value={justification} onChange={(e) => setJustification(e.target.value)} />
          </label>
          <label>
            Consecuencia {dice && !roll.consequence && <small>(falta guardarla)</small>}
            <textarea rows={2} maxLength={2000} value={consequence} onChange={(e) => setConsequence(e.target.value)} />
          </label>
          <div className="actions">
            <button
              type="button"
              disabled={!dirty}
              onClick={() => change(() => explainRoll(roll.id, { justification, consequence }))}
            >
              Guardar textos
            </button>
            {/* Un dado asegurado por Destino no tiene sentido relanzarlo. */}
            {dice && !data.destiny && (
              <button
                type="button"
                className="secondary"
                onClick={() =>
                  confirm('¿Relanzar? El resultado anterior queda tachado y, si aplicaste su daño, se deshace.') &&
                  change(() =>
                    rollWithCosts({ adventureId, turn, data: { ...data, applied: undefined }, justification, replaces: roll.id }),
                  )
                }
              >
                Relanzar
              </button>
            )}
            <button
              type="button"
              className="secondary"
              onClick={() => confirm('¿Anular esta tirada?') && change(() => voidRoll(roll.id))}
            >
              Anular
            </button>
          </div>
        </>
      )}
    </article>
  )
}
