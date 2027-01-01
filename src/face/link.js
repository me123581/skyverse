// The phone's way to the game. The code holds the game's address for this one
// scan and a key made for it; what is sent is locked with that key, so the
// service that introduces the two (peerjs.com) only sees that they met.
export const scanner = 'https://me123581.github.io/skyverse/website/scan/'
const text = b => btoa(String.fromCharCode(...b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
const bytes = s => Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))
export const fresh = () => ({id:'skyverse-'+text(crypto.getRandomValues(new Uint8Array(12))).replace(/[-_]/g,'x').toLowerCase(),key:text(crypto.getRandomValues(new Uint8Array(16)))})
export const address = ({id,key},at = scanner) => at+'#'+id+'.'+key
export function read(hash) {
  const m = /^#(skyverse-[a-z0-9]{16})\.([\w-]{22})$/.exec(hash)
  return m && {id:m[1],key:m[2]}
}
const lock = key => crypto.subtle.importKey('raw',bytes(key),'AES-GCM',false,['encrypt','decrypt'])
export async function seal(key,value) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), body = new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await lock(key),new TextEncoder().encode(JSON.stringify(value))))
  const all = new Uint8Array(12+body.length)
  all.set(iv); all.set(body,12)
  return all
}
export async function unseal(key,data) {
  const all = data instanceof Uint8Array ? data : new Uint8Array(data)
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:all.slice(0,12)},await lock(key),all.slice(12))))
}
