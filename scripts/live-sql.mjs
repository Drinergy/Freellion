// Makes the files the owner pastes into the Supabase SQL editor to bring the live game up to date.
//   node scripts/live-sql.mjs <what is live: a branch, tag or commit> <folder> <number of the first file>
// Prompts that are already live only get new wording and look-alike sets, so nothing players have is reloaded.
import { execFileSync } from 'node:child_process'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const MOST = 350_000 // bytes the editor takes in one go
const text = s => s == null ? 'null' : `'${s.replaceAll("'", "''")}'`
const rows = list => list.map(r => `(${r.map(v => typeof v === 'number' ? v : text(v)).join(', ')})`).join(',\n  ')
const prompts = seed => new Map([...seed.matchAll(/^select game\.load_prompt\(\$json\$(.*)\$json\$\);$/gm)].map(m => [JSON.parse(m[1]).id, { ...JSON.parse(m[1]), line: m[0] }]))

// The files in order: the database update with the small changes, the new Prompts, and a check that only reads.
export function liveParts(oldSeed, newSeed, migrations, first) {
  const old = prompts(oldSeed), now = prompts(newSeed)
  for (const [id, p] of old)
    if (JSON.stringify(now.get(id)?.answers) !== JSON.stringify(p.answers)) throw new Error(`${id} is live, but its answers changed or it is gone. These files cannot do that.`)
  const all = [...now.values()], added = all.filter(p => !old.has(p.id))
  const changed = all.filter(p => old.has(p.id) && (p.text !== old.get(p.id).text || p.like !== old.get(p.id).like))
  if (!added.length) throw new Error('There are no new Prompts.')

  const loads = [[]]
  let size = 0
  for (const p of added) {
    const bytes = Buffer.byteLength(p.line) + 1
    if (size + bytes > MOST - 500) { loads.push([]); size = 0 } // 500 for the lines around them
    loads.at(-1).push(p)
    size += bytes
  }

  const file = i => `${first + i}.sql`
  const part = (about, sql) => `-- Freellion: ${about}. Safe to run twice. If anything fails, nothing changes.\nbegin;\n${sql}\ncommit;\n`
  const update = changed.length ? `
-- New wording and look-alike sets for Prompts that are already live. Their answers stay as they are.
update game.prompts p set body = v.body, look_alike = v.look_alike from (values
  ${rows(changed.map(p => [p.id, p.text, p.like]))}
) v (id, body, look_alike) where p.id = v.id;` : ''
  const where = new Map(loads.flatMap((l, i) => l.map(p => [p.id, i + 1])))

  return [
    part('database update', migrations.join('\n') + update),
    ...loads.map((l, i) => part(`new questions, ${i + 1} of ${loads.length}`, l.map(p => p.line).join('\n'))),
    `-- Freellion: is everything loaded? This only reads. Every line should say OK.
-- to_jsonb, because the look_alike column is not there before ${file(0)}.
with want (id, pack, body, look_alike, file) as (values
  ${rows(all.map(p => [p.id, p.pack, p.text, p.like, where.get(p.id) ?? 0]))}
), state as (
  select w.*, p.id is not null as here,
         p.id is not null and p.body = w.body and to_jsonb(p)->>'look_alike' is not distinct from w.look_alike as right_words
  from want w left join game.prompts p on p.id = w.id and p.live
), checks (sort, "check", expected, found, fix) as (
  select 0, 'All questions', count(*), (select count(*) from game.prompts where live), 'Look at the lines below' from state
  union all
  select k.sort, 'Pack: ' || k.name, count(*), (select count(*) from game.prompts p where p.live and p.pack = k.slug), 'Look at the lines below'
  from state s join game.packs k on k.slug = s.pack group by k.sort, k.name, k.slug
  union all
  select 100, 'Look-alike set: ' || look_alike, count(*), count(*) filter (where right_words), 'Look at the lines below'
  from state where look_alike is not null group by look_alike
  union all
  select 200 + file, case file when 0 then 'Older questions, with the new wording' else 'Questions from ' || file + ${first} || '.sql' end,
         count(*), count(*) filter (where right_words), 'Run ' || file + ${first} || '.sql again'
  from state group by file
)
select "check", expected, found, case when expected = found then 'OK' else fix end as result from checks order by sort, "check";
`,
  ]
}

if (import.meta.main) {
  const [live, folder, first] = process.argv.slice(2)
  if (!live || !folder || !(+first > 0)) { console.error('Use: node scripts/live-sql.mjs <branch, tag or commit> <folder> <first number>'); process.exit(1) }
  const root = new URL('..', import.meta.url).pathname
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1e9 })
  const dir = join(root, 'supabase/migrations')
  const shipped = git('ls-tree', '-r', '--name-only', live, 'supabase/migrations/')
  const added = (await readdir(dir)).sort().filter(f => !shipped.includes(f))
  const parts = liveParts(git('show', `${live}:supabase/seed.sql`), await readFile(join(root, 'supabase/seed.sql'), 'utf8'),
    await Promise.all(added.map(f => readFile(join(dir, f), 'utf8'))), +first)
  for (const [i, sql] of parts.entries()) {
    const name = join(folder, `${+first + i}.sql`)
    await writeFile(name, sql, { flag: 'wx' }) // never replaces a file: delete old ones by hand
    console.log(name, Math.ceil(Buffer.byteLength(sql) / 1000), 'KB')
  }
}
