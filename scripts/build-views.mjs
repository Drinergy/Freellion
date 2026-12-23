// Builds data/views.json: how often people read about each answer, [worldwide, in the Philippines].
// One day of news must not make an answer famous. So the first number is the reads in 6 hours spread over the year
// without the busiest hour, and the second is on how many of 24 days it was among the pages Filipinos read most.
// Source: Wikimedia's bulk pageview files (CC0). They are read as they arrive and not kept.
// Run after build-data.mjs has filled data/cache, then run build-data.mjs again.
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { createInterface } from 'node:readline'
import { Readable } from 'node:stream'
import { createGunzip } from 'node:zlib'

const CACHE = new URL('../data/cache/', import.meta.url)
const views = new Map()
for (const f of await readdir(CACHE)) {
  let body
  try { body = JSON.parse(await readFile(new URL(f, CACHE), 'utf8')) } catch { continue } // cut off while saving
  for (const b of body.results?.bindings ?? []) if (b.title) views.set(b.title.value.replaceAll(' ', '_'), [[], 0])
}

const failed = []
async function read(url, line) {
  const r = await fetch(url, { headers: { 'user-agent': 'freellion-data/0.1' }, signal: AbortSignal.timeout(300_000) })
  if (!r.ok) return failed.push(`${url}: HTTP ${r.status}`)
  const body = Readable.fromWeb(r.body)
  for await (const l of createInterface({ input: url.endsWith('.gz') ? body.pipe(createGunzip()) : body })) line(l)
}
const world = hour => l => {
  if (!l.startsWith('en ') && !l.startsWith('en.m ')) return
  const [, title, n] = l.split(' ')
  const v = views.get(title)
  if (v) v[0][hour] = (v[0][hour] ?? 0) + +n
}
const philippines = l => {
  const c = l.split('\t')
  if (!c.includes('PH') || !c.includes('en.wikipedia')) return
  const v = views.get(c.find((x, i) => i > 2 && views.has(x)))
  if (v) v[1]++
}
const month = i => String(i).padStart(2, '0')
const jobs = [
  ...[2, 4, 6, 8, 10, 12].map((m, i) => () => read(`https://dumps.wikimedia.org/other/pageviews/2026/2026-${month(m)}/pageviews-2026${month(m)}15-${month((13 + i * 4) % 24)}0000.gz`, world(i))),
  ...Array.from({ length: 24 }, (_, i) => () => read(`https://analytics.wikimedia.org/published/datasets/country_project_page/2026-${month(1 + (i >> 1))}-${i % 2 ? '19' : '05'}.tsv`, philippines)),
]
await Promise.all([0, 1].map(async () => { for (let job; (job = jobs.shift()); ) await job() }))
// Stop before writing: missing reads would quietly change every Tier.
if (failed.length) { console.error('Nothing written. Failed:\n' + failed.join('\n')); process.exit(1) }

const steady = hours => hours.reduce((a, b) => a + b, 0) - Math.max(0, ...hours.filter(Boolean))
const out = Object.fromEntries([...views].map(([t, [hours, days]]) => [t, [steady(hours), days]]).filter(([, v]) => v[0] || v[1]).sort(([a], [b]) => (a < b ? -1 : 1)).map(([t, v]) => [t.replaceAll('_', ' '), v]))
await writeFile(new URL('../data/views.json', import.meta.url), JSON.stringify(out).replaceAll('],', '],\n'))
console.log(Object.keys(out).length, 'of', views.size, 'read somewhere,', Object.values(out).filter(v => v[1]).length, 'in the Philippines')
