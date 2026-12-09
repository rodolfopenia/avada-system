import { attackDamage } from './combat'
import type { Modifier } from './effects'
import { addEntries, run } from './manage'
import { DIFFICULTIES } from './rules'
import { supabase } from './supabase'

export interface RollData {
  /** "note": no hizo falta tirar; "rest": descanso. */
  kind: 'skill' | 'initiative' | 'attack' | 'note' | 'rest'
  /** Nombres de quienes participan además de quien actúa y su objetivo. */
  cast?: string[]
  /** Quienes apoyan en una acción grupal. */
  supporters?: { key: string; name: string }[]
  /** Puntos y usos que consume la tirada. */
  costs?: Cost[]
  /** Qué pasa según el resultado, decidido antes de tirar. */
  plan?: Plan
  actor: string
  /** "pc:…" o "npc:…", para ataques e iniciativa. */
  actorKey?: string
  targetKey?: string
  target?: string
  /** Nombre de la habilidad (o "Iniciativa"). */
  skill: string
  /** Atributo + habilidad. */
  base: number
  modifiers: { label: string; value: number }[]
  /** Suma de los modificadores, ya con el tope aplicado. */
  bonus: number
  wounds: number
  difficulty?: number
  feat?: string
  /** Se usó un Punto de Destino: no hubo azar. */
  destiny?: boolean
  /** Agrupa las tiradas de iniciativa que se lanzaron juntas. */
  batch?: string
  /** Solo ataques. La dificultad es la Defensa del objetivo. */
  weapon?: string
  damage?: number
  extra?: number
  noCounter?: boolean
  applied?: Hit[]
}

export interface Cost {
  character_id: string
  resource: string
  amount: number
  note: string
}

export interface PlannedEffect extends Modifier {
  when: 'success' | 'fail' | 'always'
  /** "self" (quien tira) o la clave de otro. */
  target: string
  /** Turnos que dura; 0: hasta que se quite. */
  turns: number
  /** Empieza a contar en el turno siguiente. */
  next: boolean
}

export interface Plan {
  success: string
  fail: string
  /** Aguante que pierde al fallar, y extra por cada grado de fracaso. */
  paFail: number
  paGrade: number
  effects: PlannedEffect[]
}

/** Quienes intervienen en una anotación. */
export const namesIn = ({ actor, target, cast }: RollData) => [actor, target ?? '', ...(cast ?? [])]

/** Daño ya aplicado a alguien. */
export interface Hit {
  key: string
  name: string
  pa: number
  wounds: number
}

export interface Roll {
  id: number
  turn: number
  die: number | null
  data: RollData
  justification: string
  consequence: string
  voided: boolean
}

export type Destiny = 'none' | 'point' | 'feat'

/** Los modificadores no pueden sumar más de +7, o +10 si intervienen trasfondos. */
export function cappedBonus(modifiers: { value: number }[], usesBackground: boolean) {
  const sum = modifiers.reduce((total, m) => total + m.value, 0)
  return Math.min(sum, usesBackground ? 10 : 7)
}

export const rollTotal = (roll: Pick<Roll, 'die' | 'data'>) =>
  (roll.die ?? 0) + roll.data.base + roll.data.bonus - roll.data.wounds

/**
 * Grados de éxito: cada nivel de dificultad superior que se alcanza.
 * Grados de fracaso: cada nivel inferior que ni siquiera se alcanza.
 */
export function degrees(total: number, difficulty: number) {
  const levels = DIFFICULTIES.map(([, value]) => value)
  return total >= difficulty
    ? levels.filter((v) => v > difficulty && total >= v).length
    : levels.filter((v) => v < difficulty && total < v).length
}

export const damageOf = (roll: Roll) =>
  attackDamage({
    total: rollTotal(roll),
    defense: roll.data.difficulty!,
    damage: roll.data.damage ?? 0,
    extra: roll.data.extra ?? 0,
    noCounter: Boolean(roll.data.noCounter),
  })

export function outcome(roll: Roll): { success: boolean | null; text: string } {
  const { actor, target, skill, difficulty, feat } = roll.data
  const against = target ? ` contra ${target}` : ''
  if (roll.data.kind === 'note') return { success: null, text: `${actor}: no hizo falta tirar.` }
  if (roll.data.kind === 'rest') return { success: null, text: `Descanso de ${actor}.` }
  if (roll.die === null) return { success: true, text: `${actor} usa la proeza «${feat}»${against}.` }
  const total = rollTotal(roll)
  if (difficulty === undefined) return { success: null, text: `${actor}: ${total}` }
  const success = total >= difficulty
  if (roll.data.kind === 'attack') {
    const { margin, percent } = damageOf(roll)
    const how = roll.data.weapon ? ` con ${roll.data.weapon}` : ''
    const result = success
      ? `acierta${margin ? ` por ${margin}` : ''}`
      : `falla por ${-margin}${percent ? `: Contra del ${percent} %` : ''}`
    return { success, text: `${actor} ataca a ${target}${how} y ${result}.` }
  }
  const n = degrees(total, difficulty)
  const extra = n ? ` con ${n} ${n === 1 ? 'grado' : 'grados'} de ${success ? 'éxito' : 'fracaso'}` : ''
  return { success, text: `${actor} ${success ? 'supera' : 'no supera'} la tirada de ${skill}${against}${extra}.` }
}

export const getRolls = (adventureId: number) =>
  run(
    supabase!
      .from('rolls')
      .select('id, turn, die, data, justification, consequence, voided')
      .eq('adventure_id', adventureId)
      .order('id', { ascending: false }),
  ) as Promise<Roll[]>

export const makeRoll = (input: {
  adventureId: number
  turn: number
  data: RollData
  justification: string
  destiny?: Destiny
  characterId?: string | null
  replaces?: number
}) =>
  run(
    supabase!.rpc('make_roll', {
      p_adventure_id: input.adventureId,
      p_turn: input.turn,
      p_data: input.data,
      p_justification: input.justification,
      p_destiny: input.destiny ?? 'none',
      p_character_id: input.characterId ?? null,
      p_replaces: input.replaces ?? null,
    }),
  )

/** Tira y descuenta lo que consume. Lo descontado se deshace si la tirada se anula. */
export async function rollWithCosts(input: Parameters<typeof makeRoll>[0]) {
  const id = (await makeRoll(input)) as number
  const { costs } = input.data
  if (costs?.length)
    await addEntries(input.adventureId, costs.map((c) => ({ ...c, turn: input.turn, roll_id: id })))
  return id
}

/** Anotación sin dado; con "results", además aplica lo recuperado. */
export const addRecord = (adventureId: number, turn: number, data: RollData, justification: string, results?: Hit[]) =>
  run(
    supabase!.rpc('add_record', {
      p_adventure_id: adventureId,
      p_turn: turn,
      p_data: data,
      p_justification: justification,
      p_results: results ?? null,
    }),
  )

export const voidRoll = (id: number) => run(supabase!.rpc('void_roll', { p_id: id }))

export const explainRoll = (id: number, texts: { justification: string; consequence: string }) =>
  run(supabase!.from('rolls').update(texts).eq('id', id))

export const applyAttack = (id: number, results: Hit[]) =>
  run(supabase!.rpc('apply_attack', { p_id: id, p_results: results }))
