// Draw people alone, with the game's own figure code, for tools/people/shoot.mjs.
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'meshoptimizer/decoder'
import {makePlayer} from '../../src/player/index.js'
import {people} from '../../src/player/people/index.js'

async function asset(url){
  const file=await (await fetch(url)).arrayBuffer(),n=new DataView(file).getUint32(0,true)
  const {paintings,descriptor}=JSON.parse(new TextDecoder().decode(new Uint8Array(file,4,n)))
  const block=file.slice(4+n+paintings.reduce((s,[,l])=>s+l,0))
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  loader.register(parser=>({name:'block',beforeRoot(){parser.cache.add('buffer:0',Promise.resolve(block))}}))
  return loader.parseAsync(descriptor,'')
}
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
renderer.outputColorSpace=T.LinearSRGBColorSpace
document.body.append(renderer.domElement)
// Several views, side by side: [{id, yaw, near, action}].
window.shoot=async(views,w,h)=>{
  renderer.setSize(w*views.length,h);renderer.setScissorTest(true)
  for(const [i,{id,yaw=0,near=false,sky,t=2,speed=0,air=null,aim}] of views.entries()){
    const who=people.find(p=>p.id===id)
    const model=await asset(who.look?'/out/people/'+(who.model??id)+'.bin':'/out/pack.bin')
    const player=makePlayer(model,{},who.look?await who.look():{})
    player.wear(who.outfit)
    const scene=new T.Scene();scene.background=new T.Color(sky??(near?0x5b6d8f:0x8d90a8))
    scene.add(player.root)
    for(let k=0;k<90;k++)player.update(t+k/60,k?1/60:0,speed,!k,air??undefined)
    const camera=new T.PerspectiveCamera(near?20:30,w/h,.05,50)
    const [y,d]=aim??(near?[1.53,1.55]:[.9,3.9])
    camera.position.set(Math.sin(yaw)*d,y+(near?.03:.25),Math.cos(yaw)*d);camera.lookAt(0,y,0)
    renderer.setViewport(i*w,0,w,h);renderer.setScissor(i*w,0,w,h);renderer.render(scene,camera)
  }
  // The figure leaves a mask in alpha for the game's last pass: fill it in.
  const gl=renderer.getContext()
  gl.disable(gl.SCISSOR_TEST);gl.colorMask(false,false,false,true);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);gl.colorMask(true,true,true,true)
  renderer.resetState()
}
window.ready=true
