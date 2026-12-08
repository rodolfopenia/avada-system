import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import MagicBackground from './components/MagicBackground'
import Login from './components/Login'
import Home from './components/Home'

export default function App() {
  // undefined = todavía comprobando si hay sesión guardada
  const [session, setSession] = useState<Session | null | undefined>(undefined)

  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((_event, newSession) => setSession(newSession))
    return () => data.subscription.unsubscribe()
  }, [])

  return (
    <>
      <MagicBackground />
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
          ) : session ? (
            <Home userId={session.user.id} />
          ) : (
            <Login />
          )}
        </section>
      </main>
    </>
  )
}
