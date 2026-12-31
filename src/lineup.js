// Who stands on the loading screen: up to three heroes, chosen in Skins and
// kept in this browser. Runs before the city loads, so it imports nothing big.
const key = 'skyverse-lineup'
export const cast = {
  vesper:['Vesper','#c8683a'],vespermasked:['Vesper','#1b7f86'],relay:['Relay','#4d6076'],relaymasked:['Relay','#d99a2b'],
  static:['Static','#3fae8c'],staticmasked:['Static','#5b3fb0'],rook:['Rook','#d8435a'],tam:['Tam','#2f7f97'],nia:['Nia','#7a56c4'],kai:['Kai','#5f7a3a']
}
export const first = ['vespermasked','relaymasked','staticmasked']
export function parse(text) {
  let v
  try { v = JSON.parse(text) } catch { v = null }
  const list = Array.isArray(v) ? [...new Set(v.filter(id=>typeof id === 'string' && Object.hasOwn(cast,id)))].slice(0,3) : []
  return list.length ? list : first
}
export function lineup() { try { return parse(localStorage.getItem(key)) } catch { return first } }
export function choose(id) {
  const now = lineup()
  const next = now.includes(id) ? now.filter(x=>x !== id) : [...now,id].slice(-3)
  if (!next.length) return now
  try { localStorage.setItem(key,JSON.stringify(next)) } catch { /* This page only. */ }
  return next
}
const posters = typeof document === 'undefined' ? {} : import.meta.glob('../art/posters/*.webp',{eager:true,query:'?url',import:'default'})
export const at = id => posters['../art/posters/'+id+'.webp']

const tips = ['Open your wings at the top of a swing for the longest glide.','Dive first, then pull up: speed turns into height.',
  'Wait for a villain’s shield to drop, then strike.','Pick any spot on the map to travel there.','Draw your own jacket in Skins.']
export function stage(node) {
  if (!node) return
  node.innerHTML = lineup().map((id,i)=>`<figure style="--c:${cast[id][1]};--i:${i}"><img src="${at(id)}" alt="" decoding="async"><figcaption>${cast[id][0]}</figcaption></figure>`).join('')
  const tip = document.getElementById('dawn-tip')
  if (tip) tip.textContent = tips[Math.floor(Math.random()*tips.length)]
}
