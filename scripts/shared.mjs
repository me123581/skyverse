// Characters the owner shares with everyone who plays from this server.
// Only the computer the server runs on may add or remove one.
import {mkdir,readFile,readdir,rm,writeFile} from 'node:fs/promises'
export const LARGEST=40e6
const local=host=>/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host||'')
const safe=name=>/^[\p{L}\p{N}_][\p{L}\p{M}\p{N}_ .()'!&-]{0,60}\.glb$/iu.test(name)
export const clean=name=>(String(name).replace(/\.glb$/i,'').replace(/[^\p{L}\p{M}\p{N}_ .()'!&-]+/gu,' ').replace(/^[^\p{L}\p{N}_]+/u,'').trim().slice(0,56)||'character')+'.glb'
export function shared(folder){
  const reply=(status,body)=>({status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'},body:JSON.stringify(body)})
  return async req=>{
    const url=new URL(req.url,'http://x'),{pathname}=url
    if(!pathname.startsWith('/shared/'))return null
    const home=['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)&&local(req.headers.host)&&process.env.SKYVERSE_OWNER!=='no'
    const names=async()=>(await readdir(folder).catch(()=>[])).map(n=>{try{return decodeURIComponent(n)}catch{return ""}}).filter(safe).sort()
    if(pathname==='/shared/list'&&req.method==='GET')return reply(200,{names:await names(),owner:home})
    let name
    try{name=decodeURIComponent(pathname.slice(8))}catch{return reply(400,{})}
    if(req.method==='GET'){
      if(!safe(name))return reply(404,{})
      // Those uploaded on GitHub keep their names as written.
      const file=(await readdir(folder).catch(()=>[])).find(n=>n===name||n===encodeURIComponent(name))
      if(!file)return reply(404,{})
      try{return {status:200,headers:{'Content-Type':'model/gltf-binary','X-Content-Type-Options':'nosniff'},body:await readFile(new URL('./'+encodeURIComponent(file),folder))}}
      catch{return reply(404,{})}
    }
    // Another site open in the owner's browser must not reach this.
    if(!home||req.headers.origin!=='http://'+req.headers.host)return reply(403,{error:'Only the owner can share'})
    name=clean(name)
    const file=new URL('./'+encodeURIComponent(name),folder)
    if(req.method==='DELETE'){await rm(file,{force:true});return reply(200,{names:await names()})}
    if(req.method!=='PUT')return reply(405,{})
    if(!(Number(req.headers['content-length'])<=LARGEST))return reply(413,{error:'Too big'})
    const parts=[]
    for await(const p of req)parts.push(p)
    const body=Buffer.concat(parts)
    if(body.toString('latin1',0,4)!=='glTF')return reply(400,{error:'Not a .glb'})
    if((await names()).length>=40)return reply(409,{error:'Full'})
    await mkdir(folder,{recursive:true})
    await writeFile(file,body)
    return reply(200,{names:await names(),name})
  }
}
