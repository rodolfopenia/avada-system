import { useState, type FormEvent } from 'react'
import { initiativeEdge, woundsFrom } from '../../lib/combat'
import { applyAttack, damageOf, makeRoll, rollTotal, type Destiny, type Roll, type RollData } from '../../lib/rolls'
import {
  CombatantOptions, Modifiers, modifiersFrom, type AttackType, type Combatants, type Marked,
} from './combatants'
import type { Change } from './Turns'

interface FormProps {
  adventureId: number
  turn: number
  combatants: Combatants
  /** Ids de los personajes de la escena. */
  scene: string[]
  /** Tiradas de este turno, para la ventaja por iniciativa. */
  rolls: Roll[]
  destinyLeft: Record<string, number | null>
  change: Change
}

export function AttackForm({ adventureId, turn, combatants, scene, rolls, destinyLeft, change }: FormProps) {
  const [actor, setActor] = useState(scene.length === 1 ? `pc:${scene[0]}` : '')
  const [target, setTarget] = useState('')
  const [type, setType] = useState<AttackType>('Mágico')
  const [weapon, setWeapon] = useState('')
  const [damage, setDamage] = useState('')
  const [defenseFix, setDefenseFix] = useState('')
  const [effectFix, setEffectFix] = useState('')
  const [noCounter, setNoCounter] = useState(false)
  const [destiny, setDestiny] = useState<Destiny>('none')
  const [justification, setJustification] = useState('')
  const [marked, setMarked] = useState<Marked>({})

  const who = combatants.find(actor)
  const rival = combatants.find(target)
  const around = actor ? combatants.circumstances(actor, 'attack') : []
  const { list: modifiers, bonus } = modifiersFrom({
    ...Object.fromEntries(around.map((m) => [m.label, String(m.value)])),
    ...marked,
  })
  const base = actor ? combatants.attack(actor, type) : 0
  const wounds = actor ? combatants.state(actor).wounds : 0
  const rivalWounds = target ? combatants.state(target).wounds : 0
  // Las heridas también restan a la Defensa.
  const guard = target ? combatants.circumstances(target, 'defense').reduce((sum, m) => sum + m.value, 0) : 0
  const defense = target ? combatants.defense(target) - rivalWounds + guard + (Number(defenseFix) || 0) : 0

  // La última iniciativa de este turno en la que estén los dos.
  const initiatives = rolls.filter((r) => r.data.kind === 'initiative' && !r.voided)
  const batch = initiatives.find(
    (r) => r.data.actorKey === actor && initiatives.some((o) => o.data.batch === r.data.batch && o.data.actorKey === target),
  )?.data.batch
  const scoreOf = (key: string) => {
    const roll = initiatives.find((r) => r.data.batch === batch && r.data.actorKey === key)
    return roll ? rollTotal(roll) : 0
  }
  const edge = batch ? initiativeEdge(scoreOf(actor), scoreOf(target)) : 0

  const arcana = who?.npc ? (who.npc.data.arcana ?? []) : (who?.participant?.snapshot?.sheet.arcana.map((a) => a.written) ?? [])
  const left = who?.participant ? destinyLeft[who.participant.character_id] : null
  const noDestiny = destiny !== 'none' && left !== null && left <= 0

  async function submit(e: FormEvent) {
    e.preventDefault()
    const data: RollData = {
      kind: 'attack',
      actor: who!.name,
      actorKey: actor,
      target: rival!.name,
      targetKey: target,
      skill: `Ataque ${type}`,
      weapon: weapon.trim() || undefined,
      base,
      modifiers,
      bonus,
      wounds,
      difficulty: defense,
      damage: Number(damage),
      extra: edge + (Number(effectFix) || 0),
      noCounter,
      destiny: destiny !== 'none',
    }
    const ok = await change(() =>
      makeRoll({
        adventureId,
        turn,
        data,
        justification: justification.trim(),
        destiny,
        characterId: who!.participant?.character_id,
      }),
    )
    if (ok) {
      setJustification('')
      setDestiny('none')
      setMarked({})
      setEffectFix('')
      setDefenseFix('')
    }
  }

  return (
    <form onSubmit={submit}>
      <div className="filters">
        <label>
          Quién ataca
          <select
            required
            value={actor}
            onChange={(e) => {
              setActor(e.target.value)
              setMarked({})
              setDestiny('none')
              setWeapon('')
            }}
          >
            <option value="">Elige</option>
            <CombatantOptions combatants={combatants} scene={scene} />
          </select>
        </label>
        <label>
          A quién
          <select required value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="">Elige</option>
            <CombatantOptions combatants={combatants} />
          </select>
        </label>
        <label>
          Ataque
          <select value={type} onChange={(e) => setType(e.target.value as AttackType)}>
            <option>Mágico</option>
            <option>Físico</option>
          </select>
        </label>
        <label>
          Con qué (opcional)
          <input list="attack-arcana" maxLength={80} value={weapon} onChange={(e) => setWeapon(e.target.value)} />
          <datalist id="attack-arcana">
            {arcana.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </label>
        <label>
          Daño base (PA)
          <input type="number" required min={0} max={200} value={damage} onChange={(e) => setDamage(e.target.value)} />
        </label>
        <label>
          Ajuste a la Defensa
          <input type="number" min={-30} max={30} placeholder="0" value={defenseFix} onChange={(e) => setDefenseFix(e.target.value)} />
        </label>
        <label>
          Ajuste al efecto
          <input type="number" min={-50} max={50} placeholder="0" value={effectFix} onChange={(e) => setEffectFix(e.target.value)} />
        </label>
      </div>

      {actor && <Modifiers participant={who?.participant} marked={marked} onChange={setMarked} />}

      <label className="choice">
        <input type="checkbox" checked={noCounter} onChange={(e) => setNoCounter(e.target.checked)} />
        Sin Contra (ataca o se defiende una criatura mágica)
      </label>

      {who?.participant && (
        <label>
          Destino {left !== null && `(le quedan ${left})`}
          <select value={destiny} onChange={(e) => setDestiny(e.target.value as Destiny)}>
            <option value="none">Lanzar el dado</option>
            <option value="point">Punto de Destino: cuenta como 10</option>
          </select>
        </label>
      )}
      {noDestiny && <p className="error">No le quedan Puntos de Destino.</p>}

      <label>
        Justificación: qué intenta
        <textarea required rows={2} maxLength={2000} value={justification} onChange={(e) => setJustification(e.target.value)} />
      </label>

      {actor && target && (
        <p className="subtitle">
          Ataque {base}
          {bonus !== 0 && `, bonos ${bonus > 0 ? '+' : ''}${bonus}`}
          {wounds > 0 && `, heridas −${wounds}`}. Defensa de {rival?.name}: {defense}
          {rivalWounds > 0 && ` (ya resta ${rivalWounds} por heridas)`}.
          {edge > 0 && ` Ventaja por iniciativa: +${edge} al efecto.`}
        </p>
      )}
      <button className="start" disabled={noDestiny}>
        {destiny === 'none' ? 'Atacar' : 'Atacar con Punto de Destino'}
      </button>
    </form>
  )
}

/** El daño propuesto por la web. El master puede corregirlo antes de aplicarlo. */
export function DamagePanel({ roll, combatants, change }: { roll: Roll; combatants: Combatants; change: Change }) {
  const [edits, setEdits] = useState<Record<string, { pa?: string; wounds?: string }>>({})
  const { data } = roll

  if (data.applied)
    return (
      <p>
        <strong>Daño aplicado:</strong>{' '}
        {data.applied
          .map((a) => `${a.name} pierde ${a.pa} PA${a.wounds ? ` y sufre ${a.wounds === 1 ? '1 herida' : `${a.wounds} heridas`}` : ''}`)
          .join('. ')}
        . Para deshacerlo, anula la tirada.
      </p>
    )

  const proposed = damageOf(roll)
  const hits = [
    { key: data.targetKey!, name: data.target!, pa: proposed.target },
    { key: data.actorKey!, name: data.actor, pa: proposed.attacker },
  ].filter((h) => h.pa > 0)
  if (!hits.length) return <p className="subtitle">No causa daño.</p>

  const rows = hits.map((hit) => {
    const max = combatants.limits(hit.key)
    const now = combatants.state(hit.key)
    const edit = edits[hit.key] ?? {}
    const pa = Math.max(0, Number(edit.pa ?? hit.pa) || 0)
    const left = max.stamina === null ? null : max.stamina - now.lost
    const suggested = left === null || max.threshold === null ? 0 : woundsFrom(left, max.threshold, pa)
    const wounds = Math.max(0, Number(edit.wounds ?? suggested) || 0)
    const total = now.wounds + wounds
    const fate =
      max.wounds === null ? '' : total >= max.wounds + 2 ? 'Muere.' : total >= max.wounds ? 'Cae inconsciente.' : ''
    return { ...hit, pa, wounds, suggested, left, max, total, fate, edit }
  })

  const set = (key: string, patch: { pa?: string; wounds?: string }) =>
    setEdits({ ...edits, [key]: { ...edits[key], ...patch } })

  return (
    <div className="damage">
      {rows.map((r) => (
        <div key={r.key} className="damage-row">
          <strong>{r.name}</strong>
          <label>
            Pierde PA
            <input type="number" min={0} max={999} value={r.edit.pa ?? r.pa} onChange={(e) => set(r.key, { pa: e.target.value })} />
          </label>
          <label>
            Heridas
            <input
              type="number"
              min={0}
              max={99}
              value={r.edit.wounds ?? r.suggested}
              onChange={(e) => set(r.key, { wounds: e.target.value })}
            />
          </label>
          <span className="subtitle">
            {r.left === null
              ? 'Sin Aguante anotado: calcula las heridas a mano.'
              : `Queda con ${r.left - r.pa} PA de ${r.max.stamina}`}
            {r.max.wounds !== null && `, ${r.total} de ${r.max.wounds} heridas.`} <strong>{r.fate}</strong>
          </span>
        </div>
      ))}
      <button
        type="button"
        className="start"
        onClick={() =>
          change(() => applyAttack(roll.id, rows.map(({ key, name, pa, wounds }) => ({ key, name, pa, wounds }))))
        }
      >
        Aplicar daño
      </button>
    </div>
  )
}
