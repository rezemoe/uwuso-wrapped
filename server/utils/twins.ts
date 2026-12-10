// Pairs every user with exactly one "twin" (a mutual match: if A and B are twins, nobody else can be twinned
// with either of them). With an odd number of users, exactly one person is left without a twin.
//
// Plain functions only (no Nuxt auto-imports), so scripts/twins.ts can run this outside the server too.
import { toBytes } from '../../shared/utils/format.ts'

type Stats = Record<string, any> & { username: string }

type Feature = {
  /** share of the total weight this feature carries */
  w: number
  /** 'log': log-scaled number, 'lin': plain number, 'circ': wraps around (hours, weekdays...), 'cat': same / different */
  kind: 'log' | 'lin' | 'circ' | 'cat'
  period?: number
  get: (u: Stats) => number | string | boolean
}

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
const time = (s: string) => new Date(s).getTime()

// Features come in groups so that no single theme drowns out the others
// (there are many more volume stats than habit stats, for example).
const groups: { weight: number; features: Omit<Feature, 'w'>[] }[] = [
  { // how much
    weight: 3,
    features: [
      { kind: 'log', get: (u) => u.uploads_count },
      { kind: 'log', get: (u) => u.unique_files },
      { kind: 'log', get: (u) => u.duplicate_uploads },
      { kind: 'log', get: (u) => u.service_uploads },
      { kind: 'log', get: (u) => toBytes(u.total_uploaded) },
      { kind: 'log', get: (u) => toBytes(u.avg_file_size) },
      { kind: 'log', get: (u) => toBytes(u.biggest_file_size) },
    ],
  },
  { // how it was received
    weight: 3,
    features: [
      { kind: 'log', get: (u) => u.views_received },
      { kind: 'log', get: (u) => u.avg_views_per_upload },
      { kind: 'log', get: (u) => u.top_file_views },
      { kind: 'log', get: (u) => u.lifetime_views },
    ],
  },
  { // consistency
    weight: 2,
    features: [
      { kind: 'lin', get: (u) => u.active_days },
      { kind: 'lin', get: (u) => u.longest_streak_days },
      { kind: 'log', get: (u) => u.busiest_month_uploads },
      { kind: 'log', get: (u) => u.busiest_day_uploads },
      { kind: 'log', get: (u) => u.lifetime_uploads },
      { kind: 'lin', get: (u) => time(u.first_upload) },
      { kind: 'lin', get: (u) => time(u.last_upload) },
      { kind: 'log', get: (u) => u.top_extension_count },
      { kind: 'log', get: (u) => u.top_domain_count },
    ],
  },
  { // when
    weight: 3,
    features: [
      { kind: 'circ', period: 24, get: (u) => u.favourite_hour },
      { kind: 'circ', period: 12, get: (u) => MONTHS.indexOf(String(u.busiest_month).toLowerCase()) },
      { kind: 'circ', period: 7, get: (u) => WEEKDAYS.indexOf(String(u.favourite_weekday).toLowerCase()) },
    ],
  },
  { // what
    weight: 2,
    features: [
      { kind: 'cat', get: (u) => u.top_mimetype ?? '' },
      { kind: 'cat', get: (u) => u.top_domain ?? '' },
      { kind: 'cat', get: (u) => !!u.private_profile },
    ],
  },
]

const features: Feature[] = groups.flatMap((g) => g.features.map((f) => ({ ...f, w: g.weight / g.features.length })))

/** Pairwise distances in 0..1 (0 = identical). */
export function distanceMatrix(users: Stats[]): number[][] {
  const n = users.length

  // per-feature z-score parameters; a feature nobody differs on says nothing, so it is skipped
  const params = features.map((f) => {
    if (f.kind !== 'log' && f.kind !== 'lin') return null
    const xs = users.map((u) => (f.kind === 'log' ? Math.log1p(Number(f.get(u))) : Number(f.get(u))))
    const mean = xs.reduce((a, b) => a + b, 0) / n
    const std = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / n)
    return { mean, std }
  })

  const dist = Array.from({ length: n }, () => new Array<number>(n).fill(0))
  for (let a = 0; a < n; a++) {
    for (let b = a + 1; b < n; b++) {
      let sum = 0
      let weight = 0
      features.forEach((f, i) => {
        const va = f.get(users[a]!)
        const vb = f.get(users[b]!)
        let term: number
        if (f.kind === 'cat') {
          term = va === vb ? 0 : 1
        } else if (f.kind === 'circ') {
          const d = Math.abs(Number(va) - Number(vb))
          term = Math.min(d, f.period! - d) / (f.period! / 2)
        } else {
          const p = params[i]!
          if (p.std < 1e-9) return
          const za = ((f.kind === 'log' ? Math.log1p(Number(va)) : Number(va)) - p.mean) / p.std
          const zb = ((f.kind === 'log' ? Math.log1p(Number(vb)) : Number(vb)) - p.mean) / p.std
          term = Math.min(Math.abs(za - zb), 3) / 3
        }
        sum += f.w * term
        weight += f.w
      })
      dist[a]![b] = dist[b]![a] = weight ? sum / weight : 0
    }
  }
  return dist
}

/** Optimal pairing by exact DP over subsets. partner[i] = index of i's twin, or -1 for the odd one out. */
function exactMatching(d: number[][]): number[] {
  const n = d.length
  const odd = n % 2 === 1
  const size = 1 << n
  const full = size - 1
  // state = (set of people already handled, whether the one allowed skip has been used)
  const cost = new Float64Array(size * 2).fill(Infinity)
  const pick = new Int8Array(size * 2)
  cost[full * 2 + (odd ? 1 : 0)] = 0

  for (let mask = full - 1; mask >= 0; mask--) {
    const i = 31 - Math.clz32(~mask & (mask + 1)) // lowest person not handled yet
    for (let s = 0; s < 2; s++) {
      if (!odd && s === 1) continue
      let best = Infinity
      let choice = -2
      for (let j = i + 1; j < n; j++) {
        if (mask & (1 << j)) continue
        const c = d[i]![j]! + cost[(mask | (1 << i) | (1 << j)) * 2 + s]!
        if (c < best) { best = c; choice = j }
      }
      if (odd && s === 0) {
        const c = cost[(mask | (1 << i)) * 2 + 1]!
        if (c < best) { best = c; choice = -1 }
      }
      cost[mask * 2 + s] = best
      pick[mask * 2 + s] = choice
    }
  }

  const partner = new Array<number>(n).fill(-1)
  let mask = 0
  let s = 0
  while (mask !== full) {
    const i = 31 - Math.clz32(~mask & (mask + 1))
    const j = pick[mask * 2 + s]!
    if (j === -1) { mask |= 1 << i; s = 1 } else { partner[i] = j; partner[j] = i; mask |= (1 << i) | (1 << j) }
  }
  return partner
}

/** Too many people for the exact search: greedy pairing, then swap partners while that helps. */
function heuristicMatching(d: number[][]): number[] {
  const n = d.length
  const partner = new Array<number>(n).fill(-1)
  const pairs = []
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) pairs.push([d[a]![b]!, a, b] as const)
  pairs.sort((x, y) => x[0] - y[0])
  for (const [, a, b] of pairs) if (partner[a] === -1 && partner[b] === -1) { partner[a] = b; partner[b] = a }

  let improved = true
  while (improved) {
    improved = false
    for (let a = 0; a < n; a++) {
      const b = partner[a]!
      if (b < a) continue
      // swap one half of this pair with the person left over (odd count)
      const l = partner.findIndex((p) => p === -1)
      if (l !== -1) {
        for (const [keep, drop] of [[a, b], [b, a]] as const) {
          if (d[keep]![l]! < d[a]![b]! - 1e-12) {
            partner[keep] = l; partner[l] = keep; partner[drop] = -1
            improved = true
            break
          }
        }
        if (improved) break
      }
      for (let c = a + 1; c < n; c++) {
        const e = partner[c]!
        if (c === b || e < c) continue
        const now = d[a]![b]! + d[c]![e]!
        if (d[a]![c]! + d[b]![e]! < now - 1e-12) {
          partner[a] = c; partner[c] = a; partner[b] = e; partner[e] = b; improved = true; break
        }
        if (d[a]![e]! + d[b]![c]! < now - 1e-12) {
          partner[a] = e; partner[e] = a; partner[b] = c; partner[c] = b; improved = true; break
        }
      }
      if (improved) break
    }
  }
  return partner
}

export type Twin = { twin: string; similarity: number }

/**
 * username -> their twin. Anyone missing from the map has no twin
 * (only possible for exactly one person when the headcount is odd).
 */
export function findTwins(users: Stats[]): Map<string, Twin> {
  const result = new Map<string, Twin>()
  if (users.length < 2) return result
  // fixed order, so the pairing never changes between restarts
  const sorted = [...users].sort((a, b) => a.username.localeCompare(b.username))
  const d = distanceMatrix(sorted)
  const partner = sorted.length <= 22 ? exactMatching(d) : heuristicMatching(d)
  partner.forEach((j, i) => {
    if (j >= 0) result.set(sorted[i]!.username, { twin: sorted[j]!.username, similarity: Math.round((1 - d[i]![j]!) * 100) })
  })
  return result
}
