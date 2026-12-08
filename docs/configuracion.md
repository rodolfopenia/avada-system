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
