import { PGlite } from '@electric-sql/pglite'
import { readdir, readFile } from 'node:fs/promises'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openDb, SUPABASE } from '../dev/local-db.mjs'

test('a local game from before the migration list gets each new file once and keeps its dives', async () => {
  const dir = new URL('../supabase/migrations/', import.meta.url), files = (await readdir(dir)).sort()
  const db = await PGlite.create()
  await db.exec(SUPABASE + await readFile(new URL(files[0], dir), 'utf8'))
  await db.exec(`insert into auth.users values ('00000000-0000-0000-0000-00000000000a');
    insert into game.dives (user_id, score) values ('00000000-0000-0000-0000-00000000000a', 180)`)
  for (let i = 0; i < 2; i++) {
    await openDb({ db })
    assert.deepEqual((await db.query('select file from public.local_migrations order by 1')).rows.map(r => r.file), files)
  }
  assert.equal((await db.query("select 1 from information_schema.columns where table_name = 'prompts' and column_name = 'live'")).rows.length, 1)
  assert.deepEqual((await db.query('select score from game.dives')).rows, [{ score: 180 }])
  await db.close()
})
