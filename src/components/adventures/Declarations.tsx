import { useState, type FormEvent } from 'react'
import type { Arcana, Tier } from '../../lib/catalog'
import {
  addEntries, CORE_RESOURCES, deleteEntry, resourceName, type Participant, type ResourceEntry,
} from '../../lib/manage'
import type { ArcanaType } from '../../lib/sheet/parseSheet'
import { nameOf } from './combatants'
import type { Change } from './Turns'

const TYPES: Record<ArcanaType, string> = { potion: 'Pociones', ritual: 'Rituales', spell: 'Hechizos', item: 'Objetos' }

/** Puntos que cuesta una poción o un ritual según su nivel. */
export const COST: Partial<Record<Tier, number>> = { basic: 1, intermediate: 2, advanced: 3 }

export const POOL: Partial<Record<ArcanaType, 'potion_points' | 'ritual_points'>> = {
  potion: 'potion_points',
  ritual: 'ritual_points',
}

interface Effect {
  target: string
  resource: string
  custom: string
  gain: boolean
  amount: string
}

interface Props {
  adventureId: number
  turn: number
  participants: Participant[]
  entries: ResourceEntry[]
  arcana: Arcana[]
  change: Change
}

export default function Declarations({ adventureId, turn, participants, entries, arcana, change }: Props) {
  const [actorId, setActorId] = useState('')
  const [used, setUsed] = useState('') // posición del arcano en la ficha
  const [cost, setCost] = useState('1')
  const [detail, setDetail] = useState('')
  const [effects, setEffects] = useState<Effect[]>([])

  const find = (id: string) => participants.find((p) => p.character_id === id)
  const actor = find(actorId)
  const item = used === '' ? undefined : actor?.snapshot?.sheet.arcana[Number(used)]
  const pool = item && POOL[item.type]

  function pickArcana(index: string) {
    setUsed(index)
    const picked = actor?.snapshot?.sheet.arcana[Number(index)]
    const tier = arcana.find((a) => a.id === picked?.id)?.tier
    setCost(String((tier && COST[tier]) ?? 1))
  }

  const update = (i: number, values: Partial<Effect>) =>
    setEffects(effects.map((e, j) => (j === i ? { ...e, ...values } : e)))

  async function submit(e: FormEvent) {
    e.preventDefault()
    const note = [item?.written, detail.trim()].filter(Boolean).join(': ')
    const changes: Omit<ResourceEntry, 'id'>[] = []
    if (pool && Number(cost) > 0)
      changes.push({ character_id: actorId, turn, resource: pool, amount: Number(cost), note: note.slice(0, 500) })
    for (const effect of effects)
      changes.push({
        character_id: effect.target,
        turn,
        resource: effect.resource === 'custom' ? effect.custom.trim() : effect.resource,
        amount: Number(effect.amount) * (effect.gain ? -1 : 1),
        // Si el efecto cae sobre otro, queda escrito quién lo provocó.
        note: (effect.target === actorId ? note : `${nameOf(actor!)}: ${note}`).slice(0, 500),
      })
    if (await change(() => addEntries(adventureId, changes))) {
      setUsed('')
      setDetail('')
      setEffects([])
    }
  }

  return (
    <section className="panel">
      <h2>Acciones y gastos</h2>
      <p className="subtitle">
        Todo cambio en los recursos se declara aquí. Una poción gasta sus puntos y sus efectos se añaden debajo.
      </p>

      <form onSubmit={submit}>
        <div className="filters">
          <label>
            Quién actúa
            <select
              required
              value={actorId}
              onChange={(e) => {
                setActorId(e.target.value)
                setUsed('')
                setEffects([])
              }}
            >
              <option value="">Elige un participante</option>
              {participants.map((p) => (
                <option key={p.character_id} value={p.character_id}>
                  {nameOf(p)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Qué usa
            <select value={used} disabled={!actor} onChange={(e) => pickArcana(e.target.value)}>
              <option value="">Nada, solo hay un cambio</option>
              {Object.entries(TYPES).map(([type, label]) => (
                <optgroup key={type} label={label}>
                  {actor?.snapshot?.sheet.arcana.map(
                    (a, i) =>
                      a.type === type && (
                        <option key={i} value={i}>
                          {a.written}
                        </option>
                      ),
                  )}
                </optgroup>
              ))}
            </select>
          </label>
          {pool && (
            <label>
              Cuesta ({resourceName(pool).toLowerCase()})
              <input type="number" required min={0} max={99} value={cost} onChange={(e) => setCost(e.target.value)} />
            </label>
          )}
        </div>
        <label>
          Detalle
          <input
            maxLength={400}
            required={!item}
            placeholder="Qué ocurre"
            value={detail}
            onChange={(e) => setDetail(e.target.value)}
          />
        </label>

        {effects.map((effect, i) => {
          const sheet = find(effect.target)?.snapshot?.sheet
          const extras = [
            ...(sheet?.backgrounds.map((b) => `Trasfondo: ${b.category} (${b.type} ${b.level})`) ?? []),
            ...Object.entries(sheet?.advantages ?? {}).map(([n, level]) => `Ventaja: ${n} ${level}`),
          ]
          return (
            <fieldset key={i} className="filters effect">
              <legend>Efecto {i + 1}</legend>
              <label>
                Sobre quién
                <select value={effect.target} onChange={(e) => update(i, { target: e.target.value, resource: 'stamina' })}>
                  {participants.map((p) => (
                    <option key={p.character_id} value={p.character_id}>
                      {nameOf(p)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Recurso
                <select value={effect.resource} onChange={(e) => update(i, { resource: e.target.value })}>
                  {Object.entries(CORE_RESOURCES).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                  {[...new Set(extras)].map((x) => (
                    <option key={x} value={x.slice(0, 200)}>
                      {x}
                    </option>
                  ))}
                  <option value="custom">Otra cosa…</option>
                </select>
              </label>
              {effect.resource === 'custom' && (
                <label>
                  Nombre
                  <input required maxLength={200} value={effect.custom} onChange={(e) => update(i, { custom: e.target.value })} />
                </label>
              )}
              <label>
                Cambio
                <select value={effect.gain ? 'gain' : 'loss'} onChange={(e) => update(i, { gain: e.target.value === 'gain' })}>
                  <option value="loss">{effect.resource === 'wounds' ? 'Sufre heridas' : 'Pierde o gasta'}</option>
                  <option value="gain">{effect.resource === 'wounds' ? 'Se cura' : 'Recupera o gana'}</option>
                </select>
              </label>
              <label>
                Cantidad
                <input type="number" required min={1} max={999} value={effect.amount} onChange={(e) => update(i, { amount: e.target.value })} />
              </label>
              <button type="button" className="secondary" onClick={() => setEffects(effects.filter((_, j) => j !== i))}>
                Quitar efecto
              </button>
            </fieldset>
          )
        })}

        <div className="actions">
          <button disabled={!actor || (!effects.length && !(pool && Number(cost) > 0))}>Declarar en el turno {turn}</button>
          <button
            type="button"
            className="secondary"
            disabled={!actor}
            onClick={() => setEffects([...effects, { target: actorId, resource: 'stamina', custom: '', gain: false, amount: '1' }])}
          >
            Añadir efecto
          </button>
        </div>
      </form>

      {entries.length > 0 && (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Personaje</th>
                <th>Recurso</th>
                <th>Cambio</th>
                <th>Detalle</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {entries.map((e) => (
                <tr key={e.id}>
                  <td>{find(e.character_id) ? nameOf(find(e.character_id)!) : '–'}</td>
                  <td>{resourceName(e.resource)}</td>
                  <td>{e.amount > 0 ? `−${e.amount}` : `+${-e.amount}`}</td>
                  <td>{e.note}</td>
                  <td>
                    {!e.roll_id && (
                    <button type="button" className="secondary" onClick={() => change(() => deleteEntry(e.id))}>
                      Borrar
                    </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
