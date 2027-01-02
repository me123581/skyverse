// Friends on a link: one hosts, the rest join through the address it makes.
// peerjs.com only introduces the browsers; what follows goes straight between
// them. A key in the address keeps out anyone it was not given to.
export const MOST=4
const base='https://me123581.github.io/skyverse/website/'
const letters='abcdefghjkmnpqrstuvwxyz23456789'
const word=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>letters[b%letters.length]).join('')
export const fresh=()=>({id:'skyverse-race-'+word(12),key:word(16)})
export const address=({id,key},city,at=base)=>at.replace(/[?#].*/,'')+'#race='+city[0]+'.'+id+'.'+key
export function asked(hash){
  const m=/^#race=([ms])\.(skyverse-race-[a-z0-9]{12})\.([a-z0-9]{16})$/.exec(hash)
  return m&&{city:{m:'manhattan',s:'sunset'}[m[1]],id:m[2],key:m[3]}
}
const load=async()=>(await import('peerjs')).Peer
// `on(from,message)`, `came(i)`, `left(i)`, `state(text)`. Player 0 hosts.
export async function host(code,{on,came,left,lost},Peer){
  Peer??=await load()
  const peer=new Peer(code.id),lines=new Map()
  const put=(line,m)=>{try{if(line.open)line.send(m)}catch{}}
  const tell=(m,but=0)=>{for(const [i,line] of lines)if(i!==but)put(line,m)}
  peer.on('connection',line=>{
    let i=0
    const late=setTimeout(()=>{if(!i)line.close()},8000)
    line.on('data',m=>{
      if(!m||typeof m!=='object'||Array.isArray(m))return
      if(!i){
        if(m.k!=='hi'||m.key!==code.key)return line.close()
        for(let n=1;n<MOST&&!i;n++)if(!lines.has(n))i=n
        if(!i){put(line,{k:'full'});return setTimeout(()=>line.close(),400)}
        clearTimeout(late);lines.set(i,line)
        put(line,{k:'in',you:i})
        came(i,m)
        return
      }
      on(i,m)
      // Passed on to the others, saying whose it is.
      if(m.k==='r'||m.k==='p')tell({...m,i},i)
    })
    const gone=()=>{clearTimeout(late);if(i&&lines.get(i)===line){lines.delete(i);left(i);tell({k:'gone',i})}}
    line.on('close',gone);line.on('error',gone)
  })
  await new Promise((done,fail)=>{peer.on('open',done);peer.on('error',e=>{fail(e);if(e.type!=='peer-unavailable')lost?.(e)})})
  return {me:0,tell,close(){peer.destroy()},get size(){return lines.size+1}}
}
export async function join(code,{hero,on,lost},Peer){
  Peer??=await load()
  const peer=new Peer()
  return new Promise((done,fail)=>{
    const late=setTimeout(()=>{fail(new Error('No answer'));peer.destroy()},20000)
    peer.on('error',e=>{clearTimeout(late);fail(e);peer.destroy()})
    peer.on('open',()=>{
      const line=peer.connect(code.id,{reliable:true})
      let me=0
      line.on('open',()=>line.send({k:'hi',key:code.key,hero}))
      line.on('data',m=>{
        if(!m||typeof m!=='object')return
        if(m.k==='full'){clearTimeout(late);fail(new Error('full'));return peer.destroy()}
        if(m.k==='in'&&!me){
          me=m.you;clearTimeout(late)
          done({me,tell(x){try{if(line.open)line.send(x)}catch{}},close(){peer.destroy()}})
        }else if(me)on(m.i??0,m)
      })
      line.on('close',()=>{clearTimeout(late);fail(new Error('closed'));if(me)lost?.();peer.destroy()})
    })
  })
}
