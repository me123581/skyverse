// Compatible graphics: the plainest way this game can be drawn, for a device
// that could not draw it the usual way. Turned on by itself after a load that
// failed or came out blank, once, and kept for the next visits. ?safe=1 and
// ?safe=0 set it by hand.
const key = 'swing-safe'
const store = () => globalThis.localStorage
const asked = () => typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('safe')
export function safe() {
  const own = asked()
  if (own !== null) return own !== '0'
  try { return store().getItem(key) === '1' } catch { return false }
}
// Load again this way. Answers false where that was already tried, or cannot
// be remembered: then the page says what went wrong instead of going round.
export function goSafe() {
  if (safe() || asked() !== null) return false
  try { store().setItem(key,'1'); if (store().getItem(key) !== '1') return false } catch { return false }
  location.reload()
  return true
}
export function leaveSafe() { try { store().removeItem(key) } catch { /* This page only. */ } }

// Whether a picture just drawn came out empty: one flat colour everywhere.
// Read in the same turn it was drawn in, while the canvas still has it.
export function blank(gl, n = 6) {
  const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, p = new Uint8Array(4)
  let first = null
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    gl.readPixels(Math.floor((i+.5)*w/n),Math.floor((j+.5)*h/n),1,1,gl.RGBA,gl.UNSIGNED_BYTE,p)
    first ??= [...p]
    if (Math.abs(p[0]-first[0])+Math.abs(p[1]-first[1])+Math.abs(p[2]-first[2]) > 6) return false
  }
  return true
}
