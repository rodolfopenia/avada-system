const BASE = 'https://hp-avada-kedavra.foroactivo.com/'

export const FORUM_PAGES = {
  backgrounds: `${BASE}t23036-4-los-trasfondos`,
  magic: `${BASE}t23038-5-la-magia`,
  special: `${BASE}t23040-6-reglas-especiales`,
  combat: `${BASE}t23395-sistema-de-combate`,
  rolls: `${BASE}t23394-base-del-sistema-tiradas`,
}

export const forumDir = new URL('../data/forum/', import.meta.url)
