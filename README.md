<p align="center">
  <img src="docs/images/freellion.svg" alt="Freellion: a pixel-art squid holding a lantern under a sunset sea" width="100%">
</p>

It’s Family Feud backwards: the answer nobody else thinks of wins. Freellion is a free trivia game to play with friends.

You get 7 questions, like “Name a country”, and 25 seconds for each. The rarer your answer, the deeper your squid sinks.

| Your answer | Points | You sink |
|---|---|---|
| Surface: everyone says it | 10 | 100 m |
| Shoal | 25 | 250 m |
| Twilight | 50 | 500 m |
| Abyss | 80 | 800 m |
| Freellion: hardly anyone says it | 100 | 1,000 m |

On the way down you pass six zones, from the Sunset shallows to the Freellion trench, and meet twelve creatures. The last one waits at 5,500 m.

- 107 questions in 9 packs, all free, as many dives as you like
- Play as a guest, or log in for the leaderboard and to challenge friends
- Know an answer we missed? Send it in after your dive

Inspired by [krillion.io](https://krillion.io). The code, art and questions here are our own, and the answers come from the open data listed below.

## Run it locally

You need Node and a Postgres database. Put its address in `.env.local`:

```bash
LOCAL_DATABASE_URL=postgres://user:password@localhost:5432/freellion
```

Then install and start. The first start creates the tables and loads the questions.

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:5173.

`npm test` checks the rules. `npm run data` rebuilds the answers from `data/prompts.mjs` (about two minutes the first time).

### Where the answers come from

- [Wikidata](https://www.wikidata.org) (CC0): the answers, and how many wikis cover each one.
- [Wikimedia pageview files](https://dumps.wikimedia.org/other/pageviews/) and [reads by country](https://analytics.wikimedia.org/published/datasets/country_project_page/) (CC0): what people read worldwide and in the Philippines. `node scripts/build-views.mjs` refreshes them; it reads about 700 MB and keeps under 1 MB.
- Banks & Connell, [Category Production Norms for 117 Concrete and Abstract Categories](https://osf.io/jgcu6/) (CC BY 4.0), and [ProtoQA](https://github.com/iesl/protoqa-data) (CC BY 4.0): what surveyed people really answered, reduced to three levels in `data/surveys.json`.
- Set by hand in `data/prompts.mjs` and `data/more-prompts.mjs`: answers the data misses.

## Put it online

1. **Supabase**: create a project. Under Connect, copy the session pooler connection string, then load the game:

   ```bash
   cat supabase/migrations/*.sql supabase/seed.sql | psql "YOUR_CONNECTION_STRING" -v ON_ERROR_STOP=1 -1 -f -
   ```

2. **Google sign-in**: in Google Cloud, create an OAuth client of type "Web application". Its redirect address is shown in Supabase under Authentication, Providers, Google. Paste the client ID and secret there. In the same Authentication settings, turn on anonymous sign-ins (guests need it) and manual linking (it keeps a guest's dives when they log in).
3. **Vercel**: import this repository. Vercel recognises Vite, so keep its build settings. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` as environment variables.
4. In Supabase, under Authentication, URL Configuration, set the Site URL to your Vercel address.
5. Change the name and the contact link in `privacy/index.html` and `terms/index.html` to your own.

Anyone with the address can play as a guest. Anyone who logs in appears on the leaderboard.

The free Supabase plan pauses a project after about a week with little activity. Restart it from the Supabase dashboard.

To update a game that is already online, run the same command with only the migration files added since, then `supabase/seed.sql`. Reviewed answers are kept.

## Review missing answers

Create `.env.review` with two lines, `VITE_SUPABASE_URL=` and `SUPABASE_SECRET_KEY=`, and fill them in. Keep the secret key out of Vercel and GitHub: it has full access to the database. Then ask Claude Code to "review the answers".
