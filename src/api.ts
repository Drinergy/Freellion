import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
export const supabase = url ? createClient(url, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) : null

export type Pack = { slug: string; name: string }
export type Profile = { guest: boolean; name: string | null; deepest: number; character: string; new_challenges: number; packs: Pack[] }
export type Prompt = { pos: number; seconds: number; text: string; pack: string; score: number }
export type Verdict =
  | { status: 'accepted'; label: string; tier: number; points: number; score: number }
  | { status: 'unknown' | 'unclear' | 'late' }
export type Rejected = { id: number; body: string; status: 'rejected' | 'pending' | 'approved' | 'denied' }
export type Step = { pos: number; text: string; label: string | null; tier: number | null; points: number; rejected: Rejected[] }
export type Result = { score: number; pack: string | null; rival: { name: string; score: number } | null; steps: Step[] }
export type Challenge = { name: string; score: number; mine: boolean; pack: string | null; taken: boolean }
export type Row = { name: string; me: boolean; character: string; week: number | null; all: number | null; dives: number }
export type Logbook = { total: number; best: number; dives: { id: string; pack: string | null; score: number; finished_at: string }[] }

export type Duel = { id: string; name: string; character: string; mine: number; theirs: number; pack: string | null; finished_at: string; new: boolean }
export type Challenges = { total: number; won: number; challenges: Duel[] }
export type Found = { pack: string; text: string; label: string }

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

// Always a player of its own: a guest's dives stay behind, because nobody can tell who played them.
export async function logIn() {
  sessionStorage.removeItem('result') // a guest's dive, which the account could not open
  const { error } = await supabase!.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin } })
  if (error) throw new Error(error.message)
}

// Local test mode only: stands in for Google.
export function logInLocally(existing: boolean) {
  sessionStorage.setItem('player', existing ? '00000000-0000-0000-0000-000000000001' : crypto.randomUUID())
  sessionStorage.removeItem('guest')
  sessionStorage.removeItem('result')
  location.reload()
}

export async function logOut() {
  history.replaceState(null, '') // the next player starts at home, not on a profile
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
  dives: (p_before?: string) => call<Logbook>('my_dives', p_before ? { p_before } : {}),
  challenges: (p_sent: boolean, p_before?: string) => call<Challenges>('my_challenges', { p_sent, ...(p_before && { p_before }) }),
  freellions: () => call<Found[]>('my_freellions'),
  leaderboard: () => call<Row[]>('leaderboard'),
  deleteAccount: () => call<void>('delete_account'),
}
