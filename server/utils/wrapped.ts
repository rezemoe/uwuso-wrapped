import { toBytes } from '../../shared/utils/format'
import { hashKey } from './auth'
import { findTwins } from './twins'

type Stats = Record<string, any> & { username: string }

const BOARD_SIZE = 5

const metrics: Record<string, (u: Stats) => number> = {
  uploads: (u) => u.uploads_count,
  views: (u) => u.views_received,
  data: (u) => toBytes(u.total_uploaded),
  hit: (u) => u.top_file_views,
  streak: (u) => u.longest_streak_days,
  active: (u) => u.active_days,
  month: (u) => u.busiest_month_uploads,
  day: (u) => u.busiest_day_uploads,
}

// --- data access (swap these two functions for database queries when going live) ---
async function readJson<T>(name: string): Promise<T | null> {
  const raw = await useStorage('assets:wrapped').getItem<any>(name)
  if (raw == null) return null
  return (typeof raw === 'string' ? JSON.parse(raw) : raw) as T
}

let keyIndex: Promise<Map<string, string>> | undefined
/** sha256(access key) -> username, built from the stored hashes (the same values as users.access_key) */
function keysByHash() {
  keyIndex ??= readJson<Record<string, string>>('keys.json').then((keys) => {
    const map = new Map<string, string>()
    for (const [username, hash] of Object.entries(keys ?? {})) map.set(String(hash).toLowerCase(), username)
    return map
  })
  return keyIndex
}

let yearList: Promise<number[]> | undefined
async function availableYears() {
  yearList ??= useStorage('assets:wrapped').getKeys().then((keys) =>
    keys.map((k) => /^(\d{4})\.json$/.exec(k.split(':').pop() ?? '')?.[1]).filter(Boolean).map(Number).sort())
  return yearList
}

// the pairing depends only on the year's data, so work it out once
const twinCache = new Map<number, ReturnType<typeof findTwins>>()
function twinsFor(year: number, users: Stats[]) {
  if (!twinCache.has(year)) twinCache.set(year, findTwins(users))
  return twinCache.get(year)!
}

// the only fields of the twin that are shared (never their name, files or exact dates)
const TWIN_FIELDS = [
  'uploads_count', 'views_received', 'total_uploaded', 'longest_streak_days', 'active_days',
  'busiest_month', 'favourite_weekday', 'favourite_hour', 'top_mimetype', 'avg_views_per_upload',
]

const statsCache = new Map<number, Promise<Stats[] | null>>()
function statsFor(year: number) {
  if (!statsCache.has(year)) statsCache.set(year, readJson<Stats[]>(`${year}.json`))
  return statsCache.get(year)!
}

// --- public API ---

/** Returns the username that owns this plain access key, or null. */
export async function authenticate(plainKey: string): Promise<string | null> {
  return (await keysByHash()).get(hashKey(plainKey)) ?? null
}

export async function latestYear(): Promise<number | null> {
  return (await availableYears()).at(-1) ?? null
}

/**
 * One user's wrapped. Everything about other people is reduced to numbers:
 * the leaderboard carries a name only on the owner's own row.
 */
export async function buildWrapped(username: string, year: number, opts: { revealTwin?: boolean } = {}) {
  const users = await statsFor(year)
  const u = users?.find((x) => x.username === username)
  if (!users || !u) return null

  // competition ranking: ties share a rank
  const rankOf = (fn: (x: Stats) => number, x: Stats) => 1 + users.filter((o) => fn(o) > fn(x)).length
  const ranks = Object.fromEntries(Object.entries(metrics).map(([k, fn]) => [k, rankOf(fn, u)]))

  const byUploads = [...users].sort((a, b) => b.uploads_count - a.uploads_count)
  const board = byUploads.slice(0, BOARD_SIZE).map((o) => ({
    rank: rankOf(metrics.uploads!, o),
    uploads: o.uploads_count as number,
    me: o.username === username,
    gap: false,
  }))
  if (!board.some((r) => r.me)) board.push({ rank: ranks.uploads!, uploads: u.uploads_count, me: true, gap: true })
  const leaderboard = board.map((r) => (r.me ? { ...r, name: username } : r))

  // twin: a mutual 1:1 match, so null only for the odd one out
  const match = twinsFor(year, users).get(username)
  const theirs = match && users.find((x) => x.username === match.twin)
  const twin = theirs
    ? {
        similarity: match.similarity,
        name: opts.revealTwin ? match.twin : null,
        user: Object.fromEntries(TWIN_FIELDS.map((f) => [f, theirs[f]])),
      }
    : null

  const { user_id, upload_rank, views_rank, total_uploaders, top_percent_uploaders, ...mine } = u
  return { year, total: users.length, ranks, leaderboard, twin, user: mine }
}
