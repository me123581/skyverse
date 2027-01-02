// Where the buses stop, and how the map marks them. Plain arithmetic, so it
// runs in tests too.
// Places on the roads, far enough apart: `list` of {x, z, dx, dz}, going one
// way or the other. Only straight road, and never the same corner twice.
export function spaced(list,gap,taken = []) {
  const out = [], cell = new Map(), key = (x,z) => Math.floor(x/gap)+','+Math.floor(z/gap)
  const put = p => { const k = key(p.x,p.z); (cell.get(k) ?? cell.set(k,[]).get(k)).push(p) }
  taken.forEach(put)
  for (const p of list) {
    if (Math.max(Math.abs(p.dx),Math.abs(p.dz)) < .995) continue
    let near = false
    for (let i = -1; i < 2 && !near; i++) for (let j = -1; j < 2 && !near; j++)
      near = !!cell.get(key(p.x+i*gap,p.z+j*gap))?.some(q=>Math.hypot(q.x-p.x,q.z-p.z) < gap)
    if (near) continue
    put(p); out.push(p)
  }
  return out
}
// Those of `all` that a way passes, going its way, in order: each with `s`.
export function passed(line,all,{off = 5,from = 30,most = 8} = {}) {
  const out = []
  for (const p of all) {
    let best = null, far = off
    for (const q of line) { const d = Math.hypot(q.x-p.x,q.z-p.z); if (d < far && q.dx*p.dx+q.dz*p.dz > .9) { far = d; best = q } }
    if (best && best.s > from) out.push({...p,x:best.x,z:best.z,s:best.s})
  }
  return out.sort((a,b)=>a.s-b.s).filter((p,i,l)=>!i || p.s-l[i-1].s > 40).slice(0,most)
}
