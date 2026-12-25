# Writing Prompts

Read this before you add or change Prompts, answers or Tiers.

## Where things are

- `data/prompts.mjs` and `data/more-prompts.mjs` hold the first 107 Prompts, `data/third-prompts.mjs` the other 163. The fields are explained at the top of `prompts.mjs`. Query helpers are in `data/query.mjs`.
- `node scripts/build-data.mjs` writes `supabase/seed.sql`, one Prompt per line. It takes seconds when `data/cache` is full. Changing `where`, `min` or `most` fetches that query again; other fields do not.
- `node scripts/build-views.mjs` refreshes the reading counts in `data/views.json`. It takes minutes and big downloads. Run it once, after all new queries are in the cache, then run `build-data.mjs` again. Answers without a count are left out, unless `add` names them.
- The query service stops after 60 seconds. Long `wdt:P31/wdt:P279*` paths over several classes time out; unions of direct `wdt:P31` are fast. Send at most 3 requests at a time.

## Finishing a Prompt

1. Read the whole list: `node scripts/lists/show.mjs geo-africa` (or a pack prefix, such as `geo`). Remove what is wrong with `drop`, correct Tiers and add missing answers with `add`.
2. `node scripts/lists/try.mjs geo-asia "korea, burma, uae"` types guesses through the real matching rules. Try about 25 everyday guesses. This finds the most problems.
3. `node scripts/lists/adds.mjs geo` prints every `add` that did not end up with its Tier. `node scripts/lists/twins.mjs geo` prints likely duplicates.
4. Check answers written from memory against a source. A made-up answer pays up to 100 points.
5. Add at least one everyday answer to `tests/data.test.mjs`.

Things that went wrong before:

- Common answers with little Wikipedia coverage land in Freellion. `floor: 3` keeps fetched answers at Abyss or rarer, so only `add` sets the everyday ones.
- Numbered series ("F1 2012", "Luna 19") are Freellions anyone can guess. `numbered` keeps them at Twilight.
- `add` looks for a fetched answer by label, then by alias, and renames it. `['Garlic naan', 2]` renamed Naan. Give both in one entry: `['Naan', 0, 'Garlic naan']`.
- An alias in `add` loses to a fetched answer with that label. Put that label in `drop` too.
- Words under 6 letters get no typo allowance. `plural: true` accepts "apples" for "Apple".
- Matching already ignores case, accents, punctuation and small typos in longer words. Do not add aliases for those. Numbers and Roman numerals must match, so list every sequel.
- Lists of people hold some who are famous for something else (Picasso as a gymnast). Lists of films, songs and games hold some that are not out yet.

## Look-alike Prompts

`like: 'song'` names the set. The sets are song, film-person, city, continent, food-country and game-series. A Dive takes at most 4 of one set while there are others, and keeps them apart. So at most 17 of the 30 Prompts in a pack may be from one set. The database column is `look_alike`.

## Putting them live

Answers and Tiers of Prompts that are already live must not change by accident: compare the seed with the released one.

`node scripts/live-sql.mjs <tag that is live now> sql-editor <first file number>` writes the files the owner pastes into the Supabase SQL editor, in order. The last one only checks. It never replaces a file. `sql-editor/` is not in git. Try the files on a copy of a local database first.
