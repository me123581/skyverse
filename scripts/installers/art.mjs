// Draws the pictures of the installers: the Mac disk image's window, where a
// swing rope runs from the app to Applications, and the Windows installer's.
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
const {chromium}=createRequire(import.meta.url)('playwright-core')
const out=process.argv[2],b64=p=>readFileSync(new URL('../../'+p,import.meta.url)).toString('base64')
const font=b64('site/home/fonts/barlow-condensed-latin-800-italic.woff2'),relay=b64('art/posters/relaymasked.webp')
let n=7;const roll=()=>(n=n*16807%2147483647)/2147483647
function towers(w,base,low,high,fill,lit){let s='',x=-10;while(x<w){const t=24+roll()*46,h=low+roll()*(high-low);s+=`<rect x="${x}" y="${base-h}" width="${t}" height="${h+300}" fill="${fill}"/>`
  for(let y=base-h+9;y<base&&lit;y+=12)for(let u=x+6;u<x+t-7;u+=10)if(roll()<.3)s+=`<rect x="${u}" y="${y}" width="4" height="6" fill="${lit}" opacity="${.35+roll()*.5}"/>`
  x+=t+2+roll()*5}return s}
const head=`<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#33205e"/><stop offset=".38" stop-color="#a02a63"/><stop offset=".7" stop-color="#ff7a55"/><stop offset="1" stop-color="#ffc27a"/></linearGradient>
<filter id="b" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5"/></filter></defs>`
const rope='M-10 20 C 40 60 95 92 170 104 M232 196 C 290 262 372 262 424 204'
const dmg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 660 420" width="660" height="420">${head}<rect width="660" height="420" fill="url(#g)"/>
<circle cx="330" cy="292" r="96" fill="#ffd894" opacity=".55"/>${towers(660,420,60,170,'#8c2f5f','')}${towers(660,420,8,74,'#43215b','#ffcf7a')}
<g fill="#fff3dc" opacity=".94"><path d="M92 262h156l-7 30H85z"/><path d="M412 262h156l-7 30H405z"/></g>
<g fill="none" stroke-linecap="round"><path d="${rope}" stroke="#ffcf6a" stroke-width="9" opacity=".7" filter="url(#b)"/><path d="${rope}" stroke="#fff3dc" stroke-width="3.5"/><path d="M402 208l25-7-2 27" stroke="#fff3dc" stroke-width="5" stroke-linejoin="round"/></g>
<text x="330" y="62" text-anchor="middle" font-size="46" fill="#2fb7c4" dx="-3" dy="3">Swing it into Applications</text><text x="330" y="62" text-anchor="middle" font-size="46" fill="#fff3dc">Swing it into Applications</text></svg>`
const side=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 164 314" width="164" height="314">${head}<rect width="164" height="314" fill="url(#g)"/><image href="data:image/webp;base64,${relay}" x="-36" y="70" width="236" height="315" preserveAspectRatio="xMidYMid slice"/>
<path d="M0 0h164v62L0 86z" fill="#120f2a"/><path d="M-5 92C50 92 110 82 170 58" fill="none" stroke="#ffcf6a" stroke-width="3"/><text x="82" y="52" text-anchor="middle" font-size="43" fill="#ff5367" dx="-2" dy="2">Skyverse</text><text x="82" y="52" text-anchor="middle" font-size="43" fill="#fff3dc">Skyverse</text></svg>`
const top=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 57" width="150" height="57">${head}<rect width="150" height="57" fill="url(#g)"/>${towers(150,57,6,30,'#43215b','#ffcf7a')}<path d="M-4 6C40 44 100 46 154 10" fill="none" stroke="#fff3dc" stroke-width="2"/></svg>`
const b=await chromium.launch({executablePath:process.env.CHROME})
for(const [name,svg,w,h,k] of [['dmg1',dmg,660,420,1],['dmg2',dmg,660,420,2],['side',side,164,314,1],['top',top,150,57,1]]){
  const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:k})
  await p.setContent(`<style>@font-face{font-family:P;src:url(data:font/woff2;base64,${font})}body{margin:0}svg{display:block}text{font:italic 800 46px P;letter-spacing:-.01em}text[font-size="43"]{font-size:43px}</style>${svg}`)
  await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:out+'/'+name+'.png'});await p.close()
}
await b.close()
