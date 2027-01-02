// "Hey! There's an update": looks at the newest build in the public
// repository now and then, says so with what is new in it, and after an
// update shows the same page once.
import news from '../news.json' with {type:'json'}
import { icon } from './game/input/ink.js'

const at = 'https://raw.githubusercontent.com/me123581/skyverse/live/game.json', seen = 'skyverse-news'
export function parse(v) {
  const title = typeof v?.news?.title === 'string' ? v.news.title.slice(0,60) : 'A new version'
  const notes = Array.isArray(v?.news?.notes) ? v.news.notes.filter(n=>Array.isArray(n) && typeof n[0] === 'string' && typeof n[1] === 'string').slice(0,8).map(([a,b])=>[a.slice(0,60),b.slice(0,240)]) : []
  // The updates before it, newest first, each read the same careful way.
  const date = /^\d{4}-\d\d-\d\d$/.test(v?.news?.date) ? {date:v.news.date} : {}
  const past = Array.isArray(v?.news?.past) ? {past:v.news.past.slice(0,60).map(p=>{ const {past,...rest} = parse({news:p}).news; return rest })} : {}
  return {build:Number.isSafeInteger(v?.build) ? v.build : 0,news:{title,...date,notes,...past}}
}
// A drawing for each thing that is new, by what it is about.
const about = [[/rope|shoot|swing/i,'shot'],[/wing|glide/i,'wings'],[/car|drive|drove|road|traffic|taxi|bus|train|tram|ticket/i,'gauge'],[/controller|button|menu/i,'course'],[/face|look|skin|hero|character|hair|model|name/i,'eye'],
  [/map|city|bridge|street/i,'map'],[/voice|sound/i,'sound'],[/mission|story|chapter/i,'flag'],[/share|everyone|people/i,'people'],[/talk|hand|eat|food|shop/i,'hand'],[/sun|realistic|comic/i,'sun'],[/jump|elevator|roof/i,'jump']]
export const drawing = (head,words = '') => (about.find(([r])=>r.test(head)) ?? about.find(([r])=>r.test(words)))?.[1] ?? 'trophy'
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
    if (b) {
      b.hidden = false
      b.querySelector('b').textContent = next ? 'Update ready' : 'What’s new'
      b.querySelector('span').textContent = (next?.news ?? news).title
      b.querySelector('i').textContent = next ? 'Update now' : 'See updates'
    }
  }
  const shut = () => { card?.remove(); card = null }
  // Every update is an issue: its number, its cover and a panel for each
  // thing that is new. The tabs turn to the one before, and all of them.
  function page(now,fresh) {
    shut()
    const all = [now,...now.past ?? []], colours = ['#ff5367','#ffcf5c','#4fd1c5','#9d7bff','#ff8f4d','#6fb7ff']
    const say = make('p',{className:'say'}); say.setAttribute('role','status')
    const go = make('button',{type:'button',className:'go',textContent:fresh ? 'Update now' : 'Play'})
    go.onclick = () => fresh ? take(words=>{ say.textContent = words; go.hidden = true },()=>{ go.hidden = false }) : shut()
    const body = make('div',{className:'issue'}), tabs = make('div',{className:'tabs'}), newest = make('button',{type:'button',textContent:'This update'}), every_ = make('button',{type:'button',textContent:'Every update ('+all.length+')'})
    const day = d => d ? new Date(d+'T12:00:00').toLocaleDateString(undefined,{day:'numeric',month:'long',year:'numeric'}) : 'The first one'
    function issue(k) {
      const {title,date,notes} = all[k], n = all.length-k
      const cover = make('header',{className:'cover'},make('i',{className:'no',textContent:'No. '+n}),make('small',{textContent:k ? day(date) : fresh ? 'Hey! There is an update' : 'You are up to date. What is new:'}),make('h2',{textContent:title}))
      const cards = make('ul',{},...notes.map(([head,words],i)=>{ const li = make('li',{},make('i',{className:'art',innerHTML:icon(drawing(head,words))}),make('b',{textContent:head}),make('span',{textContent:words})); li.style.setProperty('--c',colours[(i+k)%colours.length]); li.style.setProperty('--i',i); return li }))
      body.replaceChildren(cover,cards)
      if (k) body.append(make('button',{type:'button',className:'turn',textContent:'Back to every update',onclick:()=>{ list(k) }}))
      newest.setAttribute('aria-pressed',String(!k)); every_.setAttribute('aria-pressed',String(!!k))
      card?.querySelector('.sheet').scrollTo(0,0)
    }
    function list(on = 0) {
      const rack = make('div',{className:'rack'},...all.map((u,k)=>{ const b = make('button',{type:'button',onclick:()=>{ issue(k); body.querySelector('.turn')?.focus({preventScroll:true}) }},make('i',{className:'no',textContent:'No. '+(all.length-k)}),make('b',{textContent:u.title}),make('small',{textContent:day(u.date)}),make('i',{className:'art',innerHTML:icon(drawing(u.title,u.notes[0]?.join(' ')))})); b.style.setProperty('--c',colours[k%colours.length]); b.style.setProperty('--i',Math.min(k,9)); return b }))
      body.replaceChildren(rack)
      newest.setAttribute('aria-pressed','false'); every_.setAttribute('aria-pressed','true')
      rack.children[on]?.focus()
    }
    newest.onclick = () => issue(0); every_.onclick = () => list()
    if (all.length > 1) tabs.append(newest,every_)
    const bits = make('div',{className:'bits'},...Array.from({length:26},(_,i)=>{ const b = make('i'); b.style.cssText = `--x:${(i*61)%100}vw;--d:${(i*.37%1.3).toFixed(2)}s;--r:${i*97}deg;background:${colours[i%colours.length]}`; return b }))
    bits.setAttribute('aria-hidden','true')
    card = make('section',{className:'news-page'},bits,make('div',{className:'sheet'},tabs,body,say,
      make('div',{className:'acts'},go,...fresh ? [make('button',{type:'button',textContent:'Later',onclick:shut})] : [])))
    issue(0)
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
    mark()
    // Stamped into the page by scripts/manifest.mjs; a build being worked on has none.
    own = Number(document.querySelector('meta[name=build]')?.content) || 0
    if (!own) return
    let last = null
    try { last = localStorage.getItem(seen); localStorage.setItem(seen,news.title) } catch { /* Not remembered. */ }
    if (last !== news.title) page(parse({news}).news,false)
    setTimeout(look,last === news.title ? 4000 : 60000)
    setInterval(look,every)
  }
  return {begin,look,page,open:()=>page((next ?? {news:parse({news}).news}).news,!!next)}
}
