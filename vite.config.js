import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { json } from 'node:stream/consumers'

// Without Supabase keys, `npm run dev` answers the same calls from Postgres on this computer.
const localBackend = url => ({
  name: 'local-backend',
  apply: 'serve',
  async configureServer(server) {
    const { openDb, rpc } = await import('./dev/local-db.mjs')
    const db = await openDb({ url, seed: true })
    server.httpServer?.once('close', () => db.close())
    server.middlewares.use('/__local', async (req, res) => {
      const reply = (code, body) => res.writeHead(code, { 'content-type': 'application/json' }).end(JSON.stringify(body ?? null))
      try {
        if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json') return reply(400, { message: 'Bad call' })
        const [, who, fn] = req.url.split('/')
        const player = req.headers['x-player']
        const role = who === 'service' ? 'service_role' : player ? 'authenticated' : 'anon'
        reply(200, await rpc(db, role, player, fn, await json(req), req.headers['x-guest'] === '1'))
      } catch (e) { reply(400, { message: e.message }) }
    })
  },
})

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  return {
    plugins: [react(), !env.VITE_SUPABASE_URL && localBackend(env.LOCAL_DATABASE_URL || 'postgres://postgres@127.0.0.1:5432/freellion')],
    build: { rolldownOptions: { input: ['index.html', 'how-to-play/index.html', 'changelog/index.html', 'privacy/index.html', 'terms/index.html'] } },
    server: { port: 5173, strictPort: true, watch: { ignored: ['**/data/**', '**/.local-db/**'] } },
  }
})
