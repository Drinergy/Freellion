import { execFile } from 'node:child_process'
import { access, cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { build as buildSite } from 'vite'
import { openDb } from '../dev/local-db.mjs'
import { countVisits } from '../src/analytics.ts'

// Runs the real script in a copy of the project, with a made-up internet and no waiting between retries.
let dir
before(async () => {
  dir = await mkdtemp(join(tmpdir(), 'freellion-'))
  const root = new URL('..', import.meta.url).pathname
  await cp(root + 'scripts', join(dir, 'scripts'), { recursive: true })
  await cp(root + 'data', join(dir, 'data'), { recursive: true, filter: f => !f.endsWith('/cache') })
  await cp(root + 'supabase/migrations', join(dir, 'supabase/migrations'), { recursive: true })
})
after(() => rm(dir, { recursive: true }))
const seed = () => join(dir, 'supabase/seed.sql')
const run = (script, reply) => new Promise(done => {
  const stub = `const later = setTimeout; globalThis.setTimeout = (f, ms, ...a) => later(f, 0, ...a); globalThis.fetch = async () => (${reply})`
  execFile(process.execPath, ['--import', 'data:text/javascript,' + encodeURIComponent(stub), join(dir, 'scripts', script)], e => done(e?.code ?? 0))
})

const build = reply => run('build-data.mjs', reply)

test('a failed download writes nothing', async () => {
  assert.equal(await build('{ ok: false, status: 503, headers: { get: () => null } }'), 1)
  await assert.rejects(access(seed()))

  const views = join(dir, 'data/views.json'), before = await readFile(views, 'utf8')
  await mkdir(join(dir, 'data/cache'), { recursive: true })
  await writeFile(join(dir, 'data/cache/a.json'), '{"results":{"bindings":[{"title":{"value":"Ramen"}}]}}')
  assert.equal(await run('build-views.mjs', '{ ok: false, status: 503 }'), 1)
  assert.equal(await readFile(views, 'utf8'), before)
})

test('a hostile Wikidata name stays plain text', async () => {
  const evil = 'x$json$); drop table game.rejected; select ($json$1'
  const body = { results: { bindings: [{ n: { value: '50' }, facts: { value: '50' }, label: { value: evil } }] } }
  assert.equal(await build(`{ ok: true, json: async () => (${JSON.stringify(body)}) }`), 0)
  const db = await openDb()
  await db.exec(await readFile(seed(), 'utf8'))
  assert.ok((await db.query("select to_regclass('game.rejected') t")).rows[0].t)
  assert.ok((await db.query('select 1 from game.answers where lower(label) = lower($1)', [evil])).rows.length > 0)
  assert.equal((await db.query("select look_alike from game.prompts where id = 'mus-queen'")).rows[0].look_alike, 'song', 'the look-alike set reaches the seed')
  await db.close()
})

test('every page in the sitemap is published, with its own address and a share image', async () => {
  const site = join(dir, 'site')
  await buildSite({ logLevel: 'silent', build: { outDir: site, emptyOutDir: true } })
  const pages = [...(await readFile(join(site, 'sitemap.xml'), 'utf8')).matchAll(/<loc>(.+?)<\/loc>/g)].map(m => m[1])
  assert.deepEqual(pages.map(p => new URL(p).pathname), ['/', '/how-to-play/', '/changelog/', '/privacy/', '/terms/'])
  for (const page of pages) {
    const html = await readFile(join(site, new URL(page).pathname, 'index.html'), 'utf8')
    assert.ok(html.includes(`<link rel="canonical" href="${page}" />`), page)
    if (new URL(page).pathname === '/') assert.ok(!html.includes('property="og:url"'), 'Facebook would drop ?challenge= from shared links')
    await access(join(site, new URL(html.match(/og:image" content="(.+?)"/)[1]).pathname))
  }
  const { version } = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
  const notes = await readFile(join(site, 'changelog/index.html'), 'utf8')
  assert.equal(notes.match(/<h2>Version (.+?)<\/h2>/)[1], version, 'the newest notes are for the version the home page shows')
})

test('visit counts never get login tokens or challenge IDs', t => {
  t.after(() => { delete globalThis.window; delete globalThis.document })
  globalThis.window = {}
  globalThis.document = { createElement: () => ({}), head: { append() {} } }
  countVisits()
  const { beforeSend } = Object.fromEntries(window.vaq)
  assert.deepEqual(beforeSend({ type: 'pageview', url: 'https://x.test/privacy/?challenge=1#access_token=2' }), { type: 'pageview', url: 'https://x.test/privacy/' })
})
