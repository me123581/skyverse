// The gamepad's reach over what is on show, and the rope shot for its own sake.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {towards} from '../src/game/input/reach.js'
import {raised,HOLD} from '../src/game/shot.js'
import {zooms} from '../src/game/input/gamepad.js'
const grid=[[0,0],[100,0],[200,0],[0,50],[190,52],[90,120]].map(([x,y])=>({x,y}))
test('up and down go to the nearest button of the next row, and round',()=>{
  assert.equal(towards({x:110,y:0},grid,2),4);assert.equal(towards({x:10,y:0},grid,2),3)
  assert.equal(towards({x:0,y:50},grid,-2),0);assert.equal(towards({x:90,y:120},grid,2),1)
  assert.equal(towards({x:0,y:0},[],2),-1)
})
test('the left shoulder’s taps come back to where the view was',()=>assert(Math.abs(zooms.reduce((a,b)=>a+b))<1e-9))
test('the arm goes out with the shot and comes back after it',()=>{
  assert.equal(raised(-1),0);assert.equal(raised(.2),1);assert.equal(raised(HOLD+1),0);assert(raised(.03)>0&&raised(.03)<1)
})
test('each action a gamepad asks for is one the game has',()=>{
  const read=f=>readFileSync(new URL('../src/'+f,import.meta.url),'utf8'),pad=read('game/input/gamepad.js'),main=read('main.js')+read('game/controls.js')
  const asked=new Set([...pad.matchAll(/invoke\('(\w+)'\)/g)].map(m=>m[1]).concat(['openRadio','toggleMusic','leaderboard','previousDance','nextDance']))
  for(const a of asked)assert.match(main,new RegExp('\\b'+a+'\\b'),a)
})
