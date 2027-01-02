import test from 'node:test'
import assert from 'node:assert/strict'
import {pick,COUNT} from '../src/billboards.js'

test('the billboards show every picture, the maker\'s most',()=>{
  const seen=new Array(COUNT).fill(0)
  for(let i=-20;i<20;i++)for(let j=-20;j<20;j++)seen[pick(i,j)]++
  assert.equal(seen.length,COUNT)
  for(const n of seen)assert.ok(n>0)
  assert.equal(Math.max(...seen),seen[0])
})
