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
    sets: { 'food-country': 'food-chinese food-indian food-italian food-japanese food-korean food-mexican' },
    everyday: [
      ['food-pasta', 'penne', 'Penne', 0],
      ['food-fruit', 'apples', 'Apple', 0], ['food-fruit', 'pinya', 'Pineapple', 0], ['food-fruit', 'langka', 'Jackfruit', 2],
      ['food-vegetable', 'potatoes', 'Potato', 0], ['food-vegetable', 'taros', 'Taro', 2], ['food-vegetable', 'talong', 'Eggplant', 1],
      ['food-nut', 'peanuts', 'Peanut', 0], ['food-nut', 'almond', 'Almond', 0],
      ['food-potato', 'fries', 'French fries', 0], ['food-potato', 'mashed potatoes', 'Mashed potato', 0],
      ['food-japanese', 'sushi', 'Sushi', 0], ['food-japanese', 'karage', 'Karaage', 2],
      ['food-mexican', 'tacos', 'Taco', 0], ['food-mexican', 'guac', 'Guacamole', 1],
      ['food-indian', 'naan', 'Naan', 0], ['food-indian', 'chicken curry', 'Chicken curry', 1],
      ['food-chinese', 'siomai', 'Shumai', 1], ['food-chinese', 'chao fan', 'Fried rice', 0], ['food-chinese', 'dumplings', 'Dumpling', 0],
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
    sets: { city: 'geo-china geo-france geo-germany geo-italy geo-japan geo-uk-city geo-us-city', continent: 'geo-africa geo-americas geo-asia geo-europe' },
    everyday: [
      ['geo-africa', 'egypt', 'Egypt', 0], ['geo-africa', 'ivory coast', 'Ivory Coast', 2], ['geo-africa', 'lesotho', 'Lesotho', 4],
      ['geo-europe', 'england', 'United Kingdom', 0], ['geo-europe', 'holland', 'Netherlands', 1], ['geo-europe', 'cyprus', 'Cyprus', 3],
      ['geo-asia', 'korea', 'South Korea', 0], ['geo-asia', 'taiwan', 'Taiwan', 1], ['geo-asia', 'palestine', 'Palestine', 3], ['geo-asia', 'cyprus', 'Cyprus', 4],
      ['geo-americas', 'usa', 'United States', 0], ['geo-americas', 'st lucia', 'Saint Lucia', 4],
      ['geo-us-capital', 'boston', 'Boston', 0], ['geo-us-capital', 'st paul', 'Saint Paul', 3],
      ['geo-heritage', 'pyramids', 'Pyramids of Giza', 0], ['geo-heritage', 'yellowstone', 'Yellowstone', 1], ['geo-heritage', 'banaue rice terraces', 'Rice Terraces of the Philippine Cordilleras', 1],
      ['geo-germany', 'munich', 'Munich', 0], ['geo-germany', 'koln', 'Cologne', 1],
      ['geo-us-city', 'nyc', 'New York City', 0], ['geo-us-city', 'philadelphia', 'Philadelphia', 1], ['geo-us-city', 'salt lake city', 'Salt Lake City', 1],
      ['geo-uk-city', 'london', 'London', 0], ['geo-uk-city', 'reading', 'Reading', 2],
      ['geo-italy', 'rome', 'Rome', 0], ['geo-italy', 'pompeii', 'Pompei', 2],
      ['geo-france', 'paris', 'Paris', 0], ['geo-france', 'cannes', 'Cannes', 1],
      ['geo-china', 'peking', 'Beijing', 0], ['geo-china', 'suzhou', 'Suzhou', 2],
      ['geo-waterfall', 'niagara', 'Niagara Falls', 0], ['geo-waterfall', 'iguazu', 'Iguazu Falls', 1],
      ['geo-bridge', 'golden gate', 'Golden Gate Bridge', 0], ['geo-bridge', 'san juanico', 'San Juanico Bridge', 1],
      ['geo-castle', 'red fort', 'Red Fort', 2], ['geo-castle', 'buckingham', 'Buckingham Palace', 0], ['geo-castle', 'malacanang', 'Malacañang Palace', 1],
      ['geo-national-park', 'yosemite', 'Yosemite National Park', 0], ['geo-national-park', 'smoky mountains', 'Great Smoky Mountains National Park', 1],
      ['geo-currency', 'dollar', 'United States dollar', 0], ['geo-currency', 'peso', 'Philippine peso', 0], ['geo-currency', 'rupee', 'Indian rupee', 1],
      ['geo-language', 'mandarin', 'Chinese', 0], ['geo-language', 'bisaya', 'Cebuano', 1],
    ],
    refused: [
      ['geo-africa', 'Yemen'], ['geo-europe', 'Kingdom of Romania'], ['geo-asia', 'Hong Kong'], ['geo-americas', 'Puerto Rico'], ['geo-uk-city', 'Dublin'],
      ['geo-us-city', 'Toronto'], ['geo-germany', 'Zurich'], ['geo-france', 'Vienna'], ['geo-china', 'Hainan'], ['geo-italy', 'Vatican City'], ['geo-castle', 'Hogwarts'], ['geo-currency', 'Coinbase'], ['geo-language', 'Python'],
    ],
  },

  movies: {
    sets: { 'film-person': 'mov-burton mov-chan mov-cruise mov-deniro mov-depp mov-dicaprio mov-hanks mov-hitchcock mov-jackson mov-nolan mov-pitt mov-sandler mov-scorsese mov-smith mov-spielberg mov-streep mov-tarantino' },
    everyday: [
      ['mov-cruise', 'top gun', 'Top Gun', 0], ['mov-cruise', 'mission impossible 4', 'Mission: Impossible – Ghost Protocol', 1],
      ['mov-pitt', 'fight club', 'Fight Club', 0], ['mov-pitt', 'oceans 11', "Ocean's Eleven", 0],
      ['mov-smith', 'men in black', 'Men in Black', 0], ['mov-smith', 'pursuit of happiness', 'The Pursuit of Happyness', 0],
      ['mov-depp', 'pirates of the carribean', 'Pirates of the Caribbean: The Curse of the Black Pearl', 0], ['mov-depp', 'sweeney todd', 'Sweeney Todd: The Demon Barber of Fleet Street', 1],
      ['mov-sandler', '50 first dates', '50 First Dates', 0], ['mov-sandler', 'zohan', "You Don't Mess with the Zohan", 1],
      ['mov-chan', 'rush hour', 'Rush Hour', 0], ['mov-chan', 'kung fu panda', 'Kung Fu Panda', 1],
      ['mov-streep', 'devil wears prada', 'The Devil Wears Prada', 0], ['mov-streep', 'mamma mia 2', 'Mamma Mia! Here We Go Again', 0],
      ['mov-deniro', 'taxi driver', 'Taxi Driver', 0], ['mov-deniro', 'godfather 2', 'The Godfather Part II', 0],
      ['mov-burton', 'beetlejuice', 'Beetlejuice', 0], ['mov-burton', 'corpse bride', 'Corpse Bride', 1],
      ['mov-disney', 'lion king', 'The Lion King', 0], ['mov-disney', '101 dalmatians', 'One Hundred and One Dalmatians', 1],
      ['mov-dreamworks', 'shrek', 'Shrek', 0], ['mov-dreamworks', 'madagascar 2', 'Madagascar: Escape 2 Africa', 1],
      ['mov-bond', 'skyfall', 'Skyfall', 0], ['mov-bond', 'license to kill', 'Licence to Kill', 3],
      ['mov-dc', 'dark knight', 'The Dark Knight', 0], ['mov-dc', 'batman vs superman', 'Batman v Superman: Dawn of Justice', 1],
      ['mov-christmas', 'grinch', 'The Grinch', 0], ['mov-christmas', 'die hard', 'Die Hard', 1],
      ['mov-horror', 'conjuring', 'The Conjuring', 0], ['mov-horror', 'chucky', "Child's Play", 1], ['mov-horror', 'saw 5', 'Saw V', 2],
      ['vid-sports', 'fifa 17', 'FIFA', 0], ['vid-racing', 'f1 2017', 'F1 2017', 2], ['vid-racing', 'wrc', 'World Rally Championship', 2], ['vid-platformer', 'mega man x4', 'Mega Man X4', 2], ['vid-rpg', 'monster hunter world', 'Monster Hunter: World', 2], ['vid-sports', 'smackdown vs raw', 'WWE SmackDown vs. Raw', 2], ['bra-hotel', 'ritz hotel', 'Ritz-Carlton', 1], ['bra-hotel', 'w hotel', 'W Hotels', 2], ['bra-hotel', 'hotel okada', 'Okada', 1], ['bra-hotel', 'okada manila', 'Okada', 1], ['vid-sports', 'nhl 17', 'NHL', 1], ['vid-racing', 'burnout 3', 'Burnout 3: Takedown', 2], ['vid-rpg', 'dark souls 3', 'Dark Souls III', 2], ['bra-hotel', 'marriott hotel', 'Marriott', 0], ['bra-toy', 'robots', 'Robot', 2], ['vid-sports', 'nba 2k16', 'NBA 2K', 0], ['vid-platformer', 'sonic 3', 'Sonic the Hedgehog 3', 2], ['vid-strategy', 'warhammer 3', 'Total War: Warhammer III', 2], ['bra-hotel', 'crimson hotel', 'Crimson', 3], ['mov-animated', 'iron giant', 'The Iron Giant', 2], ['mov-animated', 'raya', 'Raya and the Last Dragon', 2], ['mov-animated', 'finding nemo', 'Finding Nemo', 0], ['mov-animated', 'spirited away', 'Spirited Away', 1],
      ['mov-musical', 'les mis', 'Les Misérables', 0], ['mov-musical', 'singing in the rain', "Singin' in the Rain", 1],
      ['mov-romcom', 'crazy rich asians', 'Crazy Rich Asians', 0], ['mov-romcom', 'bridget jones', "Bridget Jones's Diary", 1],
    ],
    refused: [['vid-strategy', 'final fantasy 15'], ['bra-hotel', 'cebu hotel'], ['bra-hotel', 'city hotel'], ['bra-hotel', 'grand hotel'], ['bra-hotel', 'hotel okara'], 
      ['mov-burton', 'The Nightmare Before Christmas'], ['mov-disney', 'Toy Story'], ['mov-disney', 'Frozen 3'], ['mov-dreamworks', 'Minions'], ['mov-dc', 'Iron Man'],
      ['mov-christmas', 'Eyes Wide Shut'], ['mov-horror', 'Toy Story'], ['mov-musical', 'Bohemian Rhapsody'], ['mov-smith', 'The Karate Kid'], ['mov-deniro', 'The Godfather Part III'],
    ],
  },

  music: {
    sets: { song: 'mus-abba mus-adele mus-beatles mus-beyonce mus-bieber mus-bts mus-coldplay mus-eilish mus-eminem mus-gaga mus-grande mus-jackson mus-mars mus-queen mus-rihanna mus-sheeran mus-swift' },
    everyday: [
      ['mus-sheeran', 'shape of you', 'Shape of You', 0], ['mus-sheeran', 'a team', 'The A Team', 1],
      ['mus-adele', 'hello', 'Hello', 0], ['mus-adele', 'rumor has it', 'Rumour Has It', 1],
      ['mus-rihanna', 'umbrella', 'Umbrella', 0], ['mus-rihanna', 'only girl in the world', 'Only Girl', 0],
      ['mus-beyonce', 'put a ring on it', 'Single Ladies', 0], ['mus-beyonce', 'if i were a boy', 'If I Were a Boy', 0],
      ['mus-gaga', 'poker face', 'Poker Face', 0], ['mus-gaga', 'born this way', 'Born This Way', 0],
      ['mus-bieber', 'baby', 'Baby', 0], ['mus-bieber', 'where are you now', 'Where Are Ü Now', 1],
      ['mus-grande', 'thank you next', 'Thank U, Next', 0], ['mus-grande', 'seven rings', '7 Rings', 0],
      ['mus-eilish', 'bad guy', 'Bad Guy', 0], ['mus-eilish', 'i dont wanna be you anymore', 'Idontwannabeyouanymore', 1],
      ['mus-coldplay', 'yellow', 'Yellow', 0], ['mus-coldplay', 'sky full of stars', 'A Sky Full of Stars', 0],
      ['mus-abba', 'dancing queen', 'Dancing Queen', 0], ['mus-abba', 'gimme gimme gimme', 'Gimme! Gimme! Gimme!', 0],
      ['mus-eminem', 'lose yourself', 'Lose Yourself', 0], ['mus-eminem', 'slim shady', 'The Real Slim Shady', 0],
      ['mus-bts', 'dynamite', 'Dynamite', 0], ['mus-bts', 'silver spoon', 'Baepsae', 2],
      ['mus-male', 'seal', 'Seal', 2], ['mus-male', 'brian mcknight', 'Brian McKnight', 2], ['mus-male', 'bruno mars', 'Bruno Mars', 0], ['mus-male', 'elvis', 'Elvis Presley', 0],
      ['mus-boyband', 'one direction', 'One Direction', 0], ['mus-boyband', 'txt', 'Tomorrow X Together', 1],
      ['mus-girlgroup', 'blackpink', 'Blackpink', 0], ['mus-girlgroup', 'snsd', "Girls' Generation", 1],
      ['mus-guitarist', 'hendrix', 'Jimi Hendrix', 0], ['mus-guitarist', 'van halen', 'Eddie Van Halen', 1],
      ['mus-musical', 'les mis', 'Les Misérables', 0], ['mus-musical', 'phantom of the opera', 'The Phantom of the Opera', 0],
      ['mus-dj', 'khaled', 'DJ Khaled', 1], ['mus-dj', 'marshmallow', 'Marshmello', 0],
    ],
    refused: [
      ['mus-beyonce', 'Lemonade'], ['mus-bieber', 'My World'], ['mus-bts', 'Seven'], ['mus-male', 'Keanu Reeves'],
      ['mus-guitarist', 'Madonna'], ['mus-dj', 'Bob Dylan'], ['mus-boyband', 'Blackpink'], ['mus-girlgroup', 'Exo'],
    ],
  },

  animals: {
    sets: {},
    everyday: [
      ['ani-mammal', 'dog', 'Dog', 0], ['ani-mammal', 'wolves', 'Wolf', 1], ['ani-mammal', 'carabao', 'Water buffalo', 1], ['ani-mammal', 'orca', 'Killer whale', 1],
      ['ani-reptile', 'crocodile', 'Crocodile', 0], ['ani-reptile', 'butiki', 'House gecko', 2],
      ['ani-amphibian', 'palaka', 'Frog', 0], ['ani-amphibian', 'axolotl', 'Axolotl', 1],
      ['ani-rodent', 'mouse', 'Mouse', 0], ['ani-rodent', 'field mice', 'Field mouse', 2], ['ani-rodent', 'capybara', 'Capybara', 1],
      ['ani-marsupial', 'kangaroo', 'Kangaroo', 0], ['ani-marsupial', 'tasmanian devil', 'Tasmanian devil', 1],
      ['ani-lizard', 'gecko', 'Gecko', 0], ['ani-lizard', 'bayawak', 'Monitor lizard', 1],
      ['ani-turtle', 'pawikan', 'Sea turtle', 0], ['ani-turtle', 'leatherback', 'Leatherback sea turtle', 1],
      ['ani-arachnid', 'tarantula', 'Tarantula', 0], ['ani-arachnid', 'garapata', 'Tick', 1], ['ani-arachnid', 'vinegaroon', 'Whip scorpion', 3],
      ['ani-butterfly', 'monarch', 'Monarch butterfly', 0], ['ani-butterfly', 'atlas moth', 'Atlas moth', 1],
      ['ani-raptor', 'agila', 'Eagle', 0], ['ani-raptor', 'haribon', 'Philippine eagle', 1],
      ['ani-owl', 'snowy', 'Snowy owl', 0], ['ani-owl', 'great horned', 'Great horned owl', 1],
      ['ani-parrot', 'macaw', 'Macaw', 0], ['ani-parrot', 'budgie', 'Budgerigar', 1],
      ['ani-penguin', 'emperor', 'Emperor penguin', 0], ['ani-penguin', 'fairy penguin', 'Little penguin', 1],
      ['ani-hoofed', 'horse', 'Horse', 0], ['ani-hoofed', 'giraffe', 'Giraffe', 1],
      ['ani-cattle', 'wagyu', 'Wagyu', 0], ['ani-cattle', 'holstein', 'Holstein Friesian cattle', 1],
      ['ani-rabbit', 'holland lop', 'Holland Lop', 0], ['ani-rabbit', 'angora', 'Angora rabbit', 1],
      ['ani-crustacean', 'hipon', 'Shrimp', 0], ['ani-crustacean', 'woodlice', 'Woodlouse', 2], ['ani-crustacean', 'crawfish', 'Crayfish', 1],
      ['ani-extinct', 'dodo', 'Dodo', 0], ['ani-extinct', 't rex', 'Tyrannosaurus', 0], ['ani-extinct', 'tasmanian tiger', 'Thylacine', 1],
    ],
    refused: [
      ['ani-mammal', 'Mammal'], ['ani-mammal', 'Penguin'], ['ani-reptile', 'Frog'], ['ani-amphibian', 'Lizard'], ['ani-rodent', 'Rabbit'], ['ani-marsupial', 'Platypus'],
      ['ani-lizard', 'Crocodile'], ['ani-arachnid', 'Ant'], ['ani-raptor', 'Parrot'], ['ani-penguin', 'Puffin'], ['ani-hoofed', 'Dog'], ['ani-crustacean', 'Squid'], ['ani-extinct', 'Lion'],
    ],
  },

  sports: {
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
      ['spo-stadium', 'parc des princes', 'Parc des Princes', 2], ['spo-stadium', 'lusail stadium', 'Lusail Stadium', 2], ['spo-stadium', 'msg', 'Madison Square Garden', 0], ['spo-stadium', 'araneta', 'Araneta Coliseum', 1],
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
    sets: { 'game-series': 'vid-assassin vid-cod vid-final-fantasy vid-kirby vid-mario vid-pokemon-game vid-resident-evil vid-sonic vid-zelda' },
    everyday: [
      ['vid-sonic', 'sonic 2', 'Sonic the Hedgehog 2', 1], ['vid-sonic', 'sonic mania', 'Sonic Mania', 0],
      ['vid-resident-evil', 'resident evil 3', 'Resident Evil 3: Nemesis', 1], ['vid-resident-evil', 'village', 'Resident Evil Village', 0],
      ['vid-cod', 'black ops', 'Call of Duty: Black Ops', 0], ['vid-cod', 'codm', 'Call of Duty: Mobile', 0],
      ['vid-assassin', 'black flag', "Assassin's Creed IV: Black Flag", 0], ['vid-assassin', 'unity', "Assassin's Creed Unity", 1],
      ['vid-kirby', 'forgotten land', 'Kirby and the Forgotten Land', 0], ['vid-kirby', 'air ride', 'Kirby Air Ride', 1],
      ['vid-pokemon-game', 'pokemon red', 'Pokémon Red and Blue', 0], ['vid-pokemon-game', 'emerald', 'Pokémon Emerald', 1],
      ['vid-racing', 'nfs', 'Need for Speed', 0], ['vid-racing', 'forza', 'Forza Horizon', 1], ['vid-racing', 'f1 2012', 'F1 2012', 2],
      ['vid-rpg', 'skyrim', 'The Elder Scrolls V: Skyrim', 0], ['vid-rpg', 'witcher 3', 'The Witcher 3: Wild Hunt', 1],
      ['vid-platformer', 'super mario', 'Super Mario Bros.', 0], ['vid-platformer', 'hollow knight', 'Hollow Knight', 1],
      ['vid-strategy', 'coc', 'Clash of Clans', 0], ['vid-strategy', 'civ 6', 'Civilization VI', 1], ['vid-strategy', 'civ 5', 'Civilization V', 2],
      ['vid-puzzle', 'candy crush', 'Candy Crush Saga', 0], ['vid-puzzle', 'bejeweled', 'Bejeweled', 1],
      ['vid-sports', '2k', 'NBA 2K', 0], ['vid-sports', 'pes', 'Pro Evolution Soccer', 1],
      ['vid-lol', 'yasuo', 'Yasuo', 0], ['vid-lol', 'mundo', 'Dr. Mundo', 2],
      ['vid-dota', 'pudge', 'Pudge', 0], ['vid-dota', 'qop', 'Queen of Pain', 1],
      ['vid-valorant', 'jett', 'Jett', 0], ['vid-valorant', 'kayo', 'KAY/O', 3],
      ['vid-minecraft', 'creeper', 'Creeper', 0], ['vid-minecraft', 'dog', 'Wolf', 1],
      ['vid-street-fighter', 'chun li', 'Chun-Li', 0], ['vid-street-fighter', 'bison', 'M. Bison', 1],
      ['vid-mobile', 'asphalt 9', 'Asphalt 9: Legends', 2], ['vid-mobile', 'plague inc', 'Plague Inc.', 2], ['vid-mobile', 'ml', 'Mobile Legends: Bang Bang', 0], ['vid-mobile', 'pokemon go', 'Pokémon Go', 1],
    ],
    refused: [
      ['vid-lol', 'Pudge'], ['vid-dota', 'Yasuo'], ['vid-valorant', 'Tracer'], ['vid-minecraft', 'Steve'], ['vid-street-fighter', 'Scorpion'], ['vid-street-fighter', 'Tifa'],
      ['vid-mobile', 'Elden Ring'], ['vid-racing', 'Tekken'], ['vid-rpg', 'FarmVille'], ['vid-puzzle', 'Poppy Playtime'], ['vid-sonic', 'Mario Kart'],
    ],
  },

  science: {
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
      ['sci-mathematician', 'Leonardo da Vinci'], ['sci-mathematician', 'Albert Einstein'], ['sci-chemist', 'Dolph Lundgren'], ['sci-star', 'Red giant'],
      ['sci-spacecraft', 'Millennium Falcon'], ['sci-medicine', 'Cocaine'], ['sci-medicine', 'Antibiotic'], ['sci-compound', 'Oxygen'],
      ['sci-compound', 'Ozone'], ['sci-field', 'History'], ['sci-rock', 'Quartz'], ['sci-tree', 'Quercus robur'], ['sci-flower', 'Asteraceae'],
      ['sci-alloy', 'Gold'], ['sci-bacteria', 'Bacteria'], ['sci-bacteria', 'Malaria'], ['sci-bacteria', 'Bacillota'],
    ],
  },

  brands: {
    sets: {},
    everyday: [
      ['bra-makeup', 'loreal', "L'Oréal", 0], ['bra-makeup', 'fenty', 'Fenty Beauty', 1],
      ['bra-bank', 'smbc', 'Sumitomo Mitsui Banking Corporation', 4], ['bra-bank', 'bpi', 'Bank of the Philippine Islands', 0], ['bra-bank', 'chase', 'JPMorgan Chase', 1],
      ['bra-store', '7 eleven', '7-Eleven', 0], ['bra-store', 'whole foods', 'Whole Foods Market', 2],
      ['bra-hotel', 'hilton', 'Hilton', 0], ['bra-hotel', 'ritz carlton', 'Ritz-Carlton', 1],
      ['bra-toy', 'cabbage patch', 'Cabbage Patch Kids', 2], ['bra-toy', 'lego', 'Lego', 0], ['bra-toy', 'stuffed toy', 'Teddy bear', 1],
      ['bra-computer', 'macbook', 'Apple', 0], ['bra-computer', 'rog', 'Republic of Gamers', 2],
      ['bra-motorcycle', 'harley', 'Harley-Davidson', 0], ['bra-motorcycle', 'ducati', 'Ducati', 1],
      ['bra-camera', 'canon', 'Canon', 0], ['bra-camera', 'go pro', 'GoPro', 1],
      ['bra-hygiene', 'head and shoulders', 'Head & Shoulders', 0], ['bra-hygiene', 'pantene', 'Pantene', 1],
      ['bra-chips', 'lays', "Lay's", 0], ['bra-chips', 'v cut', 'V-Cut', 1],
      ['bra-cereal', 'fruit loops', 'Froot Loops', 0], ['bra-cereal', 'captain crunch', "Cap'n Crunch", 1], ['bra-cereal', 'kelloggs', "Kellogg's", 1], ['bra-cereal', 'granola', 'Granola', 1],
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
      ['bra-motorcycle', 'Volkswagen Group'], ['bra-icecream', 'Vanilla'],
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
  for (const [pack, { sets, everyday, refused }] of Object.entries(packs)) {
    const { rows } = await db.query('select id, look_alike from game.prompts where pack = $1 order by id', [pack])
    assert.equal(rows.length, 30, `Prompts in ${pack}`)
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
  // Someone who does not follow one star still has plenty to answer.
  const { rows: stars } = await db.query(`select pack, count(*)::int n from game.prompts
    where pack in ('movies', 'music') and body ~ '^Name a (song by|movie with|movie directed by) ' group by pack order by pack`)
  assert.deepEqual(stars.map(r => r.pack), ['movies', 'music'])
  for (const { pack, n } of stars) assert.ok(n <= 17, `${n} of the ${pack} Prompts are about one person or act`)
  const { rows: [{ total }] } = await db.query('select count(*)::int total from game.prompts')
  assert.equal(total, 270)
  for (const file of ['how-to-play/index.html', 'public/llms.txt', 'README.md'])
    assert.ok((await readFile(new URL('../' + file, import.meta.url), 'utf8')).includes(`There are ${total} questions`), file)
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
