import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'
import { combatValues, type ParsedSheet, type SheetCatalog } from './sheet/parseSheet'

export interface Participant {
  character_id: string
  role: 'player' | 'judge'
  retired: boolean
  snapshot: { name: string; avatar_url: string | null; sheet: ParsedSheet } | null
}

export interface ResourceEntry {
  id: number
  character_id: string
  turn: number
  resource: string
  amount: number
  note: string
  /** La creó una tirada: se quita anulando la tirada. */
  roll_id?: number | null
}

export interface Scenario {
  id: number
  name: string
  time_of_day: string
  description: string
  /** Bonos y penalizadores que impone el lugar. */
  modifiers?: { label: string; value: number; applies: string }[]
}

export interface NpcBackground {
  type: string
  group: string
  /** Nivel general: veces que se puede usar por misión. */
  uses: number
  /** Categorías específicas: cada nivel es un bono a la tirada. */
  specifics?: { name: string; bonus: number }[]
}

export interface NpcData {
  /** Del formulario anterior; ahora es "physical". */
  description?: string
  physical?: string
  psychological?: string
  history?: string
  tags?: string[]
  /** Etapa de vida: fija el Aguante, el Umbral y las Heridas base. */
  stage?: string
  attributes?: Record<string, number>
  /** El bono de cada habilidad. */
  skills?: Record<string, number>
  /** Valores finales, calculados o corregidos: los que usan las tiradas. */
  combat?: Record<string, number>
  overrides?: Record<string, number>
  arcana?: string[]
  /** Descripción de los poderes propios (fuera del catálogo), por nombre. */
  arcanaNotes?: Record<string, string>
  /** Texto libre en los PNJ antiguos. */
  backgrounds?: NpcBackground[] | string
  advantages?: Record<string, number>
  specializations?: Record<string, number>
  talents?: string[]
  feats?: string[]
  other?: string
}

export interface Npc {
  id: number
  name: string
  image_url: string | null
  appeared: boolean
  data: NpcData
}

/** Recursos que todo personaje tiene. Lo demás (trasfondos, ventajas) se anota por su nombre. */
export const CORE_RESOURCES = {
  stamina: 'Aguante',
  wounds: 'Heridas',
  potion_points: 'Puntos de pociones',
  ritual_points: 'Puntos de rituales',
  destiny_points: 'Puntos de destino',
} as const

export type CoreResource = keyof typeof CORE_RESOURCES

export const resourceName = (key: string) => CORE_RESOURCES[key as CoreResource] ?? key

/** Con cuánto empieza el personaje, calculado desde su ficha. */
export function startingResources(sheet: ParsedSheet, catalog: SheetCatalog): Record<CoreResource, number | null> {
  const stage = catalog.stages[sheet.fields['Etapa']?.trim()]
  const combat = stage && combatValues(sheet, catalog.skillLevels, stage)
  const points = (skill: string) =>
    (sheet.attributes['Poder'] ?? 0) + (catalog.skillLevels[sheet.skills[skill] ?? 0]?.bonus ?? 0)
  const destiny = (sheet.fields['Puntos de Destino Actuales'] ?? sheet.fields['Puntos de Destino'])?.match(/\d+/)
  return {
    stamina: combat?.PVs ?? null,
    wounds: combat?.Heridas ?? null,
    potion_points: points('Pociones'),
    ritual_points: points('Rituales'),
    destiny_points: destiny ? Number(destiny[0]) : null,
  }
}

/** Falla con una excepción si Supabase devuelve un error. */
export async function run<T>(query: PromiseLike<{ data: T; error: unknown }>): Promise<T> {
  const { data, error } = await query
  if (error) throw error
  return data
}

const db = () => supabase!

export const getParticipants = (adventureId: number) =>
  run(db().from('adventure_participants').select('character_id, role, retired, snapshot').eq('adventure_id', adventureId)) as Promise<
    Participant[]
  >

export const getCandidates = (adventureId: number) =>
  run(db().rpc('participant_candidates', { p_adventure_id: adventureId })) as Promise<
    { id: string; name: string; avatar_url: string | null }[]
  >

/** Agrega al personaje; si ya estaba, vuelve a copiar su ficha. */
export const addParticipant = (adventureId: number, characterId: string) =>
  run(db().rpc('add_participant', { p_adventure_id: adventureId, p_character_id: characterId }))

export const setRole = (adventureId: number, characterId: string, role: Participant['role']) =>
  run(db().from('adventure_participants').update({ role }).eq('adventure_id', adventureId).eq('character_id', characterId))

export const removeParticipant = (adventureId: number, characterId: string) =>
  run(db().from('adventure_participants').delete().eq('adventure_id', adventureId).eq('character_id', characterId))

export const getEntries = (adventureId: number) =>
  run(
    db()
      .from('resource_entries')
      .select('id, character_id, turn, resource, amount, note, roll_id')
      .eq('adventure_id', adventureId)
      .order('turn')
      .order('id'),
  ) as Promise<ResourceEntry[]>

/** Una declaración puede cambiar varias cosas a la vez: se guardan todas o ninguna. */
export const addEntries = (adventureId: number, entries: Omit<ResourceEntry, 'id'>[]) =>
  run(db().from('resource_entries').insert(entries.map((entry) => ({ adventure_id: adventureId, ...entry }))))

export const deleteEntry = (id: number) => run(db().from('resource_entries').delete().eq('id', id))

export const setRetired = (adventureId: number, characterId: string, retired: boolean) =>
  run(db().from('adventure_participants').update({ retired }).eq('adventure_id', adventureId).eq('character_id', characterId))

export interface Turn {
  number: number
  starts_at: string
  ends_at: string
  /** Vacío mientras el turno está abierto. */
  closed_at?: string | null
}

export interface TurnRow {
  turn: number
  character_id: string
  status: 'fast' | 'normal' | 'late' | 'absent' | 'excused' | null
  group_no: number | null
  scenario_id: number | null
}

/** Grageas por el posteo: rápido (primeras 24 horas), normal o lento (últimas 12). */
export const BEANS = { fast: 25, normal: 20, late: 15, absent: 0, excused: 0 } as const

export const beansFor = (row: Pick<TurnRow, 'status'> | undefined) => (row?.status ? BEANS[row.status] : 0)

export const getTurns = (adventureId: number) =>
  run(db().from('turns').select('number, starts_at, ends_at, closed_at').eq('adventure_id', adventureId).order('number')) as Promise<
    Turn[]
  >

export const getTurnRows = (adventureId: number) =>
  run(
    db()
      .from('turn_participants')
      .select('turn, character_id, status, group_no, scenario_id')
      .eq('adventure_id', adventureId),
  ) as Promise<TurnRow[]>

export const createTurn = (adventureId: number, turn: Turn) =>
  run(db().from('turns').insert({ adventure_id: adventureId, ...turn }))

export const updateTurn = (adventureId: number, { number, ...dates }: Turn) =>
  run(db().from('turns').update(dates).eq('adventure_id', adventureId).eq('number', number))

export const closeTurn = (adventureId: number, number: number, closed: boolean) =>
  run(
    db()
      .from('turns')
      .update({ closed_at: closed ? new Date().toISOString() : null })
      .eq('adventure_id', adventureId)
      .eq('number', number),
  )

export const deleteTurn = (adventureId: number, number: number) =>
  run(db().from('turns').delete().eq('adventure_id', adventureId).eq('number', number))

/** Guarda solo las columnas enviadas; todas las filas deben traer las mismas. */
export const saveTurnRows = (
  adventureId: number,
  rows: (Partial<TurnRow> & Pick<TurnRow, 'turn' | 'character_id'>)[],
) =>
  run(
    db()
      .from('turn_participants')
      .upsert(
        rows.map((row) => ({ adventure_id: adventureId, ...row })),
        { onConflict: 'adventure_id,turn,character_id' },
      ),
  )

export const getScenarios = (adventureId: number) =>
  run(
    db().from('scenarios').select('id, name, time_of_day, description, modifiers').eq('adventure_id', adventureId).order('id'),
  ) as Promise<Scenario[]>

export const getNpcs = (adventureId: number) =>
  run(
    db().from('npcs').select('id, name, image_url, appeared, data').eq('adventure_id', adventureId).order('name'),
  ) as Promise<Npc[]>

/** Crea o actualiza un escenario o un PNJ, según tenga id o no. */
export function save(table: 'scenarios' | 'npcs', adventureId: number, { id, ...row }: Partial<Scenario | Npc>) {
  return run(
    id
      ? db().from(table).update(row).eq('id', id)
      : db().from(table).insert({ adventure_id: adventureId, ...row }),
  )
}

export const remove = (table: 'scenarios' | 'npcs', id: number) => run(db().from(table).delete().eq('id', id))

/** Datos de la base con recarga y aviso de error, para pantallas que se editan. */
export function useData<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T>()
  const [failed, setFailed] = useState(false)

  const reload = useCallback(
    () => load().then(setData, () => setFailed(true)),
    // Se carga al montar; las pantallas usan una `key` distinta para otra consulta.
    [],
  )

  useEffect(() => {
    reload()
  }, [reload])

  /** Ejecuta un cambio y vuelve a leer. Si falla, avisa. */
  const change = async (action: () => Promise<unknown>) => {
    setFailed(false)
    try {
      await action()
      await reload()
      return true
    } catch {
      setFailed(true)
      return false
    }
  }

  return { data, failed, change }
}
