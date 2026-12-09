import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import { clearCatalogCache } from './lib/catalog'
import MagicBackground from './components/MagicBackground'
import Login from './components/Login'
import Layout from './components/layout/Layout'

export default function App() {
  // undefined = todavía comprobando si hay sesión guardada
  const [session, setSession] = useState<Session | null | undefined>(undefined)

  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((event, newSession) => {
      // Lo que ve un usuario no debe quedar para el siguiente.
      if (event === 'SIGNED_OUT') {
        clearCatalogCache()
        window.location.hash = ''
      }
      setSession(newSession)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  return (
    <>
      <MagicBackground />
      {session ? (
        <Layout key={session.user.id} userId={session.user.id} />
      ) : (
        <main className="stage">
          <section className="card">
            {!supabase ? (
              <>
                <h1>Avada System</h1>
                <p>
                  Falta conectar Supabase. Crea el archivo <code>.env.local</code> siguiendo{' '}
                  <code>docs/configuracion.md</code> y reinicia el servidor.
                </p>
              </>
            ) : session === undefined ? (
              <p role="status">Abriendo las puertas…</p>
            ) : (
              <Login />
            )}
          </section>
        </main>
      )}
    </>
  )
}
