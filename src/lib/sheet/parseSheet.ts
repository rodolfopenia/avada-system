// Lee una ficha escrita con el modelo estándar del foro (HTML o BBCode pegado tal cual).
// Principio: nada se adivina en silencio. Lo que no coincide exactamente con el catálogo
// queda marcado para que una persona lo revise.

export interface SheetCatalog {
  attributes: string[]
  skills: { name: string; attribute: string; sheetName?: string }[]
  skillLevels: { name: string; bonus: number }[]
  arcana: { id: string; name: string; type: ArcanaType }[]
  talents: string[]
  specializations: string[]
  advantages: string[]
  backgroundTypes: string[]
  stages: Record<string, { stamina: number; threshold: number; wounds: number }>
}

export type ArcanaType = 'spell' | 'potion' | 'ritual' | 'item'

export interface Match {
  written: string
  id: string | null
  /** Nombre parecido del catálogo, cuando no hay coincidencia exacta. */
  suggestion: string | null
}

export interface ParsedSheet {
  fields: Record<string, string>
  attributes: Record<string, number>
  skills: Record<string, number>
  /** `description` solo se guarda para lo que no está en el catálogo (premios, regalos). */
  arcana: (Match & { type: ArcanaType; description?: string })[]
  talents: Match[]
  backgrounds: { type: string; level: number; category: string; description: string }[]
  advantages: Record<string, number>
  specializations: Record<string, number>
  languages: { name: string; level: string }[]
  feats: string[]
  titles: string[]
  /** Cosas que no cuadran y conviene revisar. */
  issues: string[]
}

export const normalize = (text: string) =>
  text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9|]+/g, ' ').trim()

/** Convierte HTML/BBCode en líneas de texto. Cada [spoiler=TÍTULO] queda como línea propia. */
export function toLines(raw: string): string[] {
  return raw
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>|<\/?(div|p|li|tr|label)\b[^>]*>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/\[spoiler=\s*"?([^\]"]*)"?\]/gi, '\n§$1\n')
    // Lo tachado suele significar "ya no" (una facción abandonada): se conserva la señal.
    .replace(/\[(strike|s)\]([\s\S]*?)\[\/\1\]/gi, '$2 (tachado)')
    .replace(/\[\/?(spoiler|color|size|font|center|justify|img|url|strike|hr|b|i|u|s)\b[^\]]*\]/gi, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
}

const BULLET = /^[▋●•→✦*\-–]+\s*/

/** Distancia de edición, para proponer correcciones de errores de tipeo. */
function distance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    row = next
  }
  return row[b.length]
}

function matcher(entries: { id: string; name: string }[]) {
  // "Ritual de comunicación | Loquitur" se puede escribir completo, o solo una de las dos partes.
  const keys = entries.flatMap((e) => {
    const full = normalize(e.name)
    const parts = full.split('|').map((p) => p.trim())
    return [...new Set([full.replace(/\|/g, '').replace(/\s+/g, ' '), ...parts])].map((key) => ({ key, ...e }))
  })
  return (written: string): Match => {
    const key = normalize(written).replace(/\|/g, '').replace(/\s+/g, ' ')
    const exact = keys.find((k) => k.key === key)
    if (exact) return { written, id: exact.id, suggestion: null }
    const near = keys
      .map((k) => ({ name: k.name, d: distance(key, k.key) }))
      .sort((a, b) => a.d - b.d)[0]
    const close = near && near.d <= Math.max(1, Math.floor(key.length / 6))
    return { written, id: null, suggestion: close ? near.name : null }
  }
}

const FIELDS = [
  'Nombre y Apellido', 'Avatar/PB', 'Multicuenta', 'Lugar de Nacimiento', 'Lugar de Residencia',
  'Clase Social', 'Fecha de Nacimiento', 'Edad', 'Etapa', 'Orientación Sexual', 'Tipo de Sangre',
  'Raza', 'Casa', 'Curso', 'Facción', 'Equipo de Quidditch', 'Descripción Física',
  'Descripción Psicológica', 'Punto Fuerte', 'Punto Débil', 'Gustos/Aficiones', 'Fobias/manías',
  'Historia', 'Familia', 'Mascota', 'Atributos', 'Habilidades', 'Combate', 'Puntos de Pociones',
  'Puntos de Rituales', 'Puntos de Destino', 'Pérdida de Puntos de Destino', 'Puntos de Destino Actuales',
]

const ARCANA_SECTIONS: [RegExp, ArcanaType][] = [
  [/^hechizos/, 'spell'],
  [/^pociones/, 'potion'],
  [/^rituales/, 'ritual'],
  [/^objetos/, 'item'],
]

const OTHER_SECTION = /^(idiomas|trasfondos|ventajas|especializaciones|talentos|proezas|raza|titulos academicos)/
const SECTION_TITLE = /^(hechizos|pociones|rituales|objetos|idiomas|trasfondos|ventajas|especializaciones|talentos|proezas|raza|titulos academicos)/

const ROMAN: Record<string, number> = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6 }

export function parseSheet(raw: string, catalog: SheetCatalog): ParsedSheet {
  const lines = toLines(raw)
  const sheet: ParsedSheet = {
    fields: {}, attributes: {}, skills: {}, arcana: [], talents: [], backgrounds: [],
    advantages: {}, specializations: {}, languages: [], feats: [], titles: [], issues: [],
  }

  const fieldNames = new Map(FIELDS.map((f) => [normalize(f), f]))
  const arcanaMatchers = Object.fromEntries(
    (['spell', 'potion', 'ritual', 'item'] as const).map((type) => [
      type,
      matcher(catalog.arcana.filter((a) => a.type === type)),
    ]),
  )
  const matchTalent = matcher(catalog.talents.map((name) => ({ id: name, name })))

  let field = ''
  let section = '' // magia, idiomas, talentos...
  let arcanaType: ArcanaType | null = null

  for (const line of lines) {
    const isSpoiler = line.startsWith('§')
    const clean = line.replace(/^§/, '').replace(BULLET, '')
    const title = normalize(clean)

    // Los desplegables dentro de la Historia ("Carta", etc.) forman parte del texto.
    if (isSpoiler && !section && field === 'Historia' && !SECTION_TITLE.test(title)) {
      sheet.fields[field] += `\n\n${clean}`
      continue
    }

    // Encabezados de sección
    if (isSpoiler || /^(datos|desc|caract|otros|magia)$/.test(title)) {
      field = ''
      const arcanaSection = ARCANA_SECTIONS.find(([pattern]) => pattern.test(title))
      if (arcanaSection) {
        arcanaType = arcanaSection[1]
        section = 'arcana'
      } else if (OTHER_SECTION.test(title)) {
        section = title.split(' ')[0]
      } else if (title === 'otros' && !isSpoiler) {
        // La pestaña "Otros" cierra la magia. En cambio, el desplegable "OTROS" dentro de
        // Objetos sigue siendo de objetos (regalos, premios) y no se debe perder.
        section = ''
      }
      continue
    }

    // Campos "Etiqueta: valor"
    const labelled = clean.match(/^([^:]{2,40}):\s*(.*)$/)
    const known = labelled && fieldNames.get(normalize(labelled[1]))
    if (labelled && known && !section) {
      field = known
      sheet.fields[field] = labelled[2]
    }

    // Atributos y habilidades se reconocen por su nombre
    if (labelled && !section) {
      const attribute = catalog.attributes.find((a) => normalize(a) === normalize(labelled[1]))
      const number = labelled[2].match(/^\+?(\d+)/)
      if (attribute && number) sheet.attributes[attribute] = Number(number[1])

      const skillName = normalize(labelled[1])
      const skill = catalog.skills.find((s) => [s.name, s.sheetName ?? ''].some((n) => normalize(n) === skillName))
      const level = catalog.skillLevels.findIndex((l) => normalize(labelled[2]).startsWith(normalize(l.name)))
      if (skill && level >= 0) sheet.skills[skill.name] = level
    }

    if (!section) {
      if (!known && field) sheet.fields[field] += `\n${line}`
      continue
    }

    if (section === 'arcana' && /^[▋●•✦*]/.test(line.replace(/^§/, ''))) {
      const written = clean.split(':')[0].replace(/\.$/, '').trim()
      if (!written) continue
      const found = arcanaMatchers[arcanaType!](written)
      const description = found.id ? undefined : clean.slice(clean.indexOf(':') + 1).trim()
      sheet.arcana.push({ type: arcanaType!, ...found, description })
    } else if (section === 'talentos' && /^[●•]/.test(line)) {
      sheet.talents.push(matchTalent(clean.split(/[:(]/)[0].trim()))
    } else if (section === 'idiomas') {
      const language = clean.match(/^([\p{L} ]+?)\s*\((Nativo|Alto|Medio|Bajo)\)/iu)
      if (language) sheet.languages.push({ name: language[1], level: language[2] })
    } else if (section === 'trasfondos') {
      const background = clean.match(/^(\p{L}+)\s+(VI|V|IV|I{1,3})\s*:\s*(.*?):?$/iu)
      const type = background && catalog.backgroundTypes.find((t) => normalize(t) === normalize(background[1]))
      if (background && type)
        sheet.backgrounds.push({ type, level: ROMAN[background[2].toLowerCase()], category: background[3], description: '' })
      else if (!/^-+/.test(line) && sheet.backgrounds.length) sheet.backgrounds.at(-1)!.description += `${clean}\n`
    } else if (section === 'proezas' && /^[●•]/.test(line)) {
      sheet.feats.push(clean.split(':')[0].trim())
    } else if (section === 'titulos') {
      sheet.titles.push(clean)
    } else if (section === 'ventajas') {
      for (const name of catalog.advantages) {
        const found = title.match(new RegExp(`^${normalize(name)} (iv|i{1,3})\\b`))
        if (found) sheet.advantages[name] = ROMAN[found[1]]
      }
    } else if (section === 'especializaciones') {
      for (const name of catalog.specializations) {
        const found = title.match(new RegExp(`^${normalize(name)} ([123])\\b`))
        if (found) sheet.specializations[name] = Math.max(sheet.specializations[name] ?? 0, Number(found[1]))
      }
    }
  }

  checkSheet(sheet, lines, catalog)
  return sheet
}

/** Recalcula los valores de combate y los compara con lo que el jugador escribió. */
function checkSheet(sheet: ParsedSheet, lines: string[], catalog: SheetCatalog) {
  for (const name of catalog.attributes)
    if (sheet.attributes[name] === undefined) sheet.issues.push(`No se encontró el atributo ${name}`)
  const missing = catalog.skills.filter((s) => sheet.skills[s.name] === undefined && !normalize(s.name).startsWith('arte'))
  if (missing.length) sheet.issues.push(`Habilidades no encontradas: ${missing.map((s) => s.name).join(', ')}`)

  const stage = catalog.stages[sheet.fields['Etapa']?.split('\n')[0].trim()]
  if (!stage) {
    sheet.issues.push('Etapa no reconocida: no se puede comprobar el combate')
    return
  }
  const expected = combatValues(sheet, catalog.skillLevels, stage)
  for (const [name, value] of Object.entries(expected)) {
    const line = lines.find((l) => l.startsWith(`→ ${name}:`))
    const written = line?.match(/=\s*(\d+)\s*$/)
    if (written && Number(written[1]) !== value)
      sheet.issues.push(`${name}: la ficha dice ${written[1]} y el cálculo da ${value}`)
  }
  // La Lucha usa la Defensa: se comprueba que sea la misma que la calculada.
  for (const line of lines.filter((l) => l.startsWith('→ Lucha'))) {
    const defense = line.match(/Defensa \((\d+)\)/)
    if (defense && Number(defense[1]) !== expected.Defensa)
      sheet.issues.push(`${line.split(':')[0].slice(2)}: usa Defensa ${defense[1]}, pero es ${expected.Defensa}`)
  }
}

/** Valores de combate calculados a partir de atributos, habilidades y etapa. */
export function combatValues(
  sheet: Pick<ParsedSheet, 'attributes' | 'skills'>,
  skillLevels: { bonus: number }[],
  stage: { stamina: number; threshold: number; wounds: number },
) {
  const attribute = (name: string) => sheet.attributes[name] ?? 0
  const skill = (name: string) => skillLevels[sheet.skills[name] ?? 0]?.bonus ?? 0
  return {
    Iniciativa: attribute('Percepción') + skill('Iniciativa'),
    'Ataque Físico': attribute('Vigor') + skill('Pelea'),
    'Ataque Mágico': attribute('Poder') + skill('Duelo'),
    Defensa: 5 + attribute('Destreza') + skill('Esquivar'),
    PVs: stage.stamina + attribute('Vigor') + attribute('Voluntad'),
    'Umbral de Heridas': stage.threshold + attribute('Vigor'),
    Heridas: stage.wounds + attribute('Voluntad'),
  }
}
