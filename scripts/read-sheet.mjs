// Prueba el lector de fichas con un archivo guardado en tu computadora.
// Uso: npm run sheet:read -- "C:\ruta\a\la\ficha.html"
// No sube nada a ningún sitio: solo muestra lo que entendió.
import { readFile } from 'node:fs/promises'
import { parseSheet } from '../src/lib/sheet/parseSheet.ts'

const file = process.argv[2]
if (!file) throw new Error('Indica el archivo de la ficha.')

const json = async (name) => JSON.parse(await readFile(new URL(`../data/${name}`, import.meta.url), 'utf8'))
const system = await json('sistema.json')
const arcana = await json('arcanos.json')
const TYPES = { Hechizos: 'spell', Pociones: 'potion', Rituales: 'ritual', Objetos: 'item' }

const sheet = parseSheet(await readFile(file, 'utf8'), {
  attributes: system.atributos,
  skills: system.habilidades.map((s) => ({ name: s.nombre, attribute: s.atributo, sheetName: s.enFicha })),
  skillLevels: system.nivelesHabilidad.map((l) => ({ name: l.nombre, bonus: l.bonus })),
  arcana: arcana.map((a) => ({ id: a.id, name: a.nombre, type: TYPES[a.fuente] })),
  talents: system.talentos.map((t) => t.nombre),
  specializations: system.especializaciones,
  advantages: system.ventajas.map((v) => v.nombre),
  backgroundTypes: system.trasfondos.tipos,
  stages: Object.fromEntries(
    Object.entries(system.etapas).map(([k, v]) => [k, { stamina: v.pa, threshold: v.umbral, wounds: v.heridas }]),
  ),
})

const unmatched = (list) => list.filter((m) => !m.id)
const describe = (m) => `   ${m.written}${m.suggestion ? `  → ¿quiso decir "${m.suggestion}"?` : '  (no está en el catálogo)'}`

console.log(`Nombre: ${sheet.fields['Nombre y Apellido']}`)
console.log(`Campos de texto: ${Object.keys(sheet.fields).length}`)
console.log(`Atributos: ${Object.keys(sheet.attributes).length} de ${system.atributos.length}`)
console.log(`Habilidades: ${Object.keys(sheet.skills).length}`)
for (const type of Object.values(TYPES)) {
  const list = sheet.arcana.filter((a) => a.type === type)
  console.log(`Arcanos (${type}): ${list.length - unmatched(list).length} reconocidos de ${list.length}`)
  unmatched(list).forEach((m) => console.log(describe(m)))
}
console.log(`Talentos: ${sheet.talents.length - unmatched(sheet.talents).length} reconocidos de ${sheet.talents.length}`)
unmatched(sheet.talents).forEach((m) => console.log(describe(m)))
console.log(`Trasfondos: ${sheet.backgrounds.length}`)
console.log('Ventajas:', sheet.advantages, '| Especializaciones:', sheet.specializations)
console.log('Idiomas:', sheet.languages.map((l) => `${l.name} (${l.level})`).join(', '))
console.log(sheet.issues.length ? `Para revisar:\n- ${sheet.issues.join('\n- ')}` : 'Sin observaciones.')
