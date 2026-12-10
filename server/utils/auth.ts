import { createHash } from 'node:crypto'

/**
 * Same scheme as imagination-server (src/utilities/hash.js + the session checks):
 * the database stores sha256(key) as `users.access_key` and the plain key only ever
 * exists on the user's side. To authenticate we hash what we were given and look that up.
 */
export function hashKey(key: string): string {
  return createHash('sha256').update(key ?? '', 'utf8').digest('hex')
}
