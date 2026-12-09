import { useEffect, useState } from 'react'
import { getMasteredMissions, missionCode, type Mission } from '../../lib/adventures'
import { formatDate } from '../../lib/format'
import CopyButton from './CopyButton'

export default function OrganizePage({ userId }: { userId: string }) {
  const [missions, setMissions] = useState<Mission[]>()
  const [failed, setFailed] = useState(false)

  // La misión se crea en otra pestaña: al volver a esta, la lista se actualiza.
  useEffect(() => {
    const load = () =>
      getMasteredMissions(userId).then(
        (data) => {
          setMissions(data)
          setFailed(false)
        },
        () => setFailed(true),
      )
    load()
    window.addEventListener('focus', load)
    return () => window.removeEventListener('focus', load)
  }, [userId])

  return (
    <>
      <h1>Organización</h1>
      <a className="button start" href="#/nueva-aventura" target="_blank">
        Nueva aventura
      </a>

      {failed && (
        <p className="error" role="alert">
          No se pudieron consultar tus aventuras.
        </p>
      )}
      {!missions && !failed && <p role="status">Pasando las páginas…</p>}
      {missions?.length === 0 && (
        <p className="panel">Todavía no diriges ninguna aventura. Crea la primera con «Nueva aventura».</p>
      )}

      {missions?.map((m) => (
        <article key={m.id} className="panel mission">
          {m.image_url && <img src={m.image_url} alt="" loading="lazy" />}
          <div>
            <h2>{m.title}</h2>
            <p className="chips">
              <span>{m.is_trial ? 'Misión de prueba' : 'Misión'}</span>
              <span>{formatDate(m.starts_on)}</span>
              <span>{m.details.slots} plazas</span>
              <span>{m.status === 'active' ? 'En curso' : 'Finalizada'}</span>
            </p>
          </div>
          <div className="actions">
            <CopyButton text={missionCode(m)} />
            <a className="button" href={`#/administrar/${m.id}`}>
              Administrar
            </a>
          </div>
        </article>
      ))}
    </>
  )
}
