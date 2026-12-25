// Usage, from the repo root: node scripts/lists/try.mjs food-tea "chai, boba, lipton" food-rice "lugaw, sushi"
// Types each guess into the real game rules (in memory) and prints the answer and Tier it finds, or -- when refused.
import { pathToFileURL } from 'node:url'
const { openDb } = await import(pathToFileURL(process.cwd() + '/dev/local-db.mjs'))
const db = await openDb({ seed: true })
const a = process.argv.slice(2)
for (let i = 0; i < a.length; i += 2) {
  const out = []
  for (const g of a[i + 1].split(', ')) {
    const { rows } = await db.query('select a.label, a.tier from game.match($1, game.norm($2)) m join game.answers a on a.id = m', [a[i], g])
    out.push(`${g} -> ${rows.map(r => `${r.label} T${r.tier}`).join(' OR ') || '--'}`)
  }
  console.log(`\n## ${a[i]}\n` + out.join(' | '))
}
await db.close()
