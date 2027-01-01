// All the page can ask of the app: to wear the icon of the hero in play.
const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('skyverseApp',{hero:id=>ipcRenderer.send('hero',String(id)),update:()=>ipcRenderer.send('update')})
