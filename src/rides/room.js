// The inside of something that moves: where its walls are and how one walks
// about in it. Plain arithmetic, so it runs in tests too. A room is
// {x0, x1, z0, z1, top, block}: metres in the vehicle's own frame, up from its
// floor; `block` lists what stands in the way as [x0, z0, x1, z1].
const {sin,cos,abs,min,max} = Math

// A frame is {x, y, z, yaw}: y at the floor, turned as three.js turns a mesh.
export const outward = (f,x,z) => [f.x+cos(f.yaw)*x+sin(f.yaw)*z,f.z+cos(f.yaw)*z-sin(f.yaw)*x]
export const inward = (f,x,z) => { const u = x-f.x, v = z-f.z; return [cos(f.yaw)*u-sin(f.yaw)*v,sin(f.yaw)*u+cos(f.yaw)*v] }

const R = .27
const free = (r,x,z) => x >= r.x0+R-1e-9 && x <= r.x1-R+1e-9 && z >= r.z0+R-1e-9 && z <= r.z1-R+1e-9 &&
  !r.block?.some(([a,b,c,d])=>x > a-R && x < c+R && z > b-R && z < d+R)
// One step of (dx, dz): along a wall or a seat where it cannot go through.
export function walk(room,me,dx,dz) {
  const x = min(room.x1-R,max(room.x0+R,me.x+dx)), z = min(room.z1-R,max(room.z0+R,me.z+dz))
  if (free(room,x,z)) { me.x = x; me.z = z }
  else if (free(room,x,me.z)) me.x = x
  else if (free(room,me.x,z)) me.z = z
  return me
}
// The nearest place to stand to a point, looked for on a fine grid.
export function stand(room,x,z) {
  let best = null, far = Infinity
  for (let u = room.x0+R; u <= room.x1-R+1e-9; u += .1) for (let v = room.z0+R; v <= room.z1-R+1e-9; v += .1) {
    const d = (u-x)**2+(v-z)**2
    if (d < far && free(room,u,v)) { far = d; best = {x:u,z:v} }
  }
  return best
}
// What holds the feet up and keeps the view in: a floor, a ceiling, four
// walls. Only the floor is felt by the body; walk() minds the rest.
export function shell(room,f,id,v = {}) {
  const w = room.x1-room.x0, d = room.z1-room.z0, cx = (room.x0+room.x1)/2, cz = (room.z0+room.z1)/2, T = .3
  const part = (i,x,z,y,w,h,d,player) => {
    const [wx,wz] = outward(f,x,z)
    return {id:id+i,x:wx,y:f.y+y,z:wz,w,h,d,yaw:f.yaw,vx:v.x||0,vy:v.y||0,vz:v.z||0,tag:'room',camera:true,player,roof:player,grip:false,r:0}
  }
  return [part(0,cx,cz,-T/2,w+.4,T,d+.4,true),part(1,cx,cz,room.top+T/2,w+.4,T,d+.4,false),
    part(2,room.x0-T/2,cz,room.top/2,T,room.top,d,false),part(3,room.x1+T/2,cz,room.top/2,T,room.top,d,false),
    part(4,cx,room.z0-T/2,room.top/2,w,room.top,T,false),part(5,cx,room.z1+T/2,room.top/2,w,room.top,T,false)]
}
// How far up a lift is after t seconds of a trip of `height` metres, 0 to 1,
// easing off and in, and how long the trip takes.
export const tripTime = height => 2.2+height/9
export const lifted = (t,height) => { const k = min(1,max(0,t/tripTime(height))); return k*k*(3-2*k) }
