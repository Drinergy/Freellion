// Builds supabase/seed.sql, one Prompt per line, from Wikidata, Wikipedia reading counts and two surveys.
// Network results are kept in data/cache; delete that folder to refresh them.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { prompts, packs } from '../data/prompts.mjs'

const CACHE = new URL('../data/cache/', import.meta.url)
await mkdir(CACHE, { recursive: true })

async function get(url, accept = 'application/json') {
  const file = new URL(createHash('sha1').update(url).digest('hex') + '.json', CACHE)
  try { return JSON.parse(await readFile(file, 'utf8')) } catch {}
  for (let tries = 0; ; tries++) {
    try {
      const r = await fetch(url, { headers: { accept, 'user-agent': 'freellion-data/0.1' }, signal: AbortSignal.timeout(40_000) })
      if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { wait: +r.headers.get('retry-after') * 1000 })
      const body = await r.json()
      await writeFile(file, JSON.stringify(body))
      return body
    } catch (e) {
      if (tries === 4) throw e
      await new Promise(done => setTimeout(done, e.wait || 2000 * 2 ** tries))
    }
  }
}

async function pool(items, size, work) {
  const queue = [...items.entries()]
  await Promise.all(Array.from({ length: size }, async () => {
    for (let next; (next = queue.shift()); ) await work(next[1], next[0])
  }))
}
const chunks = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n))

const readJson = async name => JSON.parse(await readFile(new URL('../data/' + name, import.meta.url), 'utf8'))
const views = await readJson('views.json') // from build-views.mjs: title -> [worldwide, in the Philippines]
const { said } = await readJson('surveys.json')

// 1. The items that answer each prompt, with every name they go by
const fame = (wikis, facts, world, ph) => Math.log1p(wikis) + 0.5 * Math.log1p(facts) + 0.5 * Math.log1p(world) + 0.7 * Math.log1p(ph)
const found = new Map()
const failed = []
const PACK = { food: 'food', geo: 'geography', mov: 'movies', mus: 'music', ani: 'animals', spo: 'sports', vid: 'games', sci: 'science', bra: 'brands' }
await pool(prompts.filter(p => p.where), 3, async p => {
  const query = `SELECT ?i ?n ?facts (SAMPLE(?en) AS ?label) (SAMPLE(?mul) AS ?any) (SAMPLE(?t) AS ?title) (GROUP_CONCAT(DISTINCT ?alt; separator="|") AS ?alts) WHERE {
    { SELECT DISTINCT ?i ?n ?facts WHERE { ${p.where} ?i wikibase:sitelinks ?n; wikibase:statements ?facts. FILTER(?n >= ${p.min}) } ORDER BY DESC(?n) DESC(?facts) LIMIT ${p.most ?? 400} }
    OPTIONAL { ?i rdfs:label ?en. FILTER(LANG(?en) = "en") }
    OPTIONAL { ?i rdfs:label ?mul. FILTER(LANG(?mul) = "mul") }
    OPTIONAL { ?i skos:altLabel ?alt. FILTER(LANG(?alt) IN ("en", "mul")) }
    OPTIONAL { ?page schema:about ?i; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?t. }
  } GROUP BY ?i ?n ?facts`
  try {
    const r = await get('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(query))
    found.set(p.id, r.results.bindings.map(b => ({
      fame: fame(+b.n.value, +b.facts.value, ...(views[b.title?.value] ?? [0, 0])),
      title: b.title?.value,
      label: (b.label ?? b.any)?.value,
      aliases: [b.any?.value, ...(b.alts?.value ?? '').split('|')].filter(Boolean),
    })))
  } catch (e) { failed.push(`${p.id}: ${e.message}`) }
})
// Stop before writing: loading a seed with missing answers would delete the good ones.
if (failed.length) { console.error('Nothing written. Failed:\n' + failed.join('\n')); process.exit(1) }

// 2. Tiers. Fame is how many wikis cover an answer, how much Wikidata records about it, and how often people read about it.
const CUTS = [0.1, 0.3, 0.6, 0.9]
const tierAt = (rank, total, deep = 120) => {
  const share = (rank + 0.5) / Math.min(total, deep) // in a long list, everything past `deep` is a Freellion
  const t = CUTS.findIndex(c => share < c)
  return t < 0 ? 4 : t
}
const plain = s => (s[0].toUpperCase() + s.slice(1)).replace(/\s*\([^)]*\)\s*$/, '').replace(/\s+(PDO|PGI|PAT|TSG)$/, '').trim()
const ROMAN = { II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12, XIII: 13, XIV: 14, XV: 15, XVI: 16 }
// Shorter ways to say a name: without "Lake", or for a movie, without the series name or "Part".
function shorter(p, name) {
  const out = p.strip ? [name.replace(p.strip, '')] : []
  if (/-movie$|^mov-/.test(p.id)) {
    const digits = name.replace(/\b(part|volume|vol\.?|episode)\s+/i, '').replace(/\b(II|III|IV|V|VI)\b/, r => ROMAN[r])
    out.push(digits, ...(/: | – /.test(name) ? [name.split(/: | – /)[0], name.split(/: | – /).at(-1)] : []))
  }
  if (p.id.startsWith('vid-')) out.push(name.replace(/\b[IVX]{2,}\b|(?<=Fantasy )[VX]\b/g, r => ROMAN[r] ?? r))
  // "Burnout 3" for "Burnout 3: Takedown".
  if (p.numbered && p.id.startsWith('vid-')) out.push(...[name, out.at(-1)].flatMap(n => /^.+ (\d+|[IVX]+)(?=: )/.exec(n)?.[0] ?? []))
  return out
}
const plural = s => /[ml]ouse$/i.test(s) ? s.slice(0, -4) + 'ice' : /wolf$/i.test(s) ? s.slice(0, -1) + 'ves'
  : /[^aeiou]y$/.test(s) ? s.slice(0, -1) + 'ies' : /(s|x|ch|sh)$/.test(s) ? s + 'es' : s + 's'
const named = (p, s) => p.rename === 'strip' ? s.replace(p.strip, '') : p.rename?.[s] ?? s
const lines = []
for (const p of prompts) {
  const drop = new Set((p.drop ?? []).map(s => s.toLowerCase()))
  const seen = new Map()
  const list = (found.get(p.id) ?? [])
    .map(x => ({ ...x, aliases: p.titles ? [...x.aliases, x.label] : x.aliases, label: p.titles && x.title ? named(p, plain(x.title)) : x.label && named(p, plain(x.label)) }))
    .filter(x => x.label && !/^Q\d+$|^list of /i.test(x.label) && !p.skip?.test(x.label) && !drop.has(x.label.toLowerCase()) && !(x.title && drop.has(x.title.toLowerCase())))
    .sort((a, b) => b.fame - a.fame)
    .filter(x => !seen.has(x.label.toLowerCase()) && seen.set(x.label.toLowerCase(), 1))
  const answers = list.map((x, i) => ({
    label: x.label,
    tier: p.numbered?.test(x.label) ? 2 : Math.max(p.floor ?? 0, tierAt(i, list.length, p.deep)),
    aliases: [...new Set([...x.aliases, x.title && plain(x.title), ...shorter(p, x.label)].filter(a => a && a !== x.label && !p.skip?.test(a)))],
  }))
  const bare = s => s.toLowerCase().replace(/^the\s+|[^\p{L}\p{N}]/gu, '')
  // Answers that surveyed people gave move halfway to how common they were. The surveys are British and American.
  for (const [body, common] of Object.entries(said[p.id] ?? {})) {
    const a = answers.find(a => [a.label, ...a.aliases].some(x => bare(x) === bare(body)))
    if (a && common < a.tier) a.tier = Math.floor((a.tier + common) / 2)
  }
  // Hand-set answers correct one we have, or join the list.
  const same = (a, b) => a.toLowerCase() === b.toLowerCase()
  for (const [label, tier, ...aliases] of p.add ?? []) {
    const known = answers.find(a => same(a.label, label)) ?? answers.find(a => a.aliases.some(x => same(x, label)))
    if (known) {
      if (p.titles && !same(known.label, label)) { known.aliases.push(known.label); known.label = label }
      known.tier = tier; known.aliases.push(...aliases)
    }
    else answers.push({ label, tier, aliases: p.titles ? [...aliases, ...shorter(p, label)] : aliases })
    // A spelling set by hand belongs to that answer alone.
    if (p.titles) for (const a of answers) if (!same(a.label, label)) a.aliases = a.aliases.filter(x => ![label, ...aliases].some(y => bare(x) === bare(y)))
  }
  // Short words get no typo allowance, so "apples" would miss "Apple".
  if (p.plural) for (const a of answers) a.aliases.push(plural(a.label))
  if (p.id === 'bra-hotel') for (const a of answers) {
    const name = a.label.replace(/^hotel | hotels?$/gi, '')
    a.aliases.push(`${name} Hotel`, `Hotel ${name}`)
  }
  lines.push(JSON.stringify({ id: p.id, pack: PACK[p.id.split('-')[0]], text: p.text, like: p.like, answers }))
  console.log(p.id.padEnd(20), String(answers.length).padStart(4), '|', answers.slice(0, 5).map(a => a.label).join(', '), '...', answers.slice(-3).map(a => a.label).join(', '))
}
// Anyone can edit Wikidata, so a label must never be able to close the $json$ quote.
await writeFile(new URL('../supabase/seed.sql', import.meta.url), `insert into game.packs values ${packs.map(([slug, name], i) => `('${slug}', '${name}', ${i + 1})`).join(', ')}
  on conflict (slug) do update set name = excluded.name, sort = excluded.sort;
update game.prompts set live = false;\n` + lines.map(l => `select game.load_prompt($json$${l.replaceAll('$', '\\u0024')}$json$);\n`).join(''))
