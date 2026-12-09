import { supabase } from './supabase'
import {
  getAdvantages, getArcana, getAttributes, getBackgrounds, getLifeStages,
  getSkillLevels, getSpecializations, getTalents,
} from './catalog'
import type { ParsedSheet, SheetCatalog } from './sheet/parseSheet'

export interface CharacterSheet {
  data: ParsedSheet
  source: string
  characters: { id: string; name: string; avatar_url: string | null; user_id: string }
}

export async function getSheet(characterId: string): Promise<CharacterSheet | null> {
  const { data, error } = await supabase!
    .from('character_sheets')
    .select('data, source, characters(id, name, avatar_url, user_id)')
    .eq('character_id', characterId)
    .maybeSingle()
  if (error) throw error
  return data as unknown as CharacterSheet | null
}

export async function getUsers(): Promise<{ id: string; username: string }[]> {
  const { data, error } = await supabase!.from('profiles').select('id, username').order('username')
  if (error) throw error
  return data
}

export async function saveSheet(input: {
  userId: string
  name: string
  avatarUrl: string
  data: ParsedSheet
  source: string
}): Promise<string> {
  const { data, error } = await supabase!.rpc('save_character_sheet', {
    p_user_id: input.userId,
    p_name: input.name,
    p_avatar_url: input.avatarUrl,
    p_data: input.data,
    p_source: input.source,
  })
  if (error) throw error
  return data as string
}

/** Reúne del catálogo lo que hace falta para leer y mostrar fichas. */
export async function getSheetCatalog(): Promise<SheetCatalog> {
  const [attributes, skillLevels, arcana, talents, specializations, advantages, backgrounds, stages] =
    await Promise.all([
      getAttributes(), getSkillLevels(), getArcana(), getTalents(),
      getSpecializations(), getAdvantages(), getBackgrounds(), getLifeStages(),
    ])
  return {
    attributes: attributes.map((a) => a.name),
    skills: attributes.flatMap((a) =>
      [...a.skills]
        .sort((x, y) => x.sort_order - y.sort_order)
        .map((s) => ({ name: s.name, attribute: a.name, sheetName: s.sheet_name ?? undefined })),
    ),
    skillLevels,
    arcana,
    talents: talents.map((t) => t.name),
    specializations: specializations.map((s) => s.name),
    advantages: advantages.map((a) => a.name),
    backgroundTypes: backgrounds.map((b) => b.name),
    stages: Object.fromEntries(
      stages.map((s) => [s.name, { stamina: s.stamina, threshold: s.wound_threshold, wounds: s.wounds }]),
    ),
  }
}
