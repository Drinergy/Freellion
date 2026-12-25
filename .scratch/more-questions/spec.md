# More questions

Status: ready-for-agent

From the design interview on 2026-12-25. Terms are defined in `GLOSSARY.md`.

## Problem Statement

A small group plays Freellion every day and enjoys it, but the questions run out. There are 107 Prompts, about 12 in each Themed Pack, and a Dive uses 7. The second Dive in the same pack already repeats some. A player who does 3 Dives a day in Infinite has seen everything in about 5 days.

Two more things get in the way. Prompts are put in random order, so two Look-alike Prompts, such as songs by two different artists, can follow each other. And some Prompts are unclear: "Name a type of pasta" could mean the pasta itself or a pasta dish.

## Solution

Every Themed Pack grows to 30 Prompts, 270 in total. In one pack a player gets 4 Dives before anything repeats, and in Infinite about 38. Look-alike Prompts no longer follow each other. Unclear Prompts say what they mean. A later release takes each pack to 50.

## User Stories

1. As a daily player, I want many more Prompts, so that my Dives stay fresh.
2. As a daily player, I want nothing to repeat until I have seen everything, so that new Prompts reach me first.
3. As a player who likes one Themed Pack, I want 30 Prompts in it, so that I can do several Dives in a row.
4. As a player who likes Infinite, I want new Prompts from all nine packs, so that every Dive is a mix.
5. As a player, I want the same nine packs, so that Home stays as I know it.
6. As a player, I want hard Prompts as well as easy ones, so that the game challenges me.
7. As a player, I want the rarest answers to score the most, on hard Prompts too, so that depth always means the same thing.
8. As a player, I want common answers to a new Prompt to sit in the low Tiers, so that a Freellion feels earned.
9. As a player, I want everyday names and spellings accepted, so that I am not refused for how I say it.
10. As a player, I want small typos forgiven on new Prompts, so that they work like the old ones.
11. As a player, I want to send a refused answer for Review on a new Prompt, so that a missing answer can still count.
12. As a player, I want two song-by-an-artist Prompts kept apart, so that one Dive does not feel like the same question twice.
13. As a player, I want movies-with-an-actor Prompts kept apart, for the same reason.
14. As a player, I want cities-in-a-country Prompts kept apart, for the same reason.
15. As a player, I want food-of-a-country Prompts kept apart, for the same reason.
16. As a player, I want games-in-a-series Prompts kept apart, for the same reason.
17. As a player who does not follow an artist or actor, I want other kinds of Prompts in Music and Movies, so that those packs are still for me.
18. As a player, I want the pasta Prompt to say it does not mean a dish, so that I do not lose time on "Carbonara".
19. As a player, I want every Prompt to have one clear meaning, so that I lose to the clock and not to the wording.
20. As a player from any country, I want Prompts that do not depend on knowing the Philippines, so that I have a fair chance.
21. As a Filipino player, I want answers such as "bangus" accepted on general Prompts, so that I can answer in my own words.
22. As a Guest, I want the new Prompts too, so that I can enjoy the game before I log in.
23. As someone who sends a Challenge, I want my friend to get the same 7 Prompts in the same order, so that the contest is fair.
24. As someone with an old Challenge link, I want it to keep working, so that my friend can still play it.
25. As a player on the leaderboard, I want my scores kept, so that the update costs me nothing.
26. As a player, I want the Characters I have met kept, so that the update costs me nothing.
27. As a player whose Pending Answer was approved, I want it to stay approved, so that the Review still counts.
28. As the owner, I want to play the new Prompts locally first, so that I decide when they go live.
29. As the owner, I want SQL I can paste into Supabase in parts, so that I can load it without other tools.
30. As the owner, I want to be able to run a part twice without harm, so that a mistake is easy to recover from.
31. As the owner, I want the live game to keep working while I load the parts, so that nobody's Dive breaks.
32. As the owner, I want the database to stay inside the free plan, so that the game costs nothing.
33. As the owner, I want every new list checked for wrong answers and badly placed Tiers, so that players trust the scores.
34. As the owner, I want the public pages to give the right number of Prompts, so that they stay true.

## Implementation Decisions

**Prompts**
- 30 Prompts in each of the nine packs, 270 in total: the current 107 plus 163 new ones, released together as v1.2.0.
- No new pack. The packs and Home do not change.
- No Prompts about the Philippines, because there is too little data. Filipino names for general answers are still accepted.
- A Prompt may be hard. It still needs at least 15 answers and answers in all five Tiers.
- In Music and in Movies, at most 17 of the 30 Prompts are about one artist, actor or director. A Dive has 7 places, so at most 4 can be of one kind without two touching, and 17 of 30 keeps to that share.
- The 163 drafts already on the feature branch are the starting point. The six Filipino ones go: dish, movie, singer or band, basketball team, province and city. So do two artists in Music and three actors in Movies. General Prompts replace all eleven.

**Wording**
- These existing Prompts change: "Name a type of pasta (not a pasta dish)", "Name a kind of fish", "Name a kind of cake", "Name a kind of sausage", "Name a sea (not an ocean)", "Name a wild cat, big or small".
- The new drinks Prompts read "Name a coffee drink (not a brand)" and "Name a kind of tea (not a brand)".
- When a Prompt could be read two ways, a short note in brackets says what does not count. A Prompt keeps its identity when its wording changes, so what players have seen still counts.

**Answers and Tiers**
- The current method stays: answers from Wikidata, Tiers from Fame, corrections by hand. A Prompt without good data has a list set by hand.
- The reading counts are fetched again to cover the new answers. The answers and Tiers of the current 107 Prompts must come out unchanged.
- Drift works on the new Prompts as it does now.

**Look-alike Prompts**
- Each Prompt can carry the name of the look-alike set it belongs to. Most carry none. The sets are: songs by an artist, movies by an actor or director, cities in a country, countries on a continent, food of a country, and games in a series.
- This needs a new optional column on the prompts table, and the function that loads a Prompt reads it. Migrations that have shipped are not edited; this is a new one.
- Starting a Dive still takes the least-seen Prompts first. It takes at most 4 from one set while there are others, so a set's unseen Prompts may wait for the next Dive. Among Prompts seen equally often, it takes from each set in proportion to its size.
- It then orders the 7 so that no two from one set touch. If the 7 make that impossible, they may touch. "Look-alikes stay apart" wins over "nothing repeats before all are seen". It was the other way round at first, but then players who had seen the old Music Prompts got songs one after another in more than half of their Dives.
- A Challenge copies the original Dive's Prompts and order, as it does now.
- The functions the browser calls keep their names, inputs and replies. The browser code does not change.

**Release**
- The live SQL adds the new Prompts, changes the wording of the six old ones, names their look-alike sets and updates how a Dive starts. It does not reload the old Prompts, so their answers, approved spellings and scores are not touched.
- The SQL comes in parts small enough for the Supabase editor, about 350 KB each. The migration comes first. Each part can be run twice.
- Each new Prompt goes live as its part is loaded, and the game works at every point in between.
- The How to play page, the README and the file for AI assistants say 270 Prompts.
- Work happens on a feature branch from `development`. The owner decides when it goes to `development` and to `main`.

## Testing Decisions

A good test plays the game the way the browser does, through the public database functions, and checks what a player would see. It does not check how a Dive is picked inside.

There is one seam, and it already exists: the real migrations and seed loaded into an in-memory database.

- **Starting a Dive.** Prior art: the test that no Prompt repeats before all are seen. New checks: over many Dives, no two Look-alike Prompts touch when that is possible; a Dive still starts when every Prompt is from one set; for a new player, a full pack is still seen before anything repeats.
- **The data.** Prior art: the test that everyday spellings find the real answers. New checks: 30 Prompts in every pack, at least 15 answers and all five Tiers in each, no more than 17 about one person in Music and Movies, and an everyday answer for each new Prompt found in the expected place. Wrong-meaning answers, such as "Carbonara" for pasta, are refused.
- **The live SQL.** Prior art: the test that an older local game gets each new file once and keeps its Dives. New check: on a database with the current game, a finished Dive and an approved answer, running every part twice changes none of them.
- Because picking is random, a check must hold for every possible pick or be repeated enough to be reliable. A test that sometimes fails is not accepted.
- By hand: read every new list, above all its Surface and Freellion answers, and play new Prompts in the browser on a phone-sized screen.

## Out of Scope

- Growing the packs to 50 Prompts. That is the next release.
- New packs, and a Filipino pack or Filipino Prompts.
- Showing who took your Challenge, a collection of Freellions, and a Daily Dive.
- Hints, categories or examples shown under a Prompt during a Dive.
- Changes to scoring, the clock, Tiers or Drift.

## Further Notes

- The Dives-per-day figure behind the 5 days is an estimate, not measured on the live game.
- The local database is 41 MB with 107 Prompts. At the same rate, 270 come to about 100 MB and 450 to about 170 MB. The free plan allows 500 MB.
- After the release, regular players see mostly new Prompts until they catch up. That is intended.
- More Prompts will bring more Pending Answers at first. The Review process stays the same.
