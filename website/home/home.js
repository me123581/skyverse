// The flight is a row of pictures of the game's own city, stepped by the
// scroll; the nearest one that has arrived is drawn.
const COUNT = 40, still = matchMedia('(prefers-reduced-motion:reduce)').matches
const flight = document.querySelector('.flight'), canvas = document.querySelector('#film'), draw = canvas.getContext('2d')
const rope = document.querySelector('.rope path'), says = [...document.querySelectorAll('.say')], film = []
const clamp = v => Math.max(0,Math.min(1,v)), ease = t => t*t*(3-2*t)
let at = 0, seen = -1, lean = [0,0], want = [0,0]
const load = i => new Promise(done=>{ const m = new Image(); m.onload = ()=>{ film[i] = m; seen = -1; done() }; m.onerror = done; m.src = 'film/'+String(i).padStart(2,'0')+'.webp' })
// The first, then every eighth, then the gaps.
;(async()=>{ await load(0); const rest = [...Array(COUNT).keys()].slice(1).sort((a,b)=>(a%8?a%4?2:1:0)-(b%8?b%4?2:1:0) || a-b)
  await Promise.all([0,1,2,3].map(async()=>{ while (rest.length) await load(rest.shift()) })) })()
function near(i) { for (let d = 0; d < COUNT; d++) for (const k of [i-d,i+d]) if (film[k]) return k; return -1 }
function size() { const k = Math.min(2,devicePixelRatio||1); canvas.width = canvas.clientWidth*k; canvas.height = canvas.clientHeight*k; seen = -1 }
addEventListener('resize',size); size()
if (!still) addEventListener('pointermove',e=>{ want = [(e.clientX/innerWidth-.5)*2,(e.clientY/innerHeight-.5)*2] })
const line = document.querySelector('.rope'), words = document.querySelector('.words')
const cards = [...document.querySelectorAll('.heroes li')].map(box=>{
  const el = box.querySelector('.card'), c = {box,el,img:el.querySelector('img'),text:el.querySelector('div'),now:[0,0],to:[0,0],near:0}
  if (!still && matchMedia('(pointer:fine)').matches) {
    box.onpointermove = e=>{ const b = box.getBoundingClientRect(); c.near = 1; c.to = [((e.clientX-b.left)/b.width-.5)*2,((e.clientY-b.top)/b.height-.5)*2] }
    box.onpointerleave = ()=>{ c.near = 0; c.to = [0,0] }
  }
  return c
})
function frame() {
  const goal = clamp(-flight.getBoundingClientRect().top/Math.max(1,flight.offsetHeight-innerHeight))
  at += (goal-at)*(still ? 1 : .12)
  const i = near(Math.round(at*(COUNT-1)))
  if (i >= 0 && i !== seen) {
    seen = i
    const m = film[i], s = Math.max(canvas.width/m.width,canvas.height/m.height)
    draw.drawImage(m,(canvas.width-m.width*s)/2,(canvas.height-m.height*s)/2,m.width*s,m.height*s)
  }
  lean = lean.map((v,k)=>v+(want[k]-v)*.06)
  // Three layers at their own depths: the city far off, the rope, the words near.
  const [x,y] = lean, far = still ? 0 : 1
  canvas.style.transform = `translate3d(${x*-16}px,${y*-10}px,-60px) rotateY(${x*2.6}deg) rotateX(${y*-2}deg) scale(${1.1+.05*Math.sin(at*Math.PI)*far})`
  line.style.transform = `translate3d(${x*14}px,${y*9}px,40px) rotateY(${x*4}deg)`
  words.style.transform = `translate3d(${14+x*14}px,${y*12}px,0) rotateY(${x*6}deg) rotateX(${y*-3}deg)`
  for (const c of cards) {
    const b = c.box.getBoundingClientRect(); if (b.bottom < 0 || b.top > innerHeight) continue
    // Cards swing up to face the reader as they come in, then follow the pointer.
    const rise = still ? 0 : 1-ease(clamp((innerHeight-b.top)/(innerHeight*.75)))
    c.now = c.now.map((v,k)=>v+(c.to[k]-v)*.12)
    c.el.style.transform = `translateY(${rise*90}px) rotateX(${rise*38-c.now[1]*11}deg) rotateY(${c.now[0]*15}deg) translateZ(${c.near*36}px)`
    c.img.style.transform = `scale(1.1) translate(${c.now[0]*-12}px,${c.now[1]*-9}px)`
    c.text.style.transform = `translate(${c.now[0]*18}px,${c.now[1]*10}px)`
  }
  rope.style.setProperty('--rope',1-ease(clamp(at/.5+.12)))
  for (const s of says) {
    const from = +(s.dataset.in ?? -1), to = +(s.dataset.out ?? .24), o = ease(Math.min(clamp((at-from)/.08),clamp((to-at)/.08)))
    s.style.setProperty('--o',o); s.style.visibility = o < .01 ? 'hidden' : 'visible'
  }
  requestAnimationFrame(frame)
}
frame()

// Downloads: the installers on the `downloads` branch (scripts/publish-downloads.sh).
// The large ones lie there in parts, which are joined and checked here.
const from = 'https://raw.githubusercontent.com/me123581/skyverse/downloads/'
const macs = ['Open the downloaded file. A window opens with Skyverse on the left.','Drag Skyverse along the rope and drop it on Applications.','Open Applications and double-click Skyverse.',
  'The first time, your Mac may say it cannot check the app, because it is not registered with Apple. Press Done, open System Settings, then Privacy & Security, scroll down and press Open Anyway.']
const kinds = {
  silicon:{file:'Skyverse-Mac-Apple-Silicon.dmg',text:'Download for Apple Silicon',hint:'For Macs with an M1 chip or newer.',note:'Not sure? Open the Apple menu, then About This Mac. “Chip: Apple M…” is this one.',steps:macs},
  intel:{file:'Skyverse-Mac-Intel.dmg',text:'Download for Intel Macs',hint:'For Macs with an Intel processor.',note:'Not sure? Open the Apple menu, then About This Mac. “Processor: Intel” is this one.',steps:macs},
  windows:{file:'Skyverse-Setup.exe',text:'Download for Windows',hint:'For Windows 10 and 11.',note:'Installs for you alone, so it needs no administrator password.',steps:['Open Skyverse-Setup from your Downloads.',
    'Windows may show a blue warning, because the game is not registered with Microsoft. Press More info, then Run anyway.','Press Install, then Finish. Skyverse starts.','Next time, open it from the desktop or the Start menu.']},
  android:{file:'Skyverse-Android.apk',text:'Download for Android',hint:'For phones and tablets with Android 7 or newer.',note:'',steps:['Open the downloaded file.','If your phone asks, allow installs from your browser, then go back.','Press Install, then Open.']},
  ios:{link:'../?play',text:'Open the game',hint:'On iPhone and iPad it goes on your Home Screen straight from Safari.',note:'It needs the internet to start.',steps:['Open this page in Safari and press Open the game.','Press the Share button.','Choose Add to Home Screen, then Add.','Open Skyverse from your Home Screen. It fills the whole screen.']}
}
const tabs = [...document.querySelectorAll('[data-d]')], $ = q => document.querySelector(q)
let list = null, busy = ''
const mb = n => Math.round(n/1e6)+' MB'
function show(id) {
  const k = kinds[id], f = k.file && list?.files[k.file], b = $('#file')
  for (const t of tabs) { const on = t.dataset.d === id; t.setAttribute('aria-selected',on); t.tabIndex = on ? 0 : -1 }
  $('#p').setAttribute('aria-labelledby','t-'+id)
  $('.hint').textContent = k.hint
  b.dataset.id = id
  b.href = k.link ?? (f?.parts.length === 1 ? from+f.parts[0] : '#get')
  b.textContent = busy === id ? 'Downloading…' : k.text+(f ? ' ('+mb(f.size)+')' : '')
  $('#note').textContent = k.note
  $('#steps').replaceChildren(...k.steps.map(s=>Object.assign(document.createElement('li'),{textContent:s})))
}
const listed = async() => list ??= await fetch(from+'list.json',{cache:'no-cache'}).then(r=>{ if (!r.ok) throw 0; return r.json() })
async function piece(path,heard) {
  const r = await fetch(from+path)
  if (!r.ok) throw 0
  const reader = r.body.getReader(), bits = []
  for (;;) { const {done,value} = await reader.read(); if (done) return bits; bits.push(value); heard(value.length) }
}
$('#file').onclick = async e => {
  const id = e.currentTarget.dataset.id, k = kinds[id], b = $('#file')
  if (!k.file || list?.files[k.file]?.parts.length === 1) return
  e.preventDefault()
  if (busy) return
  busy = id
  const say = text => { if (b.dataset.id === id) b.textContent = text }, note = text => { if (b.dataset.id === id) $('#note').textContent = text }
  try {
    say('Starting…')
    const f = (await listed()).files[k.file], bits = []
    if (f.parts.length === 1) { location.href = from+f.parts[0]; return }
    note('Keep this page open until the file is saved.')
    let got = 0
    for (const path of f.parts) for (let n = 0;; n++) {
      const was = got
      try { bits.push(...await piece(path,more=>{ got += more; say('Downloading… '+Math.min(99,Math.floor(got/f.size*100))+'%') })); break }
      catch (error) { got = was; if (n === 2) throw error; await new Promise(r=>setTimeout(r,2000*(n+1))) }
    }
    const whole = new Blob(bits,{type:'application/octet-stream'})
    const sum = [...new Uint8Array(await crypto.subtle.digest('SHA-256',await whole.arrayBuffer()))].map(v=>v.toString(16).padStart(2,'0')).join('')
    if (sum !== f.sha256) throw 0
    const link = Object.assign(document.createElement('a'),{href:URL.createObjectURL(whole),download:k.file})
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),60000)
    say('Saved. Download again'); note('Look in your Downloads for '+k.file+', then follow the steps.')
  } catch { say('Try again'); note('The download stopped. Check your internet connection and press Try again.') }
  busy = ''
}
for (const t of tabs) {
  t.onclick = ()=>show(t.dataset.d)
  t.onkeydown = e=>{ const d = {ArrowRight:1,ArrowLeft:-1}[e.key]; if (!d) return; const n = tabs[(tabs.indexOf(t)+d+tabs.length)%tabs.length]; n.focus(); n.click() }
}
// Every file, whatever this device is: picks its page above and starts it.
for (const b of document.querySelectorAll('[data-get]')) b.onclick = ()=>{
  if (busy) return
  show(b.dataset.get)
  $('.pick').scrollIntoView({block:'start'})
  $('#file').click()
}
const ua = navigator.userAgent
const mine = /Android/.test(ua) ? 'android' : /iPhone|iPad/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1) ? 'ios' : /Windows/.test(ua) ? 'windows' : 'silicon'
show(mine)
listed().then(()=>{ if (!busy) show($('#file').dataset.id) }).catch(()=>{ /* Asked for again when the button is pressed. */ })
