// Who plays each part of the story: {who, name, voice, powers, tale}, kept in
// this browser, and the maker that fills in the details of a character the
// player has chosen. It is made of word lists here, with nothing sent anywhere.
import { parts } from './script.js'

const key = 'skyverse-story'
// What the hero's and the thieves' powers do in a mission (run.js).
export const powers = {
  hero:{
    tough:['Tough Skin','two extra hearts'],time:['Slow Minute','a third more time for every light'],leap:['Long Leap','strikes from further away'],
    magnet:['Light Magnet','picks up lights from further away'],crack:['Shield Breaker','shields stay up half as long'],wind:['Second Wind','every strike wins back a heart']},
  foe:{
    fast:['Quick Feet','a faster getaway'],stout:['Thick Armor','takes one more hit'],sparks:['Hot Hands','throws sparks more often'],wall:['Long Shield','the shield stays up longer']},
  friend:{
    ears:['City Ears','hears trouble three blocks away'],maps:['Living Map','knows every rooftop by heart'],codes:['Open Doors','no lock stays locked'],
    calm:['Steady Voice','keeps everyone calm'],luck:['Good Timing','always calls at the right second']}
}
const names = {
  hero:['Nightlark','Quickstep','Halcyon','Paperkite','Copperline','Updraft','Tin Comet','Softlight','Brassbird','Kestrel','Overpass','Firefly Lane'],
  foe:['Grim Ledger','Undertow','Cold Front','The Locksmith','Madame Overdue','Blackout','The Landlord','Rust','Sidewinder Sal','Old Thunder','The Pawnbroker','Hush'],
  friend:['Switchboard','Lantern','Patch','Corner Booth','Juniper','Night Desk','Marlowe','Birdie','Dial Tone','Professor Plum Street']
}
const homes = ['above a noodle shop in Chinatown','in a fifth-floor walk-up in Harlem','beside the train yards in Queens','on a houseboat on the Hudson','over a dance hall in Washington Heights','behind a repair shop in the Village']
const turns = {
  hero:['One stormy night a falling sign knocked them off a roof, and they flew.','They fixed an old climbing rig, and it fixed them right back.','They caught a stranger’s kite, and the wind never let go.'],
  foe:['The city forgot them once. They mean to send it the bill.','They lost everything in one bad bet, and now they collect.','They wanted to be noticed. Now nobody can look away.'],
  friend:['They know everyone’s name, and everyone’s secrets.','They have not slept properly since the sirens started.','They still keep a mask in the bottom drawer.']
}
export const kind = part => part === 'hero' ? 'hero' : part === 'partner' || part === 'mentor' ? 'friend' : 'foe'
const pick = (list,random) => list[Math.floor(random()*list.length)%list.length]
// A name, a past and two powers for whoever plays `part`; never a taken name.
export function invent(part,taken = [],random = Math.random) {
  const k = kind(part), free = names[k].filter(n=>!taken.includes(n)), own = Object.keys(powers[k])
  const first = pick(own,random), second = pick(own.filter(p=>p !== first),random)
  return {name:pick(free.length ? free : names[k],random),powers:[first,second],tale:`Grew up ${pick(homes,random)}. ${pick(turns[k],random)}`}
}
export const told = (part,list) => list.map(id=>powers[kind(part)][id]).filter(Boolean)
export function parse(text) {
  let v
  try { v = JSON.parse(text) } catch { v = null }
  return Object.fromEntries(Object.entries(parts).map(([id,d])=>{
    const c = v?.[id] ?? {}, allowed = powers[kind(id)]
    return [id,{who:typeof c.who === 'string' && /^(guest:[ms]:.{1,80}|[a-z]{2,20})$/.test(c.who) ? c.who : d.who,
      name:typeof c.name === 'string' && c.name.trim() ? c.name.trim().slice(0,26) : d.name,voice:c.voice === 1 ? 1 : 0,
      powers:Array.isArray(c.powers) ? c.powers.filter(p=>Object.hasOwn(allowed,p)).slice(0,2) : [],
      tale:typeof c.tale === 'string' ? c.tale.slice(0,240) : ''}]
  }))
}
export function roster() {
  let text = null
  try { text = localStorage.getItem(key) } catch { /* This page only. */ }
  const all = parse(text)
  return {all,get:id=>all[id],
    set(id,change) { Object.assign(all[id],change); try { localStorage.setItem(key,JSON.stringify(all)) } catch { /* As above. */ } },
    reset() { Object.assign(all,parse(null)); try { localStorage.removeItem(key) } catch { /* As above. */ } }}
}
