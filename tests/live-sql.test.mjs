import { PGlite } from '@electric-sql/pglite'
import { readdir, readFile } from 'node:fs/promises'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openDb, rpc, SUPABASE } from '../dev/local-db.mjs'
import { liveParts } from '../scripts/live-sql.mjs'

const root = new URL('../supabase/', import.meta.url)
const ANA = '00000000-0000-0000-0000-00000000000a', EVE = '00000000-0000-0000-0000-00000000000e'

// v1.1 had the first 107 Prompts, no look-alike sets, and other words for six of them.
const OLD_WORDING = {
  'Name a type of pasta (not a pasta dish)': 'Name a type of pasta', 'Name a kind of fish': 'Name a fish', 'Name a kind of cake': 'Name a cake',
  'Name a kind of sausage': 'Name a sausage', 'Name a sea (not an ocean)': 'Name a sea', 'Name a wild cat, big or small': 'Name a wild cat',
}
function before(seed) {
  let old = seed.split('\n').filter(l => l.startsWith('select ')).slice(0, 107).join('\n').replace(/"like":"[^"]*",/g, '')
  for (const [now, was] of Object.entries(OLD_WORDING)) {
    assert.ok(old.includes(`"text":"${now}"`), now)
    old = old.replace(`"text":"${now}"`, `"text":"${was}"`)
  }
  return seed.slice(0, seed.indexOf('select ')) + old
}

test('the live SQL adds the new Prompts and changes nothing players have', async t => {
  const seed = await readFile(new URL('seed.sql', root), 'utf8'), oldSeed = before(seed)
  const files = (await readdir(new URL('migrations/', root))).sort()
  const read = list => Promise.all(list.map(f => readFile(new URL('migrations/' + f, root), 'utf8')))
  const shipped = await read(files.filter(f => f < '20261228')), added = await read(files.filter(f => f >= '20261228'))

  const db = await PGlite.create()
  t.after(() => db.close())
  await db.exec([SUPABASE, ...shipped, oldSeed].join('\n'))
  const rows = async (sql, args) => (await db.query(sql, args)).rows
  const ana = (fn, args) => rpc(db, 'authenticated', ANA, fn, args)
  const eve = (fn, args) => rpc(db, 'authenticated', EVE, fn, args, true) // a guest, so her plays cause no Drift
  const service = (fn, args) => rpc(db, 'service_role', null, fn, args)

  // Plays a Dive with real answers. `wrong` is sent first on the first Prompt, which is then given up.
  async function play(who, dive, wrong) {
    for (let p; (p = await who('next_prompt', { p_dive: dive })); ) {
      if (wrong && p.pos === 1) {
        assert.equal((await who('submit_answer', { p_dive: dive, p_pos: 1, p_text: wrong })).status, 'unknown')
        await who('end_prompt', { p_dive: dive, p_pos: 1 })
        continue
      }
      const [{ norm }] = await rows(`select s.norm from game.spellings s join game.steps using (prompt_id)
        where dive_id = $1 and pos = $2 and length(s.norm) < 80 order by 1 limit 1`, [dive, p.pos])
      assert.equal((await who('submit_answer', { p_dive: dive, p_pos: p.pos, p_text: norm })).status, 'accepted')
    }
    return who('dive_result', { p_dive: dive })
  }

  // Ana finishes two Dives. Review approves a new answer from one and a new spelling from the other.
  await ana('set_name', { p_name: 'Ana' })
  const dives = []
  for (const [wrong, isNew] of [['Zzyqxvw Kjqxz', true], ['Qqwvzx Jjkvzq', false]]) {
    const dive = await ana('start_dive', { p_pack: 'movies' }) // no Movies Prompt changes its wording
    const { steps: [{ rejected: [{ id }] }] } = await play(ana, dive, wrong)
    await ana('send_for_review', { p_rejected: id })
    const [{ label }] = await rows('select a.label from game.answers a join game.steps s using (prompt_id) where dive_id = $1 and pos = 1 order by a.id limit 1', [dive])
    await service('review_settle', { p_id: id, p_label: isNew ? wrong : label, p_tier: 3 })
    dives.push(dive)
  }

  const oldIds = (await rows('select id from game.prompts')).map(r => r.id)
  const kept = async () => ({
    answers: await rows('select prompt_id, md5(string_agg(a::text, chr(10) order by id)) from game.answers a where prompt_id = any($1) group by 1 order by 1', [oldIds]),
    spellings: await rows('select prompt_id, md5(string_agg(s::text, chr(10) order by norm)) from game.spellings s where prompt_id = any($1) group by 1 order by 1', [oldIds]),
    steps: await rows('select s.* from game.steps s join game.dives d on d.id = s.dive_id where user_id = $1 order by dive_id, pos', [ANA]),
    rejected: await rows('select r.* from game.rejected r join game.dives d on d.id = r.dive_id where user_id = $1 order by r.id', [ANA]),
    results: [await ana('dive_result', { p_dive: dives[0] }), await ana('dive_result', { p_dive: dives[1] })],
    dives: await rows('select id, pack, challenge_of, started_at, finished_at, score from game.dives where user_id = $1 order by id', [ANA]),
    reviewed: await rows("select prompt_id, norm from game.spellings where source = 'review' order by 1, 2"),
  })
  const start = await kept()
  assert.equal(start.answers.length, 107)
  assert.equal(start.reviewed.length, 2)

  const parts = liveParts(oldSeed, seed, added, 10), check = parts.at(-1)
  assert.match(parts[0], /look_alike/)
  for (const p of parts) assert.ok(Buffer.byteLength(p) <= 350_000, 'fits the Supabase editor')
  const report = async () => (await db.exec(check)).at(-1).rows
  assert.ok((await report()).some(r => r.result !== 'OK'), 'the check works before anything is loaded, and says so')

  // One Dive is always under way while a part loads.
  let open = await eve('start_dive')
  for (const part of [...parts, ...parts]) {
    await db.exec(part)
    assert.equal((await play(eve, open)).steps.filter(s => s.points > 0).length, 7)
    open = await eve('start_dive')
  }
  assert.deepEqual(await kept(), start)
  assert.deepEqual((await ana('leaderboard')).map(r => [r.name, r.all]), [['Ana', null]], 'her pack dives left the leaderboard, on purpose')
  assert.deepEqual((await report()).filter(r => r.result !== 'OK'), [])
  assert.deepEqual((await eve('my_profile')).packs.map(p => p.prompts), Array(9).fill(30))

  // The check names the file to load again.
  await db.query("update game.prompts set live = false where id = 'bra-noodles'")
  const missing = (await report()).filter(r => r.result !== 'OK').map(r => r.result).join()
  assert.match(missing, new RegExp(`${10 + parts.length - 2}\\.sql`))
  await db.query("update game.prompts set live = true where id = 'bra-noodles'")

  const fresh = await openDb({ seed: true })
  t.after(() => fresh.close())
  for (const sql of [
    'select * from game.packs order by sort',
    'select id, pack, body, look_alike, live from game.prompts order by id',
    "select prompt_id, md5(string_agg(label || tier, chr(10) order by label)) from game.answers where source = 'data' group by 1 order by 1",
    `select s.prompt_id, md5(string_agg(norm || ' ' || label, chr(10) order by norm)) from game.spellings s join game.answers a on a.id = answer_id
      where s.source = 'data' group by 1 order by 1`,
    "select proname, prosrc, proacl::text from pg_proc where pronamespace in ('game'::regnamespace, 'public'::regnamespace) order by 1, 2",
  ]) assert.deepEqual(await rows(sql), (await fresh.query(sql)).rows)
})
