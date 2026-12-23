# Freellion spec

Confirmed in the design interview, 2026-12-24. Terms are defined in `GLOSSARY.md`.

- **Players**: anyone can play as a Guest. The leaderboard and sending Challenges need a Google login and a name. Logging in is open to anyone and keeps the Guest's Dives.
- **Dive**: 7 Prompts, 25 seconds each. Keep trying until time runs out; a timeout scores 0.
- **Modes**: Infinite (all packs mixed) or one Themed Pack. Least-seen Prompts come first, so none repeats until all are seen.
- **Tiers**: Surface 10, Shoal 25, Twilight 50, Abyss 80, Freellion 100. Each point sinks 10 m.
- **Rarity**: Fame sets the Tier (wiki coverage plus hand-set answers in `data/prompts.mjs`). After 20 plays of a Prompt, an answer the Group gives often (15% of plays or more) drops one Tier.
- **Repeats**: a repeated answer scores its normal Tier.
- **Typos**: 1 edit from 5 letters, 2 from 9. The matched answer is shown. A tie asks for a retype.
- **Pending Answers**: sent from the end screen, settled in a Review run through Claude Code (`npm run review`). Approval adds points to the original Dive.
- **Together**: leaderboard (this week, all time) and Challenge links, one attempt per friend.
- **Finished scores** change only through an approved Pending Answer.
- **Packs**: Food, Geography, Movies, Music, Animals, Sports, Video Games, Science, Brands. 12 Prompts each, 11 in Brands.
- **Look**: pixel-art descent from a sunset surface into the dark, lantern squid, no purple. Phone and desktop. Sound can be muted. Six Zones (from 0, 250, 600, 1,100, 1,800 and 3,000 m), each with its own water, scenery and button colours. Twelve creatures to meet, the last at 5,500 m.
- **Tech**: React and Vite on Vercel. Answers are matched and scored inside Supabase and never sent to the browser beforehand.
- **Out of scope**: Daily, Archive, live multiplayer, ads, payments, anything copied from krillion.io.
