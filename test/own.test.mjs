import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {OwnSkeleton} from '../src/designer/own.js'
import {moves} from '../src/designer/fit.js'

const v = (x,y,z=0)=>new T.Vector3(x,y,z)
test('fitted on its own skeleton, no part is made longer, shorter, wider or thinner',()=>{
  const body = k => new Map(Object.entries({pelvis:v(0,1),spine_02:v(0,1.15),neck_01:v(0,1.15+.4*k),head:v(0,1.25+.4*k),thigh_l:v(.1,.95),thigh_r:v(-.1,.95),
    calf_l:v(.1,.95-.45/k),calf_r:v(-.1,.95-.45/k),foot_l:v(.1,.95-.9/k),foot_r:v(-.1,.95-.9/k)}))
  const from = body(.7), made = moves(from,body(1),true), size = made.get('pelvis').matrix.getMaxScaleOnAxis()
  for (const [n,{matrix}] of made) {
    const s = new T.Vector3().setFromMatrixScale(matrix)
    for (const k of [s.x,s.y,s.z]) assert(Math.abs(k-size) < 1e-6,n+' was stretched')
  }
  for (const [a,b] of [['thigh_l','calf_l'],['calf_l','foot_l'],['neck_01','head']])
    assert(Math.abs(made.seats.get(a).distanceTo(made.seats.get(b))-size*from.get(a).distanceTo(from.get(b))) < 1e-6,a)
})
test('limbs of its own length turn as the game turns them, feet where the game stands',()=>{
  const names = ['hip','head','thigh_l','foot_l','thigh_r','foot_r','hand_l','hand_r'], at = [v(0,1),v(0,1.6),v(.1,.9),v(.1,.1),v(-.1,.9),v(-.1,.1),v(.5,1.2),v(-.5,1.2)], up = [-1,0,0,2,0,4,0,0]
  const bones = names.map(name=>Object.assign(new T.Bone(),{name}))
  bones.forEach((b,i)=>{ if (up[i] >= 0) { bones[up[i]].add(b); b.position.copy(at[i]).sub(at[up[i]]) } else b.position.copy(at[i]) })
  bones[0].updateMatrixWorld(true)
  const bind = bones.map(b=>b.matrixWorld.clone()), like = new T.Skeleton(bones), index = Object.fromEntries(names.map((n,i)=>[n,i]))
  // Shorter legs than ours; its soles at its own lowest point.
  const seats = new Map([['foot_l',v(.1,.3)],['foot_r',v(-.1,.3)]]), own = new OwnSkeleton(like,bind,index,seats,.2)
  bones[2].rotation.x = .6; bones[0].position.z = 3
  bones[0].updateMatrixWorld(true)
  own.update()
  const put = (n,p) => p.clone().applyMatrix4(new T.Matrix4().fromArray(own.boneMatrices,16*index[n]))
  const hip = put('thigh_l',v(.1,.9)), foot = put('foot_l',v(.1,.3))
  assert(Math.abs(hip.distanceTo(foot)-.6) < 1e-5,'the leg keeps its length')
  assert(put('thigh_l',v(.1,.3)).distanceTo(foot) < 1e-5,'the foot stays on the leg')
  const mean = (put('foot_l',v(.1,.3)).y+put('foot_r',v(-.1,.3)).y)/2, game = (v().setFromMatrixPosition(bones[3].matrixWorld).y+v().setFromMatrixPosition(bones[5].matrixWorld).y)/2
  assert(Math.abs(mean-game) < 1e-5,'stands where the game stands')
})
