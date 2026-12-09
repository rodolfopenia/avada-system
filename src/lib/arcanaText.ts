// Lee de la descripción de un arcano los números que menciona (daño y bonos).
// Son propuestas: el texto puede tener condiciones y decide el master.
// Sin dependencias, para poder probarlo solo.

export interface Suggested {
  value: number
  /** "all", "attack", "defense", "initiative" o el nombre de una habilidad. */
  applies: string
}

const plain = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

export function readArcana(description: string, skills: string[]) {
  const hits = plain(description).matchAll(/(?:dano[^.\d]{0,20}|caus\w+\s+(?:\w+\s+)?|sufrira[^.\d]{0,20})(\d+)\s*pas?\b/g)
  const damage = [...new Set([...hits].map((m) => Number(m[1])))]

  const names: [string, string][] = [
    ['ataque', 'attack'],
    ['defensa', 'defense'],
    ['iniciativa', 'initiative'],
    // "Seducción" y "Seducir" comparten el comienzo: basta con las cinco primeras letras.
    ...skills.filter((s) => s !== 'Iniciativa').map((s): [string, string] => [plain(s).slice(0, 5), s]),
  ]
  const modifiers: Suggested[] = []
  // "+2 a sus tiradas de Alerta e Investigación": se mira lo que sigue al número, hasta el punto.
  for (const [, sign, amount, rest] of plain(description).matchAll(/([+\-−–])\s?(\d+)\b([^.;:()+]{0,70})/g)) {
    const after = rest.match(/^\s*(?:adicional\s+)?(?:a|al|en)\s+(.*)/)?.[1]
    if (!after) continue
    const value = (sign === '+' ? 1 : -1) * Number(amount)
    const found = names
      .filter(([word]) => new RegExp(`\\b${word}${word.length < 5 || ['ataque', 'defensa', 'iniciativa'].includes(word) ? '\\b' : ''}`).test(after))
      .map(([, key]) => key)
    if (!found.length && /^(todas?|toda|cualquier)\b/.test(after)) found.push('all')
    for (const applies of found)
      if (Math.abs(value) <= 20 && !modifiers.some((m) => m.value === value && m.applies === applies))
        modifiers.push({ value, applies })
  }
  return { damage, modifiers }
}
