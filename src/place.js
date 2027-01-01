// Where the page is served from. The phone app and GitHub Pages hand over
// plain files, with no server of the game's own behind them: the scene is
// then read as it is, and shared characters straight from the repository.
export const bare = (host=globalThis.location?.hostname ?? '') => host === 'skyverse.phone' || host.endsWith('.github.io')
const repo = 'me123581/skyverse'
export const safe = name => /^\w[\w .-]{0,60}\.glb$/i.test(name)
export async function sharedNames() {
  const r = await fetch('https://api.github.com/repos/'+repo+'/contents/shared-characters?ref=main')
  const list = r.ok ? await r.json() : []
  return Array.isArray(list) ? list.filter(f=>f.type === 'file' && safe(f.name) && f.size <= 40e6).slice(0,40).map(f=>f.name) : []
}
export const sharedFile = name => 'https://raw.githubusercontent.com/'+repo+'/main/shared-characters/'+encodeURIComponent(name)
