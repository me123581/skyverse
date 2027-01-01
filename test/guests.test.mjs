import test from 'node:test'
import assert from 'node:assert/strict'
import {offered,titled} from '../src/place.js'
import {parse,guests,first} from '../src/lineup.js'

test('a shared file is offered under a name of its own',()=>{
  assert.equal(titled('my_cool-hero.glb'),'My Cool Hero')
  assert.ok(offered('my_cool-hero.glb'))
  for (const n of ['spider-man_into_the_spider-verse__spider-man.glb','gwen stacy.glb','Miles-Morales.glb','a(1).glb','x.fbx']) assert.ok(!offered(n),n)
})
test('a loaded hero stands on the loading screen only with a sound picture',()=>{
  const g = {name:'Hero',tint:'#112233',poster:'data:image/webp;base64,AAAA'}
  const own = guests(JSON.stringify({'guest:m:a.glb':g,'guest:m:b.glb':{...g,poster:'https://x.test/a.png'},rook:g}))
  assert.deepEqual(Object.keys(own),['guest:m:a.glb'])
  assert.deepEqual(parse('["guest:m:a.glb","rook"]',own),['guest:m:a.glb','rook'])
  assert.deepEqual(parse('["guest:m:b.glb"]',own),first)
  assert.deepEqual(guests('nonsense'),{})
})
