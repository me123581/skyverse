// The phone's side of scanning a face: five guided looks, joined into one 3D
// face here on the phone, then sent to the game that showed the code.
import {COUNT,pack,paint,shape,turned} from './face/build.js'
import {places,triangles} from './face/mesh.js'
import {read,seal} from './face/link.js'
import {measure} from './face/read.js'

const $ = id => document.getElementById(id), video = document.querySelector('video')
const here = location.hash === '#here' && parent !== window, code = read(location.hash)
const pages = ['start','camera','check','done','wrong']
const page = name => { for (const p of pages) $(p).hidden = p !== name }
const wait = ms => new Promise(r=>setTimeout(r,ms))
const sides = [
  {ask:'Look straight at the camera',at:a=>Math.abs(a.left) < 9},
  {ask:'Slowly turn your head to your left',at:a=>a.left > 22 && a.left < 48},
  {ask:'Now slowly turn to your right',at:a=>a.left < -22 && a.left > -48},
  {ask:'Face front, then lift your chin up',at:(a,b)=>Math.abs(a.left) < 14 && a.up-b.up > 8},
  {ask:'Now tip your chin down',at:(a,b)=>Math.abs(a.left) < 14 && a.up-b.up < -7}]
// Front in the middle below; the others where the head is asked to go, as
// a mirror shows it.
const arcs = ['M110 378A190 190 0 0 0 190 378','M24 150A190 190 0 0 0 24 250','M276 150A190 190 0 0 1 276 250','M110 24A190 190 0 0 1 190 24','M118 362A150 150 0 0 0 182 362']
$('ticks').innerHTML = arcs.map(d=>`<path d="${d}"/>`).join('')
let stream = null, finder = null, made = null, run = 0

function speak(text) {
  $('ask').textContent = text
  try { speechSynthesis.cancel(); speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(text),{lang:'en-US',rate:1.05})) } catch { /* Read instead. */ }
}
function fail(why,file = false) {
  run++
  stop()
  $('why').textContent = why
  $('save').hidden = !file
  page('wrong')
}
function stop() { for (const t of stream?.getTracks() ?? []) t.stop(); stream = null; video.srcObject = null }

async function load() {
  const {FaceLandmarker} = await import('./vendor/vision_bundle.mjs')
  const at = new URL('vendor/',location.href).href
  const files = {wasmLoaderPath:at+'vision_wasm_internal.js',wasmBinaryPath:at+'vision_wasm_internal.wasm'}
  const make = delegate => FaceLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:at+'face_landmarker.task',delegate},runningMode:'VIDEO',numFaces:1})
  return make('GPU').catch(()=>make('CPU'))
}
async function begin() {
  const mine = ++run
  page('camera')
  $('ask').textContent = 'Starting the camera…'
  try { speechSynthesis.speak(new SpeechSynthesisUtterance('')) } catch { /* No voice. */ }
  if (!navigator.mediaDevices?.getUserMedia) return fail('This browser cannot use the camera. Open the code with your phone’s own camera app, in Safari or Chrome.')
  try { stream = await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:1280},height:{ideal:960}}}) }
  catch (error) { return fail(error.name === 'NotFoundError' ? 'No camera was found on this device.' : 'The camera is not allowed for this page. Allow it in your browser’s settings, then try again.') }
  if (mine !== run) return stop()
  video.srcObject = stream
  await video.play().catch(()=>{})
  $('ask').textContent = 'Getting ready…'
  try { finder ??= await load() } catch (error) { console.warn(error); return fail('The face finder did not load. Check your internet connection.') }
  if (mine === run) look(mine)
}

// One photograph, cut close round the face.
function snap(marks) {
  const W = video.videoWidth, H = video.videoHeight, xs = [], ys = []
  for (let i = 0; i < COUNT; i++) { xs.push(marks[i].x*W); ys.push(marks[i].y*H) }
  const pad = .12*(Math.max(...ys)-Math.min(...ys)), x = Math.max(0,Math.min(...xs)-pad), y = Math.max(0,Math.min(...ys)-pad)
  const w = Math.min(W,Math.max(...xs)+pad)-x, h = Math.min(H,Math.max(...ys)+pad)-y, k = Math.min(1,1000/Math.max(w,h))
  const c = document.createElement('canvas')
  c.width = Math.max(1,Math.round(w*k)); c.height = Math.max(1,Math.round(h*k))
  const g = c.getContext('2d',{willReadFrequently:true})
  g.drawImage(video,x,y,w,h,0,0,c.width,c.height)
  const points = new Float32Array(2*COUNT), solid = new Float64Array(3*COUNT)
  for (let i = 0; i < COUNT; i++) {
    points[2*i] = (xs[i]-x)*k; points[2*i+1] = (ys[i]-y)*k
    solid.set([xs[i],-ys[i],-marks[i].z*W],3*i)
  }
  return {solid,canvas:c,photo:{data:g.getImageData(0,0,c.width,c.height).data,width:c.width,height:c.height,points}}
}
// The whole picture, for the hair round the face.
function whole(marks) {
  const k = Math.min(1,720/Math.max(video.videoWidth,video.videoHeight)), c = document.createElement('canvas')
  c.width = Math.round(video.videoWidth*k); c.height = Math.round(video.videoHeight*k)
  const g = c.getContext('2d',{willReadFrequently:true})
  g.drawImage(video,0,0,c.width,c.height)
  return {canvas:c,width:c.width,height:c.height,data:g.getImageData(0,0,c.width,c.height).data,points:Float32Array.from({length:2*COUNT},(_,i)=>i%2 ? marks[i>>1].y*c.height : marks[i>>1].x*c.width)}
}
async function hairOf(photo) {
  const {ImageSegmenter} = await import('./vendor/vision_bundle.mjs'), at = new URL('vendor/',location.href).href
  const finder = await ImageSegmenter.createFromOptions({wasmLoaderPath:at+'vision_wasm_internal.js',wasmBinaryPath:at+'vision_wasm_internal.wasm'},{baseOptions:{modelAssetPath:at+'hair_segmenter.tflite',delegate:'CPU'},runningMode:'IMAGE',outputCategoryMask:true,outputConfidenceMasks:false})
  try { const r = finder.segment(photo.canvas), m = r.categoryMask, mask = m.getAsUint8Array().slice(); m.close(); return m.width === photo.width ? measure({...photo,mask}) : null } finally { finder.close() }
}
const gap = (m,a,b) => Math.hypot(m[a].x-m[b].x,(m[a].y-m[b].y)*video.videoHeight/video.videoWidth)

async function look(mine) {
  const shots = []
  let side = 0, still = 0, last = null, since = performance.now(), base = null, told = '', clock = -1
  $('skip').onclick = ()=>{ side++; still = 0; next() }
  const paths = [...$('ticks').children]
  const next = () => {
    since = performance.now()
    paths.forEach((p,i)=>p.setAttribute('class',shots.some(s=>s.side === i) ? 'got' : i === side ? 'now' : ''))
    $('skip').hidden = true
    told = ''
    if (side < sides.length) speak(sides[side].ask)
  }
  next()
  while (mine === run && side < sides.length) {
    await new Promise(r=>requestAnimationFrame(r))
    if (!video.videoWidth || video.currentTime === clock) { await wait(8); continue }
    clock = video.currentTime
    let marks
    try { marks = finder.detectForVideo(video,performance.now()).faceLandmarks[0] } catch (error) { console.warn(error); return fail('The face finder stopped. Try again.') }
    let hint = ''
    if (!marks) { last = null; still = 0; if (performance.now()-since > 2500) hint = 'I can’t see your face. Hold the phone at eye level' }
    else {
      const tall = gap(marks,10,152), solid = new Float64Array(3*COUNT)
      for (let i = 0; i < COUNT; i++) solid.set([marks[i].x,-marks[i].y*video.videoHeight/video.videoWidth,-marks[i].z],3*i)
      const way = turned(solid), ok = sides[side].at(way,base ?? way)
      let move = 0
      if (last) for (let i = 0; i < COUNT; i += 9) move = Math.max(move,Math.hypot(marks[i].x-last[i].x,marks[i].y-last[i].y))
      const calm = last && move < .035*tall
      last = marks
      const size = tall*video.videoWidth/Math.min(video.videoWidth,video.videoHeight)
      document.documentElement.dataset.way = way.left.toFixed(0)+','+way.up.toFixed(0)
      const eyes = gap(marks,159,145)/gap(marks,33,133) > .13, mouth = gap(marks,13,14) < .05*tall
      if (size < .3) hint = 'Come a little closer'
      else if (Math.max(...[10,152,234,454].map(i=>Math.max(Math.abs(marks[i].x-.5),Math.abs(marks[i].y-.5)))) > .5) hint = 'Move back so your whole face fits'
      else if (!side && ok && !eyes) hint = 'Keep your eyes open'
      else if (!side && ok && !mouth) hint = 'Close your mouth'
      else if (Math.abs(way.left) > 50) hint = 'A little less, turn back slowly'
      if (ok && calm && !hint) still++; else still = Math.max(0,still-1)
      if (still >= 6) {
        shots.push({side,...snap(marks)})
        if (!side) { base = way; shots[0].whole = whole(marks) }
        navigator.vibrate?.(60)
        side++; still = 0; last = null
        next()
        await wait(250)
        continue
      }
    }
    const text = hint || (side < sides.length ? sides[side].ask : '')
    if (text !== told && performance.now()-since > 1200) { told = text; if ($('ask').textContent !== text) speak(text) }
    // Left and right matter; anyone who cannot look up or down may go on.
    if (side && performance.now()-since > 9000) $('skip').hidden = false
  }
  if (mine !== run) return
  $('ask').textContent = 'Building your face…'
  stop()
  await wait(60)
  try {
    const form = shape(shots.map(s=>s.solid)), skin = paint(shots.map(s=>s.photo),form,1024), hair = shots[0].whole ? await hairOf(shots[0].whole).catch(error=>{ console.warn('Hair',error); return null }) : null
    const sheet = document.createElement('canvas')
    sheet.width = sheet.height = skin.size
    sheet.getContext('2d').putImageData(new ImageData(skin.data,skin.size,skin.size),0,0)
    const front = shots[0].canvas, card = document.createElement('canvas'), side_ = Math.min(front.width,front.height)
    card.width = card.height = 192
    card.getContext('2d').drawImage(front,(front.width-side_)/2,(front.height-side_)*.4,side_,side_,0,0,192,192)
    made = pack({points:form.points,skin:skin.skin,texture:sheet.toDataURL('image/jpeg',.92),face:card.toDataURL('image/jpeg',.88),hair})
    page('check')
    show(form.points,sheet,mine)
  } catch (error) { console.warn(error); fail('Your face could not be built from those photos. Try again in better light.') }
}

// The finished face, turning slowly.
function show(points,sheet,mine) {
  const g = $('made').getContext('2d'), w = 520, h = 640, still = matchMedia('(prefers-reduced-motion:reduce)').matches
  const uv = places.map(v=>v*sheet.width)
  const draw = now => {
    if (mine !== run || $('check').hidden) return
    const a = still ? .35 : .75*Math.sin(now/1400), c = Math.cos(a), s = Math.sin(a), p = []
    for (let i = 0; i < COUNT; i++) { const [x,y,z] = [points[3*i],points[3*i+1],points[3*i+2]+45]; p.push([w/2+2.7*(x*c+z*s),h*.4-2.7*y,-x*s+z*c]) }
    const list = []
    for (let t = 0; t < triangles.length; t += 3) {
      const q = [triangles[t],triangles[t+1],triangles[t+2]], [A,B,C] = q.map(i=>p[i])
      if ((B[0]-A[0])*(C[1]-A[1])-(C[0]-A[0])*(B[1]-A[1]) < 0) list.push([A[2]+B[2]+C[2],q])
    }
    g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,w,h)
    for (const [,q] of list.sort((a,b)=>a[0]-b[0])) {
      const [A,B,C] = q.map(i=>p[i]), [u0,v0,u1,v1,u2,v2] = q.flatMap(i=>[uv[2*i],uv[2*i+1]])
      const d = (u1-u0)*(v2-v0)-(u2-u0)*(v1-v0), m = k => [((B[k]-A[k])*(v2-v0)-(C[k]-A[k])*(v1-v0))/d,((C[k]-A[k])*(u1-u0)-(B[k]-A[k])*(u2-u0))/d]
      const [ax,bx] = m(0), [ay,by] = m(1), mx = (A[0]+B[0]+C[0])/3, my = (A[1]+B[1]+C[1])/3
      g.save(); g.beginPath()
      for (const P of [A,B,C]) { const l = Math.hypot(P[0]-mx,P[1]-my) || 1; g.lineTo(P[0]+(P[0]-mx)/l*.9,P[1]+(P[1]-my)/l*.9) }
      g.clip(); g.transform(ax,ay,bx,by,A[0]-ax*u0-bx*v0,A[1]-ay*u0-by*v0); g.drawImage(sheet,0,0); g.restore()
    }
    if (!still) requestAnimationFrame(draw)
  }
  requestAnimationFrame(draw)
}

// To the page around this one, or to the game that showed the code.
async function send() {
  const b = $('send')
  b.disabled = true; b.textContent = 'Sending…'
  try {
    if (here) { for (const to of new Set([location.origin,'https://skyverse.phone'])) parent.postMessage(made,to) }
    else if (code) await across()
    else throw new Error('Open Skins in your game, press Scan my face, and scan the code it shows.')
    run++; page('done')
    try { speechSynthesis.cancel() } catch { /* No voice. */ }
  } catch (error) { fail(error.message || 'Your game did not answer. Keep it open on the code, and try again.',true) }
  b.disabled = false; b.textContent = 'Put me in the game'
}
async function across() {
  if (!window.Peer) await new Promise((ok,no)=>document.head.append(Object.assign(document.createElement('script'),{src:'vendor/peerjs.min.js',onload:ok,onerror:no})))
  const sealed = await seal(code.key,made)
  const peer = new window.Peer('skyverse-'+[...crypto.getRandomValues(new Uint8Array(10))].map(v=>v.toString(16).padStart(2,'0')).join(''))
  try {
    await new Promise((ok,no)=>{
      const late = setTimeout(()=>no(new Error('Your game did not answer. Keep it open on the code, with both devices online, and try again.')),25000)
      const over = (f,v) => { clearTimeout(late); f(v) }
      peer.on('error',e=>over(no,new Error(e.type === 'peer-unavailable' ? 'That code is not open any more. Press Scan my face in the game again, and scan the new code.' : 'Your phone and your game could not reach each other. Put both on the same Wi-Fi, or save your face as a file.')))
      peer.on('open',()=>{
        const line = peer.connect(code.id,{reliable:true})
        line.on('open',()=>line.send(sealed))
        line.on('data',v=>v === 'got' ? over(ok) : over(no,new Error('The game could not read that scan. Try again.')))
      })
    })
  } finally { setTimeout(()=>peer.destroy(),400) }
}
$('save').onclick = ()=>{
  const link = Object.assign(document.createElement('a'),{href:URL.createObjectURL(new Blob([JSON.stringify(made)],{type:'application/json'})),download:'my-face.json'})
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),20000)
}
$('go').onclick = begin
$('again').onclick = begin
$('retry').onclick = ()=>made && !$('save').hidden ? (page('check'),send()) : begin()
$('send').onclick = send
addEventListener('pagehide',stop)
if (!here && !code) { $('go').hidden = true; document.querySelector('#start p').textContent = 'Open Skins in your game and press Scan my face. Then point this phone’s camera at the code.' }
