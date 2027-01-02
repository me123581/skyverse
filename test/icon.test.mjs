import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {poses,facing,strike,backdrop,closer,zoomed} from '../src/designer/icon.js'

function body(turn=0){
  const root=new T.Group(),at=new Map(),b=(name,parent,x,y,z=0)=>{const o=new T.Bone();o.position.set(x,y,z);(parent?at.get(parent):root).add(o);at.set(name,o)}
  root.rotation.y=turn
  b('pelvis',null,0,1);b('head','pelvis',0,.6)
  for(const [s,k] of [['_l',1],['_r',-1]]){
    b('upperarm'+s,'pelvis',.2*k,.5);b('lowerarm'+s,'upperarm'+s,.3*k,0);b('hand'+s,'lowerarm'+s,.3*k,0)
    b('thigh'+s,'pelvis',.1*k,0);b('calf'+s,'thigh'+s,0,-.45);b('foot'+s,'calf'+s,0,-.45)
  }
  root.updateMatrixWorld(true)
  return {root,at}
}
const way=(at,a,b)=>new T.Vector3().setFromMatrixPosition(at.get(b).matrixWorld).sub(new T.Vector3().setFromMatrixPosition(at.get(a).matrixWorld)).normalize()
test('every pose points the limbs where it says, whichever way the model faces',()=>{
  for(const turn of [0,2])for(const [id,[,pose]] of Object.entries(poses)){
    const {root,at}=body(turn),f=facing(at)
    strike(root,at,f,id)
    for(const [s,k] of [['_l',1],['_r',-1]])for(const [limb,tip] of [['upperarm','lowerarm'],['lowerarm','hand']]){
      const want=new T.Vector3(...((s==='_r'&&pose.r?.[limb])||pose[limb])).normalize(),d=way(at,limb+s,tip+s)
      assert(Math.abs(d.dot(f.left)*k-want.x)<1e-4&&Math.abs(d.dot(f.up)-want.y)<1e-4&&Math.abs(d.dot(f.front)-want.z)<1e-4,id+' '+limb+s)
    }
  }
})
test('a red character stands before blue-green',()=>{
  const c=new T.Color(backdrop(new Uint8ClampedArray(Array.from({length:64},(_,i)=>[220,30,30,255][i%4])))),h={}
  c.getHSL(h);assert(Math.abs(h.h-.5)<.05)
})

test('zooming in comes nearer and keeps the head in the picture; out shows more',()=>{
  const centre=new T.Vector3(0,1,0),head=new T.Vector3(0,1.7,0),at=z=>closer(centre,.9,head,z)
  assert(at(1).centre.equals(centre)&&at(1).half===.9)
  for(const z of [1,1.5,2,3,9]){const {centre:c,half}=at(z);assert(head.y-c.y<half,'head in at '+z)}
  assert(at(.5).half===1.8&&at(.5).centre.equals(centre))
  assert(zoomed(99)===3&&zoomed(0)===.5&&zoomed(undefined)===1&&zoomed(NaN)===1)
})
