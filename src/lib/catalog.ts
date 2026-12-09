// Consultas al catálogo. Cada una se pide una sola vez por sesión (ahorra transferencia).
import { supabase } from './supabase'

export type ArcanaType = 'spell' | 'potion' | 'ritual' | 'item'
export type Tier = 'domestic' | 'basic' | 'intermediate' | 'advanced' | 'legendary'

export interface Arcana {
  id: string
  type: ArcanaType
  tier: Tier
  name: string
  categories: string[]
  requirements: string[]
  is_invented: boolean
  author_name: string | null
}

export interface Attribute {
  name: string
  skills: { name: string; sheet_name: string | null; sort_order: number; feat_description: string | null }[]
}

export interface LevelledEntry {
  name: string
  description: string
  levels: { level: number; description: string; name?: string }[]
}

export interface Talent {
  group_name: string
  name: string
  price: number
  legendary_points: number
  requirements: string[]
  description: string
}

export interface LifeStage {
  name: string
  stamina: number
  wound_threshold: number
  wounds: number
}

export interface RulePage {
  title: string
  content: string
  source_url: string
}

const cache = new Map<string, Promise<unknown>>()

export function clearCatalogCache() {
  cache.clear()
}

function cached<T>(key: string, query: () => PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  let result = cache.get(key)
  if (!result) {
    result = Promise.resolve(query()).then(({ data, error }) => {
      if (error) {
        cache.delete(key)
        throw error
      }
      return data
    })
    cache.set(key, result)
  }
  return result as Promise<T>
}

const db = () => supabase!

export const getArcana = () =>
  cached<Arcana[]>('arcana', () =>
    db()
      .from('arcana')
      .select('id, type, tier, name, categories, requirements, is_invented, author_name')
      .order('name'),
  )

export const getArcanaDescription = (id: string) =>
  cached<{ description: string }>(`arcana:${id}`, () =>
    db().from('arcana').select('description').eq('id', id).single(),
  )

export const getAttributes = () =>
  cached<Attribute[]>('attributes', () =>
    db().from('attributes').select('name, skills(name, sheet_name, sort_order, feat_description)').order('sort_order'),
  )

export const getSkillLevels = () =>
  cached<{ name: string; bonus: number }[]>('skill-levels', () =>
    db().from('skill_levels').select('name, bonus').order('level'),
  )

export const getBackgrounds = () =>
  cached<LevelledEntry[]>('backgrounds', () =>
    db().from('background_types').select('name, description, levels:background_levels(level, description)').order('name'),
  )

export const getBackgroundCategories = () =>
  cached<{ kind: 'knowledge' | 'social'; group_name: string; name: string }[]>('categories', () =>
    db().from('background_categories').select('kind, group_name, name').order('id'),
  )

export const getAdvantages = () =>
  cached<LevelledEntry[]>('advantages', () =>
    db().from('advantages').select('name, description, levels:advantage_levels(level, name, description)').order('name'),
  )

export const getSpecializations = () =>
  cached<{ name: string; levels: { level: number; description: string }[] }[]>('specializations', () =>
    db().from('specializations').select('name, levels:specialization_levels(level, description)').order('name'),
  )

export const getTalents = () =>
  cached<Talent[]>('talents', () =>
    db()
      .from('talents')
      .select('group_name, name, price, legendary_points, requirements, description')
      .order('sort_order'),
  )

export const getLevelCosts = () =>
  cached<{ category: string; level: number; total_cost: number }[]>('costs', () =>
    db().from('level_costs').select('category, level, total_cost').order('level'),
  )

export const getLifeStages = () =>
  cached<LifeStage[]>('stages', () =>
    db().from('life_stages').select('name, stamina, wound_threshold, wounds').order('sort_order'),
  )

export const getRulePage = (slug: string) =>
  cached<RulePage>(`page:${slug}`, () =>
    db().from('rule_pages').select('title, content, source_url').eq('slug', slug).single(),
  )
