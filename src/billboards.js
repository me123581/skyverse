// Billboards on the roofs: the maker's own, and posters for what the city has
// on. One here and there, set up as the city around the player arrives.
import * as T from 'three'
import { Batch } from './world/batch.js'
import { world as solids } from './game/courses/place.js'
import { at as poster } from './lineup.js'

export const CELL = 130, W = 15, H = 7.5, FOOT = 1.7, STREET = -19.2
// Which picture a square of the city gets: one in three is the maker's.
export const COUNT = 6
export const pick = (i,j) => { const n = Math.abs(i*7+j*13); return n%3 ? 1+(n>>1)%(COUNT-1) : 0 }
// Places to try in square i, j, the same each time the game is played.
export function tries(i,j,count = 90) {
  let n = (i*73856093 ^ j*19349663) >>> 0
  const next = () => { n = (Math.imul(n,1664525)+1013904223) >>> 0; return n/4294967296 }
  return Array.from({length:count},()=>({x:(i+.08+.84*next())*CELL,z:(j+.08+.84*next())*CELL,way:Math.floor(next()*4)}))
}
const face = "'Barlow Condensed','Arial Narrow',sans-serif"
function paint(c,image) {
  const X = 1024, Y = 512
  const word = (text,x,y,size,color,most = 900,align = 'left') => {
    c.textAlign = align; c.textBaseline = 'alphabetic'
    do c.font = 'italic 800 '+size+'px '+face; while (c.measureText(text).width > most && --size > 20)
    c.fillStyle = color; c.fillText(text,x,y)
  }
  const sheet = (i,ground,draw) => { c.save(); c.translate(0,i*Y); c.beginPath(); c.rect(0,0,X,Y); c.clip(); c.fillStyle = ground; c.fillRect(0,0,X,Y); draw(); c.restore() }
  const towers = (color,low,seed) => { c.fillStyle = color; for (let x = 0, k = seed; x < X; k++) { const w = 46+(k*37)%52, h = low+(k*61)%130; c.fillRect(x,Y-h,w+1,h); x += w } }
  const hero = (key,x,y,w) => { const m = image(key); if (m) { const h = w*m.height/m.width; c.filter = 'brightness(1.9) saturate(1.1)'; c.drawImage(m,x,y,w,h); c.filter = 'none' } }
  sheet(0,'#f2683b',()=>{
    c.fillStyle = '#ffbd3b'; c.beginPath(); c.arc(790,250,212,0,7); c.fill()
    towers('#c9432f',20,3)
    hero('relaymasked',590,18,400)
    word('MADE BY',56,150,92,'#201b34'); word('KHALIL',46,340,236,'#fff3dc',560); word('You are playing Skyverse',54,400,54,'#201b34',540)
  })
  sheet(1,'#14203f',()=>{
    c.fillStyle = '#f2683b'; c.beginPath(); c.moveTo(600,0); c.lineTo(X,0); c.lineTo(X,Y); c.lineTo(430,Y); c.fill()
    hero('staticmasked',590,10,400)
    word('NOW AT THE CINEMA',54,104,52,'#ffbd3b'); word('UNDER',46,262,172,'#fff3dc',500); word('GLASS',46,400,172,'#fff3dc',440); word('A film by Khalil',54,472,62,'#9fd6d2')
  })
  sheet(2,'#ffd27a',()=>{
    for (let k = 0; k < 22; k++) { c.fillStyle = k%2 ? '#ffc55a' : '#ffd27a'; c.beginPath(); c.moveTo(770,270); c.arc(770,270,900,k*Math.PI/11,(k+1)*Math.PI/11); c.fill() }
    const layer = (y,h,w,color,r = 20) => { c.fillStyle = color; c.beginPath(); c.roundRect(770-w/2,y,w,h,r); c.fill() }
    layer(330,62,330,'#c9793a',26); layer(300,38,360,'#6a2f26'); layer(282,24,372,'#f7c43c',6); layer(262,26,366,'#d8432f',12); layer(240,30,382,'#62a53f',14)
    c.fillStyle = '#dd8f45'; c.beginPath(); c.ellipse(770,244,176,118,0,Math.PI,0); c.fill()
    c.fillStyle = '#ffe9bd'; for (const [x,y] of [[690,190],[740,160],[800,168],[850,200],[770,196]]) { c.beginPath(); c.ellipse(x,y,9,5,.5,0,7); c.fill() }
    word('BUN',48,220,210,'#a3261f',460); word('VOYAGE',48,372,170,'#a3261f',490); word('Burgers worth swinging home for',54,446,44,'#4a1d1a',500)
  })
  sheet(4,'#6b3fa0',()=>{
    c.fillStyle = '#ffbd3b'; c.beginPath(); c.moveTo(560,0); c.lineTo(X,0); c.lineTo(X,Y); c.lineTo(720,Y); c.fill()
    hero('vesper',600,14,390)
    word('THREAD',46,190,170,'#fff3dc',520); word('COUNT',46,344,170,'#fff3dc',520); word('New look. Same rooftops.',54,426,48,'#ffd9f0',520)
  })
  sheet(5,'#201b34',()=>{
    towers('#3a2d63',150,5); towers('#f2683b',40,2)
    word('KHALIL',X/2,262,270,'#ffbd3b',930,'center'); word('made this city. Go enjoy it.',X/2,352,74,'#fff3dc',900,'center')
  })
  sheet(3,'#1b7f86',()=>{
    c.fillStyle = '#0f5a5e'; c.beginPath(); c.arc(790,300,230,0,7); c.fill()
    towers('#0c4447',60,7)
    hero('vespermasked',590,14,400)
    word('SKYVERSE',46,232,190,'#fff3dc',600); word('A game by Khalil',54,312,72,'#ffbd3b',500); word('The city is yours. Look up.',56,392,46,'#d9f2ea',520)
  })
}

export function billboards(ctx,motor) {
  if (!ctx.scene) return null
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 512*COUNT
  const map = new T.CanvasTexture(canvas); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4
  const images = {}, draw = () => { paint(canvas.getContext('2d'),k=>images[k]); map.needsUpdate = true }
  draw(); document.fonts?.load("italic 800 40px 'Barlow Condensed'").then(draw)
  for (const k of ['relaymasked','staticmasked','vespermasked','vesper']) { const url = poster(k); if (url) { const m = new Image(); m.onload = () => { images[k] = m; draw() }; m.src = url } }
  const material = new T.MeshBasicMaterial({map,color:0xded8ce}), boards = new Map(), solid = []
  let frames = null, place = null, wait = 0
  function frame(b) {
    const steel = {kind:'iron',color:0x35405f}, edge = {kind:'paint',color:0x201b34}, lamp = {kind:'light',color:0xffe2a0,glow:1.5}
    b.box(0,FOOT+H/2,-.16,W+.5,H+.5,.22,edge)
    for (const x of [-5.6,0,5.6]) { b.box(x,(FOOT+H)/2,-.5,.24,FOOT+H,.24,steel); b.beam([x,.1,-3],[x,FOOT+H*.7,-.5],.16,.16,steel); b.box(x,.06,-1.6,.5,.12,3.4,steel) }
    b.box(0,FOOT-.42,.6,W,.06,1,steel)
    for (const x of [-5.5,-1.8,1.8,5.5]) { b.beam([x,FOOT-.4,.1],[x,FOOT-.1,1.5],.06,.06,steel); b.box(x,FOOT-.02,1.5,.8,.1,.24,lamp) }
  }
  // Level roof under the whole of it, over the street, with open air before it.
  function fits(t) {
    const yaw = t.way*Math.PI/2, c = Math.cos(yaw), s = Math.sin(yaw), at = (u,v) => [t.x+c*u+s*v,t.z-s*u+c*v]
    const under = (u,v,y = 130) => place.under(at(u,v)[0],y,at(u,v)[1])
    const mid = under(0,0)
    if (!mid || mid.water || mid.moving) return null
    const y = mid.y
    if (y < STREET+9 || y > STREET+120) return null
    for (const [u,v] of [[-7.4,0],[7.4,0],[-5.6,-3],[5.6,-3],[0,1.6],[-7.4,1.4],[7.4,1.4]]) { const q = under(u,v); if (!q || q.y-y > .5 || q.y-y < -1.6) return null }
    let open = 0
    for (const v of [9,16,26,36]) { const q = under(0,v); if (q && q.y < y-7) open++; if (q && q.y > y+4) return null }
    return open ? {x:t.x,y,z:t.z,yaw} : null
  }
  function add(i,j,q) {
    frames ??= (() => { const b = new Batch(); frame(b); return b.build(ctx,{name:'Billboard · frame'},true) })()
    const g = boards.size ? frames.clone() : frames, plane = new T.PlaneGeometry(W,H), uv = plane.attributes.uv, n = pick(i,j)
    for (let k = 0; k < uv.count; k++) uv.setY(k,1-(n+1-uv.getY(k))/COUNT)
    const m = new T.Mesh(plane,material); m.name = 'Billboard'
    const c = Math.cos(q.yaw), s = Math.sin(q.yaw)
    g.position.set(q.x,q.y,q.z); g.rotation.y = q.yaw
    m.position.set(q.x,q.y+FOOT+H/2,q.z); m.rotation.y = q.yaw
    ctx.scene.add(g,m)
    boards.set(i+','+j,{g,m,...q,n}); solid.push({id:990000+solid.length,x:q.x-s*.2,y:q.y+(FOOT+H)/2,z:q.z-c*.2,w:W+.5,h:FOOT+H+.4,d:.5,yaw:q.yaw,vx:0,vz:0,tag:'sign',camera:true,player:true,roof:true,grip:false,r:0})
  }
  const before = ctx.movers
  ctx.movers = (t,p) => { const list = before ? before(t,p) : [], near = solid.filter(b=>!p || Math.hypot(b.x-p.x,b.z-p.z) < 60); return near.length ? [...list,...near] : list }
  return {
    get list(){ return [...boards.values()].filter(Boolean) },
    step(dt) {
      const me = motor.position
      for (const b of boards.values()) if (b) b.g.visible = b.m.visible = Math.hypot(b.x-me.x,b.z-me.z) < 900
      if ((wait -= dt) > 0) return
      wait = .7
      place ??= solids(ctx,motor)
      // One square at a time, the nearest not looked at yet.
      const I = Math.floor(me.x/CELL), J = Math.floor(me.z/CELL), open = []
      for (let i = I-1; i <= I+1; i++) for (let j = J-1; j <= J+1; j++) if (!boards.has(i+','+j)) { const d = Math.hypot((i+.5)*CELL-me.x,(j+.5)*CELL-me.z); if (d < 300) open.push([d,i,j]) }
      open.sort((a,b)=>a[0]-b[0])
      if (!open.length) return
      const [,i,j] = open[0]
      let q = null
      for (const t of tries(i,j)) if ((q = fits(t))) break
      if (q) add(i,j,q)
      // Nothing there, and the city is in: leave it empty.
      else if (place.under((i+.5)*CELL,130,(j+.5)*CELL)) boards.set(i+','+j,null)
    }
  }
}
