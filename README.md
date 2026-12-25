<p align="center">
  <img src="docs/images/freellion.svg" alt="Freellion: a pixel-art squid holding a lantern under a sunset sea" width="100%">
</p>

Freellion is a free trivia game you play in the browser. It’s like Family Feud. You dive deeper the rarer your answer.

**Play it at [best-freellion.vercel.app](https://best-freellion.vercel.app).**

There are 270 questions in 9 packs, and you can play without an account. Log in with Google to join the leaderboard and challenge friends. The rules are on the [How to play](https://best-freellion.vercel.app/how-to-play/) page.

Freellion was inspired by [krillion.io](https://krillion.io) and is not connected to it. The code, art and questions are our own.

## How it is built

The site uses React, TypeScript and Vite, with the sea drawn on a canvas. Supabase handles login and the database. The rules run as Postgres functions in `supabase/migrations`, so the browser never receives the list of answers. Vercel hosts the site.

## Run it locally

You need Node and a Postgres database. Put its address in `.env.local`:

```bash
LOCAL_DATABASE_URL=postgres://user:password@localhost:5432/freellion
```

Then install and start. The first start creates the tables and loads the questions. Two test buttons stand in for the Google login.

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:5173.

For a new version, change `version` in `package.json` and add its notes to `changelog/index.html`. Never name a real answer there, because it gives players a clue.

`npm test` checks the game rules, the answer data, database updates and the built pages. It does not need your database. `npm run data` rebuilds the answers from `data/prompts.mjs` (about two minutes the first time).

### Where the answers come from

- [Wikidata](https://www.wikidata.org) (CC0): the answers, and how many wikis cover each one.
- [Wikimedia pageview files](https://dumps.wikimedia.org/other/pageviews/) and [reads by country](https://analytics.wikimedia.org/published/datasets/country_project_page/) (CC0): what people read worldwide and in the Philippines. `node scripts/build-views.mjs` refreshes them; it reads about 700 MB and keeps under 2 MB.
- Banks & Connell, [Category Production Norms for 117 Concrete and Abstract Categories](https://osf.io/jgcu6/) (CC BY 4.0), and [ProtoQA](https://github.com/iesl/protoqa-data) (CC BY 4.0): what surveyed people really answered, reduced to three levels in `data/surveys.json`.
- Set by hand in `data/prompts.mjs`, `data/more-prompts.mjs` and `data/third-prompts.mjs`: answers the data misses.

## Put it online

1. **Supabase**: create a project. Under Connect, copy the session pooler connection string, then load the game:

   ```bash
   cat supabase/migrations/*.sql supabase/seed.sql | psql "YOUR_CONNECTION_STRING" -v ON_ERROR_STOP=1 -1 -f -
   ```

2. **Google sign-in**: in Google Cloud, create an OAuth client of type "Web application". Its redirect address is shown in Supabase under Authentication, Providers, Google. Paste the client ID and secret there. In the same Authentication settings, turn on anonymous sign-ins (guests need it) and manual linking (it keeps a guest's dives when they log in).
3. **Vercel**: import this repository. Vercel recognises Vite, so keep its build settings. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` as environment variables.
4. In Supabase, under Authentication, URL Configuration, set the Site URL to your Vercel address.
5. Change the name and the contact link in `privacy/index.html` and `terms/index.html` to your own, and replace `best-freellion.vercel.app` everywhere with your address.

Anyone with the address can play as a guest. Anyone who logs in appears on the leaderboard.

The free Supabase plan pauses a project after about a week with little activity. Restart it from the Supabase dashboard.

To update a game that is already online, run the same command with only the migration files added since, then `supabase/seed.sql`. Reviewed answers are kept.

To update it from the Supabase SQL editor instead, `node scripts/live-sql.mjs <live branch> <folder> <first number>` makes numbered files to paste in order. They add the new questions and leave the ones already online as they are, apart from their wording. The last file checks that everything arrived.

## Review missing answers

Create `.env.review` with two lines, `VITE_SUPABASE_URL=` and `SUPABASE_SECRET_KEY=`, and fill them in. Keep the secret key out of Vercel and GitHub: it has full access to the database. Then ask Claude Code to "review the answers".
