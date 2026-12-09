import type { CSSProperties } from 'react'
import type { Damage, quickAccess } from '../../../lib/npc'

interface Props {
  stats: ReturnType<typeof quickAccess>
  damage?: Damage
  /** Con "formulas" se explica de dónde sale cada número. */
  formulas?: boolean
  overrides?: Record<string, number>
}

/** Combate, vitalidad y recursos de un PNJ, descontando el daño que lleva. */
export default function QuickAccess({ stats, damage, formulas, overrides }: Props) {
  const { combat } = stats
  const { lost = 0, wounds = 0, pendingLost = 0, pendingWounds = 0 } = damage ?? {}
  const stamina = Math.max(0, combat.Aguante - lost)
  const left = combat.Aguante > 0 ? (stamina / combat.Aguante) * 100 : 0

  const tile = (label: string, value: number | string, formula: string, key?: keyof typeof combat, note?: string) => (
    <div className="tile">
      <b>{value}</b>
      <span>{label}</span>
      {note ? (
        <small className="hurt">{note}</small>
      ) : (
        formulas && <small>{key && overrides?.[key] !== undefined ? 'Puesto a mano' : formula}</small>
      )}
    </div>
  )

  return (
    <>
      <h3 className="divider">Combate</h3>
      <div className="tiles">
        {tile('Iniciativa', combat.Iniciativa, 'Percepción + Iniciativa', 'Iniciativa')}
        {tile('Ataque físico', combat['Ataque Físico'], 'Vigor + Pelea', 'Ataque Físico')}
        {tile('Ataque mágico', combat['Ataque Mágico'], 'Poder + Duelo', 'Ataque Mágico')}
        {tile('Defensa', combat.Defensa, '5 + Destreza + Esquivar', 'Defensa')}
        {tile('Lucha física', stats.physicalFight, '(Ataque + Defensa − 5 + Iniciativa) / 3')}
        {tile('Lucha mágica', stats.magicFight, '(Ataque + Defensa − 5 + Iniciativa) / 3')}
      </div>

      <h3 className="divider">Vitalidad</h3>
      <p className="vitality" style={{ '--left': `${left}%` } as CSSProperties}>
        {lost ? `${stamina} / ${combat.Aguante} PA` : `${combat.Aguante} PA`}
      </p>
      {lost > 0 && <p className="hurt">Ha perdido {lost} PA</p>}
      <div className="tiles two">
        {tile('Umbral de heridas', combat['Umbral de Heridas'], 'Etapa + Vigor', 'Umbral de Heridas')}
        {tile(
          'Heridas',
          wounds ? `${Math.max(0, combat.Heridas - wounds)} / ${combat.Heridas}` : combat.Heridas,
          'Etapa + Voluntad',
          'Heridas',
          wounds ? `Sufridas: ${wounds} (penalizador −${wounds})` : undefined,
        )}
      </div>
      {(pendingLost !== 0 || pendingWounds !== 0) && (
        <p className="hurt">
          En el turno abierto: −{pendingLost} PA y {pendingWounds} {pendingWounds === 1 ? 'herida' : 'heridas'}. Se
          aplica al cerrarlo.
        </p>
      )}

      <h3 className="divider">Recursos</h3>
      <div className="tiles two">
        {tile('Puntos de pociones', stats.potionPoints, 'Poder + Pociones')}
        {tile('Puntos de rituales', stats.ritualPoints, 'Poder + Rituales')}
      </div>
    </>
  )
}
