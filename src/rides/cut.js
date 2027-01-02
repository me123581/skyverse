// Cuts a box out of a body's side, so its own panel can open as a door. Works
// on triangles alone: what lies inside each box becomes a piece of its own,
// and the rest stays. `soup` is {position:{size,array}, …, index}; boxes are
// [x0, y0, z0, x1, y1, z1] in the body's own metres.
const lerp = (a,b,t) => a.map((v,i)=>v+(b[i]-v)*t)

export function cut(soup,boxes,drop = ()=>false) {
  const names = Object.keys(soup.attributes), sizes = names.map(n=>soup.attributes[n].size), pos = names.indexOf('position')
  const at = sizes.map((_,i)=>sizes.slice(0,i).reduce((a,b)=>a+b,0)), P = at[pos]
  const read = i => names.flatMap((n,k)=>Array.from({length:sizes[k]},(_,j)=>soup.attributes[n].array[i*sizes[k]+j]))
  const count = soup.index ? soup.index.length : soup.attributes.position.array.length/3, pieces = [[],...boxes.map(()=>[])]
  const fan = (list,poly) => { for (let i = 1; i+1 < poly.length; i++) list.push(poly[0],poly[i],poly[i+1]) }
  // Either side of one plane: below the limit, and above it.
  function halves(poly,axis,limit) {
    const low = [], high = []
    poly.forEach((a,i)=>{
      const b = poly[(i+1)%poly.length], da = a[P+axis]-limit, db = b[P+axis]-limit
      if (da <= 0) low.push(a)
      if (da >= 0) high.push(a)
      if (da*db < 0) { const m = lerp(a,b,da/(da-db)); low.push(m); high.push(m) }
    })
    return [low.length > 2 ? low : null,high.length > 2 ? high : null]
  }
  for (let t = 0; t < count; t += 3) {
    const tri = [0,1,2].map(k=>read(soup.index ? soup.index[t+k] : t+k))
    let rest = [tri]
    boxes.forEach((box,b)=>{
      const next = []
      for (const poly of rest) {
        const clear = [0,1,2].some(k=>poly.every(v=>v[P+k] <= box[k]) || poly.every(v=>v[P+k] >= box[k+3]))
        if (clear) { next.push(poly); continue }
        let inside = poly
        for (let k = 0; k < 3 && inside; k++) {
          const [low,mid] = halves(inside,k,box[k])
          if (low) next.push(low)
          if (!mid) { inside = null; break }
          const [kept,high] = halves(mid,k,box[k+3])
          if (high) next.push(high)
          inside = kept
        }
        if (inside && !drop(tri.map(v=>names.reduce((o,n,k)=>(o[n] = v.slice(at[k],at[k]+sizes[k]),o),{})))) fan(pieces[b+1],inside)
      }
      rest = next
    })
    for (const poly of rest) fan(pieces[0],poly)
  }
  return pieces.map(list=>Object.fromEntries(names.map((n,k)=>{
    const array = new soup.attributes[n].array.constructor(list.length*sizes[k])
    list.forEach((v,i)=>{ for (let j = 0; j < sizes[k]; j++) array[i*sizes[k]+j] = v[at[k]+j] })
    return [n,array]
  })))
}
