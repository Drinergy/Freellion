# 01: Keep Look-alike Prompts apart in a Dive

Spec: `../spec.md`

**What to build:** When a player starts a Dive, two Look-alike Prompts do not follow each other while another Prompt can go between them. This works with the 107 Prompts in the game now. Least-seen Prompts still come first, and each look-alike set is picked in proportion to its size, so that one set does not pile up at the end of a pack.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] A Prompt can carry the name of its look-alike set, and most carry none. This comes in a new migration; shipped migrations are not edited.
- [ ] The current Look-alike Prompts are in their sets: songs by an artist, movies by an actor or director, and games in a series.
- [ ] Over many Dives, no two from one set touch when the 7 Prompts allow it.
- [ ] A Dive still starts when all its Prompts are from one set.
- [ ] Nothing repeats before every Prompt has been seen, in one pack and in Infinite.
- [ ] A Challenge still has the same 7 Prompts in the same order as the original Dive.
- [ ] The functions the browser calls keep their names, inputs and replies.
- [ ] The tests give the same result on every run.
