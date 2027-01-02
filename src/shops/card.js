// A card to choose from: what a shop sells, or what the cinema shows. Worked
// by a click, a touch, the arrow keys, the numbers, or a controller, which
// steers any card on top of the game (game/input/reach.js).
import './card.css'
import { foods, slice, SLICES } from './menu.js'
let node = null
export const card = {
  get open(){ return !!node },
  show({title,note = '',items,pick,close}) {
    this.hide()
    document.exitPointerLock?.()
    node = document.createElement('section'); node.className = 'order-card'; node.setAttribute('role','dialog'); node.setAttribute('aria-label',title)
    const head = document.createElement('header'), h = document.createElement('h2'), x = document.createElement('button'); h.textContent = title; x.type = 'button'; x.textContent = 'Close'; x.addEventListener('click',()=>{ this.hide(); close?.() }); head.append(h,x)
    const list = document.createElement('div'); list.className = 'order-list'
    items.forEach((it,i)=>{
      const b = document.createElement('button'), n = document.createElement('strong'), s = document.createElement('span'); b.type = 'button'; n.textContent = it.name; s.textContent = it.note ?? ''
      if (it.food) b.append(picture(it.food)); b.append(n,s); b.addEventListener('click',()=>{ this.hide(); pick(it,i) }); list.append(b)
    })
    const p = document.createElement('p'); p.textContent = note
    node.append(head,list,p); document.body.append(node)
    node.addEventListener('keydown',e=>{
      const all = [...node.querySelectorAll('button')], i = all.indexOf(document.activeElement), d = {ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key]
      if (e.key === 'Escape') x.click(); else if (d) all[(i+d+all.length)%all.length].focus(); else if (e.key > '0' && e.key <= String(Math.min(9,items.length))) list.children[e.key-1].click(); else if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Tab') return
      e.stopPropagation(); if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Tab') e.preventDefault()
    })
    list.querySelector('button')?.focus({preventScroll:true})
  },
  hide() { node?.remove(); node = null }
}
// The dish as it will come, drawn from the very layers it is made of.
function picture(id) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), f = foods[id]; c.width = 240; c.height = 150
  const wide = Math.max(...f.layers.map(l=>l[2]))*2, tall = Math.max(...f.layers.map(l=>l[0]+l[1])), k = Math.min(190/wide,118/tall)
  g.fillStyle = '#0003'; g.beginPath(); g.ellipse(120,136,wide*k*.55,8,0,0,7); g.fill()
  for (let i = 0; i < SLICES; i++) for (const s of slice(f,i)) { g.fillStyle = '#'+s.color.toString(16).padStart(6,'0'); g.fillRect(120+(s.x-s.w/2)*k-.5,134-(s.y+s.h/2)*k,s.w*k+1,Math.max(3,s.h*k)+.5); g.fillStyle = '#ffffff30'; g.fillRect(120+(s.x-s.w/2)*k-.5,134-(s.y+s.h/2)*k,s.w*k+1,2) }
  return c
}
