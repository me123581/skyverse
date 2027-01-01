// Skyverse as an app of its own: one window, no browser. The game is served
// inside the app, to this computer alone, as it is on the web.
import {app,BrowserWindow,Menu,dialog,ipcMain,nativeImage,net,shell,session} from 'electron'
import {existsSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {characters,choose,game,played,waiting} from './update.mjs'
import {createServer} from 'node:net'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'

const here=fileURLToPath(new URL('.',import.meta.url)),mac=process.platform==='darwin'
let window=null,home=''

// Saved skins and finished missions belong to the address, so the first of
// these ports that is free is always tried in the same order.
const free=port=>new Promise(done=>{
  const probe=createServer().once('error',()=>done(false)).once('listening',()=>probe.close(()=>done(true)))
  probe.listen(port,'127.0.0.1')
})
async function start(){
  // The owner's shared characters: those packed with the app, until the first
  // look at the shared folder.
  const cast=join(app.getPath('userData'),'shared-characters'),games=join(app.getPath('userData'),'game')
  if(!existsSync(cast)){
    mkdirSync(cast,{recursive:true})
    for(const name of readdirSync(join(here,'shared-characters')))if(/\.glb$/i.test(name))writeFileSync(join(cast,name),readFileSync(join(here,'shared-characters',name)))
  }
  mkdirSync(games,{recursive:true})
  process.env.SKYVERSE_SHARED=pathToFileURL(cast+'/').href
  process.env.SKYVERSE_OWNER='no'
  const packed=join(here,'out','build'),own=JSON.parse(readFileSync(join(packed,'game.json'),'utf8')).build
  const newer=await choose(games,own),playing=newer?Number(newer.split(/[\\/]/).pop()):own
  const get=(url,options)=>net.fetch(url,options)
  // New characters appear while playing; a new game is there at the next start.
  let looking=false
  async function look(){
    if(looking)return
    looking=true
    await characters(get,cast).catch(()=>{})
    await game(get,games,playing,newer?[newer,packed]:[packed]).catch(()=>{})
    looking=false
  }
  // "Update now": fetch it if it is not here yet, then open again on it.
  ipcMain.on('update',async event=>{
    if(event.sender!==window?.webContents)return
    for(let i=0;looking&&i<600;i++)await new Promise(done=>setTimeout(done,500))
    await look()
    // Only open again on a newer game: else the page says it did not come.
    if(await waiting(games,playing)){app.relaunch();app.quit()}
    else event.sender.executeJavaScript("dispatchEvent(new Event('skyverse-no-update'))").catch(()=>{})
  })
  setTimeout(look,5000)
  setInterval(look,180000)
  ipcMain.once('hero',()=>played(games).catch(()=>{}))
  const {serve}=await import('./game/serve.mjs')
  for(let port=41730;port<41750;port++)if(await free(port)){
    await serve(newer?pathToFileURL(newer+'/'):'build',port)
    return `http://127.0.0.1:${port}/`
  }
  throw new Error('No free place to run the game. Restart your computer and try again.')
}
// The app wears the hero in play: its icon in the Dock or the taskbar changes
// with the skin, and the last one is worn again from the next start. The file
// itself keeps Relay's, as changing it would break the Mac app's signature.
const kept=()=>join(app.getPath('userData'),'hero.txt')
function wear(id){
  if(typeof id!=='string'||id.length>4e6)return false
  // An icon the player made for their own model comes as a picture.
  if(id.startsWith('data:image/png;base64,')){
    const image=nativeImage.createFromDataURL(id)
    if(image.isEmpty())return false
    if(mac)app.dock?.setIcon(image)
    else window?.setIcon(image)
    return true
  }
  const file=join(here,'icons',id+'.png')
  if(!/^[a-z]{1,30}$/.test(id)||!existsSync(file))return false
  const image=nativeImage.createFromPath(file)
  if(mac)app.dock?.setIcon(image)
  else window?.setIcon(image)
  return true
}
ipcMain.on('hero',(event,id)=>{
  if(event.sender!==window?.webContents||!wear(id))return
  try{writeFileSync(kept(),id)}catch{/* Worn until the app closes. */}
})
const outside=url=>{if(/^https:\/\//.test(url))shell.openExternal(url)}
function open(){
  window=new BrowserWindow({width:1440,height:860,minWidth:800,minHeight:500,show:false,title:'Skyverse',
    backgroundColor:'#120f2a',autoHideMenuBar:true,icon:mac?undefined:join(here,'icon.png'),
    webPreferences:{preload:join(here,'preload.cjs'),contextIsolation:true,sandbox:true,nodeIntegration:false,backgroundThrottling:true,autoplayPolicy:'no-user-gesture-required'}})
  try{wear(readFileSync(kept(),'utf8'))}catch{/* The first start. */}
  window.once('ready-to-show',()=>{window.maximize();window.show()})
  window.on('closed',()=>{window=null})
  window.webContents.setWindowOpenHandler(({url})=>{outside(url);return {action:'deny'}})
  window.webContents.on('will-navigate',(event,url)=>{if(!url.startsWith(home)){event.preventDefault();outside(url)}})
  window.webContents.on('before-input-event',(event,input)=>{
    if(input.type==='keyDown'&&input.key==='F11'){window.setFullScreen(!window.isFullScreen());event.preventDefault()}
  })
  // A page that asks before it closes must not hold the app open.
  window.webContents.on('will-prevent-unload',event=>event.preventDefault())
  window.loadURL(home)
}

if(!app.requestSingleInstanceLock())app.quit()
else{
  app.on('second-instance',()=>{if(window){if(window.isMinimized())window.restore();window.focus()}})
  app.on('window-all-closed',()=>app.quit())
  // Not awaited at the top of this file: the app is only ready once it has run.
  app.whenReady().then(async()=>{
  const allowed=new Set(['pointerLock','fullscreen','clipboard-sanitized-write'])
  session.defaultSession.setPermissionRequestHandler((_,what,done)=>done(allowed.has(what)))
  // Letters are the game's controls, so only the usual app keys stay.
  Menu.setApplicationMenu(mac?Menu.buildFromTemplate([
    {label:'Skyverse',submenu:[{role:'about'},{type:'separator'},{role:'hide'},{role:'hideOthers'},{type:'separator'},{role:'quit'}]},
    {role:'editMenu'},{label:'Window',submenu:[{role:'minimize'},{role:'togglefullscreen'}]}]):null)
  try{home=await start();open()}
  catch(error){dialog.showErrorBox('Skyverse could not start',error.message);app.quit()}
  })
}
