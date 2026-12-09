# Cómo conectar todo

## 1. Supabase
1. Crea un proyecto en el plan **Free** (elige la región más cercana a los jugadores).
2. **SQL Editor** → pega el contenido de `supabase/migrations/0001_profiles_and_keepalive.sql` → **Run**.
3. **Authentication → Sign In / Providers**: desactiva **Allow new users to sign up**. Es importante: sin esto cualquiera podría registrarse.
4. **Authentication → Users → Add user → Create new user**:
   - Email: `admin@avada.local`
   - Contraseña: una larga que solo tú conozcas
   - Marca **Auto Confirm User**
5. Vuelve al **SQL Editor** y ejecuta:
   ```sql
   update public.profiles set role = 'admin' where username = 'admin';
   ```
6. Copia la **Project URL** y la clave **publishable** (Project Settings → API Keys).

### Crear más usuarios (por ahora, desde el panel)
Igual que el paso 4, con `nombre@avada.local`. El nombre debe tener de 3 a 30 caracteres:
minúsculas, números, `.`, `_` o `-`. Si no, Supabase responde "Database error creating new user".

## 2. Probar en tu computadora
1. Copia `.env.example` como `.env.local` y pega la URL y la clave publishable.
2. Ejecuta `npm install` y luego `npm run dev`.
3. Abre la dirección que muestra y entra con usuario `admin`.

## 3. GitHub
Crea un repositorio y sube la carpeta. `.env.local` queda fuera gracias a `.gitignore`.

## 4. Cloudflare Pages
1. **Workers & Pages → Create → Pages → Connect to Git** y elige el repositorio.
2. Build command: `npm run build` · Output directory: `dist`
3. En **Environment variables** añade `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`.
4. Deploy. Cada `git push` vuelve a publicar.

## 5. Keepalive (evita la pausa de Supabase)
Desde la carpeta del proyecto:
```bash
cd workers/keepalive
npx wrangler login
npx wrangler deploy
npx wrangler secret put SUPABASE_URL
npx wrangler secret put SUPABASE_PUBLISHABLE_KEY
```
Después revisa en Cloudflare (Worker `avada-keepalive` → Logs) que aparezca "Keepalive OK".

## Para seguir gratis
- No añadas método de pago ni subas de plan en Supabase.
- Límites a vigilar (Dashboard → Usage): 500 MB de base de datos, 5 GB de transferencia al mes.
- El plan Free no hace copias de seguridad: habrá que programar una cuando existan fichas.
- Si el proyecto llegara a pausarse, se reactiva desde el panel de Supabase.

## 6. Cargar el catálogo (reglas, arcanos, canjes)
El contenido del foro vive en `data/`, que **no se sube a GitHub**. Guarda una copia de esa carpeta.

1. En el **SQL Editor**, ejecuta una sola vez `supabase/migrations/0002_catalog.sql`.
2. Genera los archivos de carga:
   ```powershell
   npm run data:fetch   # descarga las páginas de reglas del foro
   npm run data:build   # crea data/seed/*.sql y muestra avisos si algo no cuadra
   ```
3. Copia cada archivo y ejecútalo en el SQL Editor, en este orden:
   ```powershell
   Get-Content -Raw -Encoding UTF8 data\seed\1_catalog.sql | Set-Clipboard
   Get-Content -Raw -Encoding UTF8 data\seed\2_arcana.sql | Set-Clipboard
   ```

Cuando cambie una regla (una vez al año, más o menos): actualiza `data/` y repite los pasos 2 y 3.
La carga actualiza lo que ya existe sin duplicar, pero **no borra** lo que se haya eliminado o renombrado.

## 7. Personajes y aventuras
Ejecuta una sola vez `supabase/migrations/0003_characters_and_adventures.sql` (después de la 0002).

Mientras no haya pantallas para administrar, los datos se cargan desde el SQL Editor.
Este ejemplo crea un personaje para `admin`, con una misión:

```sql
with personaje as (
  insert into public.characters (user_id, name, current_beans, total_beans)
  select id, 'Personaje de prueba', 150, 400 from public.profiles where username = 'admin'
  returning id
), aventura as (
  insert into public.adventures (kind, title, starts_on)   -- kind: 'mission' o 'event'
  values ('mission', 'Misión de prueba', current_date)
  returning id
)
insert into public.adventure_participants (adventure_id, character_id)
select aventura.id, personaje.id from aventura, personaje;
```

- **Avatar:** columna `avatar_url`, con un enlace `https://` a la imagen.
- **Arcanos inventados:** para que un jugador vea los suyos, el `name` del personaje debe ser idéntico al autor que figura en el arcano.
- **Borrar la prueba:** `delete from public.characters where name = 'Personaje de prueba';` y `delete from public.adventures where title = 'Misión de prueba';`

## 8. Importar fichas (solo admin)
1. Ejecuta una sola vez `supabase/migrations/0004_character_sheets.sql`.
2. En la web: **Administración → Importar ficha**.
3. Pega el código de la ficha (o elige el archivo), pulsa **Leer ficha**, revisa lo marcado,
   elige el jugador y pulsa **Validar y guardar**.

Si ya existe un personaje con ese nombre, su ficha se reemplaza (la bóveda y las misiones se conservan).
Para corregir después: abre la ficha y pulsa **Corregir ficha**.

## 9. Misiones
1. Ejecuta una sola vez `supabase/migrations/0005_missions.sql` en el SQL Editor.
2. En la web: Aventuras → Organización → Nueva aventura.
3. Para 'Administrar' (participantes, escenarios y PNJ), ejecuta una sola vez `supabase/migrations/0006_mission_management.sql`.
4. Para los turnos, ejecuta una sola vez `supabase/migrations/0007_turns.sql`.
5. Para las tiradas y el cierre de turnos, ejecuta una sola vez `supabase/migrations/0008_rolls_and_closing.sql`.
6. Para aplicar el daño de los ataques, ejecuta una sola vez `supabase/migrations/0009_attacks.sql`.
