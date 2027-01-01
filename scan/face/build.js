// A face from a few photographs: each view's 468 points are laid over one
// another, every point's depth is worked out from how it moved between views,
// and the photographs are joined into one picture. Plain sums, no library.
import {average,places,triangles} from './mesh.js'

export const COUNT = 468
const clamp = (v,a,b) => Math.max(a,Math.min(b,v))
const smooth = (a,b,x) => { const t = clamp((x-a)/(b-a),0,1); return t*t*(3-2*t) }

// Which points are on the edge, and how many steps each is from it.
export const rim = (()=>{
  const sides = new Map()
  for (let t = 0; t < triangles.length; t += 3) for (let k = 0; k < 3; k++) {
    const a = triangles[t+k], b = triangles[t+(k+1)%3], key = Math.min(a,b)+','+Math.max(a,b)
    sides.set(key,(sides.get(key)||0)+1)
  }
  const near = Array.from({length:COUNT},()=>new Set()), depth = new Int8Array(COUNT).fill(-1)
  for (const [key,n] of sides) {
    const [a,b] = key.split(',').map(Number)
    near[a].add(b); near[b].add(a)
    if (n === 1) depth[a] = depth[b] = 0
  }
  let edge = [...depth.keys()].filter(i=>depth[i] === 0)
  const first = edge
  for (let d = 1; edge.length; d++) edge = edge.flatMap(i=>[...near[i]]).filter(i=>depth[i] < 0 && (depth[i] = d))
  return {near:near.map(s=>[...s]),depth,edge:first}
})()

// The turn, scale and shift that lay points `a` over `b` best (Horn).
export function align(a,b,weight) {
  const ca = [0,0,0], cb = [0,0,0], n = a.length/3
  let sum = 0
  for (let i = 0; i < n; i++) { const w = weight ? weight[i] : 1; sum += w; for (let k = 0; k < 3; k++) { ca[k] += w*a[3*i+k]; cb[k] += w*b[3*i+k] } }
  for (let k = 0; k < 3; k++) { ca[k] /= sum; cb[k] /= sum }
  const S = [[0,0,0],[0,0,0],[0,0,0]]
  let size = 0
  for (let i = 0; i < n; i++) {
    const w = weight ? weight[i] : 1
    for (let r = 0; r < 3; r++) { const p = a[3*i+r]-ca[r]; size += w*p*p; for (let c = 0; c < 3; c++) S[r][c] += w*p*(b[3*i+c]-cb[c]) }
  }
  const [[xx,xy,xz],[yx,yy,yz],[zx,zy,zz]] = S
  const N = [[xx+yy+zz,yz-zy,zx-xz,xy-yx],[yz-zy,xx-yy-zz,xy+yx,zx+xz],[zx-xz,xy+yx,-xx+yy-zz,yz+zy],[xy-yx,zx+xz,yz+zy,-xx-yy+zz]]
  const big = Math.max(...N.map(r=>r.reduce((s,v)=>s+Math.abs(v),0))) || 1
  // Its strongest direction, by multiplying the table with itself.
  let M = N.map((r,i)=>r.map((v,j)=>v/big+(i === j ? 1 : 0)))
  for (let k = 0; k < 24; k++) {
    const P = M.map(r=>M[0].map((_,j)=>r.reduce((s,v,i)=>s+v*M[i][j],0))), top = Math.max(...P.flat().map(Math.abs))
    M = P.map(r=>r.map(v=>v/top))
  }
  let q = [0,1,2,3].map(j=>M.map(r=>r[j])).sort((u,v)=>Math.hypot(...v)-Math.hypot(...u))[0]
  const l = Math.hypot(...q); q = q.map(v=>v/l)
  const [w,x,y,z] = q
  const R = [1-2*(y*y+z*z),2*(x*y-w*z),2*(x*z+w*y),2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x),2*(x*z-w*y),2*(y*z+w*x),1-2*(x*x+y*y)]
  let dot = 0
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) dot += R[3*r+c]*S[c][r]
  const s = dot/(size || 1)
  const turn = p => [0,1,2].map(r=>s*(R[3*r]*p[0]+R[3*r+1]*p[1]+R[3*r+2]*p[2]))
  const c = turn(ca)
  return {R,s,t:cb.map((v,k)=>v-c[k])}
}
const moved = ({R,s,t},p,i) => [0,1,2].map(r=>s*(R[3*r]*p[3*i]+R[3*r+1]*p[3*i+1]+R[3*r+2]*p[3*i+2])+t[r])

// Each point's own way out of the surface.
export function outward(p) {
  const n = new Float64Array(p.length)
  for (let t = 0; t < triangles.length; t += 3) {
    const [a,b,c] = [0,1,2].map(k=>3*triangles[t+k])
    const u = [0,1,2].map(k=>p[b+k]-p[a+k]), v = [0,1,2].map(k=>p[c+k]-p[a+k])
    const m = [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
    for (const at of [a,b,c]) for (let k = 0; k < 3; k++) n[at+k] += m[k]
  }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i],n[i+1],n[i+2]) || 1; for (let k = 0; k < 3; k++) n[i+k] /= l }
  return n
}

function solve(A,b) {
  const det = (m)=>m[0]*(m[4]*m[8]-m[5]*m[7])-m[1]*(m[3]*m[8]-m[5]*m[6])+m[2]*(m[3]*m[7]-m[4]*m[6]), d = det(A)
  return [0,1,2].map(c=>det(A.map((v,i)=>i%3 === c ? b[(i-c)/3] : v))/d)
}
// `views`: each 468 points as the camera saw them, [right, up, nearer] in
// pixels; the first is the one from the front. Returns the face upright, in
// millimetres from between the eyes, and where each camera stood.
export function shape(views) {
  let P = Float64Array.from(views[0])
  let poses = views.map(()=>null)
  for (let pass = 0; pass < 8; pass++) {
    poses = views.map(v=>align(P,v))
    const n = outward(P), next = new Float64Array(P.length)
    for (let i = 0; i < COUNT; i++) {
      const A = new Array(9).fill(0), b = [0,0,0]
      views.forEach((v,k)=>{
        const {R,s,t} = poses[k], facing = R[6]*n[3*i]+R[7]*n[3*i+1]+R[8]*n[3*i+2]
        for (let r = 0; r < 3; r++) {
          // What a camera sees across is sure; how near it is, only a guess.
          const w = (.03+Math.max(0,facing)**2)*(r === 2 ? .04 : 1)/(s*s)
          const row = [s*R[3*r],s*R[3*r+1],s*R[3*r+2]], y = v[3*i+r]-t[r]
          for (let a = 0; a < 3; a++) { b[a] += w*row[a]*y; for (let c = 0; c < 3; c++) A[3*a+c] += w*row[a]*row[c] }
        }
      })
      next.set(solve(A,b),3*i)
    }
    P = next
  }
  // Upright, as the average face is, and 63 mm from eye to eye.
  const up = align(P,average), out = new Float64Array(P.length)
  for (let i = 0; i < COUNT; i++) out.set(moved(up,P,i),3*i)
  const mid = (a,b) => [0,1,2].map(k=>(out[3*a+k]+out[3*b+k])/2)
  const one = mid(33,133), two = mid(362,263), k = 63/Math.hypot(...one.map((v,i)=>v-two[i])), c = one.map((v,i)=>(v+two[i])/2)
  for (let i = 0; i < out.length; i++) out[i] = (out[i]-c[i%3])*k
  return {points:out,poses,raw:P}
}

// `photos[k]`: {data,width,height,points}, points in its own pixels with y
// down. Returns the picture wrapped round the face, and the skin's colour.
export function paint(photos,{poses,raw},size = 512) {
  const n = outward(raw)
  const facing = photos.map((_,k)=>Float64Array.from({length:COUNT},(_,i)=>poses[k].R[6]*n[3*i]+poses[k].R[7]*n[3*i+1]+poses[k].R[8]*n[3*i+2]))
  const look = (ph,x,y,out,o,w) => {
    x = clamp(x,0,ph.width-1.01); y = clamp(y,0,ph.height-1.01)
    const a = x|0, b = y|0, u = x-a, v = y-b, W = ph.width*4, i = b*W+a*4, d = ph.data
    for (let c = 0; c < 3; c++) out[o+c] += w*((d[i+c]*(1-u)+d[i+4+c]*u)*(1-v)+(d[i+W+c]*(1-u)+d[i+W+4+c]*u)*v)
  }
  const spot = (ph,i) => { const o = [0,0,0]; for (const [x,y] of [[0,0],[3,0],[-3,0],[0,3],[0,-3]]) look(ph,ph.points[2*i]+x,ph.points[2*i+1]+y,o,0,.2); return o }
  // One camera may set its light differently as the head turns: even it out.
  const gains = photos.map((ph,k)=>{
    if (!k) return [1,1,1]
    const a = [0,0,0], b = [0,0,0]
    for (let i = 0; i < COUNT; i++) if (facing[k][i] > .45 && facing[0][i] > .45) { const p = spot(photos[0],i), q = spot(ph,i); for (let c = 0; c < 3; c++) { a[c] += p[c]; b[c] += q[c] } }
    return a.map((v,c)=>b[c] ? clamp(v/b[c],.7,1.45) : 1)
  })
  const weight = (k,i) => k ? Math.max(0,facing[k][i])**3*smooth(.8,.45,facing[0][i]) : Math.max(.002,facing[0][i])**2
  // Cheeks, forehead and chin: the plain skin.
  const plain = [50,280,205,425,101,330,151,9,108,337,69,299,199].map(i=>spot(photos[0],i)).sort((a,b)=>a[0]+a[1]+a[2]-b[0]-b[1]-b[2]).slice(3,-3)
  const skin = [0,1,2].map(c=>Math.round(plain.reduce((s,p)=>s+p[c],0)/plain.length))
  const data = new Uint8ClampedArray(size*size*4), edge = [1,.55,.15]
  const bare = i => edge[rim.depth[i]] ?? 0
  for (let i = 0; i < data.length; i += 4) { data[i] = skin[0]; data[i+1] = skin[1]; data[i+2] = skin[2]; data[i+3] = 255 }
  const w = photos.map((_,k)=>Float64Array.from({length:COUNT},(_,i)=>weight(k,i))), out = [0,0,0]
  for (let t = 0; t < triangles.length; t += 3) {
    const [a,b,c] = triangles.slice(t,t+3), X = [a,b,c].map(i=>places[2*i]*size), Y = [a,b,c].map(i=>places[2*i+1]*size)
    const area = (X[1]-X[0])*(Y[2]-Y[0])-(X[2]-X[0])*(Y[1]-Y[0])
    if (!area) continue
    for (let y = Math.max(0,Math.floor(Math.min(...Y))-1); y <= Math.min(size-1,Math.ceil(Math.max(...Y))+1); y++)
      for (let x = Math.max(0,Math.floor(Math.min(...X))-1); x <= Math.min(size-1,Math.ceil(Math.max(...X))+1); x++) {
        const px = x+.5, py = y+.5
        let B = ((px-X[0])*(Y[2]-Y[0])-(X[2]-X[0])*(py-Y[0]))/area, C = ((X[1]-X[0])*(py-Y[0])-(px-X[0])*(Y[1]-Y[0]))/area, A = 1-B-C
        if (Math.min(A,B,C) < -.02) continue
        out[0] = out[1] = out[2] = 0
        let sum = 0
        for (let k = 0; k < photos.length; k++) {
          const m = Math.max(0,A*w[k][a]+B*w[k][b]+C*w[k][c])
          if (m < 1e-5) continue
          const p = photos[k].points, one = [0,0,0]
          look(photos[k],A*p[2*a]+B*p[2*b]+C*p[2*c],A*p[2*a+1]+B*p[2*b+1]+C*p[2*c+1],one,0,1)
          for (let q = 0; q < 3; q++) out[q] += m*one[q]*gains[k][q]
          sum += m
        }
        const fade = clamp(A*bare(a)+B*bare(b)+C*bare(c),0,1), at = 4*(y*size+x)
        for (let q = 0; q < 3; q++) data[at+q] = sum ? out[q]/sum*(1-fade)+skin[q]*fade : skin[q]
      }
  }
  return {data,size,skin}
}

// How far the head is turned, in degrees: to its own left, and up.
export function turned(p) {
  const {R} = align(average,p), deg = 180/Math.PI
  return {left:Math.atan2(R[2],R[8])*deg,up:Math.asin(clamp(R[5],-1,1))*deg}
}

// What travels from the phone to the game, and the check that it is a face.
export const pack = ({points,skin,texture,face,hair = null}) => ({kind:'skyverse-face',v:1,points:Array.from(points,v=>Math.round(v*100)),skin,texture,face,hair})
const isPicture = v => typeof v === 'string' && v.length < 3e6 && /^data:image\/(jpeg|png|webp);base64,[\w+/=]+$/.test(v)
export function unpack(v) {
  if (v?.kind !== 'skyverse-face' || v.v !== 1 || !Array.isArray(v.points) || v.points.length !== 3*COUNT || !v.points.every(n=>Number.isInteger(n) && Math.abs(n) < 30000) ||
    !Array.isArray(v.skin) || v.skin.length !== 3 || !v.skin.every(n=>Number.isInteger(n) && n >= 0 && n < 256) || !isPicture(v.texture) || !isPicture(v.face)) return null
  return {points:Float32Array.from(v.points,n=>n/100),skin:v.skin,texture:v.texture,face:v.face,hair:v.hair ?? null}
}
