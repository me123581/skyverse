// The skin designer, a section of the Account panel: colours, a drawing for
// the back of the jacket, things to wear, and a rigged model of the player's
// own. Everything stays in this browser; others in the city see the person
// and outfit chosen above it.
import {bare,filed,hash,ours,safe,sharedFile,sharedNames,titled, folder, unshared } from '../place.js'
import { dusk, slots, css } from '../player/wardrobe.js'
import { latest, remembered } from '../skins.js'
import { print } from '../player/print.js'
import { extras, applyDesign, tailorModel } from './apply.js'
import { cast, lineup, choose, drop, at as poster, repaint } from '../lineup.js'
import { check, hang, build, slim } from './rig.js'
import { portrait, poses, views, zooms, zoomed } from './icon.js'
import { facePanel } from '../face/panel.js'
import './designer.css'

const key = 'swing-design', size = 512
// Sharing with everyone is the owner's: the button shows for whoever has typed
// their code once, and GitHub itself takes files from the owner's account only.
const code = 'skyverse-owner', ownerHash = '6dcc9be1cb6ae74865d9242e2933d80c72a91d72383d91f60f3f7693ca2c702b'
const upload = 'https://github.com/me123581/skyverse/upload/main/shared-characters'
async function isOwner(typed) {
  if (!typed || !globalThis.crypto?.subtle) return false
  const sum = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(typed.trim().toUpperCase()))
  return [...new Uint8Array(sum)].map(b=>b.toString(16).padStart(2,'0')).join('') === ownerHash
}
const names = {jacket:'Jacket',lining:'Hood & trim',trousers:'Trousers',shoes:'Shoes'}
const hex = css => parseInt(css.slice(1),16)
const isColour = v => Number.isInteger(v) && v >= 0 && v <= 0xffffff

// Every character loaded here, the newest last: a list of file names.
const most = 24
const filesOf = v => [...new Set([...Array.isArray(v.kept) ? v.kept : [],v.mine].filter(n=>typeof n === 'string' && n).map(n=>n.slice(0,80)))].slice(-most)
export function parse(text) {
  let v
  try { v = JSON.parse(text) } catch { v = null }
  if (!v || typeof v !== 'object') v = {}
  const set = {id:'own',name:'Your design'}
  for (const s of slots) set[s] = isColour(v.set?.[s]) ? v.set[s] : dusk[s]
  return {on:v.on === true,set,wear:extras.map(([id])=>id).filter(id=>Array.isArray(v.wear) && v.wear.includes(id)),
    colour:isColour(v.colour) ? v.colour : 0xf2b632,
    art:typeof v.art === 'string' && v.art.startsWith('data:image/') ? v.art : null,model:typeof v.model === 'string' ? v.model.slice(0,80) : null,
    mine:typeof v.mine === 'string' ? v.mine.slice(0,80) : null,
    kept:filesOf(v),
    remake:v.remake === true,borrowed:v.borrowed === true,
    face:{on:v.face?.on === true,hair:isColour(v.face?.hair) ? v.face.hair : null,bald:v.face?.bald === true,style:typeof v.face?.style === 'string' ? v.face.style.slice(0,12) : null,
      tune:Object.fromEntries(['length','volume','curl'].map(k=>[k,Number.isFinite(v.face?.tune?.[k]) ? Math.max(-1,Math.min(1,v.face.tune[k])) : 0])),light:Number.isFinite(v.face?.light) ? Math.max(-.8,Math.min(.8,v.face.light)) : 0},
    icon:{pose:Object.hasOwn(poses,v.icon?.pose) ? v.icon.pose : 'hero',view:Object.hasOwn(views,v.icon?.view) ? v.icon.view : 'chest',
      turn:Number.isFinite(v.icon?.turn) ? Math.max(-80,Math.min(80,v.icon.turn)) : 25,back:/^#[0-9a-f]{6}$/i.test(v.icon?.back) ? v.icon.back : null,zoom:zoomed(v.icon?.zoom)}}
}
// The zoom sliders go by doublings, so each step looks the same size.
const notch = .25, ends = zooms.map(z=>Math.log2(z))
const zoomer = (what,name) => `<div class="tools zoom" role="group" aria-label="${name}"><span>Zoom</span><button type="button" data-zoom="${what}" data-by="${-notch}" aria-label="Zoom out">−</button><label class="wide"><input type="range" data-d="${what}" min="${ends[0]}" max="${ends[1]}" step="any" aria-label="${name}"></label><button type="button" data-zoom="${what}" data-by="${notch}" aria-label="Zoom in">+</button></div>`

// The model's file, too large for localStorage.
function shelf(mode,act) {
  return new Promise((resolve,reject)=>{
    const ask = indexedDB.open(key,1)
    ask.onupgradeneeded = () => ask.result.createObjectStore('models')
    ask.onerror = () => reject(ask.error)
    ask.onsuccess = () => {
      const db = ask.result, tx = db.transaction('models',mode), r = act(tx.objectStore('models'))
      tx.oncomplete = () => { db.close(); resolve(r.result) }
      tx.onerror = tx.onabort = () => { db.close(); reject(tx.error) }
    }
  })
}
// `remake` sets the model's own skeleton aside for one made here.
async function load(bytes,remake = false) {
  bytes = bytes.slice(0)
  const {GLTFLoader} = await import('three/addons/loaders/GLTFLoader.js')
  const {MeshoptDecoder} = await import('meshoptimizer/decoder')
  const {unpacker} = await import('./unpack.js')
  let gltf
  const draco = unpacker()
  try { gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setDRACOLoader(draco).parseAsync(bytes,'') }
  catch (error) {
    console.warn('Model',error)
    throw new Error(/ktx2|basisu/i.test(error?.message) ? 'The pictures in this file are packed as KTX2. Export it again with PNG or JPEG textures.' :
      'This file could not be read. It must be a .glb model (not .fbx, .obj or a zip).')
  } finally { draco.dispose() }
  let scene = gltf.scene
  hang(scene)
  const report = check(scene)
  report.made = remake || !report.good
  if (report.made) scene = build(scene)
  return {scene,report}
}
async function open(bytes,parts,remake = false) {
  let {scene,report} = await load(bytes,remake)
  report.slimmed = await slim(scene)
  let made = tailorModel(scene,parts)
  // Squashed or pulled about by its own skeleton: one is made from the
  // body's shape, and whichever keeps the body truer is worn.
  if (!report.made && made.strain > .75) try {
    const other = await load(bytes.slice(0),true)
    other.report.slimmed = await slim(other.scene)
    const next = tailorModel(other.scene,parts)
    if (next.strain < made.strain*.8) {
      made.geometry.dispose(); made.texture.dispose()
      made = next; scene = other.scene; report = other.report; report.squashed = true
    } else { next.geometry.dispose(); next.texture.dispose() }
  } catch { /* Its own it is. */ }
  made.portrait = portrait(scene)
  made.report = report
  return made
}

// `actor()` is the figure in play; `worn()` the outfit it goes back to;
// `changed()` asks for a new frame, `fresh(root)` lets go of what was sent.
export function designer({actor,worn,changed = ()=>{},fresh = ()=>{},badge = ()=>{},cards = null}) {
  let text = null
  try { text = localStorage.getItem(key) } catch { /* This page only. */ }
  const design = parse(text)
  const saved = design.art
  let model = null, drawn = false
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const g = canvas.getContext('2d',{willReadFrequently:true})
  g.lineCap = g.lineJoin = 'round'

  const node = document.createElement('section')
  node.className = 'designer'
  node.setAttribute('aria-labelledby','design-head')
  node.innerHTML = '<h3 id="design-head">Skin designer</h3>'+
    '<label class="switch"><input type="checkbox" data-d="on"> Wear my design</label><div class="bench">'+
    '<div class="dyes">'+slots.map(s=>`<label><input type="color" data-slot="${s}"><span>${names[s]}</span></label>`).join('')+'</div>'+
    '<p>Draw on the back of your jacket:</p><div class="easel"></div>'+
    '<div class="tools"><label><input type="color" data-d="ink" value="#ffd23f"><span>Paint</span></label>'+
    '<label class="wide"><input type="range" data-d="width" min="4" max="90" value="22"><span>Brush size</span></label></div>'+
    '<div class="tools"><button type="button" data-do="rub" aria-pressed="false">Eraser</button><button type="button" data-do="undo">Undo</button>'+
    '<button type="button" data-do="clear">Clear</button><button type="button" data-do="picture">Add picture</button></div>'+
    '<p>Extra clothes:</p><div class="tools wear">'+extras.map(([id,name])=>`<button type="button" data-wear="${id}" aria-pressed="false">${name}</button>`).join('')+
    '<label><input type="color" data-d="colour"><span>Color</span></label></div>'+
    '<p>Your own 3D model (.glb, one standing character):</p><div class="tools"><button type="button" data-do="model">Load model</button><button type="button" data-do="unmodel">Remove model</button></div>'+
    '<div class="tools title" hidden><label class="wide"><span>Hero’s name (any name you like)</span><input type="text" data-d="title" maxlength="28" autocomplete="off" spellcheck="false"></label><button type="button" data-do="rename">Save name</button></div>'+
    '<div class="tools share"><b>Share your character with everyone who plays. Only share one you made or have permission to use. Until you do, it stays just for you.</b><button type="button" data-do="share">Share with everyone</button></div>'+
    '<div class="bones" hidden><p>Skeleton check:</p><p class="verdict"></p><ul></ul><div class="tools"><button type="button" data-do="remake"></button></div></div>'+
    '<div class="maker" hidden><p>App icon for this character:</p><img alt="App icon preview"><div class="tools poses">'+Object.entries(poses).map(([id,[name]])=>`<button type="button" data-pose="${id}" aria-pressed="false">${name}</button>`).join('')+'</div>'+
    '<div class="tools views">'+Object.entries(views).map(([id,name])=>`<button type="button" data-view="${id}" aria-pressed="false">${name}</button>`).join('')+'</div>'+
    '<div class="tools"><label><input type="color" data-d="back"><span>Background</span></label><label class="wide"><input type="range" data-d="turn" min="-80" max="80"><span>Turn</span></label><button type="button" data-do="again">Make another</button></div>'+zoomer('iconzoom','App icon zoom')+
    '<p>Main picture, for the hero cards and the loading screen:</p><img class="main" alt="Main picture preview">'+zoomer('mainzoom','Main picture zoom')+'</div>'+
    '<p>Main heroes on the loading screen (pick up to 3):</p><div class="stars">'+Object.keys(cast).map(id=>`<button type="button" data-star="${id}" aria-label="${cast[id][0]}${/masked/.test(id) ? ', masked' : ''}"><img src="${poster(id)}" alt="" loading="lazy"></button>`).join('')+'</div>'+
    '<details class="allowed" hidden><summary>Skins and main heroes for everyone</summary><p>Tap a skin to turn it off for everyone. You still see them all. The main heroes you picked above become everyone’s main heroes too, until they pick their own.</p><div class="choices"></div><div class="tools"><button type="button" data-do="allow">Save for everyone</button></div></details>'+
    '<details class="published" hidden><summary>Delete shared characters</summary><p>Every character in your GitHub folder. Press Delete, and then Commit changes on the GitHub page that opens. It leaves everyone’s game within about 15 minutes.</p><ul></ul></details>'+
    '<details class="owner"><summary>Game owner</summary><div class="tools"><input type="password" data-d="code" aria-label="Owner code" placeholder="Owner code"><button type="button" data-do="unlock">Unlock</button></div></details>'+
    '<div class="design-say" role="status"></div></div><input type="file" data-file="picture" accept="image/*" hidden><input type="file" data-file="model" accept=".glb" multiple hidden>'
  const $ = q => node.querySelector(q)
  canvas.setAttribute('role','img')
  canvas.setAttribute('aria-label','Drawing for the back of your jacket')
  $('.easel').append(canvas)
  const tell = (words,bad = false) => { const say = $('.design-say'); say.textContent = words; say.classList.toggle('locked',bad) }

  // The characters loaded here or shared with everyone, each with the picture
  // the main heroes have, taken once and kept. An id is m: or s: and a file.
  const pictures = new Map()
  let shared = [], taking = false
  const people = () => [...design.kept.map(n=>'m:'+n),...shared.map(n=>'s:'+n)]
  const fetched = async name => {
    const r = await fetch(bare() ? sharedFile(name) : '/shared/'+encodeURIComponent(name))
    if (!r.ok) throw new Error('Not there')
    return r.arrayBuffer()
  }
  // Each has its own place on the shelf. An earlier version kept one only.
  let moved = (async()=>{
    const old = design.mine && await shelf('readonly',s=>s.get('mine'))
    if (!old) return
    await shelf('readwrite',s=>s.put(old,'file:'+design.mine))
    await shelf('readwrite',s=>s.delete('mine'))
  })().catch(()=>{})
  const bytesOf = async id => { if (id[0] !== 'm') return fetched(id.slice(2)); await moved; return shelf('readonly',s=>s.get('file:'+id.slice(2))) }
  // Turned off by the owner: gone from everyone's cards but the owner's.
  let off = remembered()
  const gone = id => !keyed && off.includes(id)
  function allowed() {
    $('.allowed').hidden = !keyed || !cards
    $('.published').hidden = !keyed
    cards?.limit(new Set(keyed ? [] : off))
    if (!keyed) return
    $('.choices').replaceChildren(...[...cards.people(),...shared.map(n=>({id:'s:'+n,name:titled(n),face:pictures.get('s:'+n)?.face}))].map(p=>{
      const b = Object.assign(document.createElement('button'),{type:'button',textContent:p.name})
      if (p.face) b.prepend(Object.assign(new Image(),{src:p.face,alt:''}))
      b.dataset.allow = p.id
      b.setAttribute('aria-pressed',String(!off.includes(p.id)))
      return b
    }))
  }
  function allow(id) {
    const next = off.includes(id) ? off.filter(x=>x !== id) : [...off,id]
    if (!cards.people().some(p=>!next.includes(p.id))) return tell('Leave at least one built-in hero on.',true)
    off = next
    allowed()
  }
  function saveAllowed() {
    // Stars that are only on this device cannot be anyone else's main hero.
    const picked = lineup(), mine = picked.filter(id=>id.startsWith('guest:') && !shared.includes(id.slice(8)) || id.startsWith('guest:m:'))
    if (mine.length) return tell(mine.map(id=>titled(id.slice(8))).join(' and ')+' is only on your device. Share it first, or pick another main hero for everyone.',true)
    const heroes = picked.map(id=>{ const p = id.startsWith('guest:') && pictures.get(id.slice(6)); return p ? {id,name:titled(id.slice(8)),tint:p.tint,poster:p.poster} : {id} })
    const list = new Blob([JSON.stringify({off,heroes},null,2)],{type:'application/json'})
    const link = Object.assign(document.createElement('a'),{href:URL.createObjectURL(list),download:'skins.json'})
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),5000)
    window.open(upload,'_blank','noopener')
    tell('A file named skins.json was saved, and GitHub is opening. Drop the file there and press Commit changes. Players get it within about 10 minutes.')
  }
  // What the owner has shared, each with a way to take it back.
  async function published() {
    const list = $('.published ul')
    list.textContent = 'Looking in your GitHub folder…'
    let names
    try { names = (await folder()).filter(n=>!wiped.has(n)) } catch { list.textContent = 'GitHub did not answer. Wait a minute, then close this list and open it again.'; return }
    list.replaceChildren(...names.map(name=>{
      const row = document.createElement('li'), label = document.createElement('span'), b = document.createElement('button')
      label.textContent = name.replace(/\.glb$/i,'')
      b.type = 'button'; b.dataset.unshare = name; b.textContent = 'Delete'; b.setAttribute('aria-label','Delete '+label.textContent)
      row.append(label,b)
      return row
    }))
    if (!names.length) list.textContent = 'You have not shared any characters.'
  }
  $('.published').addEventListener('toggle',()=>{ if ($('.published').open) published() })
  $('.published').addEventListener('click',e=>{
    const name = e.target.closest('[data-unshare]')?.dataset.unshare
    if (!name) return
    window.open(unshared(name),'_blank','noopener')
    // Off this device too: its card, its copy, and its place as a main hero.
    e.target.closest('li').remove()
    wipe(name).then(()=>tell('GitHub is opening. Press the green Commit changes button there, and '+titled(name)+' is gone for everyone within about 15 minutes. It is off this device already.'))
  })
  function present() {
    const list = people().filter(id=>!gone(id))
    cards?.guests({list:[...face.card ? [{id:'f:me',name:'You',face:face.card}] : [],...list.map(id=>({id,name:titled(id.slice(2)),face:pictures.get(id)?.face}))],
      playing:()=>face.on ? 'f:me' : design.on && model ? (design.borrowed ? 's:' : 'm:')+design.model : null,pick:summon,opened:()=>takePictures()})
    for (const b of node.querySelectorAll('[data-star^="guest:"]')) b.remove()
    for (const id of list) if (pictures.get(id)?.poster) {
      const b = document.createElement('button')
      b.type = 'button'; b.dataset.star = 'guest:'+id
      b.setAttribute('aria-label',titled(id.slice(2)))
      b.append(Object.assign(new Image(),{src:pictures.get(id).poster,alt:''}))
      $('.stars').append(b)
    }
    stars(lineup())
    allowed()
    shown()
  }
  // Taken one at a time, and only once Skins is opened: a file may be large.
  async function takePictures() {
    if (taking) return
    taking = true
    for (const id of people()) {
      if (pictures.has(id)) continue
      try {
        const kept = await shelf('readonly',s=>s.get('card:'+id)).catch(()=>null)
        if (kept?.poster) pictures.set(id,kept)
        else {
          const bytes = await bytesOf(id)
          if (!bytes) continue
          const {scene} = await load(bytes), shot = portrait(scene)
          try { pictures.set(id,shot.card()) } finally { shot.dispose() }
          await shelf('readwrite',s=>s.put(pictures.get(id),'card:'+id)).catch(()=>{})
        }
      } catch (error) { console.warn('Picture',error); pictures.set(id,{face:null,poster:null,failed:true}); continue }
      present()
    }
    taking = false
  }
  async function summon(id,say) {
    if (id === 'f:me') { if (model) design.on = false; await face.wear(true); return say('Playing as you') }
    design.face.on = false
    if (design.on && model && id === (design.borrowed ? 's:' : 'm:')+design.model) return
    if (model && id.slice(2) === design.model && (id[0] === 's') === design.borrowed) { change(); present(); return say('Playing '+titled(design.model)) }
    say(titled(id.slice(2))+' is on the way')
    try {
      const bytes = await bytesOf(id)
      if (!bytes) throw new Error('That character is no longer kept here. Load it again.')
      const done = await bring(new File([bytes],id.slice(2)),id[0] === 's',false,true)
      say(done ? 'Playing '+titled(id.slice(2)) : titled(id.slice(2))+' could not load',!done)
    } catch (error) { say(error.message,true) }
  }

  const face = facePanel({design,shelf,tell,actor,person:()=>cards?.person?.() ?? 'rook',become:id=>{ staying = true; return Promise.resolve(cards?.call(id)).finally(()=>{ staying = false }) },
    keep,change:()=>{ if (design.face.on && model) design.on = false; change(false); present() }})
  let staying = false
  $('.bench').before(face.node)
  const stars = list => { for (const b of node.querySelectorAll('[data-star]')) b.setAttribute('aria-pressed',String(list.includes(b.dataset.star))) }
  stars(lineup())
  function show() {
    $('[data-d="on"]').checked = design.on
    for (const s of slots) $(`[data-slot="${s}"]`).value = css(design.set[s])
    $('[data-d="colour"]').value = css(design.colour)
    for (const b of node.querySelectorAll('[data-wear]')) b.setAttribute('aria-pressed',String(design.wear.includes(b.dataset.wear)))
    $('[data-do="unmodel"]').hidden = !design.model
    $('.title').hidden = !design.model || design.borrowed
    $('[data-do="model"]').textContent = design.model ? 'Change model' : 'Load model'
  }
  function keep() {
    if (drawn) design.art = canvas.toDataURL('image/png')
    try { localStorage.setItem(key,JSON.stringify(design)) }
    catch { tell('This browser is full, so your design will be lost when you close the page.',true) }
  }
  function apply() {
    const who = actor()
    who.wear(design.on ? {...design.set} : worn())
    applyDesign(who,{...design,art:drawn ? canvas : null},model)
    face.dress()
    fresh(who.root)
    changed()
    badge()
  }
  // The model's icon, drawn again whenever a choice about it changes.
  let icon = null
  function draw() {
    $('.maker').hidden = !model
    if (!model) { icon = null; return }
    try {
      const made = model.portrait.draw(design.icon)
      icon = made.url
      $('.maker img').src = icon
      $('[data-d="iconzoom"]').value = Math.log2(design.icon.zoom)
      $('[data-d="back"]').value = made.back
      $('[data-d="turn"]').value = design.icon.turn
      for (const [k,q] of [['pose','.poses'],['view','.views']]) for (const b of $(q).children) b.setAttribute('aria-pressed',String(b.dataset[k] === design.icon[k]))
    } catch (error) { icon = null; console.warn('Icon',error) }
  }
  const worn_ = () => (design.borrowed ? 's:' : 'm:')+design.model
  function shown() {
    const p = model && pictures.get(worn_())
    if (!p?.poster) return
    $('.maker .main').src = p.poster
    $('[data-d="mainzoom"]').value = Math.log2(zoomed(p.zoom))
  }
  // The main picture, taken again from nearer or further: the preview at once,
  // its card and the loading screen when the sliding stops.
  let snap = 0, settle = 0
  function retake(zoom) {
    const id = worn_(), from = model
    cancelAnimationFrame(snap)
    snap = requestAnimationFrame(()=>{
      if (model !== from || worn_() !== id) return
      try { pictures.set(id,model.portrait.card(zoom,pictures.get(id)?.tint)) } catch (error) { return console.warn('Picture',error) }
      shown()
      clearTimeout(settle)
      settle = setTimeout(()=>{
        const p = pictures.get(id)
        if (!p?.poster) return
        shelf('readwrite',s=>s.put(p,'card:'+id)).catch(()=>{})
        repaint('guest:'+id,{name:titled(id.slice(2)),tint:p.tint,poster:p.poster})
        present()
      },400)
    })
  }
  function zoom(what,by,to = null) {
    if (!model) return
    const now = what === 'iconzoom' ? design.icon.zoom : zoomed(pictures.get(worn_())?.zoom), next = zoomed(2**(to ?? Math.log2(now)+by))
    if (what === 'iconzoom') { design.icon.zoom = next; redraw() } else retake(next)
  }
  let later = 0
  function redraw() { cancelAnimationFrame(later); later = requestAnimationFrame(()=>{ draw(); badge(); clearTimeout(timer); timer = setTimeout(keep,400) }) }
  const pick = list => list[Math.floor(Math.random()*list.length)]
  function another() {
    const {pose} = design.icon
    design.icon = {pose:pick(Object.keys(poses).filter(p=>p !== pose)),view:pick(['face','chest','chest','full']),turn:Math.round(Math.random()*90-45),zoom:design.icon.zoom,
      back:'#'+[0,8,4].map(n=>{ const k = (n+another.hue/30)%12; return Math.round(255*(.5-.34*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,'0') }).join('')}
    another.hue = (another.hue+137)%360
    redraw()
  }
  another.hue = Math.random()*360
  let timer = 0
  const change = (turnOn = true) => { if (turnOn) design.on = true; show(); apply(); clearTimeout(timer); timer = setTimeout(keep,400) }

  // The drawing board starts with the jacket's own print.
  const past = []
  const remember = () => { past.push(g.getImageData(0,0,size,size)); if (past.length > 12) past.shift() }
  let rub = false, at = null
  const spot = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX-r.left)*size/r.width,(e.clientY-r.top)*size/r.height] }
  function stroke(to) {
    g.globalCompositeOperation = rub ? 'destination-out' : 'source-over'
    g.strokeStyle = $('[data-d="ink"]').value
    g.lineWidth = Number($('[data-d="width"]').value)
    g.beginPath(); g.moveTo(...at); g.lineTo(to[0]+.01,to[1]); g.stroke()
    g.globalCompositeOperation = 'source-over'
    at = to
    drawn = true
  }
  canvas.addEventListener('pointerdown',e=>{ e.preventDefault(); canvas.setPointerCapture(e.pointerId); remember(); at = spot(e); stroke(at) })
  canvas.addEventListener('pointermove',e=>{ if (at) stroke(spot(e)) })
  for (const end of ['pointerup','pointercancel']) canvas.addEventListener(end,()=>{ if (at) { at = null; change() } })

  async function picture(file) {
    try {
      const image = await createImageBitmap(file)
      remember()
      const k = Math.min(size/image.width,size/image.height), w = image.width*k, h = image.height*k
      g.drawImage(image,(size-w)/2,(size-h)/2,w,h)
      image.close()
      drawn = true
      change()
      tell('Picture added. You can draw over it.')
    } catch { tell('That picture could not be opened.',true) }
  }
  // What the check found, in plain words.
  function examine() {
    const r = model?.report
    $('.bones').hidden = !r
    if (!r) return
    $('.verdict').textContent = (r.squashed ? 'Its own skeleton squashed the body, so a new one was made to match its shape.' : r.made && r.good ? 'Using a skeleton made here instead of its own ('+r.bones+' bones).' :
      r.made && r.bones ? 'Its skeleton had missing or unknown parts, so a new one was made.' :
      r.made ? 'It had no skeleton, so one was made.' : 'Its own skeleton works ('+r.bones+' bones).')+(r.slimmed ? ' It was very detailed, so it was made lighter.' : '')
    $('.bones ul').replaceChildren(...r.parts.map(([name,ok,needed])=>{
      // A made skeleton has a spine too, but holds its fingers still.
      const must = needed || r.made && name === 'Spine'
      const li = document.createElement('li')
      li.className = ok ? 'yes' : r.made && must ? 'made' : 'no'
      li.textContent = (ok ? '✓ ' : r.made && must ? '+ ' : '– ')+name+(ok ? '' : r.made && must ? ': made' : must ? ': missing' : ': none, not needed')
      return li
    }))
    const again = $('[data-do="remake"]')
    again.hidden = r.made && !r.good
    again.textContent = r.made ? 'Use its own skeleton' : 'Moves wrong? Make a new skeleton'
  }
  async function remake() {
    const bytes = await shelf('readonly',s=>s.get('own')).catch(()=>null)
    if (!bytes) return tell('Load the model again first.',true)
    await bring(new File([bytes],design.model),design.borrowed,!model.report.made)
  }
  // `again`: one already kept here, chosen from its card.
  async function bring(file,borrowed = false,anew = false,again = false) {
    tell('Checking the skeleton…')
    try {
      const bytes = await file.arrayBuffer()
      const next = await open(bytes.slice(0),actor().parts,anew)
      const old = model
      model = next
      design.model = file.name.slice(0,80)
      design.borrowed = borrowed
      design.remake = anew
      design.face.on = false
      const id = (borrowed ? 's:' : 'm:')+design.model
      if (!borrowed) {
        design.mine = design.model
        if (!design.kept.includes(design.mine)) design.kept.push(design.mine)
        for (const name of design.kept.splice(0,Math.max(0,design.kept.length-most))) forget(name)
      }
      if (!again || !pictures.get(id)?.face) try {
        pictures.set(id,next.portrait.card(pictures.get(id)?.zoom))
        shelf('readwrite',s=>s.put(pictures.get(id),'card:'+id)).catch(()=>{})
      } catch (error) { console.warn('Picture',error) }
      design.icon.back = null
      design.icon.zoom = 1
      examine()
      draw()
      change()
      old?.geometry.dispose(); old?.texture.dispose(); old?.portrait.dispose()
      present()
      last = borrowed ? null : file
      $('[data-d="title"]').value = titled(design.model)
      failed = ''
      let kept = true
      try { await shelf('readwrite',s=>s.put(bytes,'own')); if (!borrowed && !again) { await moved; await shelf('readwrite',s=>s.put(bytes,'file:'+design.mine)) } } catch { kept = false }
      tell(kept ? 'Playing as '+titled(design.model) : 'Playing as '+titled(design.model)+'. It was too big to remember for next time.')
      return true
    } catch (error) { failed = borrowed || again || anew ? '' : file.name; tell(error.message,true); return false }
  }
  // One kept here goes, with its picture and its place on the loading screen.
  async function forget(name) {
    const id = 'm:'+name
    pictures.delete(id); drop('guest:'+id)
    await moved
    for (const k of ['file:'+name,'card:'+id]) await shelf('readwrite',s=>s.delete(k)).catch(()=>{})
  }
  // One the owner deletes is gone from here at once, however it got here.
  const wiped = new Set((()=>{ try { return JSON.parse(localStorage.getItem('skyverse-wiped')) || [] } catch { return [] } })())
  async function wipe(name) {
    wiped.add(name)
    try { localStorage.setItem('skyverse-wiped',JSON.stringify([...wiped].slice(-60))) } catch { /* This page only. */ }
    shared = shared.filter(n=>n !== name)
    pictures.delete('s:'+name); drop('guest:s:'+name)
    shelf('readwrite',s=>s.delete('card:s:'+name)).catch(()=>{})
    const own = design.kept.find(n=>n === name || titled(n) === titled(name))
    if (design.model && (design.model === name || design.model === own)) await unmodel()
    if (own) { design.kept = design.kept.filter(n=>n !== own); if (design.mine === own) design.mine = null; await forget(own); keep() }
    present()
  }
  // Characters the owner of this game has shared, kept by its server
  // (scripts/shared.mjs). A game hosted without that keeps to itself.
  let owner = false, keyed = false, last = null, failed = ''
  // The key an earlier version could keep for sharing by itself is not used any more.
  try { localStorage.removeItem('skyverse-github') } catch { /* Not here. */ }
  try { isOwner(localStorage.getItem(code)).then(yes=>{ keyed = yes; $('.owner').hidden = yes; present() }) } catch { /* Not here. */ }
  async function gather() {
    try {
      const r = bare() ? new Response(JSON.stringify({names:await sharedNames()}),{headers:{'Content-Type':'application/json'}}) : await fetch('/shared/list'), v = r.ok && /json/.test(r.headers.get('content-type')) ? await r.json() : null
      owner = v?.owner === true
      const names = Array.isArray(v?.names) ? v.names.filter(n=>typeof n === 'string' && safe(n) && !wiped.has(n)) : []
      if (names.join('/') !== shared.join('/')) {
        for (const name of shared) if (!names.includes(name)) { pictures.delete('s:'+name); drop('guest:s:'+name); shelf('readwrite',s=>s.delete('card:s:'+name)).catch(()=>{}) }
        shared = names
        present()
        if (node.offsetParent) takePictures()
      }
    } catch { owner = false }
  }
  // The hero's name is the player's to choose; the file it came in does not matter.
  function rename() {
    if (!design.mine || design.borrowed) return false
    const was = design.mine, name = filed($('[data-d="title"]').value)
    $('[data-d="title"]').value = titled(name)
    if (name === was) return true
    if (design.kept.includes(name)) { $('[data-d="title"]').value = titled(was); tell('You already have a hero called '+titled(name)+'. Pick another name.',true); return false }
    design.kept = design.kept.map(n=>n === was ? name : n)
    moved = moved.then(async()=>{
      const bytes = await shelf('readonly',s=>s.get('file:'+was))
      if (!bytes) return
      await shelf('readwrite',s=>s.put(bytes,'file:'+name))
      for (const k of ['file:'+was,'card:m:'+was]) await shelf('readwrite',s=>s.delete(k))
    }).catch(()=>{})
    const picture = pictures.get('m:'+was), starred = lineup().includes('guest:m:'+was)
    design.mine = design.model = name
    if (last) last = new File([last],name,{type:'model/gltf-binary'})
    pictures.delete('m:'+was)
    if (picture) { pictures.set('m:'+name,picture); shelf('readwrite',s=>s.put(picture,'card:m:'+name)).catch(()=>{}) }
    drop('guest:m:'+was)
    if (starred && picture) choose('guest:m:'+name,{name:titled(name),tint:picture.tint,poster:picture.poster})
    change()
    present()
    return true
  }
  // Asked for before the owner's code was given: goes on once it is.
  let wanted = false
  async function share() {
    // Shared again under a name once deleted: it may show again.
    if (design.model && wiped.delete(design.model)) try { localStorage.setItem('skyverse-wiped',JSON.stringify([...wiped])) } catch { /* This page only. */ }
    // Never an older one in place of one that would not load.
    if (failed) return tell('“'+failed+'” could not be loaded, so there is nothing to share yet. Press Load model and try it again.',true)
    // The one loaded just now, or the one kept from another day.
    if (!last && design.mine) try {
      const kept = await bytesOf('m:'+design.mine)
      if (kept) last = new File([kept],design.mine,{type:'model/gltf-binary'})
    } catch { /* Nothing was kept. */ }
    if (!last) return tell('Press Load model and pick your character first. Then press this again.',true)
    if (!owner && !keyed) {
      wanted = true
      $('.owner').hidden = false; $('.owner').open = true
      const box = $('[data-d="code"]')
      box.scrollIntoView({block:'center'}); box.focus({preventScroll:true})
      return tell('Only the game’s owner can share with everyone. Type your owner code here and press Unlock. You only do this once.')
    }
    rename()
    const name = filed(last.name)
    if (!ours(await hash(await last.arrayBuffer()))) return tell('This is one of the film models from before, so it stays just for you. Any other character can be shared, under any name.',true)
    if (name !== last.name) last = new File([last],name,{type:'model/gltf-binary'})
    if (!owner) {
      if (last.size > 25e6) return tell('This file is over 25 MB, which is more than GitHub’s page takes. Make it smaller first.',true)
      const link = Object.assign(document.createElement('a'),{href:URL.createObjectURL(last),download:name})
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),20000)
      window.open(upload,'_blank','noopener')
      return tell('GitHub is opening, and '+name+' was saved to your Downloads. Drop that file on the GitHub page and press Commit changes. Everyone gets it by itself, usually within 15 minutes.')
    }
    tell('Sharing…')
    try {
      const r = await fetch('/shared/'+encodeURIComponent(last.name),{method:'PUT',body:last})
      if (!r.ok) throw new Error((await r.json()).error || 'refused')
      await gather()
      tell('Shared. Everyone who plays from this game can pick it now.')
    } catch (error) { tell('It could not be shared ('+error.message+'). It is still yours here.',true) }
  }
  const limits = () => latest().then(next=>{ if (!$('.allowed').open) { off = next; present() } })
  gather()
  limits()
  setInterval(limits,600000)
  // The app brings newly shared characters while the game is open.
  if (globalThis.skyverseApp) setInterval(gather,60000)
  // On the web page too: what is shared or taken back shows without loading again.
  else setInterval(gather,600000)
  async function unlock() {
    const typed = $('[data-d="code"]').value
    keyed = await isOwner(typed)
    if (!keyed) return tell('That is not the owner code.',true)
    try { localStorage.setItem(code,typed) } catch { /* This time only. */ }
    $('.owner').hidden = true
    present()
    tell('Owner unlocked.')
    if (wanted) { wanted = false; share() }
  }
  async function unmodel() {
    const old = model
    model = design.model = null
    design.remake = false
    examine()
    draw()
    change(false)
    old?.geometry.dispose(); old?.texture.dispose(); old?.portrait.dispose()
    if (!design.borrowed && design.mine) {
      const name = design.mine
      design.kept = design.kept.filter(n=>n !== name); design.mine = last = null
      present()
      await forget(name)
    }
    design.borrowed = false
    keep()
    try { await shelf('readwrite',s=>s.delete('own')) } catch { /* Nothing was kept. */ }
    tell('Model removed')
  }

  node.addEventListener('click',e=>{
    const b = e.target.closest('button')
    if (!b) return
    e.stopPropagation()
    if (b.dataset.star) {
      const id = b.dataset.star, own = id.startsWith('guest:') ? pictures.get(id.slice(6)) : null
      return stars(choose(id,own && {name:titled(id.slice(8)),tint:own.tint,poster:own.poster}))
    }
    if (b.dataset.wear) {
      const id = b.dataset.wear
      design.wear = design.wear.includes(id) ? design.wear.filter(w=>w !== id) : [...design.wear,id]
      return change()
    }
    if (b.dataset.allow) return allow(b.dataset.allow)
    if (b.dataset.pose) { design.icon.pose = b.dataset.pose; return redraw() }
    if (b.dataset.zoom) return zoom(b.dataset.zoom,Number(b.dataset.by))
    if (b.dataset.view) { design.icon.view = b.dataset.view; return redraw() }
    const what = b.dataset.do
    if (what === 'rub') { rub = !rub; b.setAttribute('aria-pressed',String(rub)) }
    else if (what === 'undo') { const was = past.pop(); if (was) { g.putImageData(was,0,0); drawn = true; change() } }
    else if (what === 'clear') { remember(); g.clearRect(0,0,size,size); drawn = true; change() }
    else if (what === 'unmodel') unmodel()
    else if (what === 'share') share()
    else if (what === 'rename') { if (rename()) tell('This hero is now '+titled(design.mine)+'.') }
    else if (what === 'allow') saveAllowed()
    else if (what === 'again') another()
    else if (what === 'remake') remake()
    else if (what === 'unlock') unlock()
    else $(`[data-file="${what}"]`)?.click()
  })
  node.addEventListener('input',e=>{
    const {slot,d} = e.target.dataset
    if (slot) { design.set[slot] = hex(e.target.value); change() }
    else if (d === 'colour') { design.colour = hex(e.target.value); change() }
    else if (d === 'back') { design.icon.back = e.target.value; redraw() }
    else if (d === 'turn') { design.icon.turn = Number(e.target.value); redraw() }
    else if (d === 'iconzoom' || d === 'mainzoom') zoom(d,0,Number(e.target.value))
    else if (d === 'on') { design.on = e.target.checked; change(false) }
  })
  node.addEventListener('change',e=>{
    const all = [...e.target.files ?? []], file = all[0], what = e.target.dataset.file
    if (!what) return
    e.target.value = ''
    if (file && what === 'picture') picture(file)
    // Several can be picked at once; the last one is worn.
    else if (file) all.reduce((before,f)=>before.then(()=>bring(f)),Promise.resolve())
  })
  // Keys typed here are for these controls, not for the game or the swatches.
  node.addEventListener('keydown',e=>{ if (e.key !== 'Escape' && e.key !== 'Tab') e.stopPropagation() })

  // What was made before: its drawing, then its model.
  const ready = (async()=>{
    if (saved) {
      const image = new Image()
      image.src = saved
      try { await image.decode(); g.drawImage(image,0,0,size,size); drawn = true } catch { design.art = null }
    }
    if (!drawn) g.drawImage(print().image,0,0,size,size)
    if (design.model) {
      try {
        const bytes = await shelf('readonly',s=>s.get('own'))
        if (!bytes) throw new Error('gone')
        model = await open(bytes,actor().parts,design.remake)
        examine()
        draw()
      } catch { design.model = null }
    }
    await face.ready
    show()
    if (design.on || design.face.on) apply()
    present()
  })()
  return {node,ready,icon:()=>design.on && model ? icon : null,apply:()=>{ if (design.on || design.face.on || actor().parts.actor.userData.design) apply() },bring,
    // An outfit or person picked above takes the design off, or keeps it.
    // A hero of the game's own was picked: the loaded one steps aside.
    // For the story (missions/): who else could play a part, and a figure
    // dressed as one of them.
    guests:()=>people().filter(id=>!gone(id)).map(id=>({id:'guest:'+id,name:titled(id.slice(2)),face:pictures.get(id)?.face})),
    playing:()=>design.on && model ? 'guest:'+(design.borrowed ? 's:' : 'm:')+design.model : null,
    async dress(who,id) {
      const bytes = await bytesOf(id)
      if (!bytes) throw new Error('Gone')
      applyDesign(who,{on:true,set:dusk,wear:[],colour:0},await open(bytes,who.parts))
    },
    leave() { if (!staying && design.face.on) { design.face.on = false; keep(); present() } if (design.on && model) { design.on = false; show(); keep() } },
    off() { if (design.on) { design.on = false; show(); apply(); keep() } }}
}
