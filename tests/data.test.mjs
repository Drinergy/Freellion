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
    count: 30,
    sets: {},
    everyday: [
      ['spo-golfer', 'tiger woods', 'Tiger Woods', 0], ['spo-golfer', 'mickelson', 'Phil Mickelson', 1],
      ['spo-mlb', 'yankees', 'New York Yankees', 0], ['spo-mlb', 'blue jays', 'Toronto Blue Jays', 2],
      ['spo-nhl', 'bruins', 'Boston Bruins', 0], ['spo-nhl', 'penguins', 'Pittsburgh Penguins', 1],
      ['spo-nfl-player', 'tom brady', 'Tom Brady', 0], ['spo-nfl-player', 'obj', 'Odell Beckham Jr.', 1],
      ['spo-baseball', 'ohtani', 'Shohei Ohtani', 0], ['spo-baseball', 'ken griffey', 'Ken Griffey Jr.', 2],
      ['spo-hockey', 'gretzky', 'Wayne Gretzky', 0], ['spo-hockey', 'jagr', 'Jaromír Jágr', 1],
      ['spo-runner', 'bolt', 'Usain Bolt', 0], ['spo-runner', 'flo jo', 'Florence Griffith Joyner', 1],
      ['spo-swimmer', 'phelps', 'Michael Phelps', 0], ['spo-swimmer', 'schooling', 'Joseph Schooling', 1],
      ['spo-gymnast', 'simone biles', 'Simone Biles', 0], ['spo-gymnast', 'yulo', 'Carlos Yulo', 0],
      ['spo-skater', 'kim yuna', 'Yuna Kim', 0], ['spo-skater', 'tonya harding', 'Tonya Harding', 1],
      ['spo-mma', 'khabib', 'Khabib Nurmagomedov', 0], ['spo-mma', 'gsp', 'Georges St-Pierre', 1],
      ['spo-cyclist', 'lance armstrong', 'Lance Armstrong', 0], ['spo-cyclist', 'van der poel', 'Mathieu van der Poel', 1],
      ['spo-cricketer', 'kohli', 'Virat Kohli', 0], ['spo-cricketer', 'dhoni', 'MS Dhoni', 1],
      ['spo-stadium', 'msg', 'Madison Square Garden', 0], ['spo-stadium', 'araneta', 'Araneta Coliseum', 1],
      ['spo-olympic', 'soccer', 'Football', 0], ['spo-olympic', 'ping pong', 'Table tennis', 1],
      ['spo-circuit', 'monaco', 'Circuit de Monaco', 0], ['spo-circuit', 'nurburgring', 'Nürburgring', 1],
      ['spo-chess', 'magnus', 'Magnus Carlsen', 0], ['spo-chess', 'wesley so', 'Wesley So', 1],
      ['spo-equipment', 'bat', 'Baseball bat', 0], ['spo-equipment', 'dumbbells', 'Dumbbell', 1],
    ],
    refused: [
      ['spo-gymnast', 'Pablo Picasso'], ['spo-golfer', 'Donald Trump'], ['spo-nfl-player', 'Dwayne Johnson'], ['spo-baseball', 'Will Ferrell'],
      ['spo-hockey', 'Charles Schulz'], ['spo-runner', 'Haruki Murakami'], ['spo-swimmer', 'Tom Daley'], ['spo-skater', 'Vera Wang'],
      ['spo-cricketer', 'Samuel Beckett'], ['spo-chess', 'Vladimir Nabokov'], ['spo-equipment', 'Porsche 911'], ['spo-equipment', 'Bikini'],
      ['spo-olympic', 'Chess'], ['spo-mlb', 'Lakers'], ['spo-nhl', 'Lakers'],
    ],
  },

  games: {
    count: 30,
    sets: { 'game-series': 'vid-assassin vid-cod vid-final-fantasy vid-kirby vid-mario vid-pokemon-game vid-resident-evil vid-sonic vid-zelda' },
    everyday: [
      ['vid-sonic', 'sonic 2', 'Sonic the Hedgehog 2', 1], ['vid-sonic', 'sonic mania', 'Sonic Mania', 0],
      ['vid-resident-evil', 'resident evil 3', 'Resident Evil 3: Nemesis', 1], ['vid-resident-evil', 'village', 'Resident Evil Village', 0],
      ['vid-cod', 'black ops', 'Call of Duty: Black Ops', 0], ['vid-cod', 'codm', 'Call of Duty: Mobile', 0],
      ['vid-assassin', 'black flag', "Assassin's Creed IV: Black Flag", 0], ['vid-assassin', 'unity', "Assassin's Creed Unity", 1],
      ['vid-kirby', 'forgotten land', 'Kirby and the Forgotten Land', 0], ['vid-kirby', 'air ride', 'Kirby Air Ride', 1],
      ['vid-pokemon-game', 'pokemon red', 'Pokémon Red and Blue', 0], ['vid-pokemon-game', 'emerald', 'Pokémon Emerald', 1],
      ['vid-racing', 'nfs', 'Need for Speed', 0], ['vid-racing', 'forza', 'Forza Horizon', 1],
      ['vid-rpg', 'skyrim', 'The Elder Scrolls V: Skyrim', 0], ['vid-rpg', 'witcher 3', 'The Witcher 3: Wild Hunt', 1],
      ['vid-platformer', 'super mario', 'Super Mario Bros.', 0], ['vid-platformer', 'hollow knight', 'Hollow Knight', 1],
      ['vid-strategy', 'coc', 'Clash of Clans', 0], ['vid-strategy', 'civ 6', 'Civilization VI', 1],
      ['vid-puzzle', 'candy crush', 'Candy Crush Saga', 0], ['vid-puzzle', 'bejeweled', 'Bejeweled', 1],
      ['vid-sports', '2k', 'NBA 2K', 0], ['vid-sports', 'pes', 'Pro Evolution Soccer', 1],
      ['vid-lol', 'yasuo', 'Yasuo', 0], ['vid-lol', 'mundo', 'Dr. Mundo', 2],
      ['vid-dota', 'pudge', 'Pudge', 0], ['vid-dota', 'qop', 'Queen of Pain', 1],
      ['vid-valorant', 'jett', 'Jett', 0], ['vid-valorant', 'kayo', 'KAY/O', 3],
      ['vid-minecraft', 'creeper', 'Creeper', 0], ['vid-minecraft', 'dog', 'Wolf', 1],
      ['vid-street-fighter', 'chun li', 'Chun-Li', 0], ['vid-street-fighter', 'bison', 'M. Bison', 1],
      ['vid-mobile', 'ml', 'Mobile Legends: Bang Bang', 0], ['vid-mobile', 'pokemon go', 'Pokémon Go', 1],
    ],
    refused: [
      ['vid-lol', 'Pudge'], ['vid-dota', 'Yasuo'], ['vid-valorant', 'Tracer'], ['vid-minecraft', 'Steve'], ['vid-street-fighter', 'Scorpion'],
      ['vid-mobile', 'Elden Ring'], ['vid-racing', 'Tekken'], ['vid-rpg', 'FarmVille'], ['vid-puzzle', 'Poppy Playtime'], ['vid-sonic', 'Mario Kart'],
    ],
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
