// Prints the wrapped link path for a plain access key:
//   npm run link -- "<plain key>"        (or pipe it in:  echo "<plain key>" | npm run link)
import { encodeKey } from '../shared/utils/base58.ts'

const key = (process.argv[2] ?? (await new Promise<string>((resolve) => {
  let data = ''
  process.stdin.on('data', (c) => (data += c)).on('end', () => resolve(data))
}))).trim()

if (!key) {
  console.error('usage: npm run link -- "<plain access key>"')
  process.exit(1)
}
console.log('/' + encodeKey(key))
