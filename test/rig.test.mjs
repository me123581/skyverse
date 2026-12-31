import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {build,check,hang,slim} from '../src/designer/rig.js'
import {match} from '../src/designer/fit.js'

// A toy figure 1.8 m tall made of capsules, its arms at an angle.
function toy(drop=.3,fine=6){
  const s=new T.Group(),m=new T.MeshBasicMaterial()
  const rod=(a,b,r)=>{const A=new T.Vector3(...a),B=new T.Vector3(...b),g=new T.CapsuleGeometry(r,A.distanceTo(B),fine,fine*3,fine*2),o=new T.Mesh(g,m)
    o.position.copy(A).add(B).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),B.clone().sub(A).normalize());s.add(o)}
  rod([0,1.0,0],[0,1.35,0],.13);rod([0,1.4,0],[0,1.55,0],.05);rod([0,1.62,0],[0,1.7,0],.1)
  const c=Math.cos(drop),d=Math.sin(drop)
  for(const k of [1,-1]){rod([.17*k,1.42,0],[(.17+.62*c)*k,1.42-.62*d,0],.045);rod([.1*k,.92,0],[.1*k,.08,0],.07);rod([.1*k,.04,-.03],[.1*k,.04,.18],.04)}
  return s
}
const where=root=>{const bones=new Set();root.traverse(o=>{if(o.isSkinnedMesh)for(const b of o.skeleton.bones)bones.add(b)});return n=>new T.Vector3().setFromMatrixPosition(match(bones).anchors.get(n).matrixWorld)}
test('a model with no skeleton is noticed and given a whole one',()=>{
  for(const drop of [0,.3,.8]){
    const s=toy(drop),before=check(s)
    assert.deepEqual([before.bones,before.good],[0,false])
    const made=build(s),at=where(made)
    assert(check(made).good)
    const elbow=at('lowerarm_l');assert(Math.abs(elbow.x-(.17+.3*Math.cos(drop)))<.09&&Math.abs(elbow.y-(1.42-.3*Math.sin(drop)))<.09,drop+' elbow '+elbow.toArray())
    const knee=at('calf_r');assert(Math.abs(knee.x+.1)<.03&&Math.abs(knee.y-.5)<.1,'knee '+knee.toArray())
    assert(at('ball_l').z>at('foot_l').z)
    made.traverse(o=>{if(o.isSkinnedMesh){const w=o.geometry.attributes.skinWeight;for(let i=0;i<w.count;i++)assert(Math.abs(w.getX(i)+w.getY(i)+w.getZ(i)+w.getW(i)-1)<1e-5)}})
  }
})
test('its size, a lying pose and its back turned do not matter',()=>{
  const s=toy();s.rotation.set(Math.PI/2,0,0);s.scale.setScalar(40)
  const w=new T.Group();w.add(s)
  const at=where(build(w));assert(at('head').y>at('pelvis').y&&at('ball_l').z>at('foot_l').z&&at('hand_l').x>0)
})
test('what is not a standing person is refused in plain words',()=>{
  const flat=new T.Group();flat.add(new T.Mesh(new T.BoxGeometry(9,1,1),new T.MeshBasicMaterial()))
  assert.throws(()=>build(flat),/standing person/)
  assert.throws(()=>build(new T.Group()),/no 3D body/)
})
test('a plain part hung on a bone moves with it',()=>{
  const s=build(toy());let head;s.traverse(o=>{if(o.name==='head')head=o})
  const hat=new T.Mesh(new T.BoxGeometry(.2,.1,.2),new T.MeshBasicMaterial());hat.position.y=.2;head.add(hat);s.updateMatrixWorld(true)
  const was=new T.Vector3().setFromMatrixPosition(hat.matrixWorld)
  assert.equal(hang(s),1)
  const made=s.children.at(-1),c=new T.Vector3(),p=new T.Vector3();for(let i=0;i<24;i++)c.add(made.getVertexPosition(i,p).applyMatrix4(made.matrixWorld))
  assert(c.divideScalar(24).distanceTo(was)<1e-5)
})
test('a very detailed model is made lighter, not refused',async()=>{
  const s=build(toy(.3,44)),n=()=>{let t=0;s.traverse(o=>{if(o.isSkinnedMesh)t+=o.geometry.index.count/3});return t}
  const before=n();assert(before>250000,String(before));assert.equal(await slim(s),true);assert(n()<250000&&n()>20000,String(n()))
})
