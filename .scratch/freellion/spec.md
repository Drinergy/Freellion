# Freellion spec

Confirmed in the design interview, 2026-12-24. Terms are defined in `GLOSSARY.md`.

- **Players**: anyone can play as a Guest. The leaderboard and sending or taking Challenges need a Google login and a name. Logging in is open to anyone and starts a new player: a Guest's Dives do not move to the account, because nobody can tell who played them.
- **Dive**: 7 Prompts, 25 seconds each. Keep trying until time runs out; a timeout scores 0.
- **Modes**: Infinite (all packs mixed) or one Themed Pack. Least-seen Prompts come first, so none repeats until all are seen.
- **Tiers**: Surface 10, Shoal 25, Twilight 50, Abyss 80, Freellion 100. Each point sinks 10 m. The drop gets wilder with the Tier: bubbles for Shoal, ribbons of light for Twilight, rays and shock waves for Abyss. A Freellion hits the jackpot: the light shrinks, then the diver lands spinning in gold rays and coins, with its own tune. With reduced motion only the tune plays.
- **Rarity**: Fame sets the Tier. It comes from wiki coverage, Wikipedia reading figures, published surveys, and answers set by hand in `data/prompts.mjs` and `data/more-prompts.mjs`. After 20 plays of a Prompt, an answer the Group gives often (15% of plays or more) drops one Tier.
- **Repeats**: a repeated answer scores its normal Tier.
- **Typos**: 1 edit from 5 letters, 2 from 9. The matched answer is shown. A tie asks for a retype.
- **Pending Answers**: sent from the end screen, settled in a Review run through Claude Code (`npm run review`). Approval adds points to the original Dive.
- **Together**: leaderboard (this week, all time; only Infinite dives, because packs are not equally hard) and Challenge links, one attempt per link. A Challenge with Prompts the player has already had can be taken, but that Dive stays off the leaderboard.
- **Your challenges**: opened from the profile. Two lists that never mix: the Challenges you sent ("Sent by you") and the ones friends sent you ("Sent to you"). Each starts with how many you won, lost and tied, and shows both scores and who won, newest first, 6 to a page, finished Dives only. Home and the profile show how many are new until the first list is opened. A friend is told before starting that the sender will see their name and score.
- **Freellions found**: opened from the profile. How many different ones, in total and by pack. It never shows the answers, the Prompts or how many are left, because those would be clues.
- **Logbook**: a player who logged in can open their finished Dives from Home, newest first, 20 to a page. Each opens its result, with only a way back: no new Dive or Challenge from there. Only they can see it, and a single Dive cannot be deleted.
- **Accounts**: a player who logged in has a profile page, opened from Home, with their name (which they can change), Character, number of Dives, Log out and Delete my account. It shows every zone from the surface down with its creatures, met or still a shadow, and a lantern at their deepest point. Picking a met creature there works like the picker. Deleting the account also deletes their Dives and Challenges.
- **Home**: logo, one-line description, start button, packs in a 3 by 3 grid, leaderboard. No mini-game. Scrolling to the end sinks the squid to 650 m on every screen size.
- **Characters**: the squid from the start, plus the twelve creatures, each unlocked by reaching its depth in any Dive, finished or not. Unlocks come from the best score in the database. The choice is saved in the database, follows the player to other devices and shows on the leaderboard. The picker sits beside Sound at the top right, and is hidden during a Dive.
- **Description**: “It’s like Family Feud. You dive deeper the rarer your answer.” Used on Home, the share image, the invite message and in the docs. Search results say “free trivia game”.
- **Public pages**: How to play, Privacy Policy and Terms of Service, plus `sitemap.xml`, `robots.txt`, `llms.txt` and the share image `og.png`.
- **Finished scores** change only through an approved Pending Answer.
- **Packs**: Food, Geography, Movies, Music, Animals, Sports, Video Games, Science, Brands. 30 Prompts each, 270 in total.
- **Look**: pixel-art descent from a sunset surface into the dark, lantern squid, no purple. Phone and desktop. Sound can be muted. Six Zones (from 0, 250, 600, 1,100, 1,800 and 3,000 m), each with its own water, scenery and button colours. Twelve creatures to meet, the last at 5,500 m.
- **Tech**: React and Vite on Vercel. Answers are matched and scored inside Supabase and never sent to the browser beforehand.
- **Out of scope**: Daily, Archive, live multiplayer, ads, payments, anything copied from krillion.io.
