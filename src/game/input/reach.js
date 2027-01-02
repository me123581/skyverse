// Every button on show, within a gamepad's reach: the walk from one to the
// next, a press, sliders and colours turned in steps, and letters for a field.
const kinds = 'button,a[href],input:not([type=hidden]):not([type=file]),select,textarea,summary'
const seen = e => !e.disabled && e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible' && !e.closest('[inert]')
export const found = scope => [...scope.querySelectorAll(kinds)].filter(seen)
const send = (e,...types) => types.forEach(t=>e.dispatchEvent(new Event(t,{bubbles:true})))
export const colours = ['#ed3523','#f2833b','#f2b632','#5fae4d','#1f8f86','#3f86c9','#2b3a7a','#7a4fc0','#d9558f','#8a5a3a','#f4ead8','#23233a']

// Which of `boxes` ({x, y}) lies next from `here` that way, or -1. Rows are
// read from where things sit: -2 up, 2 down; past the last, round to the first.
export function towards(here,boxes,step) {
  const sign = Math.sign(step), all = boxes.map((b,i)=>({...b,i}))
  if (!all.length) return -1
  const ahead = all.filter(o=>(o.y-here.y)*sign > 8), pool = ahead.length ? ahead : all
  const line = (sign > 0 ? Math.min : Math.max)(...pool.map(o=>o.y))
  return pool.filter(o=>Math.abs(o.y-line) <= 12).sort((m,n)=>Math.abs(m.x-here.x)-Math.abs(n.x-here.x))[0].i
}
const centre = e => { const r = e.getBoundingClientRect(); return {x:r.left+r.width/2,y:r.top+r.height/2} }
const go = e => { e.focus({preventScroll:true}); e.scrollIntoView?.({block:'nearest',inline:'nearest'}) }

// 0 presses, -1 and 1 go left and right, -2 and 2 up and down.
export function walk(scope,step) {
  // Open letters take the gamepad wherever in the page they are.
  const pad = globalThis.document?.querySelector?.('.letters') ?? scope.querySelector('.letters')
  if (pad) scope = pad
  const list = found(scope)
  if (!list.length) return false
  const i = list.indexOf(document.activeElement), on = list[i]
  // The first step only shows where it stands.
  if (i < 0) { go(list[0]); return true }
  if (!step) return press(on)
  if (Math.abs(step) === 1 && on.type === 'range') {
    const low = Number(on.min || 0), high = Number(on.max || 100), by = on.step && on.step !== 'any' ? Math.max(Number(on.step),(high-low)/20) : (high-low)/20
    on.value = Math.min(high,Math.max(low,Number(on.value)+step*by))
    send(on,'input','change')
    return true
  }
  if (Math.abs(step) === 1) { go(list[(i+step+list.length)%list.length]); return true }
  const rest = list.filter(e=>e !== on), to = towards(centre(on),rest.map(centre),step)
  if (to >= 0) go(rest[to])
  return true
}
function press(e) {
  if (e.type === 'color') {
    e.value = colours[(colours.indexOf(e.value)+1)%colours.length]
    send(e,'input','change')
  } else if (e.tagName === 'SELECT') {
    e.selectedIndex = (e.selectedIndex+1)%e.length
    send(e,'input','change')
  } else if (e.type !== 'range') {
    if (e.matches('textarea,input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit])')) letters(e)
    else e.click()
  }
  return true
}

// A keyboard of buttons for a field, in the same dialog, so it is on top.
// Its other buttons have jobs of their own (typed), shown along the bottom.
export function letters(field) {
  const box = document.createElement('div')
  box.className = 'letters'
  box.setAttribute('role','dialog'); box.setAttribute('aria-label','Keyboard')
  const title = document.createElement('p'), said = document.createElement('output'), secret = field.type === 'password'
  title.textContent = field.labels?.[0]?.querySelector('span')?.textContent || field.getAttribute('aria-label') || field.placeholder || 'Type here'
  let big = !field.value, first = big
  const make = (text,act,wide) => { const k = document.createElement('button'); k.type = 'button'; k.textContent = text; if (wide) k.className = 'wide'; k.addEventListener('click',e=>{ e.stopPropagation(); act(k); show() }); return k }
  const full = () => field.maxLength > 0 && field.value.length >= field.maxLength
  const show = () => {
    said.textContent = secret ? '•'.repeat(field.value.length) : field.value
    box.classList.toggle('full',full())
    for (const k of box.querySelectorAll('button:not(.wide)')) k.textContent = big ? k.textContent.toUpperCase() : k.textContent.toLowerCase()
    shift.classList.toggle('on',big)
  }
  const put = c => { if (full()) return; field.value += c; if (first) big = first = false; send(field,'input') }
  const rows = ['1234567890','qwertyuiop','asdfghjkl-','zxcvbnm._@'].map(r=>{ const d = document.createElement('div'); d.append(...[...r].map(c=>make(c,k=>put(k.textContent)))); return d })
  const does = {
    shift(){ big = !big; first = false },
    space(){ put(' ') },
    delete(){ field.value = field.value.slice(0,-1); send(field,'input') },
    done(){ send(field,'change'); box.remove(); go(field) }
  }
  const last = document.createElement('div'), shift = make('ABC',does.shift,true)
  last.append(shift,make('Space',does.space,true),make('Delete',does.delete,true),make('Done',does.done,true))
  const sony = document.body.classList.contains('pad-sony'), help = document.createElement('p')
  help.className = 'help'
  help.innerHTML = (sony ? [['✕','Type'],['□','Delete'],['△','Space'],['L1','Capitals'],['OPTIONS','Done']] : [['A','Type'],['X','Delete'],['Y','Space'],['LB','Capitals'],['MENU','Done']]).map(([k,w])=>'<span><kbd>'+k+'</kbd> '+w+'</span>').join('')
  box.append(title,said,...rows,last,help)
  box.does = name => { does[name](); if (box.isConnected) show() }
  box.close = does.done
  box.addEventListener('keydown',e=>{ e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); does.done() } })
  ;(field.closest('dialog') ?? document.body).append(box)
  show()
  go(rows[1].firstChild)
}
// A button's own job while the letters are open: 'delete', 'space', 'shift' or 'done'.
export function typed(name) { const box = globalThis.document?.body ? document.querySelector('.letters') : null; box?.does(name); return !!box }
// Shuts the letters, if they are open.
export function unletter() { const box = globalThis.document?.body ? document.querySelector('.letters') : null; box?.close(); return !!box }

// What is over the game while it goes on, and wants an answer: the update, a
// scene, or another page's own card.
export function over() {
  if (!globalThis.document?.body) return null
  const list = [...document.querySelectorAll('.news-page,.news-banner,#new-tab,.letters,.order-card')].filter(e=>e.getClientRects().length)
  return list.at(-1) ?? null
}
