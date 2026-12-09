import { signOut, type Profile } from '../../lib/auth'

export default function Navbar({ profile, onToggleMenu }: { profile: Profile; onToggleMenu: () => void }) {
  return (
    <header className="navbar">
      <button type="button" className="icon-button menu-button" aria-label="Abrir menú" onClick={onToggleMenu}>
        ☰
      </button>
      <a className="brand" href="https://hp-avada-kedavra.foroactivo.com/" target="_blank" rel="noreferrer">
        Foro Avada Kedavra
      </a>

      <button type="button" className="icon-button user-button" popoverTarget="user-menu" aria-label="Tu cuenta">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z" />
        </svg>
      </button>
      <div id="user-menu" className="user-menu" popover="auto">
        <p className="greeting">{profile.username}</p>
        <p className="subtitle">{profile.role === 'admin' ? 'Administrador' : 'Usuario'}</p>
        <button type="button" onClick={signOut}>
          Cerrar sesión
        </button>
      </div>
    </header>
  )
}
