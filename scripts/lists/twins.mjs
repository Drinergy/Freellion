// Usage, from the repo root: node scripts/lists/twins.mjs food-tea   (or a whole pack: food)
// Prints pairs where one answer's label is also a spelling of another: often the same thing listed twice.
import { readFileSync } from 'node:fs'
const ids = process.argv.slice(2)
const norm = s => s.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g, '').replace(/^\s*(the|a|an|ang)\s+/, '').replace(/&/g, ' and ').replace(/[^a-z0-9]/g, '')
for (const m of readFileSync('supabase/seed.sql', 'utf8').matchAll(/\$json\$(.*)\$json\$/g)) {
  const p = JSON.parse(m[1])
  if (!ids.some(i => p.id === i || i === p.id.split('-')[0])) continue
  const by = new Map()
  for (const a of p.answers) for (const s of a.aliases) by.set(norm(s), [...(by.get(norm(s)) ?? []), a])
  const out = p.answers.flatMap(a => (by.get(norm(a.label)) ?? []).filter(b => b !== a).map(b => `${a.label} (T${a.tier}) = ${b.label} (T${b.tier})`))
  if (out.length) console.log(`\n## ${p.id}\n` + out.join(' | '))
}
