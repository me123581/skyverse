// The hair in a photograph from the front, measured: its colour, how thick it
// stands over the head and beside it, how far it hangs, how much of the
// forehead it covers and how curly it is. `mask` is 1 where a pixel is hair;
// `points` are the face's own, in the picture's pixels, y down.
const clamp = (v,a,b) => Math.max(a,Math.min(b,v))
// From between the eyes to the top of a bare head, and to its side.
const CROWN = 112, WIDE = 74
export function measure({data,width,height,mask,points}) {
  const mid = (a,b) => [(points[2*a]+points[2*b])/2,(points[2*a+1]+points[2*b+1])/2], one = mid(33,133), two = mid(362,263)
  const dx = two[0]-one[0], dy = two[1]-one[1], gap = Math.hypot(dx,dy), k = gap/63
  if (!(gap > 8)) return null
  // A chart in millimetres, upright with the face: x across, y up from the eyes.
  const cx = (one[0]+two[0])/2, cy = (one[1]+two[1])/2, ux = dx/gap*Math.sign(dx || 1), uy = dy/gap*Math.sign(dx || 1)
  const spot = (x,y) => { const px = Math.round(cx+k*(x*ux+y*uy)), py = Math.round(cy+k*(x*uy-y*ux)); return px >= 0 && py >= 0 && px < width && py < height ? py*width+px : -1 }
  const hair = (x,y) => { const i = spot(x,y); return i >= 0 && mask[i] === 1 }
  let over = 0, all = 0
  for (let y = 60; y < 110; y += 4) for (let x = -50; x <= 50; x += 4) { all++; if (hair(x,y)) over++ }
  const colours = [[],[],[]]
  for (let y = -240; y < 210; y += 5) for (let x = -170; x <= 170; x += 5) if (hair(x,y) && hair(x-4,y) && hair(x+4,y) && hair(x,y+4)) { const i = 4*spot(x,y); for (let c = 0; c < 3; c++) colours[c].push(data[i+c]) }
  const rgb = colours.map(l=>l.sort((a,b)=>a-b)[l.length>>1] ?? 60)
  if (over < .12*all || colours[0].length < 25) return {rgb,bald:true,top:2,side:2,end:null,curl:0,front:0}
  const middle = l => l.sort((a,b)=>a-b)[l.length>>1]
  const tops = [], sides = [], ends = []
  for (let x = -24; x <= 24; x += 4) { let y = 230; while (y > 50 && !hair(x,y)) y -= 2; tops.push(y) }
  for (let y = 5; y <= 50; y += 5) for (const s of [-1,1]) { let x = 190; while (x > 40 && !hair(s*x,y)) x -= 2; sides.push(x) }
  // Two fingers of hair at least, on either side, unbroken down from the ear.
  for (const s of [-1,1]) {
    let end = 0, lost = 0, cut = false
    for (let y = -20; y > -330 && lost < 18; y -= 3) {
      let n = 0, seen = 0
      for (let x = 40; x <= 170; x += 3) { if (spot(s*x,y) >= 0) seen++; if (hair(s*x,y)) n++ }
      if (!seen) { cut = lost < 6; break }
      if (n >= 3) { end = -y; lost = 0 } else lost += 3
    }
    ends.push(cut && end ? Math.max(end,190) : end)
  }
  const long = Math.max(...ends)
  let covered = 0, brow = 0
  for (let y = 30; y <= 52; y += 3) for (let x = -32; x <= 32; x += 4) { brow++; if (hair(x,y)) covered++ }
  // Straight hair runs one way from place to place; curls run every way.
  const light = (x,y) => { const i = 4*spot(x,y); return i < 0 ? 0 : .3*data[i]+.59*data[i+1]+.11*data[i+2] }
  let straight = 0, weight = 0
  for (let Y = -160; Y < 190; Y += 10) for (let X = -130; X <= 130; X += 10) {
    if (!hair(X-6,Y-6) || !hair(X+6,Y+6) || !hair(X+6,Y-6) || !hair(X-6,Y+6)) continue
    let xx = 0, yy = 0, xy = 0
    for (let y = Y-5; y <= Y+5; y += 1.25) for (let x = X-5; x <= X+5; x += 1.25) { const gx = light(x+1.25,y)-light(x-1.25,y), gy = light(x,y+1.25)-light(x,y-1.25); xx += gx*gx; yy += gy*gy; xy += gx*gy }
    const sum = xx+yy; if (sum < 300) continue
    straight += Math.sqrt(sum)*Math.hypot(xx-yy,2*xy)/sum; weight += Math.sqrt(sum)
  }
  return {rgb,bald:false,top:Math.round(clamp(middle(tops)-CROWN,3,90)),side:Math.round(clamp(middle(sides)-WIDE,2,80)),
    end:long > 48 ? Math.round(clamp(long,48,330)) : null,front:+(covered/brow).toFixed(2),curl:weight ? +clamp((.62-straight/weight)/.32,0,1).toFixed(2) : 0}
}
