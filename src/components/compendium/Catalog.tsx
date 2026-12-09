import type { ReactNode } from 'react'
import { Advantages, Backgrounds } from './Backgrounds'
import Attributes from './Attributes'
import Combat from './Combat'
import Exchanges from './Exchanges'
import Magic from './Magic'

const SECTIONS: Record<string, [string, (props: { shelf?: string }) => ReactNode]> = {
  arcanos: ['Biblioteca de arcanos', Magic],
  canjes: ['Canjes', Exchanges],
  atributos: ['Atributos y habilidades', Attributes],
  trasfondos: ['Trasfondos', Backgrounds],
  ventajas: ['Ventajas', Advantages],
  combate: ['Combate', Combat],
}

export default function Catalog({ route }: { route: string }) {
  const [name, shelf] = route.split('/')
  const section = SECTIONS[name]
  if (!section) return <p className="panel">Esta sala no existe. Usa el menú para volver.</p>
  const [title, Section] = section
  return (
    <>
      <h1>{title}</h1>
      <Section shelf={shelf} />
    </>
  )
}
