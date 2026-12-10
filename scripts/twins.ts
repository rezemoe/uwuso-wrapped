// Prints the twin pairing with real usernames (for you, not for users):  npm run twins [-- 2026]
import { readFileSync } from 'node:fs'
import { findTwins } from '../server/utils/twins.ts'

const year = process.argv[2] ?? '2026'
const users = JSON.parse(readFileSync(new URL(`../server/data/${year}.json`, import.meta.url), 'utf8'))
const t0 = performance.now()
const twins = findTwins(users)
const ms = Math.round(performance.now() - t0)

const seen = new Set<string>()
for (const [a, { twin, similarity }] of [...twins].sort((x, y) => y[1].similarity - x[1].similarity)) {
  if (seen.has(a)) continue
  seen.add(a); seen.add(twin)
  console.log(`${String(similarity).padStart(3)}%  ${a}  <->  ${twin}`)
}
const alone = users.filter((u: any) => !twins.has(u.username)).map((u: any) => u.username)
console.log(alone.length ? `\nno twin: ${alone.join(', ')}` : '\neveryone has a twin')

// sanity: mutual, and nobody appears twice
let ok = true
for (const [a, { twin }] of twins) if (twins.get(twin)?.twin !== a || twin === a) ok = false
console.log(`${users.length} users, ${seen.size} paired, mutual & unique: ${ok}  (${ms} ms)`)
