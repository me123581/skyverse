import {Matrix4} from 'three'
import {Batch} from './batch.js'
import {crossingAir,wires as ink} from './bridge/wires.js'
import {station} from './tram/station.js'
import {stationPassengers} from './tram/stationPassengers.js'
import {pylon} from './tram/pylon.js'
import {motion} from './tram/cars.js'
import {cabin,leaves} from './tram/cabin.js'
import {route} from './tram/route.js'
import {IRONWORK} from './tram/ironwork.js'

function tower(ctx,cord,{s,y},index,terminal,{world,yaw}){
  const [x,,z]=world(0,0,s)
  const turn=yaw+(terminal&&index?Math.PI:0)
  const c=Math.cos(turn),q=Math.sin(turn)
  const local=(u,h,v)=>[x+c*u+q*v,h,z+c*v-q*u]
  const solid=(x,y,z,w,h,d,options={})=>ctx.solid(...local(x,y,z),w,h,d,{...options,yaw:turn+(options.yaw||0)})
  const shell=new Batch().push(x,0,z,turn)
  const detail=new Batch().push(x,0,z,turn)
  if(terminal) {
    const seats=station(shell,detail,solid,!!index,y)
    stationPassengers(ctx,seats,x,z,turn)
    ctx.light(...local(0,y-2,-1.5),9.8,0xffcb71,.76)
    ctx.light(...local(-.3,-16.67,index?4.16:2.84),4.6,0xff9957,.93)
    for(const u of [-8,8])cord.bulb(local(u,y+4.057,-6.651),.117,0xff8834,.85,null,1)
  }else{
    pylon(shell,detail,solid,index,y)
    for(const u of [-4.94,4.94])cord.bulb(local(u,y+5.068,0),.299,0xff3925,1.42,index*.612)
    ctx.light(...local(0,-15.1,1.854),3.44,0xffbb7c,1.18)
  }
  const name='Air tram · '+(terminal?(index?'Exchange':'Pier 04'):'pier '+(index+1))
  shell.pop().build(ctx,{name,aerial:crossingAir},true)
  const trim=detail.pop().build(ctx,{name:name+' • ironwork',aerial:crossingAir},true)
  trim.userData.noReflect=true
  const radius=terminal?IRONWORK.station:IRONWORK.pylon
  // Where the scenery comes as the player nears it (the island), the
  // ironwork's vertices do: the rule below never shows it past radius.
  ctx.approach?.({name:trim.name,at:[x,z],show:radius,make:{maker:'ironwork',x,z,turn,terminal,index,y}}).hold(trim)
  ctx.tick((t,dt,camera)=>{
    const p=camera.position,dy=Math.max(-19-p.y,0,p.y-y-4)
    trim.visible=(p.x-x)**2+(p.z-z)**2+dy**2<radius*radius
  })
}

function rails(ctx,cord,{wires,chords,world,diameter,cableSolids}){
  const cable=new Batch()
  const jacket={kind:'iron',color:0x443547}
  for(const u of wires){
    for(const {a,b} of chords){
      const from=world(u,a.y,a.s),to=world(u,b.y,b.s)
      cable.rod(from,to,diameter*.5,jacket,7,diameter*.5,false)
      cord.line(from,to,diameter,0x3a3249,.81,.39)
    }
  }
  cable.build(ctx,{name:'Air tram · locked coil track ropes',aerial:crossingAir})
  cableSolids(ctx)
}

function rollingStock(ctx,index,{yaw},car){
  function pair(far){
    const hull=new Batch()
    // Pitch only the truck about the pin above the hanger.
    const truck=new Batch().push(0,-6.855,0)
    cabin(hull,index+1,far,truck,!far)
    const settings={dynamic:true,aerial:crossingAir,shadow:false}
    const roof=hull.build(ctx,{...settings,name:'Air tram · car '+(index+1)})
    const axle=truck.pop().build(ctx,{...settings,name:'Air tram · bogie',parent:roof})
    if(far)roof.userData.tram=index
    else roof.userData.noReflect=true
    axle.userData.noReflect=true
    axle.position.y=6.855
    roof.rotation.y=yaw
    // The leaves towards the platform slide apart while it stands there.
    const doors=far?[]:[-1,1].map(s=>{
      const leaf=new Batch().push(0,0,0,index?-Math.PI/2:Math.PI/2)
      leaves(leaf,s)
      const mesh=leaf.pop().build(ctx,{...settings,name:'Air tram · door',parent:roof})
      mesh.userData.noReflect=true
      return {s:index?-s:s,mesh}
    })
    return {roof,axle,doors}
  }
  const near=pair(false),far=pair(true)
  const centers=ctx.tramCenters??=[]
  centers.push(far.roof.position)
  return (s,p,open)=>{
    const {x,y,z,slope}=car(s,index)
    const close=(x-p.x)**2+(y+3-p.y)**2+(z-p.z)**2<152**2
    near.roof.visible=close
    far.roof.visible=!close
    const {roof,axle}=close?near:far
    far.roof.position.set(x,y,z)
    if(close)roof.position.copy(far.roof.position)
    axle.rotation.x=-Math.atan(slope)
    if(close)for(const d of near.doors)d.mesh.position.z=-d.s*.86*open
  }
}

// line: a map's own route (tram/route.js line), in place of the city's.
export function tram(ctx,line=route){
  const {car,progress,trams,dwelling}=motion(line)
  const cord=ink(ctx,new Matrix4())
  for(let k=0;k<2;k++){
    tower(ctx,cord,line.stations[k],k,true,line)
    tower(ctx,cord,line.towers[k],k,false,line)
  }
  for(let k=2;k<line.towers.length;k++)tower(ctx,cord,line.towers[k],k,false,line)
  rails(ctx,cord,line)
  cord.draw()
  const cars=[rollingStock(ctx,0,line,car),rollingStock(ctx,1,line,car)]
  ctx.tick((time,dt,camera)=>{
    const s=progress(time),d=dwelling(time),k=v=>v<=0?0:v>=1?1:v*v*(3-2*v)
    const open=d?k((d.age-.4)/1)*k((d.left-.3)/1):0
    for(const show of cars)show(s,camera.position,open)
  })
  ctx.trams=trams
  ctx.tramDwell=dwelling
  ctx.tramEnds=line.stations.map(({s,y})=>{const [x,,z]=line.world(0,y,s);return {x,z}})
  // The lifts up to the platforms (rides/): the shaft's middle, its street
  // floor and its top one, and how far out the street doors are.
  ;(ctx.lifts??=[]).push(...line.stations.map(({s,y},i)=>{
    const [x,,z]=line.world(0,0,s)
    return {x,z_:z,yaw:line.yaw+(i?Math.PI:0),lo:-19.05,hi:y-7.6,z:i?3.225:2.04}
  }))
}
