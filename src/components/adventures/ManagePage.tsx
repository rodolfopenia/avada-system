import { getMasteredMissions } from '../../lib/adventures'
import { Load } from '../compendium/shared'
import Npcs from './Npcs'
import Participants from './Participants'
import Scenarios from './Scenarios'
import Turns from './Turns'

const TABS = { participantes: 'Participantes', turnos: 'Turnos', escenarios: 'Escenarios', pnj: 'PNJ' }

export default function ManagePage({ userId, id, tab = 'participantes' }: { userId: string; id: string; tab?: string }) {
  return (
    <Load from={() => getMasteredMissions(userId)} error="No se pudo consultar la misión.">
      {(missions) => {
        const mission = missions.find((m) => String(m.id) === id)
        if (!mission) return <p className="panel">Esta misión no existe o no la diriges tú.</p>
        return (
          <>
            <h1>{mission.title}</h1>
            <nav className="shelves" aria-label="Partes de la misión">
              {Object.entries(TABS).map(([key, label]) => (
                <a key={key} href={`#/administrar/${id}/${key}`} aria-current={key === tab ? 'page' : undefined}>
                  {label}
                </a>
              ))}
            </nav>
            {tab === 'turnos' ? (
              <Turns adventureId={mission.id} />
            ) : tab === 'escenarios' ? (
              <Scenarios adventureId={mission.id} />
            ) : tab === 'pnj' ? (
              <Npcs adventureId={mission.id} />
            ) : (
              <Participants mission={mission} />
            )}
          </>
        )
      }}
    </Load>
  )
}
