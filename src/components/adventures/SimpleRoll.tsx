// Tirada simple: una dificultad, una habilidad y, por cada personaje, lo que
// suma o resta. Antes de tirar se decide qué pasa si se supera o se falla.
import { useEffect, useState, type FormEvent } from 'react'
import { readArcana } from '../../lib/arcanaText'
import { getArcanaDescription, type Arcana, type Attribute } from '../../lib/catalog'
import { appliesName, signed, type Modifier } from '../../lib/effects'
import type { ResourceEntry } from '../../lib/manage'
import { cappedBonus, rollWithCosts, type Cost, type Destiny, type Plan, type PlannedEffect, type RollData } from '../../lib/rolls'
import { DIFFICULTIES } from '../../lib/rules'
import { normalize, type SheetCatalog } from '../../lib/sheet/parseSheet'
import ArcanaChoice from './ArcanaChoice'
import { CombatantOptions, type Combatants } from './combatants'
import { COST, POOL } from './Declarations'
import { ModifierFields } from './Effects'
import type { Change } from './Turns'

/** Habilidad con la que normalmente se resiste cada una. El master puede cambiarla. */
const RESISTS: Record<string, string> = { Seducir: 'Frialdad', Subterfugio: 'Empatía' }

interface Props {
  adventureId: number
  turn: number
  scene: string[]
  combatants: Combatants
  catalog: SheetCatalog
  attributes: Attribute[]
  arcana: Arcana[]
  entries: ResourceEntry[]
  destinyLeft: Record<string, number | null>
  change: Change
}

/** Lo que el master elige para un personaje. */
interface Setup {
  arcana: string
  arcanaBonus: number
  cost: number
  background: string
  backgroundBonus: number
  advantage: string
  advantageBonus: number
  other: string
  otherBonus: number
  destiny: Destiny
  feat: string
  /** Bonos del escenario o de efectos que se desmarcaron. */
  off: string[]
}

const BLANK: Setup = {
  arcana: '', arcanaBonus: 0, cost: 1, background: '', backgroundBonus: 0, advantage: '', advantageBonus: 0,
  other: '', otherBonus: 0, destiny: 'none', feat: '', off: [],
}

/** Arcanos, trasfondos y ventajas que puede usar alguien. */
function resourcesOf(key: string, combatants: Combatants, catalog: Arcana[]) {
  const who = combatants.find(key)
  const sheet = who?.participant?.snapshot?.sheet
  const npc = who?.npc?.data
  const arcana = sheet
    ? sheet.arcana.map((a) => ({ name: a.written, id: a.id, type: a.type }))
    : (npc?.arcana ?? []).map((name) => {
        const found = catalog.find((a) => a.name === name)
        return { name, id: found?.id, type: found?.type }
      })
  const backgrounds = sheet
    ? sheet.backgrounds.map((b) => ({ name: `${b.type} ${b.level}: ${b.category}`, bonus: /[>›]/.test(b.category) ? b.level : 0, uses: b.level }))
    : Array.isArray(npc?.backgrounds)
      ? npc.backgrounds.flatMap((b) => [
          { name: `${b.type}: ${b.group}`, bonus: 0, uses: b.uses },
          ...(b.specifics ?? []).map((s) => ({ name: `${b.type}: ${b.group} › ${s.name}`, bonus: s.bonus, uses: b.uses })),
        ])
      : []
  const advantages = Object.entries(sheet?.advantages ?? npc?.advantages ?? {}).map(([name, level]) => `${name} ${level}`)
  return { who, sheet, arcana, backgrounds, advantages }
}

export default function SimpleRoll(props: Props) {
  const { adventureId, turn, scene, combatants, catalog, change } = props
  const mine = scene.map((id) => `pc:${id}`)
  const [mode, setMode] = useState<'each' | 'group'>('each')
  // En una acción grupal tira una sola persona; en individual tira cada uno por su cuenta.
  const [actor, setActor] = useState(mine.length === 1 ? mine[0] : '')
  // Todos los personajes tiran, salvo quien se marque para no hacerlo; los PNJ solo si el master los añade.
  const [skip, setSkip] = useState<string[]>([])
  const [extra, setExtra] = useState<string[]>([])
  const [support, setSupport] = useState<Record<string, number>>({})
  const [skill, setSkill] = useState('')
  const [difficulty, setDifficulty] = useState<number | 'target'>(9)
  const [target, setTarget] = useState('')
  const [resist, setResist] = useState('')
  const [setups, setSetups] = useState<Record<string, Setup>>({})
  const [justification, setJustification] = useState('')
  const [plan, setPlan] = useState<Plan>({ success: '', fail: '', paFail: 0, paGrade: 0, effects: [] })

  const group = mode === 'group' && scene.length > 1
  const rolling = group ? (actor ? [actor] : []) : [...mine.filter((k) => !skip.includes(k)), ...extra]
  const passive = target && resist ? 5 + combatants.value(target, resist) : null
  const final = difficulty === 'target' ? passive : difficulty
  const setupOf = (key: string) => setups[key] ?? BLANK
  const set = (key: string, patch: Partial<Setup>) => setSetups({ ...setups, [key]: { ...setupOf(key), ...patch } })
  const supporters = group ? Object.keys(support).filter((k) => k !== actor) : []

  /** Bonos y gastos de la tirada de alguien. */
  function build(key: string) {
    const setup = setupOf(key)
    const { who, arcana, backgrounds } = resourcesOf(key, combatants, props.arcana)
    const modifiers: Pick<Modifier, 'label' | 'value'>[] = combatants
      .circumstances(key, skill)
      .filter((m) => !setup.off.includes(m.label))
      .map(({ label, value }) => ({ label, value }))
    const costs: Cost[] = []
    const pay = (resource: string, amount: number, note: string) =>
      who?.participant && costs.push({ character_id: who.participant.character_id, resource, amount, note })

    const used = arcana[Number(setup.arcana)]
    if (setup.arcana !== '' && used) {
      if (setup.arcanaBonus) modifiers.push({ label: used.name, value: setup.arcanaBonus })
      const pool = used.type && POOL[used.type]
      if (pool && setup.cost > 0) pay(pool, setup.cost, used.name)
    }
    const background = backgrounds.find((b) => b.name === setup.background)
    if (background) {
      if (setup.backgroundBonus) modifiers.push({ label: `Trasfondo: ${background.name}`, value: setup.backgroundBonus })
      pay(`Trasfondo: ${background.name}`, 1, 'Uso en una tirada')
    }
    if (setup.advantage && setup.advantageBonus)
      modifiers.push({ label: `Ventaja: ${setup.advantage}`, value: setup.advantageBonus })
    if (setup.otherBonus) modifiers.push({ label: setup.other.trim() || 'Otro', value: setup.otherBonus })
    if (group)
      for (const helper of supporters)
        modifiers.push({ label: `Apoyo de ${combatants.find(helper)!.name}`, value: support[helper] })

    return {
      modifiers,
      costs,
      bonus: cappedBonus(modifiers, Boolean(background)),
      base: skill ? combatants.value(key, skill) : 0,
      wounds: combatants.state(key).wounds,
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (final === null || !rolling.length) return
    const ok = await change(async () => {
      for (const key of rolling) {
        const setup = setupOf(key)
        const { who } = resourcesOf(key, combatants, props.arcana)
        const helpers = supporters.map((k) => ({ key: k, name: combatants.find(k)!.name }))
        const data: RollData = {
          kind: 'skill',
          actor: who!.name,
          actorKey: key,
          target: combatants.find(target)?.name,
          skill,
          ...build(key),
          difficulty: final,
          feat: setup.destiny === 'feat' ? setup.feat : undefined,
          destiny: setup.destiny !== 'none',
          supporters: helpers,
          cast: helpers.map((h) => h.name),
          plan,
        }
        await rollWithCosts({
          adventureId,
          turn,
          data,
          justification: justification.trim(),
          destiny: setup.destiny,
          characterId: who!.participant?.character_id,
        })
      }
    })
    if (ok) {
      setJustification('')
      setSetups({})
      setSupport({})
      setExtra([])
      setPlan({ success: '', fail: '', paFail: 0, paGrade: 0, effects: [] })
    }
  }

  const attributeOf = catalog.skills.find((s) => s.name === skill)?.attribute

  return (
    <form className="roll-form" onSubmit={submit}>
      {scene.length > 1 && (
        <div className="options" role="group" aria-label="Cómo tiran">
          <button type="button" aria-pressed={mode === 'each'} onClick={() => setMode('each')}>
            Individual
          </button>
          <button type="button" aria-pressed={mode === 'group'} onClick={() => setMode('group')}>
            Acción grupal
          </button>
        </div>
      )}

      <div className="options" role="group" aria-label="Dificultad">
        {DIFFICULTIES.map(([name, value]) => (
          <button key={name} type="button" aria-pressed={difficulty === value} onClick={() => setDifficulty(value)}>
            {name} {value}
          </button>
        ))}
        {target && (
          <button type="button" aria-pressed={difficulty === 'target'} onClick={() => setDifficulty('target')}>
            La del objetivo {passive}
          </button>
        )}
      </div>

      <div className="filters">
        <label>
          Habilidad
          <select
            required
            value={skill}
            onChange={(e) => {
              setSkill(e.target.value)
              setResist(RESISTS[e.target.value] ?? resist)
            }}
          >
            <option value="">Elige</option>
            {catalog.attributes.map((a) => (
              <optgroup key={a} label={a}>
                {catalog.skills
                  .filter((s) => s.attribute === a)
                  .map((s) => (
                    <option key={s.name}>{s.name}</option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label>
          Contra quién (opcional)
          <select
            value={target}
            onChange={(e) => {
              setTarget(e.target.value)
              setDifficulty(e.target.value ? 'target' : 9)
            }}
          >
            <option value="">Nadie</option>
            <CombatantOptions combatants={combatants} />
          </select>
        </label>
        {target && (
          <label>
            Se resiste con
            <select value={resist} required={difficulty === 'target'} onChange={(e) => setResist(e.target.value)}>
              <option value="">Elige</option>
              {catalog.skills.map((s) => (
                <option key={s.name}>{s.name}</option>
              ))}
            </select>
          </label>
        )}
      </div>

      {group ? (
        <label>
          Quién tira
          <select required value={actor} onChange={(e) => setActor(e.target.value)}>
            <option value="">Elige</option>
            <CombatantOptions combatants={combatants} scene={scene} />
          </select>
        </label>
      ) : (
        <fieldset className="stack">
          <legend>Quién tira</legend>
          {mine.map((key) => (
            <label key={key} className="choice">
              <input
                type="checkbox"
                checked={!skip.includes(key)}
                onChange={(e) => setSkip(e.target.checked ? skip.filter((k) => k !== key) : [...skip, key])}
              />
              {combatants.find(key)?.name}
              {skip.includes(key) && ' · no tira'}
            </label>
          ))}
          {extra.map((key) => (
            <div key={key} className="level-row">
              <span>{combatants.find(key)?.name} (PNJ)</span>
              <button type="button" className="secondary" onClick={() => setExtra(extra.filter((k) => k !== key))}>
                Que no tire
              </button>
            </div>
          ))}
          {combatants.options.some((o) => o.npc && !extra.includes(o.key)) && (
            <label>
              Añadir un PNJ que tira
              <select value="" onChange={(e) => e.target.value && setExtra([...extra, e.target.value])}>
                <option value="">Elige un PNJ</option>
                {combatants.options
                  .filter((o) => o.npc && !extra.includes(o.key))
                  .map((o) => (
                    <option key={o.key} value={o.key}>
                      {o.name}
                    </option>
                  ))}
              </select>
            </label>
          )}
        </fieldset>
      )}
      {group && (
        <fieldset className="stack">
          <legend>Quién apoya</legend>
          {mine
            .filter((key) => key !== actor)
            .map((key) => {
              const { who, sheet } = resourcesOf(key, combatants, props.arcana)
              const coordinated = sheet?.talents.some((t) => normalize(t.written).includes('accion coordinada'))
              const full = supporters.length >= 3 && !(key in support)
              return (
                <div key={key} className="level-row">
                  <label className="choice">
                    <input
                      type="checkbox"
                      checked={key in support}
                      disabled={full}
                      onChange={(e) => {
                        const next = { ...support }
                        if (e.target.checked) next[key] = 1
                        else delete next[key]
                        setSupport(next)
                      }}
                    />
                    {who?.name} apoya (+1)
                  </label>
                  {coordinated && key in support && (
                    <label className="choice">
                      <input
                        type="checkbox"
                        checked={support[key] === 2}
                        onChange={(e) => setSupport({ ...support, [key]: e.target.checked ? 2 : 1 })}
                      />
                      Superó su Acción Coordinada (+2)
                    </label>
                  )}
                </div>
              )
            })}
        </fieldset>
      )}

      {skill &&
        rolling.map((key) => {
          const setup = setupOf(key)
          const { who, sheet, arcana, backgrounds, advantages } = resourcesOf(key, combatants, props.arcana)
          const { base, bonus, wounds } = build(key)
          const used = setup.arcana === '' ? undefined : arcana[Number(setup.arcana)]
          const pool = used?.type && POOL[used.type]
          const background = backgrounds.find((b) => b.name === setup.background)
          const spent = props.entries
            .filter((en) => en.character_id === who?.participant?.character_id && en.resource === `Trasfondo: ${setup.background}`)
            .reduce((sum, en) => sum + en.amount, 0)
          const left = who?.participant ? props.destinyLeft[who.participant.character_id] : null
          const feats = sheet?.feats ?? []
          const featText = props.attributes.flatMap((a) => a.skills).find((s) => s.name === skill)?.feat_description
          const around = combatants.circumstances(key, skill)

          return (
            <section key={key} className="actor">
              <header>
                <h3>{who?.name}</h3>
                <p>
                  {attributeOf} + {skill}: <b>{base}</b>
                  {bonus !== 0 && <> · bonos <b>{signed(bonus)}</b></>}
                  {wounds > 0 && <> · heridas <b>−{wounds}</b></>} · total sin dado <b>{base + bonus - wounds}</b>
                </p>
              </header>

              {around.map((m) => (
                <label key={m.label} className="choice">
                  <input
                    type="checkbox"
                    checked={!setup.off.includes(m.label)}
                    onChange={(e) =>
                      set(key, { off: e.target.checked ? setup.off.filter((l) => l !== m.label) : [...setup.off, m.label] })
                    }
                  />
                  {m.label} ({signed(m.value)})
                </label>
              ))}

              <div className="filters">
                <ArcanaChoice
                  items={arcana}
                  catalog={props.arcana}
                  value={setup.arcana}
                  onPick={(index) => {
                    const picked = arcana[Number(index)]
                    const tier = props.arcana.find((x) => x.id === picked?.id)?.tier
                    set(key, { arcana: index, arcanaBonus: 0, cost: (tier && COST[tier]) ?? 1 })
                  }}
                />
                {used && <Bonus label="Bono por el arcano" value={setup.arcanaBonus} onChange={(v) => set(key, { arcanaBonus: v })} />}
                {pool && who?.participant && (
                  <label>
                    Puntos que gasta
                    <input type="number" min={0} max={20} value={setup.cost} onChange={(e) => set(key, { cost: Number(e.target.value) })} />
                  </label>
                )}
              </div>
              {used?.id && (
                <ArcanaInfo
                  id={used.id}
                  name={used.name}
                  skill={skill}
                  skills={catalog.skills.map((s) => s.name)}
                  onBonus={(value) => set(key, { arcanaBonus: value })}
                  onEffect={(m) =>
                    setPlan((p) => ({
                      ...p,
                      effects: [...p.effects, { ...m, label: used.name, when: 'success', target: 'self', turns: 1, next: true }],
                    }))
                  }
                />
              )}

              <div className="filters">
                {backgrounds.length > 0 && (
                  <label>
                    Trasfondo
                    <select
                      value={setup.background}
                      onChange={(e) =>
                        set(key, {
                          background: e.target.value,
                          backgroundBonus: backgrounds.find((b) => b.name === e.target.value)?.bonus ?? 0,
                        })
                      }
                    >
                      <option value="">Ninguno</option>
                      {backgrounds.map((b) => (
                        <option key={b.name}>{b.name}</option>
                      ))}
                    </select>
                  </label>
                )}
                {background && (
                  <Bonus label="Bono del trasfondo" value={setup.backgroundBonus} onChange={(v) => set(key, { backgroundBonus: v })} />
                )}
                {advantages.length > 0 && (
                  <label>
                    Ventaja
                    <select value={setup.advantage} onChange={(e) => set(key, { advantage: e.target.value })}>
                      <option value="">Ninguna</option>
                      {advantages.map((a) => (
                        <option key={a}>{a}</option>
                      ))}
                    </select>
                  </label>
                )}
                {setup.advantage && (
                  <Bonus label="Bono de la ventaja" value={setup.advantageBonus} onChange={(v) => set(key, { advantageBonus: v })} />
                )}
              </div>
              {background && who?.participant && (
                <p className={spent >= background.uses ? 'error' : 'subtitle'}>
                  Lleva {spent} de {background.uses} usos de este trasfondo en la misión.
                </p>
              )}

              <div className="filters">
                <Bonus label="Otro bono o penalizador" value={setup.otherBonus} onChange={(v) => set(key, { otherBonus: v })} />
                {setup.otherBonus !== 0 && (
                  <label>
                    ¿Por qué?
                    <input maxLength={100} value={setup.other} onChange={(e) => set(key, { other: e.target.value })} />
                  </label>
                )}
                {who?.participant && (
                  <label>
                    Destino {left !== null && `(le quedan ${left})`}
                    <select value={setup.destiny} onChange={(e) => set(key, { destiny: e.target.value as Destiny })}>
                      <option value="none">Lanzar el dado</option>
                      <option value="point" disabled={left !== null && left <= 0}>
                        Punto de Destino: cuenta como 10
                      </option>
                      {feats.length > 0 && (
                        <option value="feat" disabled={left !== null && left <= 0}>
                          Proeza (gasta un Punto de Destino)
                        </option>
                      )}
                    </select>
                  </label>
                )}
                {setup.destiny === 'feat' && (
                  <label>
                    Proeza
                    <select required value={setup.feat} onChange={(e) => set(key, { feat: e.target.value })}>
                      <option value="">Elige</option>
                      {feats.map((f) => (
                        <option key={f}>{f}</option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
              {setup.destiny === 'feat' && featText && <p className="subtitle">{featText}</p>}
            </section>
          )
        })}

      <label>
        Justificación: por qué se hace esta tirada
        <textarea required rows={2} maxLength={1000} value={justification} onChange={(e) => setJustification(e.target.value)} />
      </label>

      <PlanFields plan={plan} onChange={setPlan} combatants={combatants} catalog={catalog} />

      <button className="start" disabled={!rolling.length}>
        Lanzar
      </button>
    </form>
  )
}

function Bonus({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <label>
      {label}
      <input type="number" min={-20} max={20} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  )
}

/** La descripción del arcano, los números que menciona y lo que se suma solo a esta tirada. */
function ArcanaInfo({
  id, name, skill, skills, onBonus, onEffect,
}: {
  id: string
  name: string
  skill: string
  skills: string[]
  onBonus: (value: number) => void
  onEffect: (modifier: Omit<Modifier, 'label'>) => void
}) {
  const [text, setText] = useState('')
  useEffect(() => {
    let current = true
    getArcanaDescription(id).then(
      (a) => current && setText(a.description),
      () => current && setText(''),
    )
    return () => {
      current = false
    }
  }, [id])

  const { damage, modifiers } = text ? readArcana(text, skills) : { damage: [], modifiers: [] }
  const applies = (m: Pick<Modifier, 'applies'>) => m.applies === skill || m.applies === 'all'
  const sum = modifiers.filter(applies).reduce((total, m) => total + m.value, 0)
  // Al elegir el arcano (o la habilidad) su bono ya queda puesto; el master puede cambiarlo.
  useEffect(() => {
    onBonus(sum)
  }, [text, skill, sum])
  if (!text) return null

  return (
    <details className="entry">
      <summary>Qué hace {name}</summary>
      <div className="entry-body">
        <p className="prose">{text}</p>
        {damage.length > 0 && <p className="subtitle">Daño que menciona: {damage.join(' o ')} PA.</p>}
        {modifiers.map((m) => (
          <div key={m.applies + m.value} className="level-row">
            <span>
              {signed(m.value)} a {appliesName(m.applies)}
              {applies(m) && ' · ya se suma a esta tirada'}
            </span>
            <button type="button" className="secondary" onClick={() => onEffect(m)}>
              Guardar para los siguientes turnos
            </button>
          </div>
        ))}
      </div>
    </details>
  )
}

function PlanFields({
  plan, onChange, combatants, catalog,
}: {
  plan: Plan
  onChange: (plan: Plan) => void
  combatants: Combatants
  catalog: SheetCatalog
}) {
  const update = (i: number, patch: Partial<PlannedEffect>) =>
    onChange({ ...plan, effects: plan.effects.map((e, j) => (j === i ? { ...e, ...patch } : e)) })

  return (
    <details className="entry">
      <summary>Consecuencias (opcional)</summary>
      <div className="entry-body stack">
      <p className="subtitle">
        Qué pasa según salga la tirada. Puedes dejarlo vacío y decidirlo después de ver el resultado: los PA y los
        efectos se revisan antes de aplicarlos.
      </p>
      <div className="filters">
        <label>
          Si supera
          <textarea rows={2} maxLength={1000} value={plan.success} onChange={(e) => onChange({ ...plan, success: e.target.value })} />
        </label>
        <label>
          Si falla
          <textarea rows={2} maxLength={1000} value={plan.fail} onChange={(e) => onChange({ ...plan, fail: e.target.value })} />
        </label>
      </div>
      <div className="filters">
        <label>
          PA que pierde al fallar
          <input type="number" min={0} max={99} value={plan.paFail} onChange={(e) => onChange({ ...plan, paFail: Number(e.target.value) })} />
        </label>
        <label>
          PA extra por cada grado de fracaso
          <input type="number" min={0} max={99} value={plan.paGrade} onChange={(e) => onChange({ ...plan, paGrade: Number(e.target.value) })} />
        </label>
      </div>

      {plan.effects.map((effect, i) => (
        <div key={i} className="effect filters">
          <label>
            Cuándo
            <select value={effect.when} onChange={(e) => update(i, { when: e.target.value as PlannedEffect['when'] })}>
              <option value="success">Si supera</option>
              <option value="fail">Si falla</option>
              <option value="always">Siempre</option>
            </select>
          </label>
          <label>
            Sobre quién
            <select value={effect.target} onChange={(e) => update(i, { target: e.target.value })}>
              <option value="self">Quien tira</option>
              <CombatantOptions combatants={combatants} />
            </select>
          </label>
          <ModifierFields value={effect} catalog={catalog} onChange={(m) => update(i, m)} />
          <label>
            Duración
            <select value={effect.turns} onChange={(e) => update(i, { turns: Number(e.target.value) })}>
              <option value={1}>1 turno</option>
              <option value={2}>2 turnos</option>
              <option value={3}>3 turnos</option>
              <option value={0}>Hasta quitarlo</option>
            </select>
          </label>
          <label>
            Empieza
            <select value={effect.next ? 'next' : 'now'} onChange={(e) => update(i, { next: e.target.value === 'next' })}>
              <option value="next">El turno siguiente</option>
              <option value="now">Este turno</option>
            </select>
          </label>
          <button type="button" className="secondary" onClick={() => onChange({ ...plan, effects: plan.effects.filter((_, j) => j !== i) })}>
            Quitar
          </button>
        </div>
      ))}
      <button
        type="button"
        className="secondary start"
        onClick={() =>
          onChange({
            ...plan,
            effects: [...plan.effects, { label: '', value: -2, applies: 'all', when: 'fail', target: 'self', turns: 1, next: true }],
          })
        }
      >
        Añadir bono o penalizador para los siguientes turnos
      </button>
      </div>
    </details>
  )
}
