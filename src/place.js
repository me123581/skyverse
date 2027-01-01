// Where the page is served from. The phone app and GitHub Pages hand over
// plain files, with no server of the game's own behind them: the scene is
// then read as it is, and shared characters straight from the repository.
export const bare = (host=globalThis.location?.hostname ?? '') => host === 'skyverse.phone' || host.endsWith('.github.io')
const repo = 'me123581/skyverse'
export const safe = name => /^[\p{L}\p{N}_][\p{L}\p{M}\p{N}_ .()'!&-]{0,60}\.glb$/iu.test(name)
// Any name will do. Only these exact files (by GitHub's own hash) stay out:
// the film models once uploaded to the folder, which are not ours to hand out.
const held = new Set(['3bbf453c03207d9ab594c0ec09380c221b2c90ee','040f715ed5724f26082eb01d8fa8b4cba17e4b5e','24dfe229426a30e13246a6efb4e3aa10f9acb868','852b2c37df8431a0baad468c52be8a0e9091e213','380d7c63d04225ef879d3a173fa61fc9af856d63'])
export const ours = sha => !held.has(sha)
export async function hash(bytes) {
  const head = new TextEncoder().encode('blob '+bytes.byteLength+'\0'), all = new Uint8Array(head.length+bytes.byteLength)
  all.set(head); all.set(new Uint8Array(bytes),head.length)
  return [...new Uint8Array(await crypto.subtle.digest('SHA-1',all))].map(b=>b.toString(16).padStart(2,'0')).join('')
}
// The name a player types, as a file's: signs a file cannot have are left out.
export const filed = name => (String(name).normalize('NFC').replace(/\.glb$/i,'').replace(/[^\p{L}\p{M}\p{N}_ .()'!&-]+/gu,' ').replace(/ +/g,' ').replace(/^[^\p{L}\p{N}]+/u,'').slice(0,40).trim() || 'Hero')+'.glb'
// A file's name as a hero's: my_cool-hero.glb is My Cool Hero.
export const titled = name => name.replace(/\.glb$/i,'').replace(/\s*\(\d+\)$/,'').replace(/[_\s-]+/g,' ').trim().replace(/(^|\s)\p{L}/gu,c=>c.toUpperCase()).slice(0,28).trim() || 'Hero'
export async function sharedNames() {
  const r = await fetch('https://api.github.com/repos/'+repo+'/contents/shared-characters?ref=main')
  const list = r.ok ? await r.json() : []
  return Array.isArray(list) ? list.filter(f=>f.type === 'file' && safe(f.name) && ours(f.sha) && f.size <= 40e6).slice(0,40).map(f=>f.name) : []
}
// Everything in the folder, those kept back too, for the owner to clear out.
export async function folder() {
  const r = await fetch('https://api.github.com/repos/'+repo+'/contents/shared-characters?ref=main',{cache:'no-store'})
  if (!r.ok) throw new Error('GitHub: '+r.status)
  return (await r.json()).filter(f=>f.type === 'file' && /\.glb$/i.test(f.name)).map(f=>f.name)
}
export const unshared = name => 'https://github.com/'+repo+'/delete/main/shared-characters/'+encodeURIComponent(name)
export const sharedFile = name => 'https://raw.githubusercontent.com/'+repo+'/main/shared-characters/'+encodeURIComponent(name)
