import { useState } from 'react'
import { parseSheet, type ParsedSheet, type SheetCatalog } from '../../lib/sheet/parseSheet'
import { getSheet, getSheetCatalog, getUsers, saveSheet, type CharacterSheet } from '../../lib/sheets'
import { Load } from '../compendium/shared'
import Review from './Review'

export default function ImportPage({ characterId }: { characterId?: string }) {
  return (
    <>
      <h1>{characterId ? 'Corregir ficha' : 'Importar ficha'}</h1>
      <Load
        from={() => Promise.all([getSheetCatalog(), getUsers(), characterId ? getSheet(characterId) : null])}
        error="No se pudo preparar el importador."
      >
        {([catalog, users, current]) => <Importer catalog={catalog} users={users} current={current} />}
      </Load>
    </>
  )
}

interface Props {
  catalog: SheetCatalog
  users: { id: string; username: string }[]
  current: CharacterSheet | null
}

function Importer({ catalog, users, current }: Props) {
  const [source, setSource] = useState(current?.source ?? '')
  const [sheet, setSheet] = useState<ParsedSheet | null>(current?.data ?? null)
  const [userId, setUserId] = useState(current?.characters.user_id ?? '')
  const [name, setName] = useState(current?.characters.name ?? '')
  const [avatarUrl, setAvatarUrl] = useState(current?.characters.avatar_url ?? '')
  const [status, setStatus] = useState<{ error?: string; saving?: boolean }>({})

  function read() {
    const parsed = parseSheet(source, catalog)
    setSheet(parsed)
    if (!name) setName(parsed.fields['Nombre y Apellido']?.split('\n')[0].trim() ?? '')
  }

  async function save() {
    setStatus({ saving: true })
    try {
      const id = await saveSheet({ userId, name, avatarUrl, data: sheet!, source })
      window.location.hash = `/ficha/${id}`
    } catch {
      setStatus({ error: 'No se pudo guardar. Revisa el nombre y que el enlace del avatar empiece por https://' })
    }
  }

  return (
    <>
      <section className="panel">
        <h2>1. Código de la ficha</h2>
        <label>
          Pega el código tal como está en el foro, o elige un archivo guardado
          <textarea rows={8} value={source} onChange={(e) => setSource(e.target.value)} spellCheck={false} />
        </label>
        <input
          type="file"
          accept=".html,.htm,.txt"
          aria-label="Archivo de la ficha"
          onChange={async (e) => {
            const file = e.target.files?.[0]
            if (file) setSource(await file.text())
          }}
        />
        <button type="button" onClick={read} disabled={!source.trim()}>
          {sheet ? 'Volver a leer (descarta las correcciones)' : 'Leer ficha'}
        </button>
      </section>

      {sheet && (
        <>
          <Review sheet={sheet} catalog={catalog} onChange={setSheet} />

          <section className="panel">
            <h2>3. Guardar</h2>
            <div className="filters">
              <label>
                Jugador
                <select value={userId} onChange={(e) => setUserId(e.target.value)}>
                  <option value="">Elige un usuario</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>{u.username}</option>
                  ))}
                </select>
              </label>
              <label>
                Nombre del personaje
                <input value={name} onChange={(e) => setName(e.target.value)} readOnly={Boolean(current)} />
              </label>
              <label>
                Enlace del avatar (opcional)
                <input type="url" value={avatarUrl} onChange={(e) => setAvatarUrl(e.target.value)} />
              </label>
            </div>
            {status.error && <p className="error" role="alert">{status.error}</p>}
            <button type="button" onClick={save} disabled={!userId || !name.trim() || status.saving}>
              {status.saving ? 'Guardando…' : 'Validar y guardar'}
            </button>
          </section>
        </>
      )}
    </>
  )
}
