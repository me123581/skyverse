// Who stands on the loading screen: up to three heroes, chosen in Skins and
// kept in this browser. Runs before the city loads, so it imports nothing big.
const key = 'skyverse-lineup'
export const cast = {
  vesper:['Vesper','#c8683a'],vespermasked:['Vesper','#1b7f86'],relay:['Relay','#4d6076'],relaymasked:['Relay','#d99a2b'],
  static:['Static','#3fae8c'],staticmasked:['Static','#5b3fb0'],rook:['Rook','#d8435a'],tam:['Tam','#2f7f97'],nia:['Nia','#7a56c4'],kai:['Kai','#5f7a3a']
}
export const first = ['vespermasked','relaymasked','staticmasked']
// Loaded and shared characters chosen for it bring their own picture, kept
// here as the game's own code is not there yet: {id: {name, tint, poster}}.
const shelf = 'skyverse-guests'
export function guests(text) {
  let v
  try { v = JSON.parse(text === undefined ? localStorage.getItem(shelf) : text) } catch { v = null }
  return Object.fromEntries(Object.entries(v && typeof v === 'object' ? v : {}).filter(([id,g])=>id.startsWith('guest:') && typeof g?.name === 'string' &&
    /^#[0-9a-f]{6}$/i.test(g.tint) && /^data:image\/(webp|png);base64,[\w+/=]+$/.test(g.poster)).slice(0,3))
}
export function parse(text,own = {}) {
  let v
  try { v = JSON.parse(text) } catch { v = null }
  const list = Array.isArray(v) ? [...new Set(v.filter(id=>typeof id === 'string' && (Object.hasOwn(cast,id) || Object.hasOwn(own,id))))].slice(0,3) : []
  return list.length ? list : first
}
// The owner's pick for everyone (skins.js keeps it), for who has made none.
import { heroes } from './skins.js'
const given = () => { try { return heroes(localStorage.getItem('skyverse-skins')) } catch { return [] } }
const everyone = () => given().map(h=>h.id).filter(id=>Object.hasOwn(cast,id) || id.startsWith('guest:'))
const who = id => guests()[id] ?? given().find(h=>h.id === id)
export function lineup() {
  try {
    const kept = localStorage.getItem(key), all = everyone()
    if (!kept && all.length) return all
    return parse(kept,{...Object.fromEntries(given().map(h=>[h.id,h])),...guests()})
  } catch { return first }
}
// `guest` is the picture of one who is not of the game's own cast.
export function choose(id,guest = null) {
  const now = lineup()
  const next = now.includes(id) ? now.filter(x=>x !== id) : [...now,id].slice(-3)
  if (!next.length) return now
  try {
    const own = {...guests(),...guest ? {[id]:guest} : {}}
    localStorage.setItem(shelf,JSON.stringify(Object.fromEntries(Object.entries(own).filter(([k])=>next.includes(k)))))
    localStorage.setItem(key,JSON.stringify(next))
  } catch { return now }
  return lineup()
}
// A new picture of one already there; nothing for one who is not.
export function repaint(id,guest) {
  const own = guests()
  if (!own[id]) return
  try { localStorage.setItem(shelf,JSON.stringify({...own,[id]:guest})) } catch { /* The old one stays. */ }
}
// One who is gone leaves the loading screen too.
export function drop(id) { if (lineup().includes(id)) { const now = lineup().filter(x=>x !== id); try { localStorage.setItem(key,JSON.stringify(now)) } catch { /* As it was. */ } } return lineup() }
const posters = typeof document === 'undefined' ? {} : import.meta.glob('../art/posters/*.webp',{eager:true,query:'?url',import:'default'})
export const at = id => posters['../art/posters/'+id+'.webp'] ?? who(id)?.poster

const tips = ['Open your wings at the top of a swing for the longest glide.','Dive first, then pull up: speed turns into height.',
  'Wait for a villain’s shield to drop, then strike.','Pick any spot on the map to travel there.','Draw your own jacket in Skins.']
export function stage(node) {
  if (!node) return
  node.replaceChildren(...lineup().map((id,i)=>{
    const [name,tint] = cast[id] ?? [who(id).name,who(id).tint]
    const figure = document.createElement('figure')
    figure.style.cssText = `--c:${tint};--i:${i}`
    figure.append(Object.assign(document.createElement('img'),{src:at(id),alt:'',decoding:'async'}),
      Object.assign(document.createElement('figcaption'),{textContent:name}))
    return figure
  }))
  const tip = document.getElementById('dawn-tip')
  if (tip) tip.textContent = tips[Math.floor(Math.random()*tips.length)]
}
