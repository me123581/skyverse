// Where the page is served from. The phone app and GitHub Pages hand over
// plain files, with no server of the game's own behind them: the scene is
// then read as it is, and shared characters straight from the repository.
export const bare = (host=globalThis.location?.hostname ?? '') => host === 'skyverse.phone' || host.endsWith('.github.io')
const repo = 'me123581/skyverse'
export const safe = name => /^\w[\w .-]{0,60}\.glb$/i.test(name)
// Shared with everyone are original characters: ones that belong to the
// films and comics are not the game's to hand out. Only their whole names
// count, so Marvelous Fox and Iron Mantis go through.
const theirs = /\b(spider ?(man|men|woman|verse|gwen|punk|ham)|gwen stacy|miles morales|peter parker|iron ?man|batman|superman|avengers|marvel (rivals|comics|studios))(?![a-z])|^venom( glb)?$/i
export const borrowed = name => theirs.exec(name.replace(/[_\W]+/g,' '))?.[0].replace(/ glb$/i,'') ?? ''
export const offered = name => safe(name) && !borrowed(name)
// A file's name as a hero's: my_cool-hero.glb is My Cool Hero.
export const titled = name => (name.replace(/\.glb$/i,'').replace(/[_\W]+/g,' ').trim().replace(/\b\w/g,c=>c.toUpperCase()).slice(0,22).trim()) || 'Hero'
export async function sharedNames() {
  const r = await fetch('https://api.github.com/repos/'+repo+'/contents/shared-characters?ref=main')
  const list = r.ok ? await r.json() : []
  return Array.isArray(list) ? list.filter(f=>f.type === 'file' && safe(f.name) && f.size <= 40e6).slice(0,40).map(f=>f.name) : []
}
export const sharedFile = name => 'https://raw.githubusercontent.com/'+repo+'/main/shared-characters/'+encodeURIComponent(name)
