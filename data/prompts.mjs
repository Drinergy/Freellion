import { all, by, deep, film, is, kind, starring } from './query.mjs'
import { more } from './more-prompts.mjs'
import { third, unfinished } from './third-prompts.mjs'

// One entry per Prompt. `where` is SPARQL that binds ?i to each accepted answer on Wikidata.
// `min`: fewest wiki pages an answer needs. `drop`: labels that are wrong or too vague.
// `strip`: a word players may leave out, as in "Lake Superior" or "Gouda cheese".
// `skip`: a pattern for labels that do not belong. `titles`: name answers by their English Wikipedia page, which is tidier than Wikidata.
// `rename`: a better name for the label. `most`: how many to fetch, 400 if not given. `deep`: rank where Freellion starts, about 120 if not given.
// `floor`: lowest Tier a fetched answer can get, so only `add` sets the everyday ones. For subjects where wiki coverage says little.
// `series`: fetched labels that match, such as "Luna 19", are Twilight, because a number is easy to guess.
// `plural`: also accept each answer with an s, for things people name in the plural.
// Without `where`, a Prompt has only its `add` answers.
// `like`: the set of Look-alike Prompts it belongs to: song, film-person, city, continent, food-country or game-series. Most have none.
// `add`: answers Wikidata misses or ranks badly, as [label, Tier 0-4, ...aliases].

export const packs = [
  ['food', 'Food'],
  ['geography', 'Geography'],
  ['movies', 'Movies'],
  ['music', 'Music'],
  ['animals', 'Animals'],
  ['sports', 'Sports'],
  ['games', 'Video Games'],
  ['science', 'Science'],
  ['brands', 'Brands'],
]

export const prompts = [
  { id: 'food-noodles', text: 'Name a noodle dish', where: `{ ${kind('Q98826752')} } UNION { ${kind('Q192874')} }`, min: 0, drop: ['noodle dish', 'boiled noodles'], strip: /\s+noodles?$/i, add: [...all(0, 'Udon, Soba, Ramen, Pad thai, Instant noodles'), ...all(1, 'Vermicelli, Japchae, Singapore noodles, Pho, Laksa'), ['Mami', 2, 'Beef mami', 'Chicken mami'], ['Sotanghon', 2, 'Pancit sotanghon'], ['Pancit bihon', 1, 'Bihon', 'Pansit bihon'], ['Spaghetti', 0], ['Pancit', 1, 'Pansit'], ['Pancit canton', 1, 'Pansit canton'], ['Pancit Malabon', 2], ['Pancit palabok', 2, 'Palabok'], ['Pancit habhab', 4], ['Mohinga', 3], ['Carbonara', 0], ['Batchoy', 2, 'La Paz batchoy'], ['Lomi', 3], ['Pancit Molo', 3, 'Pansit molo']] },
  { id: 'food-cheese', text: 'Name a cheese', where: kind('Q10943'), min: 1, drop: ['cheese'], strip: /\s+cheese$/i },
  { id: 'food-pasta', text: 'Name a type of pasta (not a pasta dish)', where: kind('Q178'), min: 1, drop: ['samosa', 'pelmeni', 'pierogi', 'empanada', 'manti', 'spring roll', 'dango', 'wonton', 'varenyky', 'baozi', 'jiaozi', 'dim sum', 'chebureki', 'cellophane noodles', 'mandu', 'egg tart', 'xiaolongbao', 'uszka', 'Khuushuur', 'shumai', 'popiah', 'cha siu bao', 'Kakkō Dango', 'Hitokuchi gyoza', 'Herahera dango', 'Deep-fried wonton', 'Chicken feet', 'Ashikaga shūmai', 'Dalle terre liberate dalla mafia', 'Maxim Pasta'], add: [['Lasagna', 0, 'Lasagne'], ['Elbow macaroni', 1, 'Elbow'], ['Angel hair', 1, 'Capellini']] },
  { id: 'food-bread', text: 'Name a type of bread', where: kind('Q7802'), min: 1, drop: ['okonomiyaki', 'bread crumbs', 'Kaiserschmarrn', 'bread'], strip: /\s+bread$/i },
  { id: 'food-cocktail', text: 'Name a cocktail', where: kind('Q134768'), min: 1, add: [['Long Island iced tea', 0, 'Long Island'], ['Weng weng', 4]] },
  { id: 'food-soup', text: 'Name a soup or stew', where: `{ ${kind('Q41415')} } UNION { ${kind('Q208021')} }`, min: 1, drop: ['rousong', 'soup', 'stew'] },
  { id: 'food-dessert', text: 'Name a dessert', where: kind('Q182940'), min: 2, drop: ['haggis', 'congee', 'aspic', 'dessert', 'pudding dessert'], add: [...all(0, 'Cheesecake, Cake, Ice cream, Brownie, Donut, Pie, Halo-halo, Leche flan'), ['Churros', 1, 'Churro'], ['Mochi', 1], ['Mango float', 2], ['Buko pandan', 3], ['Mango sticky rice', 2], ['Turon', 2]] },
  { id: 'food-sandwich', text: 'Name a sandwich', where: kind('Q28803'), min: 1 },
  { id: 'food-sauce', text: 'Name a sauce or condiment', where: kind('Q178359'), min: 2, drop: ['sauce'], add: [['Mustard', 0], ['Banana ketchup', 2], ['Bagoong', 3], ['Mang Tomas', 3, 'Lechon sauce', 'Sarsa ng lechon']] },
  { id: 'food-sausage', text: 'Name a kind of sausage', where: kind('Q131419'), min: 1, strip: /\s+sausage$/i, add: [['Longganisa', 2, 'Longanisa'], ['Hot dog', 0]] },
  { id: 'food-cake', text: 'Name a kind of cake', where: kind('Q13276'), min: 1, drop: ['ketupat', 'wedding cake topper', 'cake'], strip: /\s+cake$/i },
  { id: 'food-spice', text: 'Name a spice', where: kind('Q42527'), min: 2, drop: ['table salt', 'spice', 'Hot snack', 'spice mix', 'masala'], add: [["Cumin", 1], ["Basil", 1, "Balanoy"], ["Mint", 1], ["Black pepper", 0, "Pepper", "Paminta"], ["Five spice", 2, "Five-spice powder"], ["Cajun seasoning", 3, "Cajun"]] },

  { id: 'geo-country', text: 'Name a country', where: is('Q3624078'), min: 50, deep: 300, drop: ['Kingdom of Denmark', 'Kingdom of Romania', 'Kingdom of Great Britain', 'Polish–Lithuanian Commonwealth', 'Russian Empire'], rename: { "People's Republic of China": 'China', 'Kingdom of the Netherlands': 'Netherlands', 'Republic of Ireland': 'Ireland', 'Federated States of Micronesia': 'Micronesia' }, add: [['Netherlands', 0, 'Holland'], ['United Kingdom', 0, 'England', 'Britain', 'Great Britain'], ['United States', 0, 'America'], ['Bosnia and Herzegovina', 2, 'Bosnia'], ['Trinidad and Tobago', 3, 'Trinidad'], ['South Korea', 0, 'Korea'], ['Philippines', 0], ['Denmark', 1]] },
  { id: 'geo-capital', text: 'Name a capital city', where: '?s wdt:P31 wd:Q3624078; wdt:P36 ?i.', min: 60, deep: 300, drop: ['Rio de Janeiro', 'Saint Petersburg', 'Aden', 'Iași', 'Kraków'], strip: /\s+city$/i, add: [['New Delhi', 0, 'Delhi'], ['Manila', 0]] },
  { id: 'geo-island-country', text: 'Name an island country', where: is('Q112099'), min: 50, drop: ['Greenland', 'Faroe Islands', 'Aruba', 'Curaçao', 'Sint Maarten'], rename: { 'Republic of Ireland': 'Ireland', 'Federated States of Micronesia': 'Micronesia' }, add: [['Trinidad and Tobago', 2, 'Trinidad'], ['Philippines', 0], ['United Kingdom', 0, 'England', 'Britain', 'UK'], ['Cyprus', 1], ['Malta', 1], ['Brunei', 2], ['The Bahamas', 1, 'Bahamas']] },
  { id: 'geo-us-state', text: 'Name a US state', where: is('Q35657'), min: 50 },
  { id: 'geo-river', text: 'Name a river', where: is('Q4022'), min: 25, strip: /\s+river$|^river\s+/i },
  { id: 'geo-mountain', text: 'Name a mountain', where: is('Q8502'), min: 20, strip: /^(mount|mt\.?)\s+|\s+(mountain|peak)$/i },
  { id: 'geo-lake', text: 'Name a lake', where: is('Q23397'), min: 20, strip: /^(lake|loch|lago)\s+|\s+lake$/i },
  { id: 'geo-desert', text: 'Name a desert', where: is('Q8514'), min: 4, strip: /\s+desert$/i },
  { id: 'geo-volcano', text: 'Name a volcano', where: deep('Q8072'), min: 12, strip: /^(mount|mt\.?)\s+|\s+volcano$/i },
  { id: 'geo-japan', text: 'Name a city in Japan', like: 'city', where: '?i wdt:P31/wdt:P279* wd:Q494721.', min: 10, rename: 'strip', strip: /-shi$/i },
  { id: 'geo-sea', text: 'Name a sea (not an ocean)', where: is('Q165'), min: 10, strip: /\s+sea$|^sea of\s+/i, drop: ['Indian Ocean', 'North Atlantic Ocean', 'English Channel'] },
  { id: 'geo-island', text: 'Name an island', where: is('Q23442'), min: 25, strip: /\s+islands?$|^isle of\s+/i },

  { id: 'mov-spielberg', text: 'Name a movie directed by Steven Spielberg', like: 'film-person', where: by('Q8877'), min: 5 },
  { id: 'mov-nolan', text: 'Name a movie directed by Christopher Nolan', like: 'film-person', where: by('Q25191'), min: 5 },
  { id: 'mov-tarantino', text: 'Name a movie directed by Quentin Tarantino', like: 'film-person', where: by('Q3772'), min: 5 },
  { id: 'mov-scorsese', text: 'Name a movie directed by Martin Scorsese', like: 'film-person', where: by('Q41148'), min: 5 },
  { id: 'mov-hitchcock', text: 'Name a movie directed by Alfred Hitchcock', like: 'film-person', where: by('Q7374'), min: 5 },
  { id: 'mov-hanks', text: 'Name a movie with Tom Hanks', like: 'film-person', where: starring('Q2263'), min: 5 },
  { id: 'mov-dicaprio', text: 'Name a movie with Leonardo DiCaprio', like: 'film-person', where: starring('Q38111'), min: 5 },
  { id: 'mov-jackson', text: 'Name a movie with Samuel L. Jackson', like: 'film-person', where: starring('Q172678'), min: 5 },
  { id: 'mov-pixar', text: 'Name a Pixar movie', where: `?i wdt:P272 wd:Q127552. ${film}`, min: 8, drop: ['Planes'] },
  { id: 'mov-ghibli', text: 'Name a Studio Ghibli movie', where: `?i wdt:P272 wd:Q182950. ${film}`, min: 5 },
  { id: 'mov-best-picture', text: 'Name a Best Picture winner at the Oscars', where: `?i wdt:P166 wd:Q102427. ${film}`, min: 20 },
  { id: 'mov-marvel', text: 'Name a Marvel Cinematic Universe movie', where: `?i wdt:P179|wdt:P8345|wdt:P1434 wd:Q642878. ${film}`, min: 10 },

  // `node scripts/build-data.mjs --drafts` takes the unfinished packs too.
  ...[...more, ...third.filter(p => process.argv.includes('--drafts') || !unfinished.includes(p.id.split('-')[0]))].map(p => ({ titles: true, ...p })),
]
