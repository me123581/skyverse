import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {Vector3} from 'three'
import {moves,settle,strain} from '../src/designer/fit.js'
import {styles,styleNames} from '../src/render/real.js'

const v=(x,y,z)=>new Vector3(x,y,z)
const good=()=>new Map(Object.entries({pelvis:v(0,1,0),spine_01:v(0,1.1,0),spine_02:v(0,1.2,0),spine_03:v(0,1.35,0),
  neck_01:v(0,1.5,0),head:v(0,1.6,0),thigh_l:v(.1,.95,0),thigh_r:v(-.1,.95,0)}))

test('hips left on the floor go back to the top of the legs',()=>{
  const from=good();from.get('pelvis').set(0,0,0)
  settle(from,good())
  assert(Math.abs(from.get('pelvis').y-1)<.03)
})
test('a bunched spine is spaced out again, in order',()=>{
  const from=good();for(const n of ['spine_01','spine_02','spine_03'])from.get(n).set(0,1.01,0)
  settle(from,good())
  const y=['pelvis','spine_01','spine_02','spine_03','neck_01'].map(n=>from.get(n).y)
  for(let i=1;i<y.length;i++)assert(y[i]-y[i-1]>.05,y.join())
})
test('a sound skeleton is left as it is',()=>{
  const from=good();settle(from,good())
  for(const [n,p] of good())assert(from.get(n).distanceTo(p)<1e-6,n)
})
test('strain is nothing for an even change of size, and large for a squashed part',()=>{
  const rest=[],grown=[],bad=[],index=[]
  for(let i=0;i<300;i++){const p=[Math.sin(i*7.1),i*.1,Math.cos(i*3.3)];rest.push(...p);grown.push(...p.map(x=>x*2))
    bad.push(p[0],i<150?p[1]:p[1]*.01,p[2]*(i<150?1:.01));if(i>1)index.push(i-2,i-1,i)}
  assert(strain(rest,grown,index)<1e-6)
  assert(strain(rest,bad,index)>.5)
})
test('two looks, each with a name',()=>assert.deepEqual(styles.map(s=>styleNames[s]),['Comic','Realistic']))
test('no source uses a look-behind, which older Safari cannot read',()=>{
  const walk=d=>readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(d+'/'+e.name):/\.js$/.test(e.name)?[d+'/'+e.name]:[])
  for(const f of walk(new URL('../src',import.meta.url).pathname))assert(!/\(\?<[=!]/.test(readFileSync(f,'utf8')),f)
})

test('a short or long neck keeps close to its own length, and the head stays on it',()=>{
  const limbs=m=>{for(const [s,x] of [['_l',.1],['_r',-.1]]){m.set('calf'+s,v(x,.5,0));m.set('foot'+s,v(x,.08,0))}return m}
  for(const long of [.04,.1,.22]){
    const from=limbs(good()),to=limbs(good());from.get('head').set(0,1.5+long,0)
    const {matrix:neck}=moves(from,to).get('neck_01'),{matrix:head}=moves(from,to).get('head')
    const end=from.get('head').clone().applyMatrix4(neck),seat=from.get('head').clone().applyMatrix4(head)
    assert(end.distanceTo(seat)<1e-6,'a gap at '+long)
    const size=end.distanceTo(from.get('neck_01').clone().applyMatrix4(neck))/long
    assert(size>.7&&size<1.3,long+' became '+size)
  }
})

import {part} from '../src/designer/fit.js'
test('fingers counted from nought, as 3ds Max names them, are understood',()=>{
  for (const [name,want] of [['Bip01 L Finger0','thumb_01_l'],['Bip01 R Finger1','index_01_r'],['Bip01 L Finger21','middle_02_l'],['Bip01 R Finger42','pinky_03_r']])
    assert.equal(part(name),want,name)
})
test('a part shorter than ours is made slimmer with it, not squashed',()=>{
  const v = (x,y,z=0)=>new Vector3(x,y,z)
  const body = waist => new Map(Object.entries({pelvis:v(0,1),spine_02:v(0,1.1),neck_01:v(0,1.1+waist),head:v(0,1.25+waist),
    thigh_l:v(.1,.95),thigh_r:v(-.1,.95),calf_l:v(.1,.5),calf_r:v(-.1,.5),foot_l:v(.1,.08),foot_r:v(-.1,.08)}))
  const made = moves(body(.6),body(.4)).get('spine_02').matrix, at = v(0,1.1).applyMatrix4(made)
  const tall = v(0,1.2).applyMatrix4(made).distanceTo(at), wide = v(.1,1.1).applyMatrix4(made).distanceTo(at)
  assert(tall < .1,'it is still brought to our length')
  assert(wide/tall < 1.35 && wide/tall > 1,'squashed '+(wide/tall).toFixed(2))
})
