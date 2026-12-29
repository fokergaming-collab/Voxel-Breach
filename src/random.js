export function randomSource(seed) {
  let state = 0x811c9dc5
  for (const c of String(seed)) state = Math.imul(state ^ c.charCodeAt(0), 0x01000193)
  return () => {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return (state >>> 0) / 4294967296
  }
}
