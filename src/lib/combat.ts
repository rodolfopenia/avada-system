// Fórmulas del sistema de combate. Sin dependencias, para poder probarlas solas.

/**
 * Reparte el daño de un ataque.
 * Si iguala o supera la Defensa: +1 de efecto por punto de más, hasta el doble.
 * Si queda por debajo hay Contra: 25 % por cada punto (máximo 100 %), redondeando hacia abajo.
 */
export function attackDamage(input: {
  total: number
  defense: number
  damage: number
  /** Ventaja por iniciativa y otros ajustes: se suman al final, solo si acierta. */
  extra: number
  /** Las criaturas mágicas ni hacen ni sufren Contras. */
  noCounter: boolean
}) {
  const { total, defense, damage, extra, noCounter } = input
  const margin = total - defense
  if (margin >= 0)
    return { margin, percent: 0, target: Math.max(0, damage + Math.min(margin, damage) + extra), attacker: 0 }
  if (noCounter || damage <= 0) return { margin, percent: 0, target: 0, attacker: 0 }
  const percent = Math.min(-margin, 4) * 25
  const attacker = Math.floor((damage * percent) / 100)
  return { margin, percent, target: damage - attacker, attacker }
}

/**
 * Heridas que causa un golpe.
 * Con Aguante: una por cada vez que el golpe alcanza el Umbral.
 * Por debajo de 0: una por cada medio Umbral (hacia arriba) acumulado.
 * Si el golpe cruza el 0, se toma la mayor de las dos cuentas.
 */
export function woundsFrom(staminaLeft: number, threshold: number, damage: number) {
  if (damage <= 0 || threshold <= 0) return 0
  const half = Math.ceil(threshold / 2)
  const below = (stamina: number) => Math.floor(Math.max(0, -stamina) / half)
  const accumulated = below(staminaLeft - damage) - below(staminaLeft)
  return staminaLeft > 0 ? Math.max(Math.floor(damage / threshold), accumulated) : accumulated
}

/** +1 de efecto por cada 2 puntos de iniciativa por encima del objetivo. */
export const initiativeEdge = (attacker: number, target: number) => Math.max(0, Math.floor((attacker - target) / 2))
