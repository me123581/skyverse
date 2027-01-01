import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {bare,safe} from '../src/place.js'

test('the phone app and GitHub Pages are served plain files, anywhere else not',()=>{
  for(const host of ['skyverse.phone','me123581.github.io'])assert(bare(host))
  for(const host of ['127.0.0.1','localhost','skyverse.example','github.io.example',''])assert(!bare(host))
})
test('the page asks for nothing at the root of its host, so it may sit in a folder',()=>{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')
  for(const [,at] of html.matchAll(/<link[^>]+href="(\/[^"]*)"/g))assert(at.startsWith('/src/'),at)
})
test('only plainly named models are offered',()=>{assert(safe('My hero.glb'));assert(!safe('../x.glb'));assert(!safe('x.js'))})

test('every character loaded is kept, and one from an earlier version too',async()=>{
  const {readFileSync} = await import('node:fs')
  const code = readFileSync(new URL('../src/designer/index.js',import.meta.url),'utf8')
  const names = Function('const most = 24\n'+code.match(/const filesOf = v => .*/)[0]+'\nreturn filesOf')()
  assert.deepEqual(names({mine:'old.glb'}),['old.glb'])
  assert.deepEqual(names({kept:['a.glb','b.glb',7,'a.glb'],mine:'b.glb'}),['a.glb','b.glb'])
  assert.equal(names({kept:Array.from({length:40},(_,i)=>i+'.glb')}).length,24)
})
