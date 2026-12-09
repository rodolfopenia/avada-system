// Bonos y penalizadores que se quedan puestos de un turno a otro.
import { run } from './manage'
import type { Roll } from './rolls'
import { supabase } from './supabase'

/** Un bono o penalizador y a qué tiradas afecta. */
export interface Modifier {
  label: string
  value: number
  /** "all", "attack", "defense", "initiative" o el nombre de una habilidad. */
  applies: string
}

export interface Effect extends Modifier {
  id: number
  turn: number
  /** "pc:…" o "npc:…". */
  target_key: string
  starts: number
  /** Último turno en el que cuenta; vacío: hasta que se quite. */
  ends: number | null
  roll_id: number | null
}

export const APPLIES: Record<string, string> = {
  all: 'Todas las tiradas',
  attack: 'Ataque',
  defense: 'Defensa',
  initiative: 'Iniciativa',
}

export const appliesName = (applies: string) => APPLIES[applies] ?? applies

export const affects = (modifier: Modifier, what: string) =>
  modifier.applies === 'all' || modifier.applies === what || (modifier.applies === 'initiative' && what === 'Iniciativa')

export const signed = (value: number) => (value > 0 ? `+${value}` : `−${Math.abs(value)}`)

/** Los que cuentan para alguien en un turno. Los de tiradas anuladas, no. */
export function activeEffects(effects: Effect[], rolls: Roll[], key: string, turn: number) {
  const voided = new Set(rolls.filter((r) => r.voided).map((r) => r.id))
  return effects.filter(
    (e) =>
      e.target_key === key && e.starts <= turn && (e.ends === null || e.ends >= turn) && !voided.has(e.roll_id ?? -1),
  )
}

export const getEffects = (adventureId: number) =>
  run(
    supabase!
      .from('effects')
      .select('id, turn, target_key, label, value, applies, starts, ends, roll_id')
      .eq('adventure_id', adventureId)
      .order('id'),
  ) as Promise<Effect[]>

export const addEffects = (adventureId: number, effects: (Omit<Effect, 'id' | 'roll_id'> & { roll_id?: number })[]) =>
  run(supabase!.from('effects').insert(effects.map((e) => ({ adventure_id: adventureId, ...e }))))

/** Si se anotó en este turno se borra; si venía de antes, deja de contar desde ahora. */
export const removeEffect = (effect: Effect, turn: number) =>
  run(
    effect.turn === turn
      ? supabase!.from('effects').delete().eq('id', effect.id)
      : supabase!.from('effects').update({ ends: turn - 1 }).eq('id', effect.id),
  )
