// Resumen de las normas, redactado para la web. La norma que vale es la del foro.
const RULES_URL = 'https://hp-avada-kedavra.foroactivo.com/t58-normas-de-las-misiones-y-formulario'

const SIGN_UPS = [
  'Inscripciones abiertas al menos una semana.',
  'Di cuántos jugadores aceptarás y con qué criterios. No vale elegir por orden de llegada.',
  'Avisa en el mismo tema cuándo cierran las plazas y mantén el formulario al día.',
]

const TURNS = [
  'Dos turnos por semana, en los días que elijas, con hora límite para los jugadores.',
  'Si te saltas un turno, cada jugador cobra 20 grageas. Si además no avisas antes o en las 24 h siguientes, pierdes tu cobro de ese turno.',
  'Dos semanas de turnos sin avisar cierran la misión por inactividad (una sola semana si la fecha onrol alcanzó la real). Solo se puede reactivar una vez, con MP al inspector.',
]

const NORMAL: [string, string[]][] = [
  ['Antes de abrirla', ['Solo si ya aprobaste tu misión de prueba. A partir de ahí no hay límite de turnos ni de jugadores.', ...SIGN_UPS]],
  ['Turnos y ausencias', [...TURNS, 'Abandonar una misión sin reactivarla te deja seis meses de actividad sin poder abrir otra.']],
  [
    'Recompensas de los jugadores',
    [
      '20 grageas por turno, más logros.',
      'Los logros pueden mover el total entre el 40 y el 60 % (30–70 % con más de 40 turnos, 20–80 % con más de 60).',
      'Premios a la excelencia: como mucho uno por cada 5 jugadores. Valen 125 (1–20 turnos), 250 (21–40), 375 (41–60) o 500 (71 o más).',
    ],
  ],
  [
    'Tu recompensa como master',
    [
      'Grageas por turno según jugadores: 2–4: 60. 5–7: 85. 8–10: 100. 11–13: 115. 14–16: 130. 17–19: 145. Se cobran al terminar.',
      '5 Puntos Legendarios por cada 15 turnos masteados (5 hasta el turno 14, 10 del 15 al 29, y así).',
    ],
  ],
  [
    'Para no perder tu condición de master',
    ['Un año sin mastear: examen teórico.', 'Tres años sin mastear: vuelves a la misión de prueba.'],
  ],
]

const TRIAL: [string, string[]][] = [
  [
    'Límites de la prueba',
    [
      'Necesitas al menos tres meses en el foro.',
      'Entre 15 y 25 turnos (lo ideal, 20).',
      'Máximo 4 jugadores. Hasta 6 si al menos 4 son veteranos: tres años en el foro y 4 misiones jugadas o 2 masteadas.',
    ],
  ],
  [
    'Jueces',
    [
      'Hace falta al menos un juez, y estás obligado a aceptar uno.',
      'Si ninguno se apunta, puedes esperar hasta dos semanas tras cerrar las inscripciones.',
    ],
  ],
  [
    'Los dos informes',
    [
      'Uno entre los turnos 9 y 11, y otro al final.',
      'Incluyen: tiradas realizadas, dificultades y por qué las pusiste, fichas de los PNJ importantes y resumen turno por turno.',
      'Los jugadores también entregan una crítica constructiva en esos dos momentos.',
    ],
  ],
  [
    'Qué se evalúa',
    [
      'Ritmo narrativo, uso de los PNJ, libertad de acción y dominio del sistema. No los gustos del juez.',
      'Si no apruebas: cobras solo entre el 25 y el 75 % de tu recompensa y esperas de dos a seis meses de actividad.',
    ],
  ],
  ['Inscripciones', SIGN_UPS],
  ['Turnos y ausencias', TURNS],
]

export default function MissionHelp({ isTrial }: { isTrial: boolean }) {
  return (
    <details className="panel help" open>
      <summary>{isTrial ? 'Normas de la misión de prueba' : 'Normas de las misiones'}</summary>
      {(isTrial ? TRIAL : NORMAL).map(([title, rules]) => (
        <section key={title}>
          <h3>{title}</h3>
          <ul>
            {rules.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
        </section>
      ))}
      <p>
        <a href={RULES_URL} target="_blank" rel="noreferrer">
          Ver las normas completas en el foro
        </a>
      </p>
    </details>
  )
}
