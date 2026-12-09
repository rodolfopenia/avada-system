import { useEffect, useState, type ReactNode } from 'react'
import { getRulePage } from '../../lib/catalog'

/** Muestra los datos cuando llegan, y mientras tanto un aviso. */
export function Load<T>({
  from,
  children,
  error = 'No se pudo consultar el compendio.',
}: {
  from: () => Promise<T>
  children: (data: T) => ReactNode
  error?: string
}) {
  const [state, setState] = useState<{ data?: T; failed?: boolean }>({})

  useEffect(() => {
    let active = true
    from().then(
      (data) => active && setState({ data }),
      () => active && setState({ failed: true }),
    )
    return () => {
      active = false
    }
    // Solo se carga al montar; para otra consulta se usa una `key` distinta.
  }, [])

  if (state.failed) return <p className="error" role="alert">{error}</p>
  if (state.data === undefined) return <p role="status">Pasando las páginas…</p>
  return <>{children(state.data)}</>
}

export function Entry({ title, meta, children }: { title: string; meta?: string; children: ReactNode }) {
  return (
    <details className="entry">
      <summary>
        <span>{title}</span>
        {meta && <small>{meta}</small>}
      </summary>
      <div className="entry-body">{children}</div>
    </details>
  )
}

/** Texto completo de una página de reglas del foro. */
export function ForumRules({ slug }: { slug: string }) {
  return (
    <Load key={slug} from={() => getRulePage(slug)}>
      {(page) => (
        <Entry title={`Reglas completas: ${page.title}`}>
          {page.content.split('\n').map((line, i) =>
            line.startsWith('{') ? <h4 key={i}>{line.replace(/[{}»]/g, '')}</h4> : <p key={i}>{line}</p>,
          )}
          <p>
            <a href={page.source_url} target="_blank" rel="noreferrer">
              Ver en el foro
            </a>
          </p>
        </Entry>
      )}
    </Load>
  )
}
