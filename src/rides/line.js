// The way a bus or a taxi goes from here, and its stops. Plain arithmetic,
// so it runs in tests too. A way is a list of {x, z, dx, dz, s}: where it is
// and which way it faces after s metres.
const {hypot,min,max,sqrt} = Math
const kinds = ['',' Square',' Market',' Corner',' Depot',' Gate',' Arcade',' Terrace']

// `where(t)` gives [x, z, dx, dz] of the vehicle t seconds from now. Waits at
// lights fall away; the way ends where the traffic starts its route afresh.
export function way(where,{long = 1400,seconds = 620,step = .5} = {}) {
  const list = []
  for (let t = 0; t <= seconds; t += step) {
    const at = where(t)
    if (!at) break
    const [x,z,dx,dz] = at, last = list.at(-1)
    if (!last) { list.push({x,z,dx,dz,s:0}); continue }
    const far = hypot(x-last.x,z-last.z)
    if (far > 25) break
    if (far < .4) continue
    list.push({x,z,dx,dz,s:last.s+far})
    if (last.s+far > long) break
  }
  return list
}
export function along(line,s) {
  let a = 0, b = line.length-1
  if (b < 1 || s <= 0) return {...line[0],s:max(0,s)}
  if (s >= line[b].s) return {...line[b]}
  while (b-a > 1) { const m = a+b>>1; if (line[m].s <= s) a = m; else b = m }
  const p = line[a], q = line[b], k = (s-p.s)/(q.s-p.s), dx = p.dx+(q.dx-p.dx)*k, dz = p.dz+(q.dz-p.dz)*k, n = hypot(dx,dz) || 1
  return {x:p.x+(q.x-p.x)*k,z:p.z+(q.z-p.z)*k,dx:dx/n,dz:dz/n,s}
}
// Stops about `gap` metres apart, on straight road only, each with a name of
// its own: `name(x, z, used)` may give the same one twice.
export function stations(line,name = ()=>'',{gap = 165,most = 8} = {}) {
  const out = [], used = new Map()
  let next = 110
  for (let i = 0; i < line.length && out.length < most; i++) {
    const p = line[i], ahead = along(line,p.s+14), back = along(line,p.s-14)
    if (p.s < next || line.at(-1).s < p.s+20) continue
    if (p.dx*ahead.dx+p.dz*ahead.dz < .999 || p.dx*back.dx+p.dz*back.dz < .999) continue
    const plain = name(p.x,p.z,used) || 'City stop', n = (used.get(plain) ?? 0)+1
    used.set(plain,n)
    out.push({x:p.x,z:p.z,s:p.s,name:plain+(kinds[n-1] ?? ' '+n)})
    next = p.s+gap
  }
  return out
}
// One step of driving along it: up to `top`, and to a stand at `end`.
export function roll(me,dt,top,end = Infinity) {
  const left = max(0,end-me.s), may = min(top,sqrt(2*2.4*left),.1+left*2.2)
  me.v = me.v < may ? min(may,me.v+2.2*dt) : max(may,me.v-6*dt)
  me.s = min(end,me.s+me.v*dt)
  if (end-me.s < .004) { me.s = end; me.v = 0 }
  return me
}
