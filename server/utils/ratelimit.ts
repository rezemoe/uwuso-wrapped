// Brute-force guard: only FAILED authentications count, so normal visitors are never throttled.
const WINDOW_MS = 10 * 60_000
const MAX_FAILURES = 10
const failures = new Map<string, number[]>()

function recent(ip: string, now: number) {
  const list = (failures.get(ip) ?? []).filter((t) => now - t < WINDOW_MS)
  if (list.length) failures.set(ip, list)
  else failures.delete(ip)
  return list
}

/** Seconds the caller must wait, or 0 when allowed. */
export function retryAfter(ip: string): number {
  const now = Date.now()
  const list = recent(ip, now)
  if (list.length < MAX_FAILURES) return 0
  return Math.max(1, Math.ceil((list[0]! + WINDOW_MS - now) / 1000))
}

export function recordFailure(ip: string) {
  const now = Date.now()
  const list = recent(ip, now)
  list.push(now)
  failures.set(ip, list)
}
