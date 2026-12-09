import { useState, type FormEvent } from 'react'
import type {
  Arcana, Attribute, LevelledEntry, LifeStage, Talent,
} from '../../../lib/catalog'
import type { Npc, NpcData } from '../../../lib/manage'
import { COMBAT, quickAccess, upgradeNpc, type Damage } from '../../../lib/npc'
import ArcanaPicker from './ArcanaPicker'
import Backgrounds from './Backgrounds'
import { Fold, Options, Pips, Toggles } from './Controls'
import Preview from './Preview'
import Stats from './Stats'

export type Draft = Omit<Npc, 'id' | 'image_url'> & { id?: number; image_url: string }

export interface NpcCatalog {
  attributes: Attribute[]
  skillLevels: { name: string; bonus: number }[]
  stages: LifeStage[]
  arcana: Arcana[]
  backgrounds: LevelledEntry[]
  categories: { kind: 'knowledge' | 'social'; group_name: string; name: string }[]
  advantages: LevelledEntry[]
  specializations: { name: string; levels: { level: number; description: string }[] }[]
  talents: Talent[]
}

interface Props {
  initial: Draft
  catalog: NpcCatalog
  damage?: Damage
  onSave: (npc: Draft) => Promise<void>
  onCancel: () => void
}

// Un PNJ no sigue ninguna norma: todo es opcional y los números no tienen tope.
export default function NpcEditor({ initial, catalog, damage, onSave, onCancel }: Props) {
  const [npc, setNpc] = useState(() => ({ ...initial, data: upgradeNpc(initial.data) }))
  const [tags, setTags] = useState(() => (initial.data.tags ?? []).join(', '))
  const { data } = npc
  const set = (patch: Partial<NpcData>) => setNpc((n) => ({ ...n, data: { ...n.data, ...patch } }))
  const stage = catalog.stages.find((s) => s.name === data.stage)
  const stats = quickAccess(data, stage)

  /** Marca un nivel en un grupo (ventajas, especializaciones); 0 lo quita. */
  const setLevel = (group: 'advantages' | 'specializations', name: string, level: number) => {
    const values = { ...data[group] }
    if (level) values[name] = level
    else delete values[name]
    set({ [group]: values })
  }

  const feats = catalog.attributes.flatMap((a) => a.skills).filter((s) => s.feat_description)
  const talentGroups = [...new Set(catalog.talents.map((t) => t.group_name))]
  const backgrounds = Array.isArray(data.backgrounds) ? data.backgrounds : []

  function submit(e: FormEvent) {
    e.preventDefault()
    // Se guardan los valores ya calculados: son los que usan las tiradas.
    onSave({ ...npc, data: { ...data, combat: stats.combat } })
  }

  const text = (key: 'physical' | 'psychological' | 'history' | 'other', label: string) => (
    <label>
      {label}
      <textarea rows={3} maxLength={5000} value={data[key] ?? ''} onChange={(e) => set({ [key]: e.target.value })} />
    </label>
  )

  return (
    <form
      className="npc-editor"
      onSubmit={submit}
      // Enter no debe guardar a medias mientras se escribe.
      onKeyDown={(e) => e.key === 'Enter' && e.target instanceof HTMLInputElement && e.preventDefault()}
    >
      <div className="npc-form">
        <section className="panel">
          <h2>{npc.id ? 'Editar PNJ' : 'Nuevo PNJ'}</h2>
          <div className="filters">
            <label>
              Nombre
              <input required maxLength={150} value={npc.name} onChange={(e) => setNpc({ ...npc, name: e.target.value })} />
            </label>
            <label>
              Foto (dirección https://)
              <input
                type="url"
                pattern="https://.*"
                maxLength={500}
                value={npc.image_url}
                onChange={(e) => setNpc({ ...npc, image_url: e.target.value })}
              />
            </label>
          </div>
          <label>
            Características, separadas por comas
            <input
              maxLength={500}
              placeholder="Mortífago, desconfiado, habla pársel"
              value={tags}
              onChange={(e) => {
                setTags(e.target.value)
                set({ tags: e.target.value.split(',').map((t) => t.trim()).filter(Boolean) })
              }}
            />
          </label>
          {text('physical', 'Descripción física')}
          {text('psychological', 'Descripción psicológica')}
          <label className="choice">
            <input type="checkbox" checked={npc.appeared} onChange={(e) => setNpc({ ...npc, appeared: e.target.checked })} />
            Apareció en escena
          </label>
        </section>

        <section className="panel">
          <h2>Atributos y habilidades</h2>
          <Options
            label="Etapa de vida"
            options={catalog.stages.map((s) => [s.name, s.name] as const)}
            value={data.stage}
            onChange={(name) => set({ stage: name })}
          />
          <p className="subtitle">Pulsa el nombre de un atributo para ver sus habilidades.</p>
          <Stats data={data} attributes={catalog.attributes} skillLevels={catalog.skillLevels} set={set} />
          <Fold title="Corregir valores a mano" count={Object.keys(data.overrides ?? {}).length}>
            <p className="subtitle">Solo para criaturas o casos especiales. Vacío significa calculado.</p>
            <div className="number-grid">
              {COMBAT.map((name) => (
                <label key={name}>
                  {name}
                  <input
                    type="number"
                    min={-999}
                    max={9999}
                    placeholder={String(stats.calculated[name])}
                    value={data.overrides?.[name] ?? ''}
                    onChange={(e) => {
                      const overrides = { ...data.overrides }
                      if (e.target.value === '') delete overrides[name]
                      else overrides[name] = Number(e.target.value)
                      set({ overrides })
                    }}
                  />
                </label>
              ))}
            </div>
          </Fold>
        </section>

        <section className="panel">
          <h2>Arcanos</h2>
          <ArcanaPicker
            arcana={catalog.arcana}
            selected={data.arcana ?? []}
            notes={data.arcanaNotes ?? {}}
            onChange={(arcana, arcanaNotes) => set({ arcana, arcanaNotes })}
          />
        </section>

        <section className="panel">
          <h2>Trasfondos y rasgos</h2>
          <p className="subtitle">Todo es opcional.</p>
          <Fold title="Trasfondos" count={backgrounds.length}>
            <Backgrounds
              types={catalog.backgrounds}
              categories={catalog.categories}
              value={backgrounds}
              onChange={(value) => set({ backgrounds: value })}
            />
          </Fold>
          <Fold title="Ventajas" count={Object.keys(data.advantages ?? {}).length}>
            {catalog.advantages.map((advantage) => (
              <div key={advantage.name} className="level-row">
                <span>{advantage.name}</span>
                <Options
                  label={advantage.name}
                  options={[...advantage.levels]
                    .sort((a, b) => a.level - b.level)
                    .map((l) => [String(l.level), l.name ?? String(l.level)] as const)}
                  value={String(data.advantages?.[advantage.name] ?? '')}
                  onChange={(v) =>
                    setLevel('advantages', advantage.name, data.advantages?.[advantage.name] === Number(v) ? 0 : Number(v))
                  }
                />
              </div>
            ))}
          </Fold>
          <Fold title="Especializaciones" count={Object.keys(data.specializations ?? {}).length}>
            {catalog.specializations.map((s) => (
              <div key={s.name} className="level-row">
                <span>{s.name}</span>
                <Pips
                  label={s.name}
                  value={data.specializations?.[s.name] ?? 0}
                  max={s.levels.length}
                  onChange={(n) => setLevel('specializations', s.name, n)}
                />
                <b>{data.specializations?.[s.name] ?? 0}</b>
              </div>
            ))}
          </Fold>
          <Fold title="Talentos" count={data.talents?.length}>
            {talentGroups.map((group) => (
              <div key={group}>
                <h4>{group}</h4>
                <Toggles
                  label={group}
                  names={catalog.talents.filter((t) => t.group_name === group).map((t) => ({ name: t.name, hint: t.description }))}
                  selected={data.talents ?? []}
                  onChange={(talents) => set({ talents })}
                />
              </div>
            ))}
          </Fold>
          <Fold title="Proezas" count={data.feats?.length}>
            <Toggles
              label="Proezas"
              names={feats.map((s) => ({ name: s.name, hint: s.feat_description! }))}
              selected={data.feats ?? []}
              onChange={(value) => set({ feats: value })}
            />
          </Fold>
          <Fold title="Historia y notas">
            {text('history', 'Historia')}
            {text('other', 'Notas y rasgos especiales')}
          </Fold>
        </section>

        <div className="actions save-bar">
          <button>Guardar PNJ</button>
          <button type="button" className="secondary" onClick={onCancel}>
            Cancelar
          </button>
        </div>
      </div>

      <Preview
        name={npc.name}
        image={npc.image_url}
        data={data}
        stats={stats}
        arcana={catalog.arcana}
        damage={damage}
      />
    </form>
  )
}
