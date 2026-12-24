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

// What each Themed Pack holds. `sets`: its Look-alike Prompts. `everyday`: what people type, the answer it finds and its Tier.
// `refused`: guesses that do not belong. Every new Prompt needs at least one everyday answer.
const packs = {
  food: {
    count: 30,
    sets: { 'food-country': 'food-chinese food-indian food-italian food-japanese food-korean food-mexican' },
    everyday: [
      ['food-pasta', 'penne', 'Penne', 0],
      ['food-fruit', 'apples', 'Apple', 0], ['food-fruit', 'pinya', 'Pineapple', 0], ['food-fruit', 'langka', 'Jackfruit', 2],
      ['food-vegetable', 'potatoes', 'Potato', 0], ['food-vegetable', 'talong', 'Eggplant', 1],
      ['food-nut', 'peanuts', 'Peanut', 0], ['food-nut', 'almond', 'Almond', 0],
      ['food-potato', 'fries', 'French fries', 0], ['food-potato', 'mashed potatoes', 'Mashed potato', 0],
      ['food-japanese', 'sushi', 'Sushi', 0], ['food-japanese', 'karage', 'Karaage', 2],
      ['food-mexican', 'tacos', 'Taco', 0], ['food-mexican', 'guac', 'Guacamole', 1],
      ['food-indian', 'naan', 'Naan', 0], ['food-indian', 'chicken curry', 'Chicken curry', 1],
      ['food-chinese', 'siomai', 'Shumai', 1], ['food-chinese', 'dumplings', 'Dumpling', 0],
      ['food-korean', 'samgyup', 'Samgyeopsal', 0], ['food-korean', 'topokki', 'Tteokbokki', 0],
      ['food-italian', 'pizza', 'Pizza', 0], ['food-italian', 'lasagne', 'Lasagna', 0],
      ['food-coffee', 'capuccino', 'Cappuccino', 0], ['food-coffee', 'barako', 'Kapeng barako', 3],
      ['food-herb', 'basil', 'Basil', 0], ['food-herb', 'cilantro', 'Coriander', 1],
      ['food-tea', 'green', 'Green tea', 0], ['food-tea', 'boba', 'Bubble tea', 0], ['food-tea', 'chai', 'Masala chai', 1],
      ['food-rice', 'fried rice', 'Fried rice', 0], ['food-rice', 'lugaw', 'Congee', 1],
      ['food-salad', 'ceasar salad', 'Caesar salad', 0], ['food-salad', 'slaw', 'Coleslaw', 1],
      ['food-pastry', 'doughnut', 'Donut', 0], ['food-pastry', 'eclair', 'Éclair', 1],
      ['food-dumpling', 'siomai', 'Shumai', 0], ['food-dumpling', 'xiao long bao', 'Xiaolongbao', 1],
      ['food-pepper', 'jalapeno', 'Jalapeño', 0], ['food-pepper', 'siling labuyo', "Bird's eye chili", 1],
    ],
    refused: [
      ['food-pasta', 'Carbonara'], ['food-coffee', 'Starbucks'], ['food-tea', 'Lipton'], ['food-fruit', 'Carrot'],
    ],
  },

  geography: {
    count: 12,
    sets: { city: 'geo-japan' },
    everyday: [],
    refused: [],
  },

  movies: {
    count: 12,
    sets: { 'film-person': 'mov-dicaprio mov-hanks mov-hitchcock mov-jackson mov-nolan mov-scorsese mov-spielberg mov-tarantino' },
    everyday: [],
    refused: [],
  },

  music: {
    count: 12,
    sets: { song: 'mus-beatles mus-jackson mus-mars mus-queen mus-swift' },
    everyday: [],
    refused: [],
  },

  animals: {
    count: 12,
    sets: {},
    everyday: [],
    refused: [],
  },

  sports: {
    count: 12,
    sets: {},
    everyday: [],
    refused: [],
  },

  games: {
    count: 12,
    sets: { 'game-series': 'vid-final-fantasy vid-mario vid-zelda' },
    everyday: [],
    refused: [],
  },

  science: {
    count: 12,
    sets: {},
    everyday: [],
    refused: [],
  },

  brands: {
    count: 11,
    sets: {},
    everyday: [],
    refused: [],
  },
}

test('the real answers load, and everyday spellings find them', async () => {
  const db = await openDb({ seed: true })
  const { rows: thin } = await db.query(`select p.id, count(a.id)::int n, count(distinct a.tier)::int tiers from game.prompts p left join game.answers a on a.prompt_id = p.id
    group by p.id having count(a.id) < 15 or count(distinct a.tier) < 5`)
  assert.deepEqual(thin, [], 'every prompt has at least 15 answers and all five Tiers')
  for (const [pack, { count, sets, everyday, refused }] of Object.entries(packs)) {
    const { rows } = await db.query('select id, look_alike from game.prompts where pack = $1 order by id', [pack])
    assert.equal(rows.length, count, `Prompts in ${pack}`)
    const alike = rows.filter(r => r.look_alike)
    assert.deepEqual(Object.fromEntries(alike.map(r => [r.look_alike, alike.filter(x => x.look_alike === r.look_alike).map(x => x.id).join(' ')])), sets)
    const got = []
    for (const [prompt, typed] of everyday) {
      const { rows: hits } = await db.query('select a.label, a.tier from game.match($1, game.norm($2)) m join game.answers a on a.id = m', [prompt, typed])
      got.push([prompt, typed, ...hits.flatMap(h => [h.label, h.tier])])
    }
    assert.deepEqual(got, everyday)
    for (const [prompt, typed] of refused)
      assert.deepEqual((await db.query('select * from game.match($1, game.norm($2))', [prompt, typed])).rows, [], `${typed} is not in ${prompt}`)
  }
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
