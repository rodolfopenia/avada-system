import { lazy, Suspense, useEffect, useState } from 'react'
import { getProfile, signOut, type Profile } from '../../lib/auth'
import { useRoute } from '../../lib/router'
import Home from '../pages/Home'
import { AdventuresPage, ComingSoon } from '../pages/Pages'
import Navbar from './Navbar'
import Sidebar from './Sidebar'

// El catálogo se descarga solo cuando alguien lo abre.
const Catalog = lazy(() => import('../compendium/Catalog'))
const SheetPage = lazy(() => import('../sheet/SheetPage'))
const ImportPage = lazy(() => import('../sheet/ImportPage'))
const OrganizePage = lazy(() => import('../adventures/OrganizePage'))
const NewAdventurePage = lazy(() => import('../adventures/NewAdventurePage'))
const ManagePage = lazy(() => import('../adventures/ManagePage'))

export default function Layout({ userId }: { userId: string }) {
  const route = useRoute()
  const [menuOpen, setMenuOpen] = useState(false)
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined)

  useEffect(() => {
    getProfile(userId).then(setProfile)
  }, [userId])

  useEffect(() => {
    window.scrollTo(0, 0)
    setMenuOpen(false)
  }, [route])

  useEffect(() => {
    const closeOnEscape = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false)
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [])

  if (profile === undefined) return <p className="loading" role="status">Consultando el registro…</p>
  if (!profile)
    return (
      <div className="loading">
        <p className="error" role="alert">Entraste, pero no se pudo leer tu perfil.</p>
        <button type="button" onClick={signOut}>Cerrar sesión</button>
      </div>
    )

  return (
    <div className="app">
      <Navbar profile={profile} onToggleMenu={() => setMenuOpen((open) => !open)} />
      <Sidebar route={route} isAdmin={profile.role === 'admin'} open={menuOpen} onClose={() => setMenuOpen(false)} />
      <main className="content">
        <Suspense fallback={<p role="status">Abriendo el libro…</p>}>
          <Page key={route} route={route} userId={userId} isAdmin={profile.role === 'admin'} />
        </Suspense>
      </main>
    </div>
  )
}

function Page({ route, userId, isAdmin }: { route: string; userId: string; isAdmin: boolean }) {
  if (route === '') return <Home userId={userId} />
  if (route === 'bovedas') return <ComingSoon title="Mis bóvedas" />
  const [section, id, tab] = route.split('/')
  if (section === 'ficha' && id) return <SheetPage characterId={id} isAdmin={isAdmin} />
  if (section === 'importar' && isAdmin) return <ImportPage characterId={id} />
  if (route === 'misiones') return <AdventuresPage userId={userId} kind="mission" />
  if (route === 'acontecimientos') return <AdventuresPage userId={userId} kind="event" />
  if (route === 'organizacion') return <OrganizePage userId={userId} />
  if (route === 'nueva-aventura') return <NewAdventurePage />
  if (section === 'administrar' && id) return <ManagePage userId={userId} id={id} tab={tab} />
  return <Catalog route={route} />
}
