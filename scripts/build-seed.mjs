// Convierte data/*.json y las páginas del foro en SQL para cargar el catálogo.
// Uso: npm run data:build  →  data/seed/*.sql (ejecutarlos en el SQL Editor, en orden)
// Se puede repetir cuando cambien las reglas: actualiza lo existente sin duplicar.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { FORUM_PAGES, forumDir } from './forum-pages.mjs'

const dataDir = new URL('../data/', import.meta.url)
const json = async (file) => JSON.parse(await readFile(new URL(file, dataDir), 'utf8'))

const system = await json('sistema.json')
const arcana = await json('arcanos.json')
const calculator = await json('arcanos-calculadora.json')

const warnings = []

// --- Lectura del foro -------------------------------------------------------

const ENTITIES = { nbsp: ' ', amp: '&', quot: '"', lt: '<', gt: '>' }
const decode = (text) =>
  text
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&(nbsp|amp|quot|lt|gt);/g, (_, name) => ENTITIES[name])

const toText = (html) =>
  decode(
    html
      .replace(/<(script|style)[\s\S]*?<\/\1>/g, '')
      .replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/g, '\n')
      .replace(/<[^>]*>/g, ''),
  )
    .replace(/[ \t ]+/g, ' ')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !/^(Última edición por|Continúa leyendo)/.test(line))
    .join('\n')

/** Texto de cada mensaje de una página, sin firmas ni perfiles. */
async function readPosts(name) {
  const html = await readFile(new URL(`${name}.html`, forumDir), 'utf8')
  const posts = html
    .split(/<div class="content clearfix"[^>]*>/)
    .slice(1)
    .map((chunk) => toText(chunk.split(/<[^<>]*class="(?:signature_div|postprofile)"/)[0]))
    // El foro intercala publicidad entre los mensajes.
    .filter((text) => text && !/^(html body|window\.)/.test(text))
  if (!posts.length) throw new Error(`No se pudo leer la página del foro: ${name}`)
  return posts
}

const posts = {}
for (const name of Object.keys(FORUM_PAGES)) posts[name] = await readPosts(name)
const lines = (name) => posts[name].join('\n').split('\n')

const normalize = (text) =>
  text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim()

const ROMAN = { I: 1, II: 2, III: 3, IV: 4, V: 5 }
const BULLET = '[●•]\\s*'
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Introducción y niveles (I, II...) de un trasfondo o ventaja. */
function readSection(name, allNames) {
  const all = lines('backgrounds')
  const isHeader = (line, title) => normalize(line).startsWith(`${normalize(title)}:`)
  const start = all.findIndex((line) => isHeader(line, name))
  if (start < 0) {
    warnings.push(`Sin sección en el foro: ${name}`)
    return { description: '', levels: new Map() }
  }
  let end = all.findIndex(
    (line, i) => i > start && (line.startsWith('{') || allNames.some((other) => isHeader(line, other))),
  )
  if (end < 0) end = all.length

  const levelLine = new RegExp(`^${BULLET}${escapeRegex(name)}\\s+(0|O|I{1,3}|IV|V):\\s*(.*)$`, 'i')
  const levels = new Map()
  const description = []
  for (const line of all.slice(start, end)) {
    const match = line.match(levelLine)
    if (!match) description.push(line)
    else if (ROMAN[match[1].toUpperCase()]) levels.set(ROMAN[match[1].toUpperCase()], match[2])
  }
  return { description: description.join('\n'), levels }
}

// --- Generación de SQL -------------------------------------------------------

const literal = (value) => {
  if (value === null || value === undefined) return 'null'
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (Array.isArray(value)) return `array[${value.map(literal).join(', ')}]::text[]`
  if (typeof value === 'object') return `${literal(JSON.stringify(value))}::jsonb`
  return `'${String(value).replaceAll("'", "''")}'`
}

/** Columnas cuyo valor es SQL (subconsultas) se envuelven con raw(). */
const raw = (sql) => ({ __raw: sql })
const value = (v) => (v && v.__raw ? v.__raw : literal(v))
const idOf = (table, name) => raw(`(select id from public.${table} where name = ${literal(name)})`)

function upsert(table, rows, keys) {
  if (!rows.length) return ''
  const columns = Object.keys(rows[0])
  const updates = columns.filter((c) => !keys.includes(c)).map((c) => `${c} = excluded.${c}`)
  const action = updates.length ? `do update set ${updates.join(', ')}` : 'do nothing'
  const values = rows.map((row) => `  (${columns.map((c) => value(row[c])).join(', ')})`)
  return `insert into public.${table} (${columns.join(', ')}) values\n${values.join(',\n')}\non conflict (${keys.join(', ')}) ${action};\n`
}

// Atributos, habilidades y proezas
const featLines = lines('special').filter((line) => line.startsWith('→'))
const featOf = (skill) => {
  const names = [skill.nombre, skill.enFicha, skill.enProezas].filter(Boolean).map(normalize)
  const found = featLines.find((line) => {
    const title = normalize(line.slice(1).split(':')[0].replace(/\(.*\)/, ''))
    return names.includes(title)
  })
  if (!found) warnings.push(`Sin Proeza en el foro: ${skill.nombre}`)
  return found ? found.slice(found.indexOf(':') + 1).replace(/^[.\s]+/, '') : null
}

const attributes = system.atributos.map((name, i) => ({ name, sort_order: i }))
const skills = system.habilidades.map((skill, i) => ({
  attribute_id: idOf('attributes', skill.atributo),
  name: skill.nombre,
  sheet_name: skill.enFicha ?? null,
  allows_multiple: Boolean(skill.multiple),
  feat_description: featOf(skill),
  sort_order: i,
}))
const skillLevels = system.nivelesHabilidad.map((l, level) => ({ level, name: l.nombre, bonus: l.bonus }))

// Arcanos
const TYPES = { Hechizos: 'spell', Pociones: 'potion', Rituales: 'ritual', Objetos: 'item' }
const CALC_TYPES = { Hechizos: 'hechizo', Pociones: 'pocion', Rituales: 'ritual', Objetos: 'objeto' }
const TIERS = [
  { prefix: 'Dom', tier: 'domestic', calc: 'dom' },
  { prefix: 'Bás', tier: 'basic', calc: 'bas' },
  { prefix: 'Int', tier: 'intermediate', calc: 'int' },
  { prefix: 'Ava', tier: 'advanced', calc: 'ava' },
  { prefix: 'Leg', tier: 'legendary', calc: null },
]

const arcanaTiers = TIERS.map(({ tier, calc }, i) => ({
  tier,
  price: calc ? system.arcanos.niveles[calc].price : null,
  required_level: calc ? system.arcanos.niveles[calc].gate : null,
  sort_order: i,
}))

const arcanaRows = arcana.map((item) => {
  const tier = TIERS.find((t) => item.nivel.startsWith(t.prefix))
  if (!tier || !TYPES[item.fuente]) throw new Error(`Arcano sin tipo o nivel conocido: ${item.id}`)
  const inCalculator = calculator[CALC_TYPES[item.fuente]]?.[tier.calc]?.find((c) => c.nombre === item.calc)
  return {
    id: item.id,
    type: TYPES[item.fuente],
    tier: tier.tier,
    name: item.nombre,
    categories: item.categorias,
    requirements: inCalculator?.requisitos ?? (item.requisito ? [item.requisito] : []),
    description: item.texto,
    is_invented: item.origen === 'Inventado',
    author_name: item.autor?.nombre ?? null,
    author_url: item.autor?.url ?? null,
  }
})

// Especializaciones
const specializationRows = system.especializaciones.map((name) => ({ name }))
const specializationLevels = system.especializaciones.flatMap((name) =>
  [1, 2, 3].map((level) => {
    const pattern = new RegExp(`^${BULLET}${escapeRegex(normalize(name))} ${level}:`)
    const found = lines('special').find((line) => pattern.test(normalize(line)))
    if (!found) warnings.push(`Sin descripción: ${name} ${level}`)
    return {
      specialization_id: idOf('specializations', name),
      level,
      description: found ? found.slice(found.indexOf(':') + 1).trim() : '',
    }
  }),
)

// Trasfondos y ventajas
const sectionNames = [...system.trasfondos.tipos, ...system.ventajas.map((v) => v.nombre)]
const backgrounds = system.trasfondos.tipos.map((name) => ({ name, ...readSection(name, sectionNames) }))
const advantages = system.ventajas.map((v) => ({ ...v, name: v.nombre, ...readSection(v.nombre, sectionNames) }))

const backgroundLevels = backgrounds.flatMap((b) =>
  [...b.levels].map(([level, description]) => ({
    background_type_id: idOf('background_types', b.name),
    level,
    description,
  })),
)
const advantageLevels = advantages.flatMap((a) =>
  a.niveles.map((levelName, i) => {
    if (!a.levels.has(i + 1)) warnings.push(`Sin descripción: ${a.name} ${i + 1}`)
    return {
      advantage_id: idOf('advantages', a.name),
      level: i + 1,
      name: levelName,
      description: a.levels.get(i + 1) ?? '',
    }
  }),
)

const categories = [
  ['knowledge', system.trasfondos.categoriasConocimiento],
  ['social', system.trasfondos.categoriasSociales],
].flatMap(([kind, groups]) =>
  Object.entries(groups).flatMap(([group_name, names]) => names.map((name) => ({ kind, group_name, name }))),
)

// Talentos, veteranía y legendarios
const talentLines = lines('special')
  .map((line) => line.match(/^●\s*([\d.]+) grageas(?: y (\d+) Puntos Legendarios)?\s*---\s*([^:]+):\s*(.*)$/))
  .filter(Boolean)
  .map(([, price, points, name, description]) => ({
    name: normalize(name),
    price: Number(price.replace('.', '')),
    points: Number(points ?? 0),
    description,
  }))

const stripHtml = (html) => decode(html.replace(/<[^>]*>/g, ''))

const talents = [
  ...system.talentos.map((t) => {
    // "Lazo / Unión / Vínculo" son tres líneas en el foro.
    const found = t.nombre.split(' / ').map((name) => talentLines.find((l) => l.name === normalize(name)))
    if (found.some((l) => !l)) warnings.push(`Talento sin descripción en el foro: ${t.nombre}`)
    else if (found[0].price !== t.precio || found[0].points !== (t.pl ?? 0))
      warnings.push(
        `Precio distinto en ${t.nombre}: datos ${t.precio}/${t.pl ?? 0} PL, foro ${found[0].price}/${found[0].points} PL`,
      )
    return {
      group_name: t.grupo,
      name: t.nombre,
      price: t.precio,
      legendary_points: t.pl ?? 0,
      requirements: t.requisito ?? [],
      allows_multiple: Boolean(t.multiple),
      description: found.filter(Boolean).map((l) => l.description).join('\n'),
    }
  }),
  ...[
    ['Veteranía', system.veterania],
    ['Legendarios', system.legendarias],
  ].flatMap(([group_name, list]) =>
    list.map((t) => ({
      group_name,
      name: t.nombre,
      price: t.precio,
      legendary_points: t.pl ?? 0,
      requirements: t.requisito ? [t.requisito] : [],
      allows_multiple: false,
      description: [stripHtml(t.descripcionHtml), t.limite].filter(Boolean).join('\n'),
    })),
  ),
].map((t, sort_order) => ({ ...t, sort_order }))

// Costes, etapas, listas sueltas y páginas
const COST_NAMES = {
  atributo: 'attribute',
  habilidad: 'skill',
  arte: 'art',
  trasfondoGeneral: 'general_background',
  trasfondoEspecifico: 'specific_background',
  ventaja: 'advantage',
}
const levelCosts = Object.entries(COST_NAMES).flatMap(([key, category]) =>
  system.costes[key].map((total_cost, level) => ({ category, level, total_cost })),
)

const lifeStages = Object.entries(system.etapas).map(([name, s], sort_order) => ({
  name,
  stamina: s.pa,
  wound_threshold: s.umbral,
  wounds: s.heridas,
  attribute_limits: s.limites,
  sort_order,
}))

const ruleValues = Object.entries({
  arts: system.artes,
  crafts: system.artesanias,
  races: system.razas,
  weapons: system.armas,
  academics: system.academico,
  languages: system.idiomas,
  jobs: system.empleos,
  bonds: system.vinculos,
  specialization_price_step: 150,
}).map(([key, v]) => ({ key, value: raw(`${literal(JSON.stringify(v))}::jsonb`) }))

const rulePages = [
  ['rolls', 'Base del sistema y tiradas', posts.rolls],
  ['combat', 'Sistema de combate', posts.combat],
  // De la magia solo las explicaciones (las listas de arcanos ya van en su tabla) y las armas.
  [
    'magic',
    'La magia',
    posts.magic
      .slice(1) // el primer mensaje es el índice
      .map((p) => (p.startsWith('{Armas') ? p : p.split(/[●•]/)[0].trim()))
      .filter((p) => p.length > 200),
  ],
].map(([slug, title, content]) => ({ slug, title, content: content.join('\n\n'), source_url: FORUM_PAGES[slug] }))

// --- Escritura ---------------------------------------------------------------

const catalog = [
  upsert('attributes', attributes, ['name']),
  upsert('skills', skills, ['name']),
  upsert('skill_levels', skillLevels, ['level']),
  upsert('arcana_tiers', arcanaTiers, ['tier']),
  upsert('specializations', specializationRows, ['name']),
  upsert('specialization_levels', specializationLevels, ['specialization_id', 'level']),
  upsert('background_types', backgrounds.map(({ name, description }) => ({ name, description })), ['name']),
  upsert('background_levels', backgroundLevels, ['background_type_id', 'level']),
  upsert('background_categories', categories, ['kind', 'group_name', 'name']),
  upsert('advantages', advantages.map(({ name, description }) => ({ name, description })), ['name']),
  upsert('advantage_levels', advantageLevels, ['advantage_id', 'level']),
  upsert('talents', talents, ['name']),
  upsert('level_costs', levelCosts, ['category', 'level']),
  upsert('life_stages', lifeStages, ['name']),
  upsert('rule_values', ruleValues, ['key']),
  upsert('rule_pages', rulePages, ['slug']),
]

const seedDir = new URL('seed/', dataDir)
await mkdir(seedDir, { recursive: true })
const wrap = (parts) => `begin;\n\n${parts.join('\n')}\ncommit;\n`
await writeFile(new URL('1_catalog.sql', seedDir), wrap(catalog))
await writeFile(new URL('2_arcana.sql', seedDir), wrap([upsert('arcana', arcanaRows, ['id'])]))

console.log({
  atributos: attributes.length,
  habilidades: skills.length,
  arcanos: arcanaRows.length,
  talentos: talents.length,
  'niveles de trasfondo': backgroundLevels.length,
  'niveles de ventaja': advantageLevels.length,
  'niveles de especialización': specializationLevels.length,
})
console.log(warnings.length ? `Avisos:\n- ${warnings.join('\n- ')}` : 'Sin avisos.')
