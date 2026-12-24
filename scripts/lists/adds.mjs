// Usage, from the repo root: node scripts/lists/adds.mjs food   (a pack prefix or Prompt ids)
// Checks that every name and alias you set with `add` finds an answer with the Tier you gave it. Prints the ones that do not:
// an alias that belongs to another answer, or a later `add` that renamed or moved it.
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
const { prompts } = await import(pathToFileURL(process.cwd() + '/data/prompts.mjs'))
const ids = process.argv.slice(2)
const norm = s => s.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g, '').replace(/[øłđ]/g, c => ({ ø: 'o', ł: 'l', đ: 'd' })[c]).replace(/^\s*(the|a|an|ang)\s+/, '').replace(/&/g, ' and ').replace(/[^a-z0-9]/g, '')
const seed = new Map([...readFileSync('supabase/seed.sql', 'utf8').matchAll(/\$json\$(.*)\$json\$/g)].map(m => JSON.parse(m[1])).map(p => [p.id, p]))
for (const p of prompts) {
  if (!ids.some(i => p.id === i || i === p.id.split('-')[0]) || !seed.has(p.id)) continue
  const all = seed.get(p.id).answers
  const by = new Map()
  for (const a of all) for (const s of a.aliases) if (!by.has(norm(s))) by.set(norm(s), a)
  for (const a of all) by.set(norm(a.label), a)
  const bad = []
  for (const [label, tier, ...aliases] of p.add ?? []) for (const s of [label, ...aliases]) {
    const a = by.get(norm(s))
    if (a?.tier !== tier || (s === label && a.label !== label)) bad.push(`${s} T${tier} -> ${a ? `${a.label} T${a.tier}` : 'nothing'}`)
  }
  if (bad.length) console.log(`\n## ${p.id}\n` + bad.join(' | '))
}
