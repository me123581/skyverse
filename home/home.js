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
    s.style.setProperty('--o',o); s.style.visibility = o < .01 ? 'hidden' : ''
  }
  requestAnimationFrame(frame)
}
frame()

// Downloads: the files of the newest release on GitHub.
const from = 'https://github.com/me123581/skyverse/releases/latest/download/'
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
let files = null
function show(id) {
  const k = kinds[id], missing = k.file && files && !files.includes(k.file)
  for (const t of tabs) { const on = t.dataset.d === id; t.setAttribute('aria-selected',on); t.tabIndex = on ? 0 : -1 }
  $('#p').setAttribute('aria-labelledby','t-'+id)
  $('.hint').textContent = k.hint
  $('#file').textContent = missing ? 'Play online for now' : k.text
  $('#file').href = missing ? '../?play' : k.link ?? from+k.file
  $('#note').textContent = missing ? 'This download has not been added yet. Please look again soon.' : k.note
  $('#steps').replaceChildren(...k.steps.map(s=>Object.assign(document.createElement('li'),{textContent:s})))
}
for (const t of tabs) {
  t.onclick = ()=>show(t.dataset.d)
  t.onkeydown = e=>{ const d = {ArrowRight:1,ArrowLeft:-1}[e.key]; if (!d) return; const n = tabs[(tabs.indexOf(t)+d+tabs.length)%tabs.length]; n.focus(); n.click() }
}
const ua = navigator.userAgent
const mine = /Android/.test(ua) ? 'android' : /iPhone|iPad/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1) ? 'ios' : /Windows/.test(ua) ? 'windows' : 'silicon'
show(mine)
// Which files the release has; if GitHub will not say, the links are trusted.
fetch('https://api.github.com/repos/me123581/skyverse/releases/latest').then(r=>r.status === 404 ? {assets:[]} : r.ok ? r.json() : null)
  .then(r=>{ if (r) { files = r.assets.map(a=>a.name); show(tabs.find(t=>t.getAttribute('aria-selected') === 'true').dataset.d) } }).catch(()=>{})
