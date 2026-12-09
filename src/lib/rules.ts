// Reglas fijas del sistema (fórmulas), tomadas de las páginas del foro.
export const DIFFICULTIES = [
  ['Rutinaria', 5],
  ['Fácil', 7],
  ['Moderada', 9],
  ['Complicada', 12],
  ['Difícil', 15],
  ['Heroica', 18],
  ['Épica', 21],
  ['Imposible', 25],
] as const

export const COMBAT_FORMULAS = [
  ['Tirada', '1d10 + Atributo + Habilidad + modificadores'],
  ['Iniciativa', 'Percepción + Iniciativa'],
  ['Ataque mágico', 'Poder + Duelo'],
  ['Ataque físico', 'Vigor + Pelea'],
  ['Defensa', '5 + Destreza + Esquivar'],
  ['Puntos de Aguante', 'Base de la etapa + Vigor + Voluntad'],
  ['Umbral de Heridas', 'Base de la etapa + Vigor'],
  ['Heridas', 'Base de la etapa + Voluntad'],
] as const
