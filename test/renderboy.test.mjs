// "Made with RenderBoy": one address, a tab of its own, the same words and
// logo in the corner and on the cards, where the name alone shows.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { renderboy, RENDERBOY, LOGO } from '../src/renderboy.js'
import { credit } from '../src/game/input/ink.js'

const text = html => html.replace(/<[^>]+>/g,'')
const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8')

test('the link leaves for RenderBoy in a tab of its own',()=>{
  assert.equal(RENDERBOY,'https://renderboy.dev/?ref=swingverse')
  const html = renderboy('here')
  assert.equal(html.match(/<a\b/g).length,1)
  assert.match(html,/^<a class="renderboy here" href="https:\/\/renderboy\.dev\/\?ref=swingverse" target="_blank" rel="noopener" data-pad>/)
  assert.equal(text(html),'Made with RenderBoy')
})

test('RenderBoy\'s logo comes first, drawn in whole cells and not read out',()=>{
  assert(renderboy('here').includes('data-pad>'+LOGO+'<span>'))
  assert.match(LOGO,/^<svg class="logo" aria-hidden="true" viewBox="0 0 36 33" shape-rendering="crispEdges">/)
  for (const [,d] of LOGO.matchAll(/ d="([^"]+)"/g)) assert.match(d,/^(M\d+ \d+h\d+v1h-\d+z)+$/)
})

test('neither loading nor play carries a link in this version',()=>{
  const page = read('index.html')
  assert.doesNotMatch(page,/<a /)
  assert(page.indexOf('id="dawn-heroes"') < page.indexOf('id="dawn-percent"'))
  assert.equal(page.match(/<button/g).length,1)
})

test('the cards say Contribute, Discord, RenderBoy, Jelly Games and the author\'s name, RenderBoy and the author read out in full',()=>{
  assert.equal(text(credit),'ContributeDiscordRenderBoyJelly Gamesearthtojake')
  assert(credit.includes(renderboy('made',true)))
  assert.match(renderboy('made',true),/^<a class="renderboy made" href="[^"]+" target="_blank" rel="noopener" aria-label="Made with RenderBoy" data-pad>/)
  assert(renderboy('made',true).includes('data-pad>'+LOGO+'<span>RenderBoy</span></a>'))
  assert.match(credit,/^<small class="credit"><a class="source" href="https:\/\/github\.com\/earthtojake\/swingverse" target="_blank" rel="noopener" data-pad><svg class="github" aria-hidden="true"/)
  assert.match(credit,/<a class="server" href="https:\/\/discord\.gg\/WaTgK5aXce" target="_blank" rel="noopener" data-pad><svg aria-hidden="true"/)
  assert.match(credit,/<a class="author" href="https:\/\/x\.com\/earthtojake" target="_blank" rel="noopener" aria-label="Made by @earthtojake" data-pad><svg class="x" aria-hidden="true"[^]*<span>earthtojake<\/span><\/a><\/small>$/)
})

test('the corner folds to the logo as the count of players does',()=>{
  const main = read('src/main.js')
  assert.match(main,/import \{[^}]*\bhold\b[^}]*\} from '\.\/game\/live\.js'/)
  assert.match(main,/setTimeout\(\(\)=>document\.getElementById\('made-with'\)\?\.classList\.add\('folded'\),hold\)/)
  const css = read('src/screen.css')
  assert.match(css,/#made-with\.folded span\{max-width:0;margin-left:0;opacity:0\}/)
})
