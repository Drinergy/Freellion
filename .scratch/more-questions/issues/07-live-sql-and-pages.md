# 07: Prepare the live SQL and the public pages

Spec: `../spec.md`

**What to build:** The owner has SQL to paste into Supabase in parts. It brings the live game to 270 Prompts without touching anything players already have. The public pages give the new number.

**Blocked by:** 01 (Keep Look-alike Prompts apart in a Dive), 03 (Grow Geography and Animals to 30 Prompts each), 04 (Grow Movies and Music to 30 Prompts each), 05 (Grow Sports and Video Games to 30 Prompts each), 06 (Grow Science and Brands to 30 Prompts each)

**Status:** ready-for-agent

- [ ] The parts are numbered, the migration comes first, and each is about 350 KB at most.
- [ ] The SQL adds the new Prompts, changes the wording of the six old ones, names the look-alike sets and updates how a Dive starts. It does not reload the answers of the old Prompts.
- [ ] A test loads every part twice on a database that has the current game, a finished Dive and an approved answer, and none of them changes.
- [ ] The game can be played after each part.
- [ ] Every pack has 30 Prompts and the total is 270, in a test.
- [ ] The How to play page, the README and the file for AI assistants say 270.
- [ ] The size of the full local database is measured and is well below 500 MB.
- [ ] A short query shows the owner that the live load is complete.
