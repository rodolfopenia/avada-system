// Cálculos de la ficha de un PNJ. Todo sale de atributos, habilidades y etapa.
import type { LifeStage } from './catalog'
import type { NpcBackground, NpcData, Turn } from './manage'
import type { Roll } from './rolls'

/** Los valores que se guardan y que usan las tiradas. */
export const COMBAT = [
  'Iniciativa', 'Ataque Físico', 'Ataque Mágico', 'Defensa', 'Aguante', 'Umbral de Heridas', 'Heridas',
] as const

export type CombatName = (typeof COMBAT)[number]

/**
 * "Acceso rápido": valores calculados, con lo que el master haya corregido a mano.
 * En un PNJ las habilidades se guardan ya como su bono.
 */
export function quickAccess(data: NpcData, stage: LifeStage | undefined) {
  const a = (name: string) => data.attributes?.[name] ?? 0
  const s = (name: string) => data.skills?.[name] ?? 0
  const calculated: Record<CombatName, number> = {
    Iniciativa: a('Percepción') + s('Iniciativa'),
    'Ataque Físico': a('Vigor') + s('Pelea'),
    'Ataque Mágico': a('Poder') + s('Duelo'),
    Defensa: 5 + a('Destreza') + s('Esquivar'),
    Aguante: (stage?.stamina ?? 0) + a('Vigor') + a('Voluntad'),
    'Umbral de Heridas': (stage?.wound_threshold ?? 0) + a('Vigor'),
    Heridas: (stage?.wounds ?? 0) + a('Voluntad'),
  }
  const combat: Record<CombatName, number> = { ...calculated, ...data.overrides }
  const fight = (attack: number) => Math.round((attack + combat.Defensa - 5 + combat.Iniciativa) / 3)
  return {
    calculated,
    combat,
    physicalFight: fight(combat['Ataque Físico']),
    magicFight: fight(combat['Ataque Mágico']),
    potionPoints: a('Poder') + s('Pociones'),
    ritualPoints: a('Poder') + s('Rituales'),
  }
}

export interface Damage {
  lost: number
  wounds: number
  /** Del turno abierto: todavía es un borrador. */
  pendingLost: number
  pendingWounds: number
}

/** Lo que lleva perdido un PNJ según los ataques aplicados. */
export function damageTaken(npcId: number, rolls: Roll[], turns: Turn[]): Damage {
  const closed = new Set(turns.filter((t) => t.closed_at).map((t) => t.number))
  const damage = { lost: 0, wounds: 0, pendingLost: 0, pendingWounds: 0 }
  for (const roll of rolls) {
    if (roll.voided) continue
    for (const hit of roll.data.applied ?? []) {
      if (hit.key !== `npc:${npcId}`) continue
      if (closed.has(roll.turn)) {
        damage.lost += hit.pa
        damage.wounds += hit.wounds
      } else {
        damage.pendingLost += hit.pa
        damage.pendingWounds += hit.wounds
      }
    }
  }
  return damage
}

/** Antes se guardaba una fila por específica: se juntan en su categoría general. */
function mergeBackgrounds(list: (NpcBackground & { specific?: string; bonus?: number })[]): NpcBackground[] {
  const merged = new Map<string, NpcBackground>()
  for (const { specific, bonus, ...entry } of list) {
    const key = `${entry.type}|${entry.group}`
    const found = merged.get(key)
    const specifics = [...(found?.specifics ?? []), ...(entry.specifics ?? [])]
    if (specific) specifics.push({ name: specific, bonus: bonus ?? 1 })
    merged.set(key, { ...entry, uses: Math.max(entry.uses, found?.uses ?? 0), specifics })
  }
  return [...merged.values()]
}

/** Adapta los PNJ guardados con el formulario anterior. */
export function upgradeNpc(data: NpcData): NpcData {
  const { description, backgrounds, ...rest } = data
  const oldText = typeof backgrounds === 'string' ? backgrounds.trim() : ''
  return {
    ...rest,
    physical: rest.physical ?? description ?? '',
    backgrounds: Array.isArray(backgrounds) ? mergeBackgrounds(backgrounds) : [],
    other: [rest.other, oldText && `Trasfondos: ${oldText}`].filter(Boolean).join('\n'),
    // Lo que antes se escribió a mano se respeta como corrección.
    overrides: rest.overrides ?? (rest.stage ? {} : (rest.combat ?? {})),
    stage: rest.stage ?? 'Adulto',
  }
}
