import { supabase } from './supabase'

// Supabase Auth pide un correo. El jugador solo escribe su usuario
// y aquí le añadimos un dominio ficticio que nunca recibe nada.
const EMAIL_DOMAIN = 'avada.local'

export interface Profile {
  username: string
  role: 'admin' | 'user'
}

/** Devuelve el mensaje de error para mostrar, o `null` si entró bien. */
export async function signIn(username: string, password: string): Promise<string | null> {
  const { error } = await supabase!.auth.signInWithPassword({
    email: `${username.trim().toLowerCase()}@${EMAIL_DOMAIN}`,
    password,
  })
  if (!error) return null
  if (error.code === 'invalid_credentials') return 'Usuario o contraseña incorrectos.'
  if (error.status === 429) return 'Demasiados intentos. Espera un momento.'
  return 'No se pudo conectar con el castillo. Inténtalo de nuevo.'
}

export async function signOut() {
  await supabase!.auth.signOut()
}

export async function getProfile(id: string): Promise<Profile | null> {
  const { data, error } = await supabase!
    .from('profiles')
    .select('username, role')
    .eq('id', id)
    .single()
  return error ? null : (data as Profile)
}
