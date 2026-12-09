// Descarga las páginas de reglas del foro a data/forum/ (carpeta ignorada por git).
// Uso: npm run data:fetch
import { mkdir, writeFile } from 'node:fs/promises'
import { FORUM_PAGES, forumDir } from './forum-pages.mjs'

await mkdir(forumDir, { recursive: true })

for (const [name, url] of Object.entries(FORUM_PAGES)) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url} respondió ${response.status}`)
  await writeFile(new URL(`${name}.html`, forumDir), Buffer.from(await response.arrayBuffer()))
  console.log('Descargada:', name)
}
