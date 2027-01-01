import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parse} from '../src/updates.js'
test('the news of a build is read safely',()=>{
  const news = JSON.parse(readFileSync(new URL('../news.json',import.meta.url)))
  assert.deepEqual(parse({build:5,news}),{build:5,news})
  assert.deepEqual(parse({build:'5',news:{notes:[1,['a'],['a','b']]}}),{build:0,news:{title:'A new version',notes:[['a','b']]}})
  assert.equal(parse(null).build,0)
})
