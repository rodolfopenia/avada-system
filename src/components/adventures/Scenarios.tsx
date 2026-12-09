import { useState, type FormEvent } from 'react'
import { appliesName, signed } from '../../lib/effects'
import { getScenarios, remove, save, useData, type Scenario } from '../../lib/manage'
import { getSheetCatalog } from '../../lib/sheets'
import { ModifierFields } from './Effects'

const EMPTY = { name: '', time_of_day: '', description: '' }
const NEW_MODIFIER = { label: '', value: -2, applies: 'all' }

export default function Scenarios({ adventureId }: { adventureId: number }) {
  const { data: loaded, failed, change } = useData(() => Promise.all([getScenarios(adventureId), getSheetCatalog()]))
  const [data, catalog] = loaded ?? []
  const [form, setForm] = useState<Partial<Scenario> & typeof EMPTY>(EMPTY)

  const modifiers = form.modifiers ?? []

  const bind = (key: keyof typeof EMPTY) => ({
    value: form[key],
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value }),
  })

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (await change(() => save('scenarios', adventureId, form))) setForm(EMPTY)
  }

  return (
    <>
      {failed && (
        <p className="error" role="alert">
          No se pudo completar la operación. Vuelve a intentarlo.
        </p>
      )}
      <form className="panel" onSubmit={submit}>
        <h2>{form.id ? 'Editar escenario' : 'Nuevo escenario'}</h2>
        <div className="filters">
          <label>
            Nombre del escenario
            <input required maxLength={150} {...bind('name')} />
          </label>
          <label>
            Tiempo
            <input maxLength={100} list="times" placeholder="De día, de noche, lloviendo…" {...bind('time_of_day')} />
            <datalist id="times">
              {['Amanecer', 'De día', 'Atardecer', 'De noche'].map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
          </label>
        </div>
        <label>
          Descripción
          <textarea rows={4} maxLength={5000} {...bind('description')} />
        </label>
        {catalog && (
          <fieldset className="stack">
            <legend>Bonos y penalizadores del lugar</legend>
            <p className="subtitle">Salen ya marcados en las tiradas hechas aquí. Por ejemplo: Frío, −2 a Atletismo.</p>
            {modifiers.map((modifier, i) => (
              <div key={i} className="effect filters">
                <ModifierFields
                  value={modifier}
                  catalog={catalog}
                  onChange={(next) => setForm({ ...form, modifiers: modifiers.map((m, j) => (j === i ? next : m)) })}
                />
                <button type="button" className="secondary" onClick={() => setForm({ ...form, modifiers: modifiers.filter((_, j) => j !== i) })}>
                  Quitar
                </button>
              </div>
            ))}
            <button type="button" className="secondary start" onClick={() => setForm({ ...form, modifiers: [...modifiers, NEW_MODIFIER] })}>
              Añadir bono o penalizador
            </button>
          </fieldset>
        )}
        <div className="actions">
          <button>{form.id ? 'Guardar cambios' : 'Crear escenario'}</button>
          {form.id && (
            <button type="button" className="secondary" onClick={() => setForm(EMPTY)}>
              Cancelar
            </button>
          )}
        </div>
      </form>

      {!data && !failed && <p role="status">Abriendo el mapa…</p>}
      <div className="entry-grid">
        {data?.map((s) => (
          <article key={s.id} className="panel scenario">
            <h3>{s.name}</h3>
            {s.time_of_day && <p className="chips"><span>{s.time_of_day}</span></p>}
            <p className="prose">{s.description}</p>
            {!!s.modifiers?.length && (
              <p className="chips">
                {s.modifiers.map((m, i) => (
                  <span key={i}>
                    {m.label || 'Lugar'}: {signed(m.value)} {appliesName(m.applies)}
                  </span>
                ))}
              </p>
            )}
            <div className="actions">
              <button
                type="button"
                onClick={() => {
                  setForm(s)
                  window.scrollTo(0, 0)
                }}
              >
                Editar
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => confirm(`¿Borrar «${s.name}»?`) && change(() => remove('scenarios', s.id))}
              >
                Borrar
              </button>
            </div>
          </article>
        ))}
      </div>
    </>
  )
}
