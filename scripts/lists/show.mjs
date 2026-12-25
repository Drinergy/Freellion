// Usage, from the repo root: node scripts/lists/show.mjs food-tea food-rice [--aliases] [seed file]
// Prints each Prompt's full list by Tier, as the game will see it.
import { readFileSync } from 'node:fs'
const args = process.argv.slice(2)
const seed = args.find(a => a.endsWith('.sql')) ?? 'supabase/seed.sql'
const ids = args.filter(a => !a.startsWith('--') && a !== seed)
for (const l of readFileSync(seed, 'utf8').split('\n')) {
  const m = l.match(/\$json\$(.*)\$json\$/)
  if (!m) continue
  const p = JSON.parse(m[1])
  if (!ids.some(i => p.id === i || i === p.id.split('-')[0])) continue
  console.log(`\n## ${p.id} "${p.text}" ${p.like ?? ''} (${p.answers.length})`)
  for (let t = 0; t < 5; t++) {
    const at = p.answers.filter(a => a.tier === t)
    console.log(`T${t} (${at.length}): ` + at.map(a => a.label + (args.includes('--aliases') && a.aliases.length ? ` [${a.aliases.join('; ')}]` : '')).join(' | '))
  }
}
