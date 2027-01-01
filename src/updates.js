// "Hey! There's an update": looks at the newest build in the public
// repository now and then, says so with what is new in it, and after an
// update shows the same page once.
import news from '../news.json' with {type:'json'}

const at = 'https://raw.githubusercontent.com/me123581/skyverse/live/game.json', seen = 'skyverse-news'
export function parse(v) {
  const title = typeof v?.news?.title === 'string' ? v.news.title.slice(0,60) : 'A new version'
  const notes = Array.isArray(v?.news?.notes) ? v.news.notes.filter(n=>Array.isArray(n) && typeof n[0] === 'string' && typeof n[1] === 'string').slice(0,8).map(([a,b])=>[a.slice(0,60),b.slice(0,240)]) : []
  return {build:Number.isSafeInteger(v?.build) ? v.build : 0,news:{title,notes}}
}
const make = (tag,props = {},...kids) => { const n = Object.assign(document.createElement(tag),props); n.append(...kids); return n }
const read = async url => { const r = await fetch(url,{cache:'no-cache'}); if (!r.ok) throw new Error(String(r.status)); return parse(await r.json()) }

// How this copy takes an update: the newer desktop app by itself, the web page
// by loading again, any other app the next time it is opened.
function take(say,again = ()=>{}) {
  const app = globalThis.skyverseApp
  if (app?.update) { 
    say('Getting the update. Skyverse will close and open again by itself…')
    addEventListener('skyverse-no-update',()=>{ say('The update could not be fetched. Check your internet and try again in a minute.'); again() },{once:true})
    app.update()
    return
  }
  if (app || location.hostname === 'skyverse.phone') return say('It downloads by itself. In a minute or two, close Skyverse and open it again.')
  location.reload()
}
export function updates({first = at,every = 180000} = {}) {
  let card = null, told = 0, own = 0, next = null
  // An update that is out and not taken yet stays in the pause menu.
  function mark() {
    const b = document.querySelector('[data-do=update]')
    if (b) { b.hidden = !next; b.querySelector('span').textContent = next?.news.title ?? '' }
  }
  const shut = () => { card?.remove(); card = null }
  function page({title,notes},fresh) {
    shut()
    const say = make('p',{className:'say'}); say.setAttribute('role','status')
    const go = make('button',{type:'button',className:'go',textContent:fresh ? 'Update now' : 'Play'})
    go.onclick = () => fresh ? take(words=>{ say.textContent = words; go.hidden = true },()=>{ go.hidden = false }) : shut()
    card = make('section',{className:'news-page'},make('div',{className:'sheet'},make('small',{textContent:fresh ? 'Hey! There is an update' : 'You are up to date. What is new:'}),make('h2',{textContent:title}),
      make('ul',{},...notes.map(([head,words])=>make('li',{},make('b',{textContent:head}),make('span',{textContent:words})))),say,
      make('div',{className:'acts'},go,...fresh ? [make('button',{type:'button',textContent:'Later',onclick:shut})] : [])))
    show(go)
  }
  function banner(next) {
    shut()
    const see = make('button',{type:'button',className:'go',textContent:'See what’s new',onclick:()=>page(next.news,true)})
    card = make('section',{className:'news-banner'},make('div',{},make('b',{textContent:'Hey! Update!'}),make('span',{textContent:next.news.title+' is here.'})),see,make('button',{type:'button',textContent:'Later',onclick:shut}))
    card.setAttribute('role','status')
    show()
  }
  function show(focus) {
    card.addEventListener('keydown',e=>{ e.stopPropagation(); if (e.key === 'Escape') shut() })
    document.body.append(card)
    focus?.focus()
  }
  async function look() {
    try {
      const found = await read(first)
      if (!own || found.build <= own) return
      next = found
      mark()
      if (next.build !== told) { told = next.build; banner(next) }
    } catch { /* No network: another time. */ }
  }
  function begin() {
    // Stamped into the page by scripts/manifest.mjs; a build being worked on has none.
    own = Number(document.querySelector('meta[name=build]')?.content) || 0
    if (!own) return
    let last = null
    try { last = localStorage.getItem(seen); localStorage.setItem(seen,news.title) } catch { /* Not remembered. */ }
    if (last !== news.title) page(news,false)
    setTimeout(look,last === news.title ? 4000 : 60000)
    setInterval(look,every)
  }
  return {begin,look,page,open:()=>next && page(next.news,true)}
}
