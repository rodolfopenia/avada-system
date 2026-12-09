// Lo que comparten las tiradas: quién participa, sus valores y los bonos.
import { activeEffects, affects, type Effect, type Modifier } from '../../lib/effects'
import { startingResources, type Npc, type Participant, type ResourceEntry, type Scenario } from '../../lib/manage'
import { cappedBonus, type Roll } from '../../lib/rolls'
import { combatValues, type SheetCatalog } from '../../lib/sheet/parseSheet'

export const nameOf = (p: Participant) => p.snapshot?.name ?? 'Sin nombre'

export type AttackType = 'Mágico' | 'Físico'

/** Un personaje jugador o un PNJ, identificado como "pc:…" o "npc:…". */
export function makeCombatants({
  participants, npcs, catalog, entries, history, effects, turn, scenario,
}: {
  participants: Participant[]
  npcs: Npc[]
  catalog: SheetCatalog
  /** Gastos hasta el turno que se está viendo, incluido. */
  entries: ResourceEntry[]
  /** Tiradas hasta el turno que se está viendo, incluido. */
  history: Roll[]
  effects: Effect[]
  turn: number
  scenario?: Scenario
}) {
  const options = [
    ...participants.map((p) => ({ key: `pc:${p.character_id}`, name: nameOf(p), participant: p, npc: undefined })),
    ...npcs.map((n) => ({ key: `npc:${n.id}`, name: n.name, participant: undefined, npc: n })),
  ]
  const find = (key: string) => options.find((o) => o.key === key)

  /** Atributo + habilidad. En un PNJ los números se usan tal como se escribieron. */
  const value = (key: string, skill: string) => {
    const who = find(key)
    const attribute = catalog.skills.find((s) => s.name === skill)?.attribute ?? ''
    if (who?.npc) return (who.npc.data.attributes?.[attribute] ?? 0) + (who.npc.data.skills?.[skill] ?? 0)
    const sheet = who?.participant?.snapshot?.sheet
    if (!sheet) return 0
    return (sheet.attributes[attribute] ?? 0) + (catalog.skillLevels[sheet.skills[skill] ?? 0]?.bonus ?? 0)
  }

  // En un PNJ manda el valor de combate que se haya escrito.
  const written = (key: string, name: string) => find(key)?.npc?.data.combat?.[name]
  const initiative = (key: string) => written(key, 'Iniciativa') ?? value(key, 'Iniciativa')
  const attack = (key: string, type: AttackType) =>
    written(key, `Ataque ${type}`) ?? value(key, type === 'Mágico' ? 'Duelo' : 'Pelea')
  const defense = (key: string) => written(key, 'Defensa') ?? 5 + value(key, 'Esquivar')

  /** Máximos de Aguante, Umbral y Heridas. Vacío si no se conocen. */
  const limits = (key: string) => {
    const sheet = find(key)?.participant?.snapshot?.sheet
    const stage = sheet && catalog.stages[sheet.fields['Etapa']?.trim()]
    const values = stage ? combatValues(sheet, catalog.skillLevels, stage) : null
    return {
      stamina: values?.PVs ?? written(key, 'Aguante') ?? null,
      threshold: values?.['Umbral de Heridas'] ?? written(key, 'Umbral de Heridas') ?? null,
      wounds: (sheet ? startingResources(sheet, catalog).wounds : written(key, 'Heridas')) ?? null,
    }
  }

  /** Aguante perdido y heridas sufridas hasta ahora. */
  const state = (key: string) => {
    const who = find(key)
    if (who?.participant) {
      const total = (resource: string) =>
        entries
          .filter((e) => e.character_id === who.participant.character_id && e.resource === resource)
          // Curar nunca deja por encima del máximo.
          .reduce((sum, e) => Math.max(0, sum + e.amount), 0)
      return { lost: total('stamina'), wounds: total('wounds') }
    }
    const hits = history.filter((r) => !r.voided).flatMap((r) => r.data.applied ?? []).filter((a) => a.key === key)
    return { lost: hits.reduce((s, h) => s + h.pa, 0), wounds: hits.reduce((s, h) => s + h.wounds, 0) }
  }

  /** Efectos puestos sobre alguien en este turno. */
  const effectsOn = (key: string) => activeEffects(effects, history, key, turn)

  /** Lo que el escenario y los efectos suman o restan a una tirada. */
  const circumstances = (key: string, what: string): Modifier[] =>
    [
      ...(scenario?.modifiers ?? []).map((m) => ({ ...m, label: `Escenario: ${m.label}` })),
      ...effectsOn(key),
    ].filter((m) => affects(m, what))

  return { options, find, value, initiative, attack, defense, limits, state, effectsOn, circumstances }
}

export type Combatants = ReturnType<typeof makeCombatants>

/** Con "scene" (para elegir quién actúa) solo salen los personajes de esa escena. */
export function CombatantOptions({ combatants, scene }: { combatants: Combatants; scene?: string[] }) {
  return (
    <>
      {(['Participantes', 'PNJ'] as const).map((group) => (
        <optgroup key={group} label={group}>
          {combatants.options
            .filter((o) => (group === 'PNJ' ? o.npc : o.participant && (!scene || scene.includes(o.participant.character_id))))
            .map((o) => (
              <option key={o.key} value={o.key}>
                {o.name}
              </option>
            ))}
        </optgroup>
      ))}
    </>
  )
}

/** Bonos marcados → su valor. */
export type Marked = Record<string, string>

export const modifiersFrom = (marked: Marked) => {
  const list = Object.entries(marked).map(([label, value]) => ({ label, value: Number(value) || 0 }))
  return { list, bonus: cappedBonus(list, list.some((m) => m.label.startsWith('Trasfondo'))) }
}

export function Modifiers({
  participant, marked, onChange,
}: {
  participant?: Participant
  marked: Marked
  onChange: (marked: Marked) => void
}) {
  const sheet = participant?.snapshot?.sheet
  const sources = [
    ...(sheet?.backgrounds.map((b) => `Trasfondo: ${b.category} (${b.type} ${b.level})`) ?? []),
    ...Object.entries(sheet?.advantages ?? {}).map(([n, level]) => `Ventaja: ${n} ${level}`),
    ...(sheet?.talents.map((t) => `Talento: ${t.written}`) ?? []),
    'Escenario',
    'Otro',
  ]
  const { list, bonus } = modifiersFrom(marked)
  return (
    <details className="entry">
      <summary>Bonos y penalizadores{list.length > 0 && ` (${bonus >= 0 ? '+' : ''}${bonus})`}</summary>
      <div className="entry-body">
        {[...new Set(sources)].map((label) => (
          <div key={label} className="modifier">
            <label className="choice">
              <input
                type="checkbox"
                checked={label in marked}
                onChange={(e) => {
                  const next = { ...marked }
                  if (e.target.checked) next[label] = '1'
                  else delete next[label]
                  onChange(next)
                }}
              />
              {label}
            </label>
            {label in marked && (
              <input
                type="number"
                aria-label={`Valor de ${label}`}
                min={-20}
                max={20}
                value={marked[label]}
                onChange={(e) => onChange({ ...marked, [label]: e.target.value })}
              />
            )}
          </div>
        ))}
        <p className="subtitle">Los bonos suman como máximo +7, o +10 si intervienen trasfondos.</p>
      </div>
    </details>
  )
}
