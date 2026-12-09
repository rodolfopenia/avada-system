import { useState, type FormEvent } from 'react'
import { createMission, type MissionForm } from '../../lib/adventures'
import MissionHelp from './MissionHelp'

const EMPTY: MissionForm = {
  title: '',
  isTrial: false,
  imageUrl: '',
  date: '',
  genre: '',
  location: '',
  requirements: '',
  slots: '',
  other: '',
  plot: '',
}

export default function NewAdventurePage() {
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)

  /** Propiedades comunes de cada campo de texto del formulario. */
  const bind = (key: Exclude<keyof MissionForm, 'isTrial'>) => ({
    value: form[key],
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value }),
  })

  async function submit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    setFailed(false)
    try {
      await createMission(form)
      // Allí está la misión recién creada, con su botón para copiar el código.
      location.hash = '/organizacion'
    } catch {
      setFailed(true)
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <h1>Nueva aventura</h1>
      <div className="split">
        <MissionHelp isTrial={form.isTrial} />

        <form className="panel" onSubmit={submit}>
          <fieldset>
            <legend>Tipo de aventura</legend>
            <label className="choice">
              <input type="radio" name="kind" checked readOnly /> Misión
            </label>
            <label className="choice">
              <input type="radio" name="kind" disabled /> Acontecimiento (más adelante)
            </label>
          </fieldset>
          <label className="choice">
            <input
              type="checkbox"
              checked={form.isTrial}
              onChange={(e) => setForm({ ...form, isTrial: e.target.checked })}
            />
            Es una misión de prueba
          </label>

          <label>
            Nombre de la misión
            <input required maxLength={150} {...bind('title')} />
          </label>
          <label>
            Imagen o logo (dirección que empiece por https://)
            <input type="url" pattern="https://.*" maxLength={500} placeholder="https://…" {...bind('imageUrl')} />
          </label>
          {form.imageUrl.startsWith('https://') && (
            <img className="logo-preview" src={form.imageUrl} alt="Vista previa del logo" />
          )}
          <label>
            Género
            <input required maxLength={200} placeholder="Aventura, suspense, terror…" {...bind('genre')} />
          </label>
          <label>
            Ubicación
            <input required maxLength={200} placeholder="Dónde transcurre" {...bind('location')} />
          </label>
          <label>
            Fecha onrol
            <input type="date" required {...bind('date')} />
          </label>
          <label>
            Plazas
            <input type="number" required min={1} max={form.isTrial ? 6 : 100} {...bind('slots')} />
            {form.isTrial && <small>Máximo 4, o 6 si al menos 4 jugadores son veteranos.</small>}
          </label>
          <label>
            Requisitos
            <textarea
              rows={3}
              maxLength={2000}
              placeholder="Edad, empleo, personajes excluidos…"
              {...bind('requirements')}
            />
          </label>
          <label>
            Argumento
            <textarea required rows={8} maxLength={10000} placeholder="Sinopsis de la trama" {...bind('plot')} />
          </label>
          <label>
            Otros (opcional)
            <textarea
              rows={3}
              maxLength={2000}
              placeholder="Criterio de selección, plazo de inscripción…"
              {...bind('other')}
            />
          </label>

          {failed && (
            <p className="error" role="alert">
              No se pudo guardar la misión. Revisa tu conexión y vuelve a intentarlo: lo escrito sigue aquí.
            </p>
          )}
          <button disabled={saving}>{saving ? 'Guardando…' : 'Crear misión y generar código'}</button>
        </form>
      </div>
    </>
  )
}
