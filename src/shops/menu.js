// What the shops are and what they sell. Plain data and arithmetic, so it
// runs in tests too.
export const SLICES = 6
// Each food is a few layers, cut across into slices: a bite takes one away.
// [height from its base, thickness, radius, colour, shape]
export const foods = {
  burger:{name:'burger',layers:[[0,.022,.07,0xc9793a,'disc'],[.022,.016,.076,0x6a2f26,'disc'],[.038,.007,.08,0xf7c43c,'disc'],[.045,.009,.082,0x62a53f,'disc'],[.054,.04,.072,0xdd8f45,'dome']]},
  cheese:{name:'double cheeseburger',layers:[[0,.02,.07,0xc9793a,'disc'],[.02,.015,.076,0x6a2f26,'disc'],[.035,.006,.08,0xf7c43c,'disc'],[.041,.015,.076,0x6a2f26,'disc'],[.056,.006,.08,0xf7c43c,'disc'],[.062,.04,.072,0xdd8f45,'dome']]},
  hotdog:{name:'hot dog',layers:[[0,.03,.095,0xd9964c,'bar'],[.018,.03,.11,0xa63c2a,'rod'],[.046,.006,.09,0xf7c43c,'rod']]},
  pizza:{name:'slice of pizza',layers:[[0,.012,.11,0xd9964c,'slice'],[.012,.007,.1,0xf7c43c,'slice'],[.018,.006,.06,0xb5382a,'slice']]},
  doughnut:{name:'doughnut',layers:[[0,.028,.066,0xd9964c,'ring'],[.028,.012,.062,0xf08fb0,'ring']]},
  berries:{name:'box of strawberries',layers:[[0,.02,.075,0xd8332f,'dome'],[.014,.05,.06,0xe2443c,'dome'],[.056,.012,.03,0x4f9a3b,'disc']]},
  taco:{name:'taco',layers:[[0,.05,.085,0xe9b24a,'bar'],[.045,.012,.075,0x62a53f,'rod'],[.055,.01,.07,0xc9432f,'rod']]},
  fries:{name:'box of fries',layers:[[0,.07,.05,0xd8332f,'bar'],[.065,.045,.045,0xf7c43c,'bar'],[.1,.02,.03,0xf2b53a,'rod']]},
  shake:{name:'strawberry milkshake',drink:true,layers:[[0,.11,.036,0xf7a6b8,'disc'],[.11,.03,.04,0xfff3ec,'dome'],[.135,.012,.012,0xd8332f,'dome']]},
  cola:{name:'cold cola',drink:true,layers:[[0,.1,.034,0xd8332f,'disc'],[.03,.03,.035,0xfff3dc,'disc'],[.1,.008,.037,0xfff3dc,'disc'],[.108,.05,.006,0x2f9c95,'disc']]},
  pancakes:{name:'stack of pancakes',layers:[[0,.014,.08,0xd9964c,'disc'],[.015,.014,.076,0xe9b268,'disc'],[.03,.014,.08,0xd9964c,'disc'],[.045,.006,.06,0x8a4a22,'disc'],[.051,.014,.018,0xffe9a0,'bar']]},
  noodles:{name:'bowl of noodles',layers:[[0,.05,.075,0x2f6fa0,'disc'],[.05,.012,.068,0xf0cf7c,'disc'],[.06,.012,.04,0xc9432f,'rod'],[.06,.008,.05,0x62a53f,'rod']]},
  popcorn:{name:'box of popcorn',layers:[[0,.09,.05,0xd8332f,'bar'],[.03,.03,.051,0xfff3dc,'bar'],[.088,.045,.052,0xffeeb8,'dome']]},
  ice:{name:'ice cream',layers:[[0,.06,.03,0xd39a55,'disc'],[.06,.05,.05,0xffe3c8,'dome'],[.1,.045,.04,0xf08fb0,'dome']]}
}
// Half as deep as a layer goes at x across it, and how tall it is there.
export function cross([,h,r,,shape],x) {
  const k = x/r
  if (Math.abs(k) >= 1) return null
  const round = Math.sqrt(1-k*k)
  if (shape === 'bar') return {z:.032,h}
  if (shape === 'rod') return {z:.015,h}
  if (shape === 'slice') return {z:.062*(1-(k+1)/2)+.004,h}
  return {z:r*round,h:shape === 'dome' ? h*(.45+.55*round) : h}
}
// The boxes of slice i, from the far side to the mouth: {x,y,z,w,h,d,color}.
export function slice(food,i) {
  const R = Math.max(...food.layers.map(l=>l[2])), w = 2*R/SLICES, x = -R+(i+.5)*w, out = []
  for (const layer of food.layers) {
    const c = cross(layer,x)
    if (!c) continue
    const hole = layer[4] === 'ring' && Math.abs(x) < layer[2]*.4 ? layer[2]*.4 : 0
    if (!hole) out.push({x,y:layer[0]+c.h/2,z:0,w:w*.98,h:c.h,d:c.z*2,color:layer[3]})
    else for (const s of [-1,1]) out.push({x,y:layer[0]+c.h/2,z:s*(c.z+hole)/2,w:w*.98,h:c.h,d:c.z-hole,color:layer[3]})
  }
  return out
}
export const kinds = {
  burger:{mark:'food',names:['Bun Voyage'],sells:['burger','cheese','hotdog','fries','shake','cola'],color:0xd8432f,hi:'Hi! Welcome to Bun Voyage!'},
  doughnut:{mark:'food',names:['The Hole Story'],sells:['doughnut','pancakes','ice','shake','cola'],color:0xd9668c,hi:'Hi! Everything is fresh today!'},
  pizza:{mark:'food',names:['A Slice Above'],sells:['pizza','noodles','fries','cola'],color:0x2f7d4f,hi:'Hello hello! Hot out of the oven!'},
  berries:{mark:'food',names:['Berry Good'],sells:['berries','ice','pancakes','shake'],color:0xc2334a,hi:'Hi there! Picked this morning!'},
  taco:{mark:'food',names:['Taco Tower'],sells:['taco','noodles','hotdog','cola'],color:0xd98a24,hi:'Hey! Good to see you!'},
  clothes:{mark:'clothes',names:['Thread Count'],color:0x3b5fa8,hi:'Hi! Try on anything you like.'},
  mart:{mark:'store',names:['Corner Pocket'],sells:['hotdog','berries','doughnut','noodles','cola'],color:0x2b8a8a,hi:'Hi! Come on in.'},
  fair:{mark:'fair',names:['Cloudtop Fair'],color:0xe8674f,hi:''},
  cinema:{mark:'cinema',names:['The Big Picture'],sells:['popcorn','hotdog','cola'],color:0x6b3fa0,hi:'Hi! Sit anywhere. The film is starting.'}
}
const order = ['burger','fair','clothes','mart','cinema','doughnut','pizza','mart','clothes','berries','taco','mart','burger','clothes','pizza','cinema','ice']
// One shop wherever there is a street and no other within `apart` metres.
export function sites(points,apart = 260) {
  const grid = new Map(), out = [], key = (x,z) => Math.floor(x/apart)+','+Math.floor(z/apart)
  for (const p of [...points].sort((a,b)=>a.x-b.x || a.z-b.z)) {
    const i = Math.floor(p.x/apart), j = Math.floor(p.z/apart)
    let near = false
    for (let a = i-1; a <= i+1 && !near; a++) for (let b = j-1; b <= j+1 && !near; b++) near = (grid.get(a+','+b) ?? []).some(q=>Math.hypot(q.x-p.x,q.z-p.z) < apart)
    if (near) continue
    const k = key(p.x,p.z); if (!grid.has(k)) grid.set(k,[])
    const kind = kinds[order[out.length%order.length]] ? order[out.length%order.length] : 'burger'
    const site = {x:p.x,z:p.z,dx:p.dx,dz:p.dz,kind,name:kinds[kind].names[0]}
    grid.get(k).push(site); out.push(site)
  }
  return out
}
// A fight in a shop: the robbers come at the hero one blow at a time.
// me and each robber are {x, z}; returns what just happened, for show.
export const REACH = 1.75
export function brawl(crew,me,dt,walk) {
  const news = []
  crew.forEach((r,i)=>{
    if (r.down) return
    r.hurt = Math.max(0,(r.hurt ?? 0)-dt); r.next = (r.next ?? 1.6+i*.9)-dt
    const dx = me.x-r.x, dz = me.z-r.z, d = Math.hypot(dx,dz) || 1
    if (r.hurt > 0) return
    if (d > 1.15+i*.12) walk(r,dx/d*1.5*dt,dz/d*1.5*dt)
    else if (r.next <= 0) { r.next = 2.1+i*.5; news.push({type:'hit',by:r,x:dx/d,z:dz/d}) }
  })
  return news
}
export function strike(crew,me,walk) {
  let best = null, far = REACH
  for (const r of crew) if (!r.down) { const d = Math.hypot(r.x-me.x,r.z-me.z); if (d < far) { far = d; best = r } }
  if (!best) return null
  const d = far || 1
  best.hp--; best.hurt = .55; best.next = Math.max(best.next ?? 0,1.1)
  walk(best,(best.x-me.x)/d*.7,(best.z-me.z)/d*.7)
  if (best.hp <= 0) best.down = true
  return best
}
