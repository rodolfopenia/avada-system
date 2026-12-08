// Cloudflare Worker programado: consulta Supabase para evitar la pausa por inactividad.
export default {
  async scheduled(_event, env) {
    const response = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/keepalive`, {
      method: 'POST',
      headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
      body: '{}',
    })
    // Si falla, la ejecución aparece en rojo en el panel de Cloudflare.
    if (!response.ok) throw new Error(`Keepalive failed: ${response.status}`)
    console.log('Keepalive OK', await response.text())
  },
}
