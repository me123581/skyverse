// Cloudtop Fair: how its games are played. Plain arithmetic, so it runs in
// tests too. Metres in the park's own frame; the way in is towards +Z.
const {sin,cos,PI,hypot,atan2,min,max,abs,sign} = Math
export const LAPS = 3, WIDE = 3.6, PAR = 46
// The kart track: a wandering ring right round the park.
export const track = a => [(33+4*sin(3*a))*sin(a),-4+(36+4*cos(2*a+.6))*cos(a)]
export const heading = a => { const [x,z] = track(a-.01), [u,v] = track(a+.01); return atan2(-(u-x),-(v-z)) }
export function nearest(x,z,guess) {
  let best = guess, far = Infinity
  for (const [reach,step] of [[.35,.05],[.05,.005]]) { const mid = best; for (let a = mid-reach; a <= mid+reach; a += step) { const [u,v] = track(a), d = hypot(u-x,v-z); if (d < far) { far = d; best = a } } }
  return {a:best,d:far}
}
export const kart = (side = 0) => { const [x,z] = track(0), yaw = heading(0); return {x:x+cos(yaw)*side,z:z-sin(yaw)*side,yaw,speed:0,a:0,lap:0,t:0,done:false} }
export function steer(k,{gas = 0,turn = 0},dt) {
  if (k.done) { k.speed *= Math.exp(-2*dt) }
  const top = 20, push = k.done ? 0 : gas
  k.speed += (push > 0 ? 13*push*(1-k.speed/top) : push < 0 ? k.speed > .3 ? -24 : -5*(1+k.speed/5) : -3.2*sign(k.speed)*min(1,abs(k.speed)))*dt
  k.yaw -= turn*2.1*min(1,abs(k.speed)/7)*(k.speed < 0 ? -1 : 1)*dt
  k.x -= sin(k.yaw)*k.speed*dt; k.z -= cos(k.yaw)*k.speed*dt
  const n = nearest(k.x,k.z,k.a)
  // The soft wall at the edge turns a kart back along the track.
  if (n.d > WIDE) { const [u,v] = track(n.a), s = WIDE/n.d; k.x = u+(k.x-u)*s; k.z = v+(k.z-v)*s; k.speed *= Math.exp(-2.2*dt); const d = heading(n.a)-k.yaw; k.yaw += atan2(sin(d),cos(d))*min(1,3*dt); k.bump = true } else k.bump = false
  k.a = n.a
  if (!k.done) { k.t += dt; if (k.a >= 2*PI*LAPS) k.done = true }
  k.lap = min(LAPS,max(1,Math.floor(k.a/(2*PI))+1))
  return k
}
// A run to race against, kept as rows of [time, x, z, heading].
export const pace = () => Array.from({length:PAR*5+1},(_,i)=>{ const t = i/5, a = 2*PI*LAPS*max(0,t-.6)/(PAR-.6), [x,z] = track(a); return [t,x,z,heading(a)] })
export const good = r => Array.isArray(r) && r.length > 20 && r.length < 3000 && r.every(q=>Array.isArray(q) && q.length === 4 && q.every(Number.isFinite))
export function ghost(rows,t) {
  let lo = 0, hi = rows.length-1
  while (lo < hi) { const m = lo+hi>>1; if (rows[m][0] < t) lo = m+1; else hi = m }
  const b = rows[lo], a = rows[max(0,lo-1)], k = b === a ? 1 : min(1,max(0,(t-a[0])/(b[0]-a[0]))), d = b[3]-a[3]
  return {x:a[1]+(b[1]-a[1])*k,z:a[2]+(b[2]-a[2])*k,yaw:a[3]+atan2(sin(d),cos(d))*k}
}
// The rope gallery: nine boards sliding on three rails.
export const TIME = 30
export const boards = () => Array.from({length:9},(_,i)=>({row:i/3|0,i:i%3,down:0,gold:i === 7}))
export const place = (b,t) => ({x:-16.2,y:1.3+b.row*1.15,z:-4+(b.i-1)*2.6+1.1*sin(t*(.9+b.row*.35)+b.row*2)})
// The board nearest to where one looks, from the eye, if near enough.
export function aim(list,t,eye,dir) {
  let best = null, far = .075
  for (const b of list) {
    if (b.down > 0) continue
    const p = place(b,t), x = p.x-eye.x, y = p.y-eye.y, z = p.z-eye.z, l = hypot(x,y,z), dot = (x*dir.x+y*dir.y+z*dir.z)/l, off = Math.acos(min(1,dot))
    if (off < far) { far = off; best = b }
  }
  return best
}
// The hammer: a needle that swings, and how high the puck goes for it.
export const needle = t => abs(((t*1.15)%2)-1)
export const lift = n => Math.round(100*(1-n)**.8)
export const wheel = {x:0,y:10.2,z:-17,r:8.6,cars:10,time:42}
export const gondola = (i,turn) => { const a = turn+i*2*PI/wheel.cars; return {x:wheel.x+sin(a)*wheel.r,y:wheel.y-cos(a)*wheel.r,z:wheel.z} }
