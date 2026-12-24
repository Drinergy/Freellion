// Review of Pending Answers. Uses the live game when .env.review has the keys, else the local dev server.
//   npm run review                                  list what is waiting
//   npm run review -- approve <id> "<label>" [tier]   tier 0-4, only needed for a new answer
//   npm run review -- deny <id>
const { VITE_SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env
if (url && !key) { console.error('Add SUPABASE_SECRET_KEY to .env.review to review the live game.'); process.exit(1) }

async function call(fn, args = {}) {
  const r = await fetch(url ? `${url}/rest/v1/rpc/${fn}` : `http://localhost:5173/__local/service/${fn}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(url && { apikey: key }) },
    body: JSON.stringify(args),
  })
  const body = await r.json()
  if (!r.ok) throw new Error(body.message)
  return body
}

const [action, id, label, tier] = process.argv.slice(2)
if (!action) console.log(JSON.stringify(await call('review_list'), null, 2))
else if (action === 'approve' && id && label)
  console.log('Approved in', await call('review_settle', { p_id: +id, p_label: label, ...(tier && { p_tier: +tier }) }), 'dive(s)')
else if (action === 'deny' && id) console.log('Denied in', await call('review_settle', { p_id: +id }), 'dive(s)')
else { console.error('Use: approve <id> "<label>" [tier], or deny <id>'); process.exit(1) }
