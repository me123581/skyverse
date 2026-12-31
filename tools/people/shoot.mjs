// Pictures of the people, drawn by the game's own figure code without the city.
//   node tools/people/shoot.mjs OUT.png '[{"id":"vesper","yaw":0.5,"near":true}]' [WIDTHxHEIGHT]
//   node tools/people/shoot.mjs --portraits   (art/people/ID.webp for each hero)
import {createServer} from 'vite'
import {chromium} from 'playwright-core'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import sharp from 'sharp'

const root=fileURLToPath(new URL('../..',import.meta.url))
const server=await createServer({root,configFile:false,logLevel:'error',server:{port:0,host:'127.0.0.1',watch:null,hmr:false}})
await server.listen()
const preset='/opt/pw-browsers/chromium'
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync(preset)?preset:undefined),
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage()
  page.on('pageerror',e=>console.error(e.message))
  page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,900))})
  await page.goto(server.resolvedUrls.local[0]+'tools/people/index.html')
  await page.waitForFunction(()=>window.ready,{},{timeout:60000})
  const shot=async(views,w,h)=>{
    await page.evaluate(a=>window.shoot(...a),[views,w,h])
    const url=await page.evaluate(()=>document.querySelector('canvas').toDataURL('image/png'))
    return Buffer.from(url.split(',')[1],'base64')
  }
  const [out,views,size='420x640']=process.argv.slice(2)
  if(out==='--portraits'){
    for(const id of ['vesper','relay','static'].flatMap(p=>[p,p+'masked'])){
      const png=await shot([{id,yaw:.42,near:true,sky:0xe8b0c0,aim:[id.startsWith('static')?1.47:id.startsWith('relay')?1.59:1.53,1.35]}],336,336)
      writeFileSync(root+'art/people/'+id+'.webp',await sharp(png).resize(112,112).modulate({brightness:1.45}).webp({quality:82}).toBuffer())
    }
  }else if(out==='--posters'){
    mkdirSync(root+'art/posters',{recursive:true})
    const {cast}=await import('../../src/lineup.js')
    for(const [i,[id,[,c]]] of Object.entries(cast).entries()){
      const png=await shot([{id,yaw:i%2?-.42:.42,near:true,sky:parseInt(c.slice(1),16),aim:[id.startsWith('static')?1.3:1.38,2.15]}],600,800)
      writeFileSync(root+'art/posters/'+id+'.webp',await sharp(png).modulate({brightness:1.3,saturation:1.1}).webp({quality:84}).toBuffer())
    }
  }else writeFileSync(out,await shot(JSON.parse(views),...size.split('x').map(Number)))
}finally{await browser.close();await server.close()}
