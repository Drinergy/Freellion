// Runs the real migration outside Supabase: in your own Postgres for local play, in memory for tests.
import { PGlite } from '@electric-sql/pglite'
import pg from 'pg'
import { readFile, readdir } from 'node:fs/promises'

const root = new URL('../supabase/', import.meta.url)

// The parts of Supabase the migration relies on. Roles belong to the whole server, so they may exist already.
export const SUPABASE = `
  do $$ declare r text; begin
    foreach r in array array['anon', 'authenticated', 'service_role'] loop
      if not exists (select 1 from pg_roles where rolname = r) then execute format('create role %I nologin', r); end if;
    end loop;
  end $$;
  create schema auth; grant usage on schema auth to anon, authenticated, service_role;
  create table auth.users (id uuid primary key, is_anonymous boolean not null default false);
  create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;`

// Gives a Postgres server the same methods PGlite has.
function connect(url) {
  const pool = new pg.Pool({ connectionString: url })
  pool.on('error', e => console.error('Database connection lost:', e.message))
  const wrap = c => ({ query: (sql, args) => c.query(sql, args), exec: sql => c.query(sql) })
  return {
    ...wrap(pool),
    close: () => pool.end(),
    async transaction(work) {
      const client = await pool.connect()
      try {
        await client.query('begin')
        const out = await work(wrap(client))
        await client.query('commit')
        return out
      } catch (e) {
        await client.query('rollback')
        throw e
      } finally { client.release() }
    },
  }
}

export async function openDb({ url, seed, db } = {}) {
  db ??= url ? connect(url) : await PGlite.create()
  await db.transaction(async tx => {
    const { rows: [has] } = await tx.query("select to_regclass('game.dives') is not null as game, to_regclass('public.local_migrations') is not null as list")
    if (!has.game) await tx.exec(SUPABASE)
    if (!has.list) await tx.exec('create table public.local_migrations (file text primary key)')
    // Databases from before this list existed already have the first file.
    if (has.game && !has.list) await tx.query("insert into public.local_migrations values ('20261224000000_freellion.sql')")
    const done = new Set((await tx.query('select file from public.local_migrations')).rows.map(r => r.file))
    for (const f of (await readdir(new URL('migrations/', root))).sort()) {
      if (done.has(f)) continue
      await tx.exec(await readFile(new URL('migrations/' + f, root), 'utf8'))
      await tx.query('insert into public.local_migrations values ($1)', [f])
    }
    if (seed) await tx.exec(await readFile(new URL('seed.sql', root), 'utf8'))
  })
  return db
}

// Calls a function the way Supabase would: as that role, with that player signed in, maybe as a guest.
export async function rpc(db, role, user, fn, args = {}, guest = false) {
  const names = Object.keys(args)
  if (![fn, ...names].every(n => /^[a-z_]+$/.test(n)) || !['anon', 'authenticated', 'service_role'].includes(role))
    throw new Error('Bad call')
  return db.transaction(async tx => {
    if (user) await tx.query('insert into auth.users values ($1, $2) on conflict (id) do update set is_anonymous = excluded.is_anonymous', [user, guest])
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [user ?? ''])
    await tx.exec(`set local role ${role}`)
    const { rows } = await tx.query(`select public.${fn}(${names.map((n, i) => `${n} => $${i + 1}`)}) as out`, Object.values(args))
    return rows[0].out
  })
}
