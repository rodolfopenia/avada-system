import { useEffect, useState, type ReactNode } from 'react'
import { ADMIN_MENU, MENU, type MenuGroup, type MenuLink } from './menu'

const ICONS: Record<MenuGroup['icon'], ReactNode> = {
  wizard: <path d="M12 2 7 15h10L12 2ZM3 18c0-1.5 4-2.5 9-2.5s9 1 9 2.5-4 3-9 3-9-1.5-9-3Z" />,
  compass: <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm4 6-2.5 5.5L8 16l2.5-5.5L16 8Z" />,
  book: <path d="M12 6C10 4 6 3.5 3 4v15c3-.5 7 0 9 2 2-2 6-2.500 9-2V4c-3-.5-7 0-9 2Zm0 0v15" />,
  key: <path d="M8 8a5 5 0 1 0 4.6 7H15v3h3v-3h3v-4h-8.4A5 5 0 0 0 8 8Zm-1.5 5h.01" />,
}

/** Las páginas internas (una ficha, corregirla) marcan la opción del menú de la que vienen. */
function activePath(route: string) {
  if (route.startsWith('ficha/')) return ''
  if (route.startsWith('importar/')) return 'importar'
  if (route === 'nueva-aventura') return 'organizacion'
  if (route.startsWith('administrar/')) return 'organizacion'
  return route
}

/** Identificadores del grupo y subgrupo que contienen la página actual. */
function openIdsFor(groups: MenuGroup[], path: string) {
  for (const group of groups)
    for (const child of group.children) {
      if ('links' in child) {
        if (child.links.some((l) => l.path === path)) return [group.id, child.id]
      } else if (child.path === path) return [group.id]
    }
  return []
}

interface Props {
  route: string
  isAdmin: boolean
  open: boolean
  onClose: () => void
}

export default function Sidebar({ route, isAdmin, open, onClose }: Props) {
  // Ocultar el menú es solo comodidad: quien protege los datos es la base de datos.
  const groups = isAdmin ? [...MENU, ADMIN_MENU] : MENU
  const current = activePath(route)
  const [expanded, setExpanded] = useState(() => new Set(openIdsFor(groups, current)))

  // Al navegar queda abierto solo lo que se está usando. isAdmin llega después de
  // cargar el perfil, por eso también se vigila.
  useEffect(() => {
    setExpanded(new Set(openIdsFor(groups, current)))
  }, [current, isAdmin])

  const toggle = (id: string) =>
    setExpanded((ids) => {
      const next = new Set(ids)
      if (!next.delete(id)) next.add(id)
      return next
    })

  const link = ({ path, label }: MenuLink) => (
    <li key={path}>
      <a href={`#/${path}`} aria-current={current === path ? 'page' : undefined} onClick={onClose}>
        {label}
      </a>
    </li>
  )

  return (
    <>
      {open && <div className="backdrop" onClick={onClose} />}
      <nav className={open ? 'sidebar open' : 'sidebar'} aria-label="Menú principal">
        {groups.map((group) => (
          <div key={group.id} className="menu-group">
            <button type="button" aria-expanded={expanded.has(group.id)} onClick={() => toggle(group.id)}>
              <svg viewBox="0 0 24 24" aria-hidden="true">{ICONS[group.icon]}</svg>
              {group.label}
            </button>
            {expanded.has(group.id) && (
              <ul>
                {group.children.map((child) =>
                  'links' in child ? (
                    <li key={child.id} className="menu-subgroup">
                      <button type="button" aria-expanded={expanded.has(child.id)} onClick={() => toggle(child.id)}>
                        {child.label}
                      </button>
                      {expanded.has(child.id) && <ul>{child.links.map(link)}</ul>}
                    </li>
                  ) : (
                    link(child)
                  ),
                )}
              </ul>
            )}
          </div>
        ))}
      </nav>
    </>
  )
}
