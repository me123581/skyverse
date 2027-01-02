import test from 'node:test'
import assert from 'node:assert/strict'
import {filed,hash,ours,safe,titled} from '../src/place.js'
import {parse,guests,first} from '../src/lineup.js'

test('a shared file is offered under a name of its own',()=>{
  assert.equal(titled('my_cool-hero.glb'),'My Cool Hero')
  // Any name will do, whatever it is.
  for (const n of ['Tony Star','José','Ж-12','Captain! & Co','it\'s me','Spider Guy','Iron Mantis','a (1)','../../x','<b>','💥']) { const f = filed(n); assert.ok(safe(f),f); assert.ok(titled(f)) }
  assert.equal(titled(filed('tony star')),'Tony Star')
  assert.equal(titled(filed('💥')),'Hero')
  assert.equal(titled('hero (1).glb'),'Hero')
  assert.ok(!safe('../x.glb') && !safe('a/b.glb') && !safe('x.fbx'))
})
test('only the very files that are not ours stay out',async()=>{
  const sha = await hash(new TextEncoder().encode('hello\n').buffer)
  assert.equal(sha,'ce013625030ba8dba906f756967f9e9ca394464a')
  assert.ok(ours(sha)); assert.ok(!ours('040f715ed5724f26082eb01d8fa8b4cba17e4b5e'))
})
test('a loaded hero stands on the loading screen only with a sound picture',()=>{
  const g = {name:'Hero',tint:'#112233',poster:'data:image/webp;base64,AAAA'}
  const own = guests(JSON.stringify({'guest:m:a.glb':g,'guest:m:b.glb':{...g,poster:'https://x.test/a.png'},rook:g}))
  assert.deepEqual(Object.keys(own),['guest:m:a.glb'])
  assert.deepEqual(parse('["guest:m:a.glb","rook"]',own),['guest:m:a.glb','rook'])
  assert.deepEqual(parse('["guest:m:b.glb"]',own),first)
  assert.deepEqual(guests('nonsense'),{})
})

import {heroes} from '../src/skins.js'
test('main heroes for everyone: built-in ones, and shared ones with a picture',()=>{
  const pic = 'data:image/webp;base64,AAAA'
  const list = [{id:'rook'},{id:'guest:s:Encore.glb',name:'Encore',tint:'#7a3d90',poster:pic},{id:'guest:m:Mine.glb',name:'Mine',tint:'#111111',poster:pic},{id:'guest:s:x.glb',name:'X',tint:'#111111',poster:'https://a.b/c.png'}]
  assert.deepEqual(heroes(JSON.stringify({heroes:list})).map(h=>h.id),['rook','guest:s:Encore.glb'])
  assert.deepEqual(heroes('oops'),[])
})
