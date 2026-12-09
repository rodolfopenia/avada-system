// Navegación con la parte "#/..." de la dirección: funciona en un sitio estático sin librerías.
import { useSyncExternalStore } from 'react'

const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

/** Devuelve la ruta actual sin "#/", por ejemplo "misiones". */
export const useRoute = () => useSyncExternalStore(subscribe, () => window.location.hash.replace(/^#\/?/, ''))
