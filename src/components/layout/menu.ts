export interface MenuLink {
  path: string
  label: string
}

export interface MenuSubgroup {
  id: string
  label: string
  links: MenuLink[]
}

export interface MenuGroup {
  id: string
  label: string
  icon: 'wizard' | 'compass' | 'book' | 'key'
  children: (MenuLink | MenuSubgroup)[]
}

export const MENU: MenuGroup[] = [
  {
    id: 'personajes',
    label: 'Personajes',
    icon: 'wizard',
    children: [
      { path: '', label: 'Mis personajes' },
      { path: 'bovedas', label: 'Mis bóvedas' },
    ],
  },
  {
    id: 'aventuras',
    label: 'Aventuras',
    icon: 'compass',
    children: [
      { path: 'misiones', label: 'Misiones' },
      { path: 'acontecimientos', label: 'Acontecimientos' },
      { path: 'organizacion', label: 'Organización' },
    ],
  },
  {
    id: 'sistema',
    label: 'Sistema',
    icon: 'book',
    children: [
      {
        id: 'arcanos',
        label: 'Arcanos',
        links: [
          { path: 'arcanos', label: 'Toda la biblioteca' },
          { path: 'arcanos/hechizos', label: 'Hechizos' },
          { path: 'arcanos/pociones', label: 'Pociones' },
          { path: 'arcanos/rituales', label: 'Rituales' },
          { path: 'arcanos/objetos', label: 'Objetos' },
        ],
      },
      {
        id: 'progreso',
        label: 'Progresión',
        links: [
          { path: 'atributos', label: 'Atributos y habilidades' },
          { path: 'trasfondos', label: 'Trasfondos' },
          { path: 'ventajas', label: 'Ventajas' },
          { path: 'canjes', label: 'Canjes' },
        ],
      },
      { path: 'combate', label: 'Combate' },
    ],
  },
]

export const ADMIN_MENU: MenuGroup = {
  id: 'admin',
  label: 'Administración',
  icon: 'key',
  children: [{ path: 'importar', label: 'Importar ficha' }],
}
