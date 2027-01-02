// Playing together: the race's rules, joining by link, and the second player's controls.
import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {course,fair,contest,bearing,GATES,COUNT} from '../src/duo/race.js'
import {fresh,address,asked,host,join,MOST} from '../src/duo/link.js'
import {real,between} from '../src/duo/puppet.js'

// Browsers introduced to each other without a network.
function town(){
  const ids=new Map()
  return class extends EventEmitter{
    constructor(id){super();this.id=id;if(id)ids.set(id,this);setTimeout(()=>this.emit('open',id))}
    connect(id){
      const a=new EventEmitter(),b=new EventEmitter()
      for(const [x,y] of [[a,b],[b,a]])Object.assign(x,{open:true,send:m=>setTimeout(()=>y.emit('data',structuredClone(m))),close(){if(!x.open)return;x.open=y.open=false;setTimeout(()=>{x.emit('close');y.emit('close')})}})
      this.line=a;setTimeout(()=>{ids.get(id).emit('connection',b);setTimeout(()=>a.emit('open'))})
      return a
    }
    destroy(){this.line?.close()}
  }
}
const soon=()=>new Promise(r=>setTimeout(r,30))

test('a race has its gates, and the first through them all wins',()=>{
  const gates=course({x:0,z:0},()=>true)
  assert.equal(gates.length,GATES);assert.ok(fair(gates));assert.ok(!fair([{x:1}]))
  const c=contest(gates,['a','b'])
  assert.equal(c.at(0,gates[0].x,gates[0].z),false,'nobody starts before the word go')
  c.step(COUNT+1)
  for(const g of gates)assert.ok(c.at(1,g.x,g.z))
  assert.equal(c.order[0].name,'b');assert.equal(c.state,'run')
  for(const g of gates)c.at(0,g.x,g.z)
  assert.equal(c.state,'done')
})
test('an arrow points to the next gate',()=>{
  assert.ok(Math.abs(bearing({x:0,z:0},{x:0,z:-5},0))<1e-6)
  assert.ok(Math.abs(bearing({x:0,z:0},{x:5,z:0},0)-.25)<1e-6)
})
test('a link carries its city and key, and nothing else is taken for one',()=>{
  const c=fresh(),q=asked(new URL(address(c,'sunset')).hash)
  assert.deepEqual(q,{city:'sunset',id:c.id,key:c.key})
  assert.equal(asked('#race=x.bad.key'),null)
})
test('friends join by the link, are heard by all, and a wrong key is turned away',async()=>{
  const Peer=town(),code=fresh(),came=[],heard=[],left=[]
  const h=await host(code,{on:(i,m)=>heard.push([i,m.k]),came:i=>came.push(i),left:i=>left.push(i)},Peer)
  const got=[],a=await join(code,{hero:'x',on:(i,m)=>got.push([i,m.k])},Peer),b=await join(code,{hero:'y',on(){}},Peer)
  assert.deepEqual(came,[1,2])
  b.tell({k:'r'});await soon()
  assert.deepEqual(heard,[[2,'r']]);assert.deepEqual(got,[[2,'r']])
  await assert.rejects(join({...code,key:'wrong'},{hero:'z',on(){}},Peer))
  while(h.size<MOST)await join(code,{hero:'w',on(){}},Peer)
  await assert.rejects(join(code,{hero:'v',on(){}},Peer),/full/)
  b.close();await soon();assert.ok(left.includes(2))
})
test('what comes from another screen is checked, and smoothed between',()=>{
  const row=t=>[t,t*10,5,0,1,0,0,0,0,0,0,0,0,0,3,0,0,0,0,0]
  assert.ok(real(row(1)));assert.ok(!real([1,2]));assert.ok(!real(row(NaN)))
  assert.ok(Math.abs(between([row(0),row(1)],.5)[1]-5)<1e-9)
})
