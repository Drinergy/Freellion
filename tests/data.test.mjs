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
    count: 30,
    sets: {},
    everyday: [
      ['sci-mathematician', 'pythagoras', 'Pythagoras', 0], ['sci-mathematician', 'nash', 'John Nash', 1],
      ['sci-chemist', 'marie curie', 'Marie Curie', 0], ['sci-chemist', 'mendeleev', 'Dmitri Mendeleev', 0],
      ['sci-star', 'north star', 'Polaris', 0], ['sci-star', 'beetlejuice', 'Betelgeuse', 1],
      ['sci-spacecraft', 'hubble', 'Hubble Space Telescope', 0], ['sci-spacecraft', 'apollo', 'Apollo 11', 0], ['sci-spacecraft', 'luna 19', 'Luna 19', 2],
      ['sci-muscle', 'biceps', 'Biceps', 0], ['sci-muscle', 'quads', 'Quadriceps', 1],
      ['sci-medicine', 'biogesic', 'Paracetamol', 0], ['sci-medicine', 'viagra', 'Sildenafil', 1],
      ['sci-compound', 'salt', 'Sodium chloride', 0], ['sci-compound', 'baking soda', 'Sodium bicarbonate', 1],
      ['sci-field', 'biology', 'Biology', 0], ['sci-field', 'ai', 'Artificial intelligence', 2],
      ['sci-rock', 'granite', 'Granite', 0], ['sci-rock', 'igneous', 'Igneous rock', 0],
      ['sci-cloud', 'cumulus', 'Cumulus', 0], ['sci-cloud', 'storm cloud', 'Cumulonimbus', 1],
      ['sci-tree', 'pine tree', 'Pine', 0], ['sci-tree', 'narra', 'Narra', 2],
      ['sci-flower', 'roses', 'Rose', 0], ['sci-flower', 'gumamela', 'Hibiscus', 1],
      ['sci-lab', 'test tubes', 'Test tube', 0], ['sci-lab', 'flask', 'Erlenmeyer flask', 1],
      ['sci-shape', 'circle', 'Circle', 0], ['sci-shape', 'septagon', 'Heptagon', 2],
      ['sci-alloy', 'steel', 'Steel', 0], ['sci-alloy', 'white gold', 'White gold', 1],
      ['sci-phobia', 'fear of heights', 'Acrophobia', 0], ['sci-phobia', 'snake', 'Ophidiophobia', 2],
      ['sci-bacteria', 'covid', 'Coronavirus', 0], ['sci-bacteria', 'chicken pox', 'Chickenpox virus', 1],
      ['sci-particle', 'electron', 'Electron', 0], ['sci-particle', 'god particle', 'Higgs boson', 1],
    ],
    refused: [
      ['sci-mathematician', 'Leonardo da Vinci'], ['sci-chemist', 'Dolph Lundgren'], ['sci-star', 'Red giant'],
      ['sci-spacecraft', 'Millennium Falcon'], ['sci-medicine', 'Cocaine'], ['sci-medicine', 'Antibiotic'], ['sci-compound', 'Oxygen'],
      ['sci-compound', 'Ozone'], ['sci-field', 'History'], ['sci-rock', 'Quartz'], ['sci-tree', 'Quercus robur'], ['sci-flower', 'Asteraceae'],
      ['sci-alloy', 'Gold'], ['sci-bacteria', 'Bacteria'], ['sci-bacteria', 'Malaria'], ['sci-bacteria', 'Bacillota'],
    ],
  },

  brands: {
    count: 30,
    sets: {},
    everyday: [
      ['bra-makeup', 'loreal', "L'Oréal", 0], ['bra-makeup', 'fenty', 'Fenty Beauty', 1],
      ['bra-bank', 'smbc', 'Sumitomo Mitsui Banking Corporation', 4], ['bra-bank', 'bpi', 'Bank of the Philippine Islands', 0], ['bra-bank', 'chase', 'JPMorgan Chase', 1],
      ['bra-store', '7 eleven', '7-Eleven', 0], ['bra-store', 'whole foods', 'Whole Foods Market', 2],
      ['bra-hotel', 'hilton', 'Hilton', 0], ['bra-hotel', 'ritz carlton', 'Ritz-Carlton', 1],
      ['bra-toy', 'lego', 'Lego', 0], ['bra-toy', 'stuffed toy', 'Teddy bear', 1],
      ['bra-computer', 'macbook', 'Apple', 0], ['bra-computer', 'rog', 'Republic of Gamers', 2],
      ['bra-motorcycle', 'harley', 'Harley-Davidson', 0], ['bra-motorcycle', 'ducati', 'Ducati', 1],
      ['bra-camera', 'canon', 'Canon', 0], ['bra-camera', 'go pro', 'GoPro', 1],
      ['bra-hygiene', 'head and shoulders', 'Head & Shoulders', 0], ['bra-hygiene', 'pantene', 'Pantene', 1],
      ['bra-chips', 'lays', "Lay's", 0], ['bra-chips', 'v cut', 'V-Cut', 1],
      ['bra-cereal', 'fruit loops', 'Froot Loops', 0], ['bra-cereal', 'captain crunch', "Cap'n Crunch", 1],
      ['bra-icecream', 'dq', 'Dairy Queen', 0], ['bra-icecream', 'ben and jerrys', "Ben & Jerry's", 1],
      ['bra-coffee', 'dunkin', "Dunkin' Donuts", 0], ['bra-coffee', 'coffee bean', 'The Coffee Bean & Tea Leaf', 1],
      ['bra-streaming', 'disney plus', 'Disney+', 0], ['bra-streaming', 'hbo', 'HBO Max', 1],
      ['bra-bag', 'lv', 'Louis Vuitton', 0], ['bra-bag', 'north face', 'The North Face', 1],
      ['bra-spirit', 'black label', 'Johnnie Walker', 0], ['bra-spirit', 'chivas', 'Chivas Regal', 1],
      ['bra-audio', 'airpods', 'Apple', 0], ['bra-audio', 'marshall', 'Marshall', 1],
      ['bra-appliance', 'lg', 'LG', 0], ['bra-appliance', 'ge', 'GE', 1],
      ['bra-noodles', 'lucky me', 'Lucky Me!', 0], ['bra-noodles', 'samyang', 'Samyang', 1],
    ],
    refused: [
      ['bra-makeup', 'Unilever'], ['bra-bank', 'Investment banking'], ['bra-store', 'Verizon'], ['bra-hotel', 'Airbnb'], ['bra-hotel', 'Imperial Hotel'],
      ['bra-motorcycle', 'Volkswagen Group'], ['bra-cereal', 'Muesli'], ['bra-cereal', 'Granola'], ['bra-icecream', 'Vanilla'],
      ['bra-coffee', 'Danone'], ['bra-coffee', 'Latte'], ['bra-streaming', 'Google Stadia'], ['bra-spirit', 'Red Horse'],
      ['bra-appliance', 'ABS-CBN Corporation'], ['bra-noodles', 'Ramen'],
    ],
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
