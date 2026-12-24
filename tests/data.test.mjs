import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openDb } from '../dev/local-db.mjs'

const cases = [
  ['food-noodles', 'pansit', 'Pancit'], ['food-cheese', 'gouda', 'Gouda'], ['food-cheese', 'mozarella', 'Mozzarella'],
  ['geo-country', 'usa', 'United States'], ['geo-country', 'phillipines', 'Philippines'], ['geo-country', 'china', 'China'],
  ['geo-country', 'holland', 'Netherlands'], ['geo-capital', 'washington dc', 'Washington, D.C.'], ['geo-lake', 'superior', 'Lake Superior'],
  ['geo-mountain', 'everest', 'Mount Everest'], ['geo-river', 'amazon', 'Amazon River'], ['mov-best-picture', 'godfather 2', 'The Godfather Part II'],
  ['mov-jackson', 'phantom menace', 'Star Wars: Episode I – The Phantom Menace'], ['mov-spielberg', 'et', 'E.T. the Extra-Terrestrial'],
  ['food-spice', 'cumin', 'Cumin'], ['food-spice', 'paminta', 'Black pepper'],
  ['sci-language', 'C#', 'C Sharp'], ['sci-language', 'f#', 'F Sharp'], ['vid-pokemon', 'nidoran', 'Nidoran♂'], ['vid-pokemon', 'nidoran♀', 'Nidoran♀'], ['vid-pokemon', 'nidoran♂', 'Nidoran♂'],
  ['sci-language', 'c', 'C'], ['sci-language', 'c++', 'C'], ['sci-element', 'fe', 'Iron'], ['sci-physicist', 'newton', 'Isaac Newton'],
  ['vid-final-fantasy', 'final fantasy 8', 'Final Fantasy VIII'], ['vid-fighting', 'tekken', 'Tekken'], ['vid-zelda', 'zelda totk', 'The Legend of Zelda: Tears of the Kingdom'], ['spo-nba-player', 'jordan', 'Michael Jordan'],
  ['ani-fish', 'bangus', 'Milkfish'], ['ani-whale', 'orca', 'Killer whale'], ['ani-primate', 'tarsius', 'Tarsier'], ['ani-shark', 'carcharodon', 'Great white shark'], ['bra-fastfood', 'mcdo', "McDonald's"], ['mus-swift', '22', '22'],
]

test('the real answers load, and everyday spellings find them', async () => {
  const db = await openDb({ seed: true })
  const { rows: thin } = await db.query(`select p.id, count(a.id)::int n from game.prompts p left join game.answers a on a.prompt_id = p.id group by p.id having count(a.id) < 15`)
  assert.deepEqual(thin, [], 'every prompt has at least 15 answers')
  assert.equal((await db.query('select count(*)::int n from game.prompts')).rows[0].n, 107)
  const { rows: sets } = await db.query('select look_alike, array_agg(id order by id) ids from game.prompts where look_alike is not null group by 1 order by 1')
  assert.deepEqual(sets.map(s => [s.look_alike, s.ids.join(' ')]), [
    ['city', 'geo-japan'],
    ['film-person', 'mov-dicaprio mov-hanks mov-hitchcock mov-jackson mov-nolan mov-scorsese mov-spielberg mov-tarantino'],
    ['game-series', 'vid-final-fantasy vid-mario vid-zelda'],
    ['song', 'mus-beatles mus-jackson mus-mars mus-queen mus-swift'],
  ])
  // The points table on the How to play page shows real answers, lowest Tier first.
  const page = await readFile(new URL('../how-to-play/index.html', import.meta.url), 'utf8')
  const examples = [...page.matchAll(/<td>\d+<\/td><td>(.+?)<\/td>/g)].map(m => m[1])
  const { rows: sharks } = await db.query(`select label, tier from game.answers where prompt_id = 'ani-shark' and label = any($1) order by tier`, [examples])
  assert.deepEqual(sharks, examples.map((label, tier) => ({ label, tier })))
  assert.equal(examples.length, 5)
  const { rows: [clever] } = await db.query("select tier from game.answers where prompt_id = 'mus-rapper' and label = 'Zohran Mamdani'")
  assert.equal(clever.tier, 3, 'famous for something else is not an everyday answer')
  const wrong = []
  for (const [prompt, typed, want] of cases) {
    const { rows } = await db.query('select a.label from game.match($1, game.norm($2)) m join game.answers a on a.id = m', [prompt, typed])
    if (rows.length !== 1 || rows[0].label !== want) wrong.push([prompt, typed, want, rows.map(r => r.label)])
  }
  for (const [prompt, typed] of [['geo-island', 'Paris'], ['geo-japan', 'China'], ['spo-footballer', 'O. J. Simpson']])
    assert.deepEqual((await db.query('select * from game.match($1, game.norm($2))', [prompt, typed])).rows, [], `${typed} is not in ${prompt}`)
  await db.query("insert into game.prompts values ('old', 'food', 'Gone')")
  await db.exec(await readFile(new URL('../supabase/seed.sql', import.meta.url), 'utf8'))
  assert.deepEqual((await db.query('select id from game.prompts where not live')).rows, [{ id: 'old' }], 'loading the seed retires what it no longer has')
  await db.close()
  assert.deepEqual(wrong, [])
})

test('creatures are drawn cleanly and get deeper in order', async () => {
  const { CREATURES } = await import('../src/creatures.ts')
  for (const c of CREATURES) assert.equal(new Set(c.art.map(row => row.length)).size, 1, `${c.name} has rows of different lengths`)
  assert.deepEqual(CREATURES.map(c => c.depth), CREATURES.map(c => c.depth).sort((a, b) => a - b))
})
