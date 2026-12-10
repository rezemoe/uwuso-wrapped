/**
 * GET /api/wrapped[?year=2026]
 * Authorization: Bearer <plain access key>
 *
 * 401  missing / wrong key
 * 404  valid key, but no wrapped for that user
 * 429  too many failed attempts from this address
 */
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')

  const ip = getRequestIP(event, { xForwardedFor: useRuntimeConfig(event).trustProxy === true }) ?? 'unknown'
  const wait = retryAfter(ip)
  if (wait) {
    setResponseHeader(event, 'Retry-After', wait)
    throw createError({ statusCode: 429, statusMessage: 'Too Many Requests' })
  }

  const match = /^Bearer (.+)$/.exec(getHeader(event, 'authorization') ?? '')
  const key = match?.[1]
  const username = key && key.length <= 256 ? await authenticate(key) : null
  if (!username) {
    recordFailure(ip)
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  }

  const asked = Number(getQuery(event).year)
  const year = Number.isInteger(asked) && asked > 0 ? asked : await latestYear()
  const wrapped = year ? await buildWrapped(username, year, { revealTwin: useRuntimeConfig(event).revealTwin === true }) : null
  if (!wrapped) throw createError({ statusCode: 404, statusMessage: 'Not Found' })

  return wrapped
})
