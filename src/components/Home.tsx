import { useEffect, useState } from 'react'
import { getProfile, signOut, type Profile } from '../lib/auth'

export default function Home({ userId }: { userId: string }) {
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined)

  useEffect(() => {
    getProfile(userId).then(setProfile)
  }, [userId])

  return (
    <>
      {profile === undefined ? (
        <p role="status">Consultando el registro…</p>
      ) : profile ? (
        <>
          <h1>Bienvenido al castillo</h1>
          <p className="greeting">{profile.username}</p>
          <p className="subtitle">{profile.role === 'admin' ? 'Administrador' : 'Usuario'}</p>
        </>
      ) : (
        <p className="error" role="alert">
          Entraste, pero no se pudo leer tu perfil. Revisa que la migración SQL esté aplicada.
        </p>
      )}
      <button type="button" onClick={signOut}>
        Cerrar sesión
      </button>
    </>
  )
}
