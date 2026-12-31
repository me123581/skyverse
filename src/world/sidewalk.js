import { passing } from './sidewalk/match.js'
import { routes } from './sidewalk/routes.js'
import { company } from './sidewalk/company.js'
import { shade } from './sidewalk/shade.js'

export function sidewalk(ctx){
  const outside=[]
  const people=routes(ctx,passing(ctx),outside)
  const cast=company(ctx)
  const draw=shade(ctx,cast.count)
  // Who is in view, for the missions' talk.
  const seen=(t,dt,camera,player)=>ctx.passers=people(t,dt,camera,player)
  // The capture build can count who is drawn each frame (ctx.census).
  ctx.tick(typeof __CAPTURE__!=='undefined'&&__CAPTURE__ ? (t,dt,camera,player)=>{
    const list=seen(t,dt,camera,player)
    ctx.census?.walkers(list,ctx.low)
    draw(t,list,cast,outside)
  } : (t,dt,camera,player)=>draw(t,seen(t,dt,camera,player),cast,outside))
}
