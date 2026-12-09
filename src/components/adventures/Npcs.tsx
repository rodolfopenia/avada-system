import { useState } from 'react'
import {
  getAdvantages, getArcana, getAttributes, getBackgroundCategories, getBackgrounds, getLifeStages, getSkillLevels,
  getSpecializations, getTalents,
} from '../../lib/catalog'
import { getNpcs, getTurns, remove, save, useData } from '../../lib/manage'
import { damageTaken, quickAccess, upgradeNpc } from '../../lib/npc'
import { getRolls } from '../../lib/rolls'
import NpcEditor, { type Draft } from './npc/NpcEditor'
import QuickAccess from './npc/QuickAccess'

const EMPTY: Draft = { name: '', image_url: '', appeared: false, data: {} }

export default function Npcs({ adventureId }: { adventureId: number }) {
  const { data, failed, change } = useData(async () => {
    const [npcs, rolls, turns, attributes, skillLevels, stages, arcana, backgrounds, categories, advantages, specializations, talents] =
      await Promise.all([
        getNpcs(adventureId), getRolls(adventureId), getTurns(adventureId), getAttributes(), getSkillLevels(), getLifeStages(), getArcana(), getBackgrounds(),
        getBackgroundCategories(), getAdvantages(), getSpecializations(), getTalents(),
      ])
    return {
      npcs,
      rolls,
      turns,
      catalog: { attributes, skillLevels, stages, arcana, backgrounds, categories, advantages, specializations, talents },
    }
  })
  const [draft, setDraft] = useState<Draft | null>(null)

  const error = failed && (
    <p className="error" role="alert">
      No se pudo completar la operación. Vuelve a intentarlo.
    </p>
  )
  if (!data) return error || <p role="status">Convocando a los personajes…</p>

  if (draft)
    return (
      <>
        {error}
        <NpcEditor
          initial={draft}
          catalog={data.catalog}
          damage={draft.id ? damageTaken(draft.id, data.rolls, data.turns) : undefined}
          onCancel={() => setDraft(null)}
          onSave={async (npc) => {
            const row = { ...npc, image_url: npc.image_url.trim() || null }
            if (await change(() => save('npcs', adventureId, row))) setDraft(null)
          }}
        />
      </>
    )

  return (
    <>
      {error}
      <button type="button" className="start" onClick={() => setDraft(EMPTY)}>
        Nuevo PNJ
      </button>
      {!data.npcs.length && <p className="panel">Todavía no hay personajes no jugadores en esta misión.</p>}
      <div className="npc-grid">
        {data.npcs.map((npc) => {
          const stats = quickAccess(upgradeNpc(npc.data), data.catalog.stages.find((s) => s.name === (npc.data.stage ?? 'Adulto')))
          return (
            <article key={npc.id} className="panel npc-card">
              <header>
                {npc.image_url ? (
                  <img className="avatar" src={npc.image_url} alt="" loading="lazy" />
                ) : (
                  <span className="avatar" aria-hidden="true">{npc.name.charAt(0)}</span>
                )}
                <h2>{npc.name}</h2>
              </header>
              <QuickAccess stats={stats} damage={damageTaken(npc.id, data.rolls, data.turns)} />
              <label className="choice">
                <input
                  type="checkbox"
                  checked={npc.appeared}
                  onChange={(e) => change(() => save('npcs', adventureId, { id: npc.id, appeared: e.target.checked }))}
                />
                Apareció en escena
              </label>
              <div className="actions">
                <button type="button" onClick={() => setDraft({ ...npc, image_url: npc.image_url ?? '' })}>
                  Ver o editar
                </button>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => confirm(`¿Borrar a ${npc.name}?`) && change(() => remove('npcs', npc.id))}
                >
                  Borrar
                </button>
              </div>
            </article>
          )
        })}
      </div>
    </>
  )
}
