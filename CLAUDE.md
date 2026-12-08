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
- Temática mágica combinando: Hogwarts clásico (oro, velas, pergamino), artes oscuras (esmeralda, niebla) y los colores de las cuatro casas.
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
- Fase 1: login + saludo, para conectar todo. Los pasos de conexión están en [docs/configuracion.md](docs/configuracion.md).

## Comandos
- `npm run dev` — desarrollo local
- `npm run build` — comprueba tipos y genera `dist/`
