import { supabase } from './supabase'

export interface Adventure {
  id: number
  kind: 'mission' | 'event'
  title: string
  starts_on: string
  status: 'active' | 'finished'
}

export interface Character {
  id: string
  name: string
  avatar_url: string | null
  current_beans: number
  total_beans: number
  adventures: Adventure[]
}

type Row = Omit<Character, 'adventures'> & { adventure_participants: { adventures: Adventure }[] }

export async function getMyCharacters(userId: string): Promise<Character[]> {
  const { data, error } = await supabase!
    .from('characters')
    .select(
      'id, name, avatar_url, current_beans, total_beans, adventure_participants(adventures(id, kind, title, starts_on, status))',
    )
    .eq('user_id', userId)
    .order('name')
  if (error) throw error
  return (data as unknown as Row[]).map(({ adventure_participants, ...character }) => ({
    ...character,
    adventures: adventure_participants
      .map((p) => p.adventures)
      .sort((a, b) => b.starts_on.localeCompare(a.starts_on)),
  }))
}
