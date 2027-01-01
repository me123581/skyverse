// Puts a file in the game's repository with the owner's own GitHub key. The
// key is made once on GitHub for this repository alone, is kept on this device
// only, and is sent to GitHub and nowhere else.
const shelf = 'skyverse-github', repo = 'me123581/skyverse'
export const keyPage = 'https://github.com/settings/personal-access-tokens/new?name=Skyverse&description=Share+characters&target_name=me123581&expires_in=366&contents=write'
export const looksLikeKey = text => /^(github_pat_|ghp_)\w{20,}$/.test(text)
export const savedKey = () => { try { return localStorage.getItem(shelf) } catch { return null } }
export const keepKey = key => { try { key ? localStorage.setItem(shelf,key) : localStorage.removeItem(shelf) } catch { /* This page only. */ } }

const base64 = blob => new Promise((done,fail)=>{
  const r = new FileReader()
  r.onload = () => done(r.result.slice(r.result.indexOf(',')+1))
  r.onerror = () => fail(new Error('The file could not be read.'))
  r.readAsDataURL(blob)
})
const why = {401:'GitHub did not accept the key. It may have run out. Make a new one and save it here.',
  403:'The key may not add files. Make a new one with Contents set to Read and write.',
  404:'The key does not reach the skyverse repository. Make a new one and choose skyverse under Only select repositories.',
  413:'This file is too big for GitHub.',422:'GitHub did not take this file.'}
async function ask(key,path,options = {}) {
  let r
  try { r = await fetch('https://api.github.com/repos/'+repo+path,{...options,cache:'no-store',headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+key}}) }
  catch { throw new Error('GitHub could not be reached. Check your internet connection.') }
  return r
}
// Whether the key may add files here; throws the reason when not.
export async function tryKey(key) {
  const r = await ask(key,'')
  if (!r.ok) throw new Error(why[r.status] ?? 'GitHub answered '+r.status+'.')
  if ((await r.json()).permissions?.push === false) throw new Error(why[403])
}
export async function post(key,name,blob,message) {
  const path = '/contents/shared-characters/'+encodeURIComponent(name), content = await base64(blob)
  // Another file saved at the same moment is waited out once (409).
  for (let n = 0;; n++) {
    const was = await ask(key,path+'?ref=main')
    if (!was.ok && was.status !== 404) throw new Error(why[was.status] ?? 'GitHub answered '+was.status+'.')
    const sha = was.ok ? (await was.json()).sha : undefined
    const r = await ask(key,path,{method:'PUT',body:JSON.stringify({message,content,sha,branch:'main'})})
    if (r.ok) return
    if (r.status === 409 && n < 2) { await new Promise(k=>setTimeout(k,1500)); continue }
    throw new Error(why[r.status] ?? 'GitHub answered '+r.status+'.')
  }
}
