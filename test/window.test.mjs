import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Plane,Vector3,Vector4} from 'three'
import {clipped} from '../src/shops/window.js'

// Through a shop's window the street is drawn and the wall before it is not.
for(const reversed of [false,true])test(`a window cuts at its glass, depth ${reversed?'reversed':'plain'}`,()=>{
  const c=new PerspectiveCamera(60,1.6,.1,4000)
  c._reversedDepth=reversed
  c.updateProjectionMatrix()
  c.position.set(1,2,-3);c.lookAt(3,1,10);c.updateMatrixWorld()
  const n=new Vector3(0,0,1)
  assert.equal(clipped(c,new Plane().setFromNormalAndCoplanarPoint(n,new Vector3(0,0,2))),true)
  const seen=(x,y,z)=>{const p=new Vector4(x,y,z,1).applyMatrix4(c.matrixWorldInverse).applyMatrix4(c.projectionMatrix);return p.w>0&&(reversed?p.z<=p.w&&p.z>=0:p.z>=-p.w&&p.z<=p.w)}
  assert.equal(seen(1.4,1.8,1.9),false)
  for(const z of [2.1,10,80,600])assert.equal(seen(1+(z+3)*.15,2-(z+3)*.07,z),true,String(z))
  // Nothing to see once the eye is past the glass.
  c.position.z=3;c.updateMatrixWorld()
  assert.equal(clipped(c,new Plane().setFromNormalAndCoplanarPoint(n,new Vector3(0,0,2))),false)
})
