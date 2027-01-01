// The skin designer, a section of the Account panel: colours, a drawing for
// the back of the jacket, things to wear, and a rigged model of the player's
// own. Everything stays in this browser; others in the city see the person
// and outfit chosen above it.
import {bare,sharedFile,sharedNames} from '../place.js'
import { dusk, slots, css } from '../player/wardrobe.js'
import { print } from '../player/print.js'
import { extras, applyDesign, tailorModel } from './apply.js'
import { cast, lineup, choose, at as poster } from '../lineup.js'
import { check, hang, build, slim } from './rig.js'
import { portrait, poses, views } from './icon.js'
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

export function parse(text) {
  let v
  try { v = JSON.parse(text) } catch { v = null }
  if (!v || typeof v !== 'object') v = {}
  const set = {id:'own',name:'Your design'}
  for (const s of slots) set[s] = isColour(v.set?.[s]) ? v.set[s] : dusk[s]
  return {on:v.on === true,set,wear:extras.map(([id])=>id).filter(id=>Array.isArray(v.wear) && v.wear.includes(id)),
    colour:isColour(v.colour) ? v.colour : 0xf2b632,
    art:typeof v.art === 'string' && v.art.startsWith('data:image/') ? v.art : null,model:typeof v.model === 'string' ? v.model.slice(0,80) : null,
    remake:v.remake === true,
    icon:{pose:Object.hasOwn(poses,v.icon?.pose) ? v.icon.pose : 'hero',view:Object.hasOwn(views,v.icon?.view) ? v.icon.view : 'chest',
      turn:Number.isFinite(v.icon?.turn) ? Math.max(-80,Math.min(80,v.icon.turn)) : 25,back:/^#[0-9a-f]{6}$/i.test(v.icon?.back) ? v.icon.back : null}}
}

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
async function open(bytes,parts,remake = false) {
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
  report.slimmed = await slim(scene)
  const made = tailorModel(scene,parts)
  made.portrait = portrait(scene)
  made.report = report
  return made
}

// `actor()` is the figure in play; `worn()` the outfit it goes back to;
// `changed()` asks for a new frame, `fresh(root)` lets go of what was sent.
export function designer({actor,worn,changed = ()=>{},fresh = ()=>{},badge = ()=>{}}) {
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
    '<div class="bones" hidden><p>Skeleton check:</p><p class="verdict"></p><ul></ul><div class="tools"><button type="button" data-do="remake"></button></div></div>'+
    '<div class="maker" hidden><p>App icon for this character:</p><img alt="App icon preview"><div class="tools poses">'+Object.entries(poses).map(([id,[name]])=>`<button type="button" data-pose="${id}" aria-pressed="false">${name}</button>`).join('')+'</div>'+
    '<div class="tools views">'+Object.entries(views).map(([id,name])=>`<button type="button" data-view="${id}" aria-pressed="false">${name}</button>`).join('')+'</div>'+
    '<div class="tools"><label><input type="color" data-d="back"><span>Background</span></label><label class="wide"><input type="range" data-d="turn" min="-80" max="80"><span>Turn</span></label><button type="button" data-do="again">Make another</button></div></div>'+
    '<div class="tools share" hidden><b>Keep this character to yourself, or share it with everyone? Only share one you made or have permission to use.</b><button type="button" data-do="mine">Keep it for me</button><button type="button" data-do="share">Share with everyone</button></div>'+
    '<div class="everyone" hidden><p>Shared characters:</p><div class="tools names"></div></div>'+
    '<p>Main heroes on the loading screen (pick up to 3):</p><div class="stars">'+Object.keys(cast).map(id=>`<button type="button" data-star="${id}" aria-label="${cast[id][0]}${/masked/.test(id) ? ', masked' : ''}"><img src="${poster(id)}" alt="" loading="lazy"></button>`).join('')+'</div>'+
    '<details class="owner"><summary>Game owner</summary><div class="tools"><input type="password" data-d="code" aria-label="Owner code" placeholder="Owner code"><button type="button" data-do="unlock">Unlock</button></div></details>'+
    '<div class="design-say" role="status"></div></div><input type="file" data-file="picture" accept="image/*" hidden><input type="file" data-file="model" accept=".glb" hidden>'
  const $ = q => node.querySelector(q)
  canvas.setAttribute('role','img')
  canvas.setAttribute('aria-label','Drawing for the back of your jacket')
  $('.easel').append(canvas)
  const tell = (words,bad = false) => { const say = $('.design-say'); say.textContent = words; say.classList.toggle('locked',bad) }

  const stars = list => { for (const b of node.querySelectorAll('[data-star]')) b.setAttribute('aria-pressed',String(list.includes(b.dataset.star))) }
  stars(lineup())
  function show() {
    $('[data-d="on"]').checked = design.on
    for (const s of slots) $(`[data-slot="${s}"]`).value = css(design.set[s])
    $('[data-d="colour"]').value = css(design.colour)
    for (const b of node.querySelectorAll('[data-wear]')) b.setAttribute('aria-pressed',String(design.wear.includes(b.dataset.wear)))
    $('[data-do="unmodel"]').hidden = !design.model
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
      $('[data-d="back"]').value = made.back
      $('[data-d="turn"]').value = design.icon.turn
      for (const [k,q] of [['pose','.poses'],['view','.views']]) for (const b of $(q).children) b.setAttribute('aria-pressed',String(b.dataset[k] === design.icon[k]))
    } catch (error) { icon = null; console.warn('Icon',error) }
  }
  let later = 0
  function redraw() { cancelAnimationFrame(later); later = requestAnimationFrame(()=>{ draw(); badge(); clearTimeout(timer); timer = setTimeout(keep,400) }) }
  const pick = list => list[Math.floor(Math.random()*list.length)]
  function another() {
    const {pose} = design.icon
    design.icon = {pose:pick(Object.keys(poses).filter(p=>p !== pose)),view:pick(['face','chest','chest','full']),turn:Math.round(Math.random()*90-45),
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
    $('.verdict').textContent = (r.made && r.good ? 'Using a skeleton made here instead of its own ('+r.bones+' bones).' :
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
    await bring(new File([bytes],design.model),!last,!model.report.made)
  }
  async function bring(file,borrowed = false,anew = false) {
    tell('Checking the skeleton…')
    try {
      const bytes = await file.arrayBuffer()
      const next = await open(bytes.slice(0),actor().parts,anew)
      const old = model
      model = next
      design.model = file.name.slice(0,80)
      design.remake = anew
      design.icon.back = null
      examine()
      draw()
      change()
      old?.geometry.dispose(); old?.texture.dispose(); old?.portrait.dispose()
      last = borrowed ? null : file
      $('.share').hidden = borrowed || !(owner || keyed)
      let kept = true
      try { await shelf('readwrite',s=>s.put(bytes,'own')) } catch { kept = false }
      tell(kept ? 'Playing as '+design.model : 'Playing as '+design.model+'. It was too big to remember for next time.')
    } catch (error) { tell(error.message,true) }
  }
  // Characters the owner of this game has shared, kept by its server
  // (scripts/shared.mjs). A game hosted without that keeps to itself.
  let owner = false, keyed = false, last = null
  try { isOwner(localStorage.getItem(code)).then(yes=>{ keyed = yes; $('.owner').hidden = yes }) } catch { /* Not here. */ }
  async function gather() {
    try {
      const r = bare() ? new Response(JSON.stringify({names:await sharedNames()}),{headers:{'Content-Type':'application/json'}}) : await fetch('/shared/list'), v = r.ok && /json/.test(r.headers.get('content-type')) ? await r.json() : null
      owner = v?.owner === true
      const names = Array.isArray(v?.names) ? v.names.filter(n=>typeof n === 'string') : []
      $('.names').replaceChildren(...names.map(n=>Object.assign(document.createElement('button'),{type:'button',textContent:n.replace(/\.glb$/i,''),onclick:e=>{ e.stopPropagation(); borrow(n) }})))
      $('.everyone').hidden = !names.length
    } catch { owner = false }
  }
  async function borrow(name) {
    try { await bring(new File([await (await fetch(bare() ? sharedFile(name) : '/shared/'+encodeURIComponent(name))).blob()],name),true) }
    catch { tell('That character could not be loaded.',true) }
  }
  async function share() {
    if (!last) return
    if (!owner) {
      window.open(upload,'_blank','noopener')
      return tell('GitHub is opening. Drop '+last.name+' there and press Commit changes. Everyone gets it by itself, usually within 15 minutes.')
    }
    tell('Sharing…')
    try {
      const r = await fetch('/shared/'+encodeURIComponent(last.name),{method:'PUT',body:last})
      if (!r.ok) throw new Error((await r.json()).error || 'refused')
      $('.share').hidden = true
      await gather()
      tell('Shared. Everyone who plays from this game can pick it now.')
    } catch (error) { tell('It could not be shared ('+error.message+'). It is still yours here.',true) }
  }
  gather()
  // The app brings newly shared characters while the game is open.
  if (globalThis.skyverseApp) setInterval(gather,60000)
  async function unlock() {
    const typed = $('[data-d="code"]').value
    keyed = await isOwner(typed)
    if (!keyed) return tell('That is not the owner code.',true)
    try { localStorage.setItem(code,typed) } catch { /* This time only. */ }
    $('.owner').hidden = true
    $('.share').hidden = !last
    tell('Owner unlocked. Load a character to share it.')
  }
  async function unmodel() {
    const old = model
    model = design.model = null
    design.remake = false
    examine()
    draw()
    change(false)
    old?.geometry.dispose(); old?.texture.dispose(); old?.portrait.dispose()
    try { await shelf('readwrite',s=>s.delete('own')) } catch { /* Nothing was kept. */ }
    tell('Model removed')
  }

  node.addEventListener('click',e=>{
    const b = e.target.closest('button')
    if (!b) return
    e.stopPropagation()
    if (b.dataset.star) return stars(choose(b.dataset.star))
    if (b.dataset.wear) {
      const id = b.dataset.wear
      design.wear = design.wear.includes(id) ? design.wear.filter(w=>w !== id) : [...design.wear,id]
      return change()
    }
    if (b.dataset.pose) { design.icon.pose = b.dataset.pose; return redraw() }
    if (b.dataset.view) { design.icon.view = b.dataset.view; return redraw() }
    const what = b.dataset.do
    if (what === 'rub') { rub = !rub; b.setAttribute('aria-pressed',String(rub)) }
    else if (what === 'undo') { const was = past.pop(); if (was) { g.putImageData(was,0,0); drawn = true; change() } }
    else if (what === 'clear') { remember(); g.clearRect(0,0,size,size); drawn = true; change() }
    else if (what === 'unmodel') unmodel()
    else if (what === 'share') share()
    else if (what === 'again') another()
    else if (what === 'remake') remake()
    else if (what === 'unlock') unlock()
    else if (what === 'mine') { $('.share').hidden = true; tell('Kept on this device only.') }
    else $(`[data-file="${what}"]`).click()
  })
  node.addEventListener('input',e=>{
    const {slot,d} = e.target.dataset
    if (slot) { design.set[slot] = hex(e.target.value); change() }
    else if (d === 'colour') { design.colour = hex(e.target.value); change() }
    else if (d === 'back') { design.icon.back = e.target.value; redraw() }
    else if (d === 'turn') { design.icon.turn = Number(e.target.value); redraw() }
    else if (d === 'on') { design.on = e.target.checked; change(false) }
  })
  node.addEventListener('change',e=>{
    const file = e.target.files?.[0], what = e.target.dataset.file
    if (!what) return
    e.target.value = ''
    if (file) (what === 'picture' ? picture(file) : bring(file))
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
    show()
    if (design.on) apply()
  })()
  return {node,ready,icon:()=>design.on && model ? icon : null,apply:()=>{ if (design.on || actor().parts.actor.userData.design) apply() },bring,
    // An outfit or person picked above takes the design off, or keeps it.
    off() { if (design.on) { design.on = false; show(); apply(); keep() } }}
}
