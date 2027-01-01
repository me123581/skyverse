// Which characters everyone may play: the owner's choice, one small file in
// the repository ({off: [ids]}), remembered for when there is no network.
const key = 'skyverse-skins', at = 'https://raw.githubusercontent.com/me123581/skyverse/main/shared-characters/skins.json'
export function parse(v) {
  if (typeof v === 'string') { try { v = JSON.parse(v) } catch { v = null } }
  return Array.isArray(v?.off) ? [...new Set(v.off.filter(id=>typeof id === 'string' && /^([a-z]{2,20}|s:.{1,80})$/.test(id)))].slice(0,80) : []
}
export function remembered() { try { return parse(localStorage.getItem(key)) } catch { return [] } }
export async function latest() {
  try {
    const r = await fetch(at,{cache:'no-cache'})
    // No such file yet: nothing is turned off.
    if (!r.ok && r.status !== 404) return remembered()
    const off = r.ok ? parse(await r.text()) : []
    try { localStorage.setItem(key,JSON.stringify({off})) } catch { /* This page only. */ }
    return off
  } catch { return remembered() }
}
