import { supabase } from './supabase'

export interface MissionForm {
  title: string
  isTrial: boolean
  imageUrl: string
  /** Fecha onrol, en formato AAAA-MM-DD. */
  date: string
  genre: string
  location: string
  requirements: string
  slots: string
  other: string
  plot: string
}

export interface Mission {
  id: number
  title: string
  starts_on: string
  status: 'active' | 'finished'
  is_trial: boolean
  image_url: string | null
  details: Pick<MissionForm, 'genre' | 'location' | 'requirements' | 'slots' | 'other' | 'plot'>
}

const COLUMNS = 'id, title, starts_on, status, is_trial, image_url, details'

export async function getMasteredMissions(userId: string): Promise<Mission[]> {
  const { data, error } = await supabase!
    .from('adventures')
    .select(COLUMNS)
    .eq('master_id', userId)
    .eq('kind', 'mission')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data as Mission[]
}

export async function createMission(form: MissionForm): Promise<Mission> {
  const { title, isTrial, imageUrl, date, ...details } = form
  const { data, error } = await supabase!
    .from('adventures')
    .insert({
      kind: 'mission',
      title: title.trim(),
      starts_on: date,
      is_trial: isTrial,
      image_url: imageUrl.trim() || null,
      details,
    })
    .select(COLUMNS)
    .single()
  if (error) throw error
  return data as Mission
}

const rolDate = (date: string) =>
  new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(date),
  )

// Un "<" suelto en un texto rompería el diseño del mensaje en el foro.
const safe = (text: string) => text.trim().replaceAll('<', '&lt;').replaceAll('>', '&gt;') || '—'

const BOX =
  'width: 450px; border-radius: 10px 10px 10px 10px; font-family: verdana; font-size: 12px; line-height: 20px; text-align: justify; padding-left: 10px; padding-right: 10px; padding-bottom: 10px; padding-top: 10px; color: #797969; background: #121111;'

const heading = (text: string) => `<span class="scaja-title">{${text}»</span>`
const field = (label: string, value: string) => `<span class="scaja-form">{${label}»</span> ${value}`

/** Código para publicar la misión en el foro, con el modelo oficial. */
export function missionCode(mission: Mission): string {
  const d = mission.details
  const logo = mission.image_url
    ? `<img src="${mission.image_url.replaceAll('"', '%22')}" style="max-width: 450px; border-radius: 10px;" /></br>\n`
    : ''

  return `<center><div><div style="width: 580px; background-image: url('https://2img.net/i.imgur.com/Kbj4Atj.jpg'); border: 0px none; border-radius: 0px 0px 10px 10px;"><div style="width: 540px; background-image: url('https://2img.net/i.imgur.com/pe6iaP5.png'); border: 0px none; border-radius: 0px 0px 0px 0px;"></br>
${logo}${heading(safe(mission.title))}
<div style="${BOX}">${field('Género', safe(d.genre))}
${field('Ubicación', safe(d.location))}
${field('Fecha', rolDate(mission.starts_on))}
${field('Requisitos', safe(d.requirements))}
${field('Plazas', safe(d.slots))}
${field('Otros', safe(d.other))}

</div></br>
${heading('Argumento')}
<div style="${BOX}">${safe(d.plot)}
</div></br>
${heading('Datos')}
<div style="${BOX}">${field('Participantes', '—')}
${field('Inscripciones', 'Abiertas')}
${field('Enlaces', '—')}
</div></br>
</div></div></div></center>`
}
