// Which characters everyone may play: the owner's choice, one small file in
// the repository ({off: [ids]}), remembered for when there is no network.
const key = 'skyverse-skins', at = 'https://raw.githubusercontent.com/me123581/skyverse/main/shared-characters/skins.json'
export function parse(v) {
  if (typeof v === 'string') { try { v = JSON.parse(v) } catch { v = null } }
  return Array.isArray(v?.off) ? [...new Set(v.off.filter(id=>typeof id === 'string' && /^([a-z]{2,20}|s:.{1,80})$/.test(id)))].slice(0,80) : []
}
// The heroes on everyone's loading screen: built-in ones, and shared ones with
// their pictures ({heroes: [{id, name?, tint?, poster?}]}).
export function heroes(v) {
  if (typeof v === 'string') { try { v = JSON.parse(v) } catch { v = null } }
  return (Array.isArray(v?.heroes) ? v.heroes : []).filter(h=>typeof h?.id === 'string' && (/^[a-z]{2,20}$/.test(h.id) ||
    /^guest:s:.{1,80}$/.test(h.id) && typeof h.name === 'string' && h.name.length < 41 && /^#[0-9a-f]{6}$/i.test(h.tint) &&
    /^data:image\/(webp|png);base64,[\w+/=]+$/.test(h.poster) && h.poster.length < 4e5)).slice(0,3)
}
export function remembered() { try { return parse(localStorage.getItem(key)) } catch { return [] } }
export async function latest() {
  try {
    const r = await fetch(at,{cache:'no-cache'})
    // No such file yet: nothing is turned off.
    if (!r.ok && r.status !== 404) return remembered()
    const text = r.ok ? await r.text() : '', off = parse(text)
    try { localStorage.setItem(key,JSON.stringify({off,heroes:heroes(text)})) } catch { /* This page only. */ }
    return off
  } catch { return remembered() }
}
