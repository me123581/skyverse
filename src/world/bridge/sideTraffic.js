import { Batch, rng } from '../batch.js'
import { motor } from '../street/motors.js'
import { landmarkAir } from './wires.js'

// Cars over the two outer bridges. As on the middle one they run a loop
// that turns over inside the halls at either end, and the streets' own
// fleet draws the near ones (street/fleet.js).
const sizes={sedan:[1.88,1.46,4.6],taxi:[1.88,1.52,4.6],wagon:[1.88,1.64,4.6],van:[2.12,2.27,5.5]}
const paints=[0x35405c,0xa39e97,0x522d42,0x314552,0xe8dec7,0x622442,0x6787a2,0xb85139]
const lanes=[-12.71,-6.33,6.33,12.71]

// The road's height at a chainage, and the same as the shader has it.
export const heightOn=knots=>s=>{
  let i=1
  while(i<knots.length-1&&s>knots[i][0])i++
  const [a,h]=knots[i-1], [z,k]=knots[i]
  return h+(k-h)*Math.max(0,Math.min(1,(s-a)/(z-a)))
}
const f=v=>v.toFixed(4)
const inShader=knots=>knots.slice(1).map(([z,k],i)=>{
  const [a,h]=knots[i]
  return `if(s>=${f(a)}) y=${f(h)}+(s-(${f(a)}))*(${f((k-h)/(z-a))});`
}).join('\n')

export function sideTraffic(ctx,ways) {
  const random=rng(4127), fleet=[], poses=[], bodies=[], older=ctx.roadFleet??[], first=older.length
  const cutoff={value:0}
  for(const [side,{offset,slope,knots}] of ways.entries()) {
    const c=1/Math.hypot(1,slope), ux=slope*c, uz=-c, road=heightOn(knots)
    // Inside the halls' back walls.
    const start=-88, end=840, loop=(end-start)/c
    const b=new Batch()
    for(const lane of lanes) {
      const dir=Math.sign(lane), speed=Math.abs(lane)<9?13.1:9.7
      for(let q=10;q<loop-12;q+=10*(1+Math.round(7*random()**2))) {
        const r=random(), type=r<.12?'van':r<.26?'taxi':r<.46?'wagon':'sedan'
        const paint=type==='taxi'?0xffb22b:paints[Math.floor(random()*paints.length)], [w,h,d]=sizes[type]
        fleet.push({id:first+fleet.length,type,paint,lane,speed,q,side,c,ux,uz,road,start,loop,dir,ox:offset-398*slope})
        poses.push({x:0,y:0,z:0,dx:ux*dir,dz:uz*dir,rise:0,travel:0,brake:0,turn:0,portal:0})
        bodies.push({id:270000+bodies.length,x:0,y:0,z:0,w,h,d,vx:ux*dir*speed,vz:uz*dir*speed,yaw:Math.atan2(ux*dir,uz*dir),
          tag:'car',roof:true,camera:true,player:true,grip:false,slope:0,portal:0})
        b.push(lane,0,-q,dir===1?Math.PI:0)
        motor(b,type,paint,3)
        b.pop()
      }
    }
    // Far off, one drawing of them all slides along the road.
    b.build(ctx,{
      name:'Side bridge · distant traffic '+side,dynamic:true,aerial:landmarkAir,
      uniforms:{sideRange:cutoff},bendDecl:'uniform float sideRange;',
      bend:`
        float lane=wp.x, t=-wp.z;
        float way=sign(lane), middle=way*(abs(lane)<9.?6.33:12.71);
        float turn=floor(t*.1+.5)*10.;
        float q=mod(turn+time*way*(abs(lane)<9.?13.1:9.7),${f(loop)});
        float s=${f(start)}+(q+t-turn)*${f(c)}, y=-19.03;
        ${inShader(knots)}
        vec2 ground=vec2(${f(offset-398*slope)}+${f(slope)}*s+(lane)*${f(c)},-s+lane*${f(slope*c)});
        vec3 there=vec3(ground.x,y+wp.y,ground.y);
        wp=distance(cameraPosition,there)<sideRange ? vec3(0.,-400.,0.) : there;
      `
    })
  }
  let last=-Infinity
  function update(t) {
    if(t===last)return
    last=t
    for(let i=0;i<fleet.length;i++) {
      const a=fleet[i], p=poses[i]
      p.travel=t*a.speed
      let q=a.q+p.travel*a.dir
      q-=a.loop*Math.floor(q/a.loop)
      const s=a.start+q*a.c
      p.x=a.ox+a.ux/a.c*s+a.lane*a.c
      p.z=-s+a.lane*a.ux
      p.y=a.road(s)
      p.rise=a.dir*(a.road(s+.5)-a.road(s-.5))*a.c
    }
  }
  const before=ctx.roadPoses, all=[], visible=new Array(fleet.length)
  ctx.roadFleet=[...older,...fleet]
  ctx.roadPoses=(t,view)=>{
    update(t)
    const eye=view?.position??view
    for(let i=0;i<poses.length;i++) {
      const p=poses[i]
      visible[i]=eye&&(eye.x-p.x)**2+(eye.z-p.z)**2>320*320 ? null : p
    }
    all.length=0
    if(before)all.push(...before(t,view))
    all.push(...visible)
    return all
  }
  const near=[]
  ctx.sideCars=(t,eye)=>{
    update(t)
    near.length=0
    for(let i=0;i<poses.length;i++) {
      const p=poses[i]
      if(eye&&(eye.x-p.x)**2+(eye.z-p.z)**2>108*108)continue
      const m=bodies[i]
      m.x=p.x; m.z=p.z; m.y=p.y+m.h*.5; m.slope=p.rise
      near.push(m)
    }
    return near
  }
  ctx.tick(()=>{cutoff.value=ctx.roadVehicles?300:0})
}
