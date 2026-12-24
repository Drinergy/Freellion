import { createClient } from '@supabase/supabase-js'

// Read before Supabase starts, because it cleans the address bar.
const known = /error_code=identity_already_exists/.test(location.search + location.hash)
const url = import.meta.env.VITE_SUPABASE_URL
export const supabase = url ? createClient(url, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) : null

export type Pack = { slug: string; name: string }
export type Profile = { guest: boolean; name: string | null; deepest: number; character: string; packs: Pack[] }
export type Prompt = { pos: number; seconds: number; text: string; pack: string; score: number }
export type Verdict =
  | { status: 'accepted'; label: string; tier: number; points: number; score: number }
  | { status: 'unknown' | 'unclear' | 'late' }
export type Rejected = { id: number; body: string; status: 'rejected' | 'pending' | 'approved' | 'denied' }
export type Step = { pos: number; text: string; label: string | null; tier: number | null; points: number; rejected: Rejected[] }
export type Result = { score: number; pack: string | null; rival: { name: string; score: number } | null; steps: Step[] }
export type Challenge = { name: string; score: number; mine: boolean; pack: string | null; taken: boolean }
export type Row = { name: string; me: boolean; character: string; week: number | null; all: number | null; dives: number }

export const TIERS = ['Surface', 'Shoal', 'Twilight', 'Abyss', 'Freellion']

async function call<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  if (supabase) {
    const { data, error } = await supabase.rpc(fn, args)
    if (error?.code === '23503') await logOut() // this account was deleted on another device
    if (error) throw new Error(error.message)
    return data
  }
  const r = await fetch(`/__local/player/${fn}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-player': sessionStorage.getItem('player') ?? '', 'x-guest': sessionStorage.getItem('guest') ?? '' },
    body: JSON.stringify(args),
  })
  const body = await r.json()
  if (!r.ok) throw new Error(body.message)
  return body
}

// Visitors become a guest player when they start their first dive.
async function playAsGuest() {
  if (!supabase) {
    if (sessionStorage.getItem('player')) return
    sessionStorage.setItem('player', crypto.randomUUID())
    sessionStorage.setItem('guest', '1')
  } else if (!(await supabase.auth.getSession()).data.session) {
    const { error } = await supabase.auth.signInAnonymously()
    if (error) throw new Error(error.message)
  }
}

const google = () => ({ provider: 'google' as const, options: { redirectTo: location.origin } })

// Adds Google to the guest player, so the dives they already made stay theirs.
export async function logIn() {
  const guest = (await supabase!.auth.getSession()).data.session
  const { error } = guest ? await supabase!.auth.linkIdentity(google()) : await supabase!.auth.signInWithOAuth(google())
  if (error) throw new Error(error.message)
}

// That Google account already plays here: switch to it. The guest's dives stay behind.
if (supabase && known) {
  sessionStorage.removeItem('result')
  supabase.auth.signInWithOAuth(google())
}

// Local test mode only: stands in for Google.
export function logInLocally(existing: boolean) {
  if (existing) { sessionStorage.setItem('player', '00000000-0000-0000-0000-000000000001'); sessionStorage.removeItem('result') }
  else if (!sessionStorage.getItem('player')) sessionStorage.setItem('player', crypto.randomUUID())
  sessionStorage.removeItem('guest')
  location.reload()
}

export async function logOut() {
  if (supabase) await supabase.auth.signOut()
  localStorage.removeItem('character')
  for (const key of ['player', 'guest', 'dive', 'result']) sessionStorage.removeItem(key)
  location.reload()
}

export const api = {
  profile: () => call<Profile>('my_profile'),
  setName: (p_name: string) => call<void>('set_name', { p_name }),
  setCharacter: (p_name: string) => call<void>('set_character', { p_name }),
  async startDive(pack: string | null, challenge?: string) {
    await playAsGuest()
    return call<string>('start_dive', challenge ? { p_challenge: challenge } : pack ? { p_pack: pack } : {})
  },
  nextPrompt: (p_dive: string) => call<Prompt | null>('next_prompt', { p_dive }),
  submit: (p_dive: string, p_pos: number, p_text: string) => call<Verdict>('submit_answer', { p_dive, p_pos, p_text }),
  endPrompt: (p_dive: string, p_pos: number) => call<Extract<Verdict, { status: 'accepted' }> | null>('end_prompt', { p_dive, p_pos }),
  result: (p_dive: string) => call<Result>('dive_result', { p_dive }),
  sendForReview: (p_rejected: number) => call<void>('send_for_review', { p_rejected }),
  challenge: (p_dive: string) => call<Challenge | null>('challenge_info', { p_dive }),
  leaderboard: () => call<Row[]>('leaderboard'),
  deleteAccount: () => call<void>('delete_account'),
}
