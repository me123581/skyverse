// Starts the downloaded game: serves it on this computer alone and opens the
// browser once it is ready. Bundled into each download by scripts/downloads.sh.
import {spawn} from 'node:child_process'
import {serve} from './serve.mjs'

const first=4173
function show(url){
  if(process.env.SKYVERSE_QUIET)return
  const [command,...args]=process.platform==='darwin'?['open',url]:
    process.platform==='win32'?['cmd','/c','start','',url]:['xdg-open',url]
  spawn(command,args,{stdio:'ignore',detached:true}).on('error',()=>{}).unref()
}
// Whether the game is already open at an address, from an earlier start.
async function playing(url){
  try{return (await (await fetch(url,{signal:AbortSignal.timeout(2000)})).text()).includes('<title>Skyverse</title>')}
  catch{return false}
}
// A busy port does not reject: node reports it as an event, so listen for it.
const taken=port=>new Promise(done=>import('node:net').then(({createServer})=>{
  const probe=createServer().once('error',()=>done(true)).once('listening',()=>probe.close(()=>done(false)))
  probe.listen(port,'127.0.0.1')
}))
let port=first
while(port<first+20&&await taken(port)){
  const url=`http://127.0.0.1:${port}/`
  if(await playing(url)){
    console.log('Skyverse is already running. Opening '+url)
    show(url)
    process.exit()
  }
  port++
}
await serve('build',port)
const url=`http://127.0.0.1:${port}/`
console.log(`\n  SKYVERSE is running.\n\n  If your browser did not open, go to  ${url}\n\n  Keep this window open while you play. Close it to stop the game.\n`)
show(url)
