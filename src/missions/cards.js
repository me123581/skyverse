// The Story page of the menu: the chapters, and who plays each part.
import { parts } from './script.js'
import { missions } from './story.js'
import { invent, told } from './cast.js'

const make = (tag,props = {},...kids) => { const n = Object.assign(document.createElement(tag),props); n.append(...kids); return n }
// `people()`: everyone who can be chosen, [{id, name, face}]; `done()`: ids of
// chapters won; `begin(i)`; `roster` (cast.js).
export function storyPage({people,playing = ()=>null,done,begin,roster,changed = ()=>{},note = ''}) {
  const node = make('div',{className:'story-page'})
  let close = ()=>{}, back = ()=>{}, open = null
  const face = who => people().find(p=>p.id === (who === 'you' ? playing() : who))?.face
  function draw() {
    const top = node.parentElement?.scrollTop ?? 0, won = done(), first = missions.findIndex(m=>!won.includes(m.id))
    const list = make('ol',{className:'chapters'},...missions.map((m,i)=>{
      const shut = first >= 0 && i > first, b = make('button',{type:'button',disabled:shut},make('b',{textContent:(won.includes(m.id) ? '✓ ' : '')+m.name}),
        make('span',{textContent:shut ? 'Finish the chapter before it' : m.place}),make('em',{textContent:shut ? 'Locked' : won.includes(m.id) ? 'Play again' : 'Play'}))
      b.onclick = () => { close(); begin(i) }
      return make('li',{},b)
    }))
    const cast = make('div',{className:'cast'},...Object.entries(parts).map(([id,p])=>role(id,p)))
    node.replaceChildren(make('header',{},make('h2',{textContent:'Story'}),make('button',{type:'button',className:'back',textContent:'Back',onclick:()=>back()})),
      make('p',{className:'about',textContent:'Under Glass. Five thieves each sell a piece of New York. Somebody is buying.'}),...note ? [make('p',{className:'about',textContent:note})] : [],list,
      make('h3',{textContent:'Who plays who'}),make('p',{textContent:'Pick a character for each part. Their name, powers and past are made up for you, and you can change the name.'}),cast,
      make('div',{className:'row'},make('button',{type:'button',textContent:'Surprise me: cast everyone',onclick:()=>{ shuffle(); draw(); changed() }}),
        make('button',{type:'button',textContent:'Back to the first cast',onclick:()=>{ roster.reset(); draw(); changed() }})))
    if (node.parentElement) node.parentElement.scrollTop = top
  }
  const taken = () => Object.values(roster.all).map(c=>c.name)
  function shuffle() {
    const all = people().map(p=>p.id)
    for (const id of Object.keys(parts)) { const who = all.splice(Math.floor(Math.random()*all.length),1)[0] ?? people()[0].id; roster.set(id,{who,...invent(id,taken())}) }
  }
  function role(id,p) {
    const c = roster.get(id), src = face(c.who), facts = told(id,c.powers)
    const title = make('button',{type:'button',className:'who'},src ? make('img',{src,alt:''}) : make('i',{textContent:c.name[0]}),
      make('span',{},make('small',{textContent:p.title}),make('b',{textContent:c.name})))
    title.setAttribute('aria-expanded',String(open === id))
    title.onclick = () => { open = open === id ? null : id; draw(); node.querySelector(`[data-part="${id}"] .who`)?.focus() }
    const box = make('section',{},title)
    box.dataset.part = id
    if (open !== id) return box
    const name = make('input',{type:'text',value:c.name,maxLength:26})
    name.setAttribute('aria-label','Name')
    name.onchange = () => { roster.set(id,{name:name.value.trim() || p.name}); draw(); changed() }
    name.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') name.blur() }
    const picks = make('div',{className:'faces'},...people().map(w=>{
      const b = make('button',{type:'button',title:w.name},w.face ? make('img',{src:w.face,alt:''}) : make('i',{textContent:w.name[0]}))
      b.setAttribute('aria-label',w.name); b.setAttribute('aria-pressed',String(w.id === c.who))
      b.onclick = () => { roster.set(id,{who:w.id,...invent(id,taken())}); draw(); changed() }
      return b
    }))
    box.append(make('div',{className:'details'},picks,name,make('p',{textContent:c.tale || p.about}),
      ...facts.length ? [make('ul',{},...facts.map(([n,says])=>make('li',{},make('b',{textContent:n}),' '+says)))] : [],
      make('div',{className:'row'},make('button',{type:'button',textContent:'Make new details',onclick:()=>{ roster.set(id,invent(id,taken())); draw(); changed() }}),
        make('button',{type:'button',textContent:'Voice '+(c.voice+1)+' of 2',onclick:()=>{ roster.set(id,{voice:1-c.voice}); draw(); changed(id) }}))))
    return box
  }
  node.addEventListener('click',e=>e.stopPropagation())
  return {node,label:'Story',draw,open(panel,done_,from,shut) { back = done_; close = shut ?? done_; panel.append(node); draw(); node.querySelector('.chapters button:not(:disabled)')?.focus({preventScroll:true}) }}
}
