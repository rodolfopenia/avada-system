# Avada System

Sistema de apoyo para el foro de rol escrito [Harry Potter Avada Kedavra](https://hp-avada-kedavra.foroactivo.com/).
Sirve para actualizar fichas de personaje y manejar las tiradas (base 1d10). Resumen de reglas: [docs/sistema-de-rol.md](docs/sistema-de-rol.md).

## Cómo trabajar con el usuario
- Responder en español.
- Es su primera vez con Supabase y conoce poco de frontend: explicar de forma sencilla.
- Antes de programar algo nuevo, preguntar lo que no esté decidido.

## Restricciones (no negociables)
- Todo debe ser **gratuito**: Supabase plan Free, Cloudflare Pages plan Free.
- Solo se programa **frontend**. Backend y base de datos son de Supabase (SQL, RLS y, si hace falta, Edge Functions).
- Sitio **estático y ligero**. Pensar antes de añadir dependencias.
- El repositorio de GitHub es **público**: nunca subir `.env`, claves `secret`/`service_role`, contraseñas ni datos de usuarios. Tampoco imágenes, logos o tipografías oficiales de Harry Potter (la web es privada, pero el repo no).

## Stack
React + Vite + TypeScript, `@supabase/supabase-js`, CSS propio, fuentes autoalojadas (`@fontsource`).

## Diseño
- **Solo modo oscuro.** Español únicamente. Responsive (móvil y escritorio).
- Estilo: tema **"PAM · oficial"** tomado del trabajo de una compañera (`data/estilos.html`, no se sube): azul noche `#171a2b`, oro viejo `#b49768`, rosa `#cf94a3`, texto crema; títulos Cormorant Garamond en cursiva, cuerpo Nunito, botones y pestañas en píldora, cielo de estrellas quieto. Reemplaza a los temas anteriores (verde y obsidiana con brillos). Los colores de las casas solo aparecen en el login.
- Mejora de UI/UX en curso: primero estilos (hecho); ahora reorganizar pantalla por pantalla. Preferencia: formulario a la izquierda y vista previa a la derecha; marcar con clics (barras de nivel, píldoras) como en un videojuego de rol en vez de muchos campos; listas largas filtradas por pasos.
- Ficha de PNJ (`components/adventures/npc/`, cálculos en `src/lib/npc.ts`): valores calculados desde atributos, habilidades y etapa, corregibles a mano; trasfondos y ventajas solo del catálogo. Cada categoría general de trasfondo se elige una sola vez (usos) y sus específicas cuelgan de ella (bono). Los poderes propios exigen descripción. La lista de PNJ muestra solo combate, vitalidad y recursos, con el daño recibido (el del turno abierto, aparte). Se guarda en `npcs.data` sin migración.
- Niveles de arcano, siempre en este orden y con este color: Doméstico (gris), Básico (amarillo), Intermedio (verde), Avanzado (morado), Legendario (naranja). Los arcanos se muestran como tarjetas agrupadas por nivel (`ArcanaGrid`).
- Menú lateral con grupos y subgrupos plegables (`components/layout/menu.ts`); solo queda abierto el que se usa.
- Animaciones suaves; respetar `prefers-reduced-motion`.

## Usuarios y roles
- Unos 10 usuarios con ~2 personajes cada uno. Soportar al menos 20 concurrentes; poco movimiento.
- Login con **usuario y contraseña**. No hay registro público. Debe existir un administrador desde el inicio.
- Roles del sistema: `admin`, `user`.
- Roles de la plataforma: Personaje, Master, Juez. **Pendiente de definir** (si son del usuario o del personaje, y qué puede hacer cada uno). Aún no están en la base de datos.

## Decisiones técnicas
- **Idioma del código:** inglés para la base de datos (tablas, columnas, funciones, políticas, valores) y para la aplicación (componentes, archivos, variables, clases CSS). Español para los textos que ve el usuario, los comentarios y la documentación.
- Supabase Auth exige correo: internamente el usuario `x` es `x@avada.local` ([src/lib/auth.ts](src/lib/auth.ts)). No se envían correos; las contraseñas las restablece el admin.
- Los cambios de base de datos van como archivos nuevos en `supabase/migrations/`. Toda tabla lleva RLS activado y `grant` explícitos.
- El plan Free pausa el proyecto tras una semana sin actividad: el Worker [workers/keepalive/](workers/keepalive/) llama a la función `keepalive()` cada 6 horas.
- Se usa la clave `publishable` (no las antiguas `anon`/`service_role`).

## Estado
- Fase 1 (hecha): login + saludo, desplegado en https://avada-system.pages.dev/. Conexión: [docs/configuracion.md](docs/configuracion.md).
- Fase 2 (programada, falta cargar en Supabase): catálogo base (`0002_catalog.sql`) y pantalla Compendio. El contenido sale de `data/` (ignorada por git: nunca subirla ni copiar textos del foro al código) con `npm run data:fetch` y `npm run data:build`.
- Los arcanos inventados son privados: los ve el admin y el dueño del personaje cuyo `name` coincide con `author_name` (seguro solo mientras los jugadores no puedan crear ni renombrar personajes).
- Los datos vienen de PAM (`E:\Projects\PAM`), app de otras personas: solo lectura.
- Fase 3 (en curso): layout con navbar y menú lateral (rutas `#/...` en `src/lib/router.ts`), inicio con personajes, bóveda, misiones y acontecimientos (`0003_characters_and_adventures.sql`, solo lectura; datos cargados por SQL).
- Fichas: lector del modelo estándar del foro en `src/lib/sheet/parseSheet.ts` (prueba: `npm run sheet:read -- archivo`). No adivina: lo que no coincide con el catálogo se marca para revisión. Las fichas son datos de jugadores: nunca subirlas al repositorio.
- Cada usuario puede tener N personajes.
- Por ahora solo el admin importa, valida y corrige fichas (`#/importar`, `0004_character_sheets.sql`). Editar la ficha campo a campo desde la web queda para después. Los jugadores no pueden crear ni renombrar personajes.
- Aventuras → Organización (`0005_missions.sql`): cualquier usuario crea misiones (normal o de prueba) y obtiene el código para el foro. Acontecimientos, para después. Solo podrá ser participante un personaje con la ficha ya cargada.
- Administrar misión (`0006_mission_management.sql`), plan en 4 entregas: (1, hecha) participantes y recursos, escenarios, PNJ; (2, hecha) turnos (`0007_turns.sql`); (3, hecha) tiradas **dentro del turno** (`0008_rolls_and_closing.sql`, `0009_attacks.sql`): habilidad, iniciativa y ataque; la web propone el daño (fórmulas en `src/lib/combat.ts`) y el master lo corrige y aplica. Reto de lucha, maniobras, barreras y variación de hechizos no están automatizados; (4) informe, privado del master hasta que lo publique al juez.
- El master ve de un participante solo una copia (`snapshot`): datos de juego y descripciones física y psicológica, nunca historia ni multicuentas. Los recursos **solo** cambian desde un turno (no hay otra forma de editarlos); poción o ritual básico cuesta 1 punto, intermedio 2, avanzado 3. Posteo: 25 grageas en las primeras 24 h del turno, 15 en las últimas 12 h, 20 el resto; ausencia (justificada o no) no suma; las grageas se acumulan con el posteo y la ficha no cambia hasta que se diseñen las recompensas.
- Tiradas: azar generado en Supabase (`make_roll`); las relanzadas o anuladas solo las ve el master. Punto de Destino = dado 10; Proeza gasta un Punto de Destino. El master marca los bonos (tope +7, +10 con trasfondos).
- Un turno abierto es un borrador: se aplica al **cerrarlo**. Los jugadores no deben ver nada de un turno hasta que se publique (solo verán su seguimiento por turno, lo ganado y sus recursos; nunca tiradas, justificaciones ni consecuencias; pantalla pendiente). El posteo se marca en un clic: rápido, normal, lento, ausente o justificada.
- Pantalla de turnos (`TurnBoard.tsx`): fechas como título; a la izquierda Posteos, escenas (grupos o personas, "A, B y C") y Gastos y curaciones; a la derecha lo elegido. Entregas: (1, hecha) esta disposición; (2, hecha, `0010_effects_and_rest.sql`; efectos en `src/lib/effects.ts`, lectura de arcanos en `src/lib/arcanaText.ts`: propone daño y bonos desde la descripción, decide el master) tirada Ninguna/Simple con bonos por personaje, modificadores en escenarios, efectos que pasan de turno (de arcanos y talentos, sacados de sus descripciones) y Descansar (devuelve PA, confirma el master); (3) Combate, una ronda por turno, el master elige los PNJ; (4) reto de lucha. En tiradas simples: "pierde al fallar" + "extra por grado de fracaso" cuentan como un solo golpe.
- La ayuda de normas (`MissionHelp.tsx`) es un resumen propio; las normas del foro cambian poco.
- Pendiente de diseñar: Mis bóvedas, recompensas y tiradas.

## Comandos
- `npm run dev` — desarrollo local
- `npm run build` — comprueba tipos y genera `dist/`
