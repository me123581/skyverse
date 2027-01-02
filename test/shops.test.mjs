import test from 'node:test'
import assert from 'node:assert/strict'
import { foods, slice, SLICES, kinds, sites, brawl, strike } from '../src/shops/menu.js'

test('every food is there to be eaten, slice by slice',()=>{
  for (const f of Object.values(foods)) for (let i = 0; i < SLICES; i++) { const s = slice(f,i); assert.ok(s.length,f.name+' '+i); for (const b of s) assert.ok(b.w > 0 && b.h > 0 && b.d > 0,f.name) }
})
test('every shop sells what exists',()=>{ for (const k of Object.values(kinds)) for (const s of k.sells ?? []) assert.ok(foods[s],s) })
test('shops keep apart and come in every kind',()=>{
  const p = []; for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) p.push({x:i*70,z:j*70,dx:1,dz:0})
  const s = sites(p)
  for (const a of s) for (const b of s) assert.ok(a === b || Math.hypot(a.x-b.x,a.z-b.z) >= 260)
  assert.equal(new Set(s.map(a=>a.kind)).size,Object.keys(kinds).length)
})
test('a robbery can be won, and the robbers fight back',()=>{
  const walk = (r,x,z) => { r.x += x; r.z += z }, me = {x:0,z:0}, crew = [{x:2,z:0,hp:2},{x:-2,z:1,hp:2}]
  let hits = 0, n = 0
  for (let t = 0; t < 40 && crew.some(r=>!r.down); t += .05) { hits += brawl(crew,me,.05,walk).length; if (++n%16 === 0) strike(crew,me,walk) }
  assert.ok(crew.every(r=>r.down)); assert.ok(hits > 0)
  assert.equal(strike(crew,me,walk),null)
})

test('the cinema plays round and round, and past a film that will not play',async()=>{
  const {films,programme,credit}=await import('../src/shops/films.js')
  for(const f of films){assert.match(f.src,/^https:\/\/upload\.wikimedia\.org\//);assert.match(credit(f),/CC BY 3\.0/)}
  const a={name:'a'},b={name:'b'},list=[{name:'t'},a,b],show=programme(list)
  assert.equal(show.next(),a);assert.equal(show.next(),b);assert.equal(show.next(),list[0])
  show.next();show.failed();assert.equal(show.now,b);show.failed();assert.equal(show.now,list[0])
})

test('ten cartoons and more, each once, and on to the next for ever',async()=>{
  const {cartoons,address}=await import('../src/shops/cartoons.js')
  assert.ok(cartoons.length>=10)
  assert.equal(new Set(cartoons.map(c=>c.id)).size,cartoons.length)
  for(const c of cartoons){
    assert.match(c.id,/^[\w-]{11}$/);assert.ok(c.by&&c.minutes>0)
    const u=new URL(address(c.id)),next=u.searchParams.get('playlist').split(',')
    assert.equal(u.pathname,'/embed/'+c.id);assert.equal(u.searchParams.get('loop'),'1');assert.equal(next.length,cartoons.length);assert.equal(next.at(-1),c.id)
  }
})

test('a cinema with nothing to play stops trying',async()=>{
  const {programme}=await import('../src/shops/films.js'),show=programme([{},{},{}])
  let n=0
  while(show.failed()&&n<50)n++
  assert.ok(n<=6)
})
