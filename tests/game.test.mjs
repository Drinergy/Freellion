import { test, after, before } from 'node:test'
import assert from 'node:assert/strict'
import { openDb, rpc } from '../dev/local-db.mjs'
import { CHARACTERS } from '../src/creatures.ts'

const ANA = '00000000-0000-0000-0000-00000000000a'
const BEN = '00000000-0000-0000-0000-00000000000b'
const EVE = '00000000-0000-0000-0000-00000000000e'
let db
const as = who => (fn, args) => rpc(db, 'authenticated', who, fn, args)
const ana = as(ANA), ben = as(BEN)
const guest = (fn, args) => rpc(db, 'authenticated', EVE, fn, args, true)
const service = (fn, args) => rpc(db, 'service_role', null, fn, args)

const answers = [
  { label: 'Ramen', tier: 0, aliases: [] },
  { label: 'Pad thai', tier: 1, aliases: ['Phat thai'] },
  { label: 'Spaghetti', tier: 2, aliases: [] },
  { label: 'Laksa', tier: 4, aliases: ['The Curry Mee'] },
  { label: 'Papaya', tier: 1, aliases: [] },
  { label: 'Papays', tier: 1, aliases: [] },
  { label: 'Toy Story 2', tier: 1, aliases: [] },
  { label: 'Dark Souls II', tier: 4, aliases: [] },
  { label: 'Phoenix', tier: 1, aliases: [] },
  { label: 'Wakanda Forever', tier: 3, aliases: ['Black Panther II', 'Black Panther Part IV'] },
  { label: 'Iran', tier: 1, aliases: [] },
]
const load = (id, pack, list = answers) =>
  db.query('select game.load_prompt($1)', [JSON.stringify({ id, pack, text: 'Prompt ' + id, answers: list })])

before(async () => {
  db = await openDb()
  for (let i = 0; i < 10; i++) await load('f' + i, 'food')
  for (let i = 0; i < 7; i++) await load('g' + i, 'geography')
  await ana('set_name', { p_name: 'Ana' })
  await ben('set_name', { p_name: 'Ben' })
})

after(() => db.close())

async function play(who, dive, guess) {
  for (let p; (p = await who('next_prompt', { p_dive: dive })); )
    await who('submit_answer', { p_dive: dive, p_pos: p.pos, p_text: guess })
  return who('dive_result', { p_dive: dive })
}

test('private data and owner tools stay closed', async () => {
  const visitor = (fn, args) => rpc(db, 'anon', null, fn, args)
  const profile = await visitor('my_profile')
  assert.deepEqual([profile.guest, profile.name, profile.packs.length], [true, null, 3])
  await assert.rejects(visitor('start_dive'), /permission denied/)
  await assert.rejects(visitor('leaderboard'), /permission denied/)
  await assert.rejects(ana('review_list'), /permission denied/)
  await assert.rejects(ana('review_settle', { p_id: 1 }), /permission denied/)
  await assert.rejects(db.transaction(async tx => {
    await tx.exec('set local role authenticated')
    await tx.query('select * from game.answers')
  }), /permission denied/)
})

test('matching: spelling, aliases, typos and unclear guesses', async () => {
  const dive = await ana('start_dive', { p_pack: 'food' })
  const { pos } = await ana('next_prompt', { p_dive: dive })
  const say = async t => (await ana('submit_answer', { p_dive: dive, p_pos: pos, p_text: t })).status
  assert.equal(await say('pizza'), 'unknown')
  assert.equal(await say(''), 'unknown')
  assert.equal(await say('🍜'), 'unknown')
  assert.equal(await say('Toy Story 3'), 'unknown', 'a different number is a different answer')
  for (const t of ['Dark Souls III', 'Dark Soul III', 'Dark Souls V', 'Dark Souls', 'Spaghetti II', 'Pad Thai V', 'Black Panther III', 'Black Panter III', 'Black Panther Part V'])
    assert.equal(await say(t), 'unknown', `${t}: Roman numerals are numbers too`)
  assert.equal(await say('Iraq'), 'unknown', 'short words get no typos')
  assert.equal(await say('Papayx'), 'unclear')
  const hit = async t => (await db.query("select a.label from game.match('f0', game.norm($1)) m join game.answers a on a.id = m", [t])).rows.map(r => r.label)
  assert.deepEqual(await hit('  PAD-THAÏ! '), ['Pad thai'])
  assert.deepEqual(await hit('phat thai'), ['Pad thai'])
  assert.deepEqual(await hit('curry mee'), ['Laksa'])
  assert.deepEqual(await hit('laksaa'), [], 'one typo needs 6 letters')
  assert.deepEqual(await hit('drak souls ii'), ['Dark Souls II'])
  assert.deepEqual(await hit('phoenx'), ['Phoenix'], 'the end of a word is not a number')
  assert.deepEqual(await hit('phoenixx'), ['Phoenix'])
  assert.deepEqual(await hit('spaghettii'), ['Spaghetti'], 'one i at the end can be a typo')
  assert.deepEqual(await hit('spagheti'), ['Spaghetti'])
  assert.deepEqual(await hit('spagetii'), [], 'two typos need 9 letters')
  assert.deepEqual(await hit('Papaya'), ['Papaya'], 'exact beats close')
  const ok = await ana('submit_answer', { p_dive: dive, p_pos: pos, p_text: 'laksa' })
  assert.deepEqual(ok, { status: 'accepted', label: 'Laksa', tier: 4, points: 100, score: 100 })
  assert.equal(await say('ramen'), 'late', 'a settled prompt stays settled')
  assert.deepEqual(await ana('end_prompt', { p_dive: dive, p_pos: pos }), ok, 'a lost reply can be fetched again')
  await assert.rejects(ben('next_prompt', { p_dive: dive }), /not yours/)
})

test('the clock is kept by the server', async () => {
  const dive = await ana('start_dive', { p_pack: 'food' })
  await ana('next_prompt', { p_dive: dive })
  await db.query("update game.steps set served_at = now() - interval '10 seconds' where dive_id = $1 and pos = 1", [dive])
  const again = await ana('next_prompt', { p_dive: dive })
  assert.equal(again.pos, 1)
  assert.ok(again.seconds < 15.1, 'reloading does not restart the clock')
  await db.query("update game.steps set served_at = now() - interval '28 seconds' where dive_id = $1 and pos = 1", [dive])
  assert.equal((await ana('submit_answer', { p_dive: dive, p_pos: 1, p_text: 'ramen' })).status, 'late')
  assert.equal((await ana('next_prompt', { p_dive: dive })).pos, 2)
  assert.equal(await ana('end_prompt', { p_dive: dive, p_pos: 1 }), null)
  assert.equal((await ana('submit_answer', { p_dive: dive, p_pos: 5, p_text: 'ramen' })).status, 'late', 'no answering ahead')
})

test('a perfect dive is 700, and no prompt repeats before all are seen', async () => {
  const { score, steps } = await play(ben, await ben('start_dive'), 'laksa')
  assert.equal(score, 700)
  const next = await play(ben, await ben('start_dive'), 'ramen')
  assert.equal(next.score, 70)
  const seen = [...steps, ...next.steps].map(s => s.text)
  assert.equal(new Set(seen).size, 14)
})

test('challenges use the same prompts, once per friend', async () => {
  const mine = await ben('start_dive')
  await assert.rejects(ana('start_dive', { p_challenge: mine }), /no longer exists/)
  const a = await play(ben, mine, 'ramen')
  await assert.rejects(ben('start_dive', { p_challenge: mine }), /your own/)
  const b = await play(ana, await ana('start_dive', { p_challenge: mine }), 'laksa')
  assert.deepEqual(b.steps.map(s => s.text), a.steps.map(s => s.text))
  assert.deepEqual(b.rival, { name: 'Ben', score: 70 })
  await assert.rejects(ana('start_dive', { p_challenge: mine }), /already took/)
  // Ana sends hers on. Ben made these questions: he can take them again, but his score stays off the leaderboard.
  const { rows: [{ id }] } = await db.query('select id from game.dives where challenge_of = $1', [mine])
  const { taken, replay } = await ben('challenge_info', { p_dive: id })
  assert.deepEqual([taken, replay], [false, true])
  const bens = async () => (await ben('leaderboard')).find(r => r.me), before = await bens()
  const again = await play(ben, await ben('start_dive', { p_challenge: id }), 'laksa')
  assert.equal(again.score, 700)
  assert.deepEqual(await bens(), before, 'not even counted as a dive there')
  assert.equal((await ana('challenge_info', { p_dive: mine })).replay, true)
  await assert.rejects(ben('start_dive', { p_challenge: id }), /already took/)
})

test('a challenge left open cannot reach the leaderboard after playing a copy of it', async () => {
  const IVY = '00000000-0000-0000-0000-0000000000f4', JO = '00000000-0000-0000-0000-0000000000f5', ivy = as(IVY), jo = as(JO)
  await ivy('set_name', { p_name: 'Ivy' })
  await jo('set_name', { p_name: 'Jo' })
  const first = await ivy('start_dive')
  await play(ivy, first, 'ramen')
  const { rows: [{ id: copy }] } = await db.query('insert into game.dives (user_id, challenge_of, score, finished_at) values ($1, $2, 70, now()) returning id', [BEN, first])
  await db.query('insert into game.steps (dive_id, pos, prompt_id) select $1, pos, prompt_id from game.steps where dive_id = $2', [copy, first])
  const other = await jo('start_dive'), pack = await jo('start_dive', { p_pack: 'food' })
  const parked = await jo('start_dive', { p_challenge: first })
  await play(jo, await jo('start_dive', { p_challenge: copy }), 'ramen') // Jo learns the answers here
  await play(jo, parked, 'laksa')
  assert.equal((await jo('leaderboard')).find(r => r.me).all, null)
  await play(jo, pack, 'laksa')
  assert.equal((await jo('leaderboard')).find(r => r.me).all, null, 'pack dives do not count')
  await play(jo, other, 'ramen')
  assert.equal((await jo('leaderboard')).find(r => r.me).all, 70, 'other open Infinite dives still count')
  await db.query('delete from auth.users where id = any($1)', [[IVY, JO]])
  await db.query('delete from game.dives where id = $1', [copy])
})

test('Review adds points to the original dive and teaches the game', async () => {
  const dive = await ben('start_dive', { p_pack: 'geography' })
  const { pos } = await ben('next_prompt', { p_dive: dive })
  await ben('submit_answer', { p_dive: dive, p_pos: pos, p_text: 'Mohinga' })
  await ben('submit_answer', { p_dive: dive, p_pos: pos, p_text: 'asdfgh' })
  await ben('end_prompt', { p_dive: dive, p_pos: pos })
  const before = await play(ben, dive, 'ramen')
  assert.equal(before.score, 60)
  const [good, bad] = before.steps[0].rejected
  await ana('send_for_review', { p_rejected: good.id })
  assert.equal((await service('review_list')).length, 0, "nobody else can send Ben's answers")
  await ben('send_for_review', { p_rejected: good.id })
  await ben('send_for_review', { p_rejected: bad.id })
  assert.equal((await service('review_list')).length, 2)
  await assert.rejects(service('review_settle', { p_id: good.id, p_label: 'Mohinga' }), /needs a tier/)
  await service('review_settle', { p_id: good.id, p_label: 'Mohinga', p_tier: 3 })
  await service('review_settle', { p_id: bad.id })
  const after = await ben('dive_result', { p_dive: dive })
  assert.equal(after.score, 140)
  assert.deepEqual(after.steps[0].rejected.map(r => r.status), ['approved', 'denied'])

  const prompt = before.steps[0].text.replace('Prompt ', '')
  await load(prompt, 'geography')
  const { rows } = await db.query('select * from game.match($1, $2)', [prompt, 'mohinga'])
  assert.equal(rows.length, 1, 'reloading the data keeps reviewed answers')
})

test('renamed answers keep reviewed spellings, and removed prompts retire', async () => {
  await load('m0', 'movies', [{ label: 'We Will Rock You', tier: 0, aliases: [] }])
  const id = (await db.query("select id from game.answers where prompt_id = 'm0'")).rows[0].id
  await db.query("insert into game.spellings values ('m0', 'rockyou', $1, 'review')", [id])
  const hit = async t => (await db.query("select a.label from game.match('m0', $1) m join game.answers a on a.id = m", [t])).rows.map(r => r.label)
  const renamed = { label: 'We Will Rock You (song)', tier: 0, aliases: ['We Will Rock You'] }
  for (let i = 0; i < 2; i++) {
    await load('m0', 'movies', [renamed])
    assert.deepEqual(await hit('rockyou'), [renamed.label])
  }
  // The new name may be the very spelling that Review taught.
  await load('m0', 'movies', [{ label: 'Rock You', tier: 0, aliases: [] }])
  assert.deepEqual(await hit('rockyou'), ['Rock You'])

  const movies = async () => (await ana('my_profile')).packs.find(p => p.slug === 'movies').prompts
  const picked = async () => (await db.query('select * from game.steps where dive_id = $1', [await ana('start_dive', { p_pack: 'movies' })])).rows.length
  assert.deepEqual([await movies(), await picked()], [1, 1])
  await db.query("update game.prompts set live = false where id = 'm0'") // what seed.sql does first
  assert.deepEqual([await movies(), await picked()], [0, 0])
  await load('m0', 'movies', [renamed])
  assert.equal(await movies(), 1)
  await db.query("delete from game.prompts where id = 'm0'")
})

test('Drift drops an overused answer one tier, only after 20 plays', async () => {
  const id = (await db.query("select id from game.answers where prompt_id = 'f9' and label = 'Laksa'")).rows[0].id
  const tier = async () => (await db.query('select game.tier_now($1) t', [id])).rows[0].t
  await db.query("delete from game.steps where prompt_id = 'f9'")
  const add = n => db.query(`with d as (insert into game.dives (user_id) select $1 from generate_series(1, $2::int) returning id)
    insert into game.steps (dive_id, pos, prompt_id, done_at, answer_id) select id, 1, 'f9', now(), $3 from d`, [ANA, n, id])
  await add(19)
  assert.equal(await tier(), 4)
  await add(1)
  assert.equal(await tier(), 3)

  // A misspelling approved in Review follows the same rule.
  const { rows: [{ id: dive }] } = await db.query('insert into game.dives (user_id, finished_at) values ($1, now()) returning id', [ANA])
  await db.query("insert into game.steps (dive_id, pos, prompt_id, done_at) values ($1, 1, 'f9', now())", [dive])
  await db.query("insert into game.rejected (dive_id, pos, body, norm, status) values ($1, 1, 'Lakhsah', 'lakhsah', 'pending')", [dive])
  await service('review_settle', { p_id: (await service('review_list'))[0].id, p_label: 'Laksa' })
  assert.equal((await db.query('select tier from game.steps where dive_id = $1', [dive])).rows[0].tier, 3)
  await db.query('delete from game.dives where id = $1', [dive])
})

test('guests play, but need to log in for the leaderboard and challenges', async () => {
  const dive = await guest('start_dive')
  assert.equal((await play(guest, dive, 'laksa')).score > 0, true)
  await assert.rejects(guest('leaderboard'), /Log in/)
  await assert.rejects(guest('set_name', { p_name: 'Eve' }), /Log in/)
  assert.equal(await ana('challenge_info', { p_dive: dive }), null)
  await assert.rejects(ana('start_dive', { p_challenge: dive }), /no longer exists/, "a guest's dive is not a challenge")
  assert.ok(!(await ana('leaderboard')).some(r => r.name === 'Eve'))

  const bens = await ben('start_dive')
  await play(ben, bens, 'ramen')
  assert.equal((await guest('challenge_info', { p_dive: bens })).name, 'Ben')
  await assert.rejects(guest('start_dive', { p_challenge: bens }), /Log in to take/)

  await db.query('delete from auth.users where id = $1', [EVE])
})

test('the Logbook lists only your own finished dives, newest first, 20 at a time', async () => {
  const DAN = '00000000-0000-0000-0000-00000000000d', dan = as(DAN)
  await assert.rejects(guest('my_dives'), /Log in/)
  await assert.rejects(rpc(db, 'anon', null, 'my_dives'), /permission denied/)
  await dan('set_name', { p_name: 'Dan' })
  assert.deepEqual(await dan('my_dives'), { total: 0, best: 0, dives: [] })

  await dan('start_dive') // never finished
  await db.query(`insert into game.dives (user_id, pack, score, finished_at)
    select $1, case when n = 1 then 'food' end, n, now() - n * interval '1 minute' from generate_series(1, 25) n`, [DAN])
  const first = await dan('my_dives')
  assert.deepEqual([first.total, first.best, first.dives.length], [25, 25, 20])
  assert.deepEqual([first.dives[0].pack, first.dives[1].pack], ['Food', null])
  const next = await dan('my_dives', { p_before: first.dives.at(-1).finished_at })
  assert.deepEqual([...first.dives, ...next.dives].map(d => d.score), Array.from({ length: 25 }, (_, i) => i + 1))
  await db.query('delete from auth.users where id = $1', [DAN])
})

test('Your challenges keeps the two lists apart and counts new ones until you look', async () => {
  const [FAY, GUS] = ['1', '2'].map(n => '00000000-0000-0000-0000-0000000000f' + n), fay = as(FAY), gus = as(GUS)
  await assert.rejects(guest('my_challenges', { p_sent: true }), /Log in/)
  await assert.rejects(rpc(db, 'anon', null, 'my_challenges', { p_sent: true }), /permission denied/)
  await fay('set_name', { p_name: 'Fay' })
  await gus('set_name', { p_name: 'Gus' })
  const fays = await fay('start_dive', { p_pack: 'food' })
  const mine = (await play(fay, fays, 'laksa')).score
  const taken = await gus('start_dive', { p_challenge: fays })
  assert.equal((await fay('my_challenges', { p_sent: true })).total, 0, 'not before Gus finishes')
  const theirs = (await play(gus, taken, 'ramen')).score
  assert.equal((await fay('my_profile')).new_challenges, 1)
  assert.equal((await gus('my_profile')).new_challenges, 0)

  const pick = ({ total, won, lost, dives }) => [total, won, lost, dives.map(c => [c.name, c.mine, c.theirs, c.pack])]
  assert.deepEqual(pick(await fay('my_challenges', { p_sent: false })), [0, 0, 0, []])
  assert.equal((await fay('my_profile')).new_challenges, 1, 'the other list does not clear it')
  const isNew = ({ seen, dives: [d] }) => new Date(d.finished_at) > new Date(seen)
  const look = await fay('my_challenges', { p_sent: true })
  assert.deepEqual(pick(look), [1, 1, 0, [['Gus', mine, theirs, 'Food']]])
  assert.deepEqual([isNew(look), isNew(await fay('my_challenges', { p_sent: true }))], [true, false], 'new on the first look only')
  assert.equal((await fay('my_profile')).new_challenges, 0)
  assert.ok(!JSON.stringify(await fay('my_challenges', { p_sent: true })).includes(taken), "a friend's dive ID would open their questions")
  assert.deepEqual(pick(await gus('my_challenges', { p_sent: false })), [1, 0, 1, [['Fay', theirs, mine, 'Food']]])

  // A guest who took one before a login was needed stays out of the list and the count.
  await db.query('insert into auth.users values ($1, true) on conflict do nothing', [EVE])
  await db.query("insert into game.dives (user_id, challenge_of, score, finished_at) values ($1, $2, 5, now() + interval '1 minute')", [EVE, fays])
  assert.deepEqual([(await fay('my_profile')).new_challenges, (await fay('my_challenges', { p_sent: true })).total], [0, 1])

  // 6 at a time. Fay sent 24 more and Gus took them all.
  await db.query(`with sent as (insert into game.dives (user_id, score, finished_at) select $1, 1, now() from generate_series(1, 24) returning id)
    insert into game.dives (user_id, challenge_of, score, finished_at) select $2, id, 2, now() - row_number() over () * interval '1 hour' from sent`, [FAY, GUS])
  const first = await fay('my_challenges', { p_sent: true }), next = await fay('my_challenges', { p_sent: true, p_before: first.dives.at(-1).finished_at })
  assert.deepEqual([first.total, first.won, first.dives.length, next.dives.length], [25, 1, 6, 6])
  assert.equal(new Set([...first.dives, ...next.dives].map(c => c.finished_at)).size, 12)
  await db.query('delete from auth.users where id = any($1)', [[FAY, GUS, EVE]])
})

test('Freellions found counts an answer once per prompt, from finished dives only', async () => {
  const HAL = '00000000-0000-0000-0000-0000000000f3', hal = as(HAL)
  await hal('set_name', { p_name: 'Hal' })
  const dive = async (rows, finished) => {
    const { rows: [{ id }] } = await db.query('insert into game.dives (user_id, finished_at) values ($1, $2) returning id', [HAL, finished])
    for (const [i, [prompt, label, tier]] of rows.entries())
      await db.query('insert into game.steps (dive_id, pos, prompt_id, answer_label, tier) values ($1, $2, $3, $4, $5)', [id, i + 1, prompt, label, tier])
  }
  await dive([['f0', 'Laksa', 4], ['f1', 'Laksa', 4], ['g0', 'Ramen', 0]], '2026-01-01')
  await dive([['f0', 'Laksa', 4], ['g1', 'Dark Souls II', 4], ['g2', null, null]], '2026-01-02')
  await dive([['g3', 'Laksa', 4]], null) // left early
  const profile = await hal('my_profile')
  assert.deepEqual(profile.packs.filter(p => p.found).map(p => [p.slug, p.found]), [['food', 2], ['geography', 1]])
  assert.ok(!/Laksa|Dark Souls|Prompt/.test(JSON.stringify(profile)), 'only counts, never an answer or a question')
  await db.query('delete from auth.users where id = $1', [HAL])
})

test('names are unique, and nobody can start endless dives', async () => {
  for (const copy of ['ANA', 'A\u200bna', '\u00a0Ana\u202e', 'Ａｎａ']) await assert.rejects(ben('set_name', { p_name: copy }), /name is taken/, JSON.stringify(copy))
  await assert.rejects(ben('set_name', { p_name: '\u200b \u3164' }), /up to 24/)
  await ben('set_name', { p_name: ' Niña  Cruz ' })
  assert.ok((await ana('leaderboard')).some(r => r.name === 'Niña Cruz'))
  for (const copy of ['Nin\u200b\u0303a Cruz', 'Niña Cruz\u2800', 'Niña\u{e0061} Cruz', 'Niña Cruz\u{e0100}'])
    await assert.rejects(ana('set_name', { p_name: copy }), /name is taken/, JSON.stringify(copy))
  await ben('set_name', { p_name: 'Ben' })
  for (let i = 0; i < 60; i++) await guest('start_dive')
  await assert.rejects(guest('start_dive'), /lot of dives/)
  await db.query('delete from auth.users where id = $1', [EVE])
})

test('the profile knows the deepest dive, even one left early', async () => {
  const CAT = '00000000-0000-0000-0000-00000000000c', cat = (fn, args) => rpc(db, 'authenticated', CAT, fn, args, true)
  assert.equal((await cat('my_profile')).deepest, 0)
  let deepest
  for (const guess of ['Laksa', 'Ramen']) { // the second dive is shallower
    const dive = await cat('start_dive', { p_pack: 'food' })
    const { pos } = await cat('next_prompt', { p_dive: dive })
    const { score } = await cat('submit_answer', { p_dive: dive, p_pos: pos, p_text: guess })
    deepest ??= score * 10 // not a fixed number: Drift can lower Laksa on one Prompt
    assert.equal((await cat('my_profile')).deepest, deepest)
  }
})

test('a character is saved once met, and others see it', async () => {
  for (const c of CHARACTERS) assert.equal((await db.query('select game.lives_at($1) d', [c.name])).rows[0].d, c.depth, c.name)
  const CAT = '00000000-0000-0000-0000-00000000000c', cat = as(CAT)
  assert.equal((await cat('my_profile')).character, 'the squid')
  await cat('set_character', { p_name: 'a manta ray' }) // Cat reached at least 800 m above
  assert.equal((await cat('my_profile')).character, 'a manta ray')
  for (const name of ['a moon jelly', 'a unicorn']) await assert.rejects(cat('set_character', { p_name: name }), /not met/)
  await assert.rejects(rpc(db, 'anon', null, 'set_character', { p_name: 'the squid' }), /permission denied/)
  await cat('set_name', { p_name: 'Cat' })
  assert.deepEqual((await ana('leaderboard')).map(r => [r.name, r.character]), [['Ana', 'the squid'], ['Ben', 'the squid'], ['Cat', 'a manta ray']])
  await cat('delete_account')
  assert.equal((await db.query('select 1 from game.characters')).rows.length, 0)
})

test('the leaderboard shows best dives', async () => {
  const board = await ana('leaderboard')
  assert.deepEqual(board.map(r => [r.name, r.me, r.all, r.week]), [['Ana', true, 700, 700], ['Ben', false, 700, 700]])
})

test('a player can delete their own account, and nobody else’s', async () => {
  const wrong = await ben('start_dive', { p_pack: 'food' })
  await ben('next_prompt', { p_dive: wrong })
  await ben('submit_answer', { p_dive: wrong, p_pos: 1, p_text: 'Zzzzzz' })
  await assert.rejects(rpc(db, 'anon', null, 'delete_account'), /permission denied/)
  await ben('delete_account')
  assert.deepEqual((await ana('leaderboard')).map(r => r.name), ['Ana'])
  for (const table of ['game.dives where user_id', 'auth.users where id'])
    assert.equal((await db.query(`select 1 from ${table} = $1`, [BEN])).rows.length, 0, table)
  assert.equal((await db.query('select 1 from game.rejected where dive_id = $1', [wrong])).rows.length, 0)
})

test('look-alike prompts stay apart, and nothing repeats before all are seen', async t => {
  const db = await openDb()
  t.after(() => db.close())
  const sets = new Map()
  const fill = async (pack, like, n, from = 0) => {
    for (let i = from; i < n; i++) {
      const text = `${pack} ${like} ${i}`
      sets.set(text, like)
      await db.query('select game.load_prompt($1)', [JSON.stringify({ id: text, pack, text, like, answers })])
    }
  }
  let players = 0
  const newPlayer = () => {
    const id = `00000000-0000-0000-0000-${String(++players).padStart(12, '0')}`
    return (fn, args) => rpc(db, 'authenticated', id, fn, args, true)
  }
  // Plays one Dive and gives its Prompts in order. A pack that has enough others gives at most 4 of one set, and they never touch.
  const dive = async (who, pack) => {
    const texts = (await play(who, await who('start_dive', pack && { p_pack: pack }), 'ramen')).steps.map(s => s.text)
    const likes = texts.map(x => sets.get(x))
    if (pack !== 'movies') {
      assert.ok(likes.every(l => !l || likes.filter(x => x === l).length <= 4), `more than 4 of one set: ${texts}`)
      assert.ok(!likes.some((l, i) => l && l === likes[i + 1]), `these touch: ${texts}`)
    }
    return texts
  }

  // The most a pack may have about one person: 17 of 30.
  await fill('food', 'song', 17)
  await fill('food', undefined, 13)
  for (let i = 0; i < 10; i++) {
    const who = newPlayer(), seen = []
    for (let d = 0; d < 4; d++) {
      const texts = await dive(who, 'food'), songs = texts.filter(x => sets.get(x)).length
      assert.ok(songs >= 3, `${songs} songs in dive ${d + 1}`)
      seen.push(...texts)
    }
    assert.equal(new Set(seen).size, 28)
    seen.push(...await dive(who, 'food'))
    assert.equal(new Set(seen).size, 30, 'the last two come before any repeat')
  }

  // Players who saw a pack of 12 before it grew to 30 have mostly songs left. Older Prompts fill in, so the songs stay apart.
  await db.query("insert into game.packs values ('music', 'Music', 4)")
  await fill('music', 'song', 5)
  await fill('music', undefined, 7)
  const veterans = []
  for (let i = 0; i < 10; i++) {
    const who = newPlayer(), seen = [...await dive(who, 'music'), ...await dive(who, 'music')]
    assert.equal(new Set(seen).size, 12)
    veterans.push([who, seen])
  }
  await fill('music', 'song', 17, 5)
  await fill('music', undefined, 13, 7)
  for (const [who, seen] of veterans) {
    for (let d = 0; d < 3; d++) seen.push(...await dive(who, 'music'))
    assert.equal(new Set(seen).size, 30, 'the limit does not hold new Prompts back for long')
  }

  // A pack that is one set still gives 7.
  await fill('movies', 'film-person', 8)
  assert.equal(new Set(await dive(newPlayer(), 'movies')).size, 7)

  // 72 Prompts in Infinite are 10 Dives without a repeat.
  await fill('geography', 'city', 2)
  await fill('geography', 'continent', 2)
  for (let i = 0; i < 5; i++) {
    const who = newPlayer(), seen = []
    for (let d = 0; d < 10; d++) seen.push(...await dive(who))
    assert.equal(new Set(seen).size, 70)
  }
})
