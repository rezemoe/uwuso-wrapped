// Base58 (Bitcoin alphabet: no 0, O, I or l). Used to keep the access key in the link from being readable at a glance.
// This is obfuscation, not encryption: anyone can decode it, so treat the link like the key itself.
const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
const INDEX = new Map([...ALPHABET].map((c, i) => [c, i]))

export function base58Encode(bytes: Uint8Array): string {
  let zeros = 0
  while (zeros < bytes.length && bytes[zeros] === 0) zeros++

  const digits: number[] = [] // base58 digits, least significant first
  for (let i = zeros; i < bytes.length; i++) {
    let carry = bytes[i]!
    for (let j = 0; j < digits.length; j++) {
      carry += digits[j]! << 8
      digits[j] = carry % 58
      carry = Math.floor(carry / 58)
    }
    while (carry > 0) { digits.push(carry % 58); carry = Math.floor(carry / 58) }
  }
  return '1'.repeat(zeros) + digits.reverse().map((d) => ALPHABET[d]).join('')
}

/** Returns null for anything that isn't valid base58. */
export function base58Decode(text: string): Uint8Array | null {
  if (!text) return null
  let zeros = 0
  while (zeros < text.length && text[zeros] === '1') zeros++

  const bytes: number[] = [] // least significant first
  for (let i = zeros; i < text.length; i++) {
    const value = INDEX.get(text[i]!)
    if (value === undefined) return null
    let carry = value
    for (let j = 0; j < bytes.length; j++) {
      carry += bytes[j]! * 58
      bytes[j] = carry & 0xff
      carry >>= 8
    }
    while (carry > 0) { bytes.push(carry & 0xff); carry >>= 8 }
  }
  return Uint8Array.from([...new Array(zeros).fill(0), ...bytes.reverse()])
}

const MAX_LINK_KEY = 512

export const encodeKey = (key: string) => base58Encode(new TextEncoder().encode(key))

/** link segment -> plain access key, or null when it isn't valid base58 / valid UTF-8 */
export function decodeKey(segment: string): string | null {
  if (segment.length > MAX_LINK_KEY) return null
  const bytes = base58Decode(segment)
  if (!bytes?.length) return null
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return null
  }
}
