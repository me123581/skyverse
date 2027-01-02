import { build } from './borough/build.js'
import { Block } from './borough/plan.js'
import { atlas } from './borough/atlas.js'
import { fronts } from './borough/fronts.js'
import { shop } from './borough/shop.js'
import { makeLetter } from './borough/letter.js'
import { iron, makeIron } from './borough/iron.js'
import { attic } from './borough/attic.js'
import { yards } from './borough/yards.js'
import { makePark } from './borough/parks.js'
import { row, printYard, court, hotel, hall } from './borough/press/streets.js'
import { shaft, curve, parallels } from './borough/press/slabs.js'
import { parcel, ward } from './downtown/plan.js'
import { raise } from './heights/houses.js'
import { gardens } from './heights/gardens.js'
import { block as houses } from './heights/plan.js'
import { landing } from './blocks/distance/slipways.js'
import { Batch, rng } from './batch.js'
import { annex, inPark, reach as area, reaches } from './street/map.js'

// The reaches: as much city again on either side of the old one. Each has a
// downtown of its own in the middle, lofts round it and row houses at the
// ends, drawn from the same lots as the rest in an order of their own. They
// are built as the camera comes near, a few blocks at a time.
const names = ['oak','currant','print','lilac','cane','bay','bottle','apricot','dusk']
const lofts = [[row,33,48],[printYard,52,84],[hall,56,80],[hotel,88,118],[court,54,68],[curve,112,150],[parallels,104,140],[shaft,128,176]]
const signs = ['ALDER','ROWAN','HAZEL','LINDEN']

export function use(k, n) {
  const c = Math.abs(k)-area.first, roll = rng(70423+k*9173+n*3571)
  if (n < area.over.old) return Math.hypot(k*.8,(n-area.over.old+3)*1.3)+roll()*3 < 9 ? 'towers' : roll() < .6 ? 'lofts' : 'houses'
  const d = Math.hypot(c-10.5,(n-(n < -1 ? -13 : k < 0 ? 12 : 8))*.9)+roll()*2.4
  return d < 5.6 ? 'towers' : d < 10.5 || n < 1 || roll() < .25 ? 'lofts' : 'houses'
}

// A lot of the towers or the row houses inland, planned by its old address.
function lent(p, k, n, plan) {
  const {k:own,n:row} = p
  p.k = k
  p.n = n
  plan(p)
  p.k = own
  p.n = row
}

// The two distant bridges come down in the reaches: their ramps keep their ground.
const underRamp = (k, n) => {
  if (n < -1) {
    const x = z => k > 0 ? 1482-.199*(z+662) : -1437+.253*(z+662), z = 74*n-2
    return n >= -11 && Math.abs(x(z)-82*k-12) < 50
  }
  if (n > 1) return false
  const {x} = landing(Math.sign(k)), z = n === -1 ? -82.5 : 74*n-2
  return Math.min(Math.abs(x(z-27)-82*k-12),Math.abs(x(z+27)-82*k-12),Math.abs(x(z)-82*k-12)) < 46
}

export function* sites(ctx) {
  for (const [k,n] of reaches()) {
    const roll = rng(5501+k*6007+n*911), kind = underRamp(k,n) ? 'ramp' : use(k,n)
    const at = (from,to) => from+Math.floor(roll()*(to-from+1))
    let p
    if (kind === 'towers') {
      let a, b
      do { a = at(annex.downtown.west,annex.downtown.east); b = at(annex.north,annex.south) } while (inPark(a,b))
      p = new Block(ctx,k,n,ward(a,b))
      lent(p,a,b,parcel)
    } else if (kind === 'houses') {
      let plan
      do plan = houses(at(annex.heights.west,annex.heights.east),at(annex.north,annex.south))
      while (plan.square || plan.church || plan.school)
      p = new Block(ctx,k,n,'garden')
      p.activity = (f,avenue) => avenue ? .74 : .05
      raise(p,plan)
      gardens(p,{...plan,trees:[]})
    } else {
      p = new Block(ctx,k,n,'press')
      if (kind === 'lofts') {
        const [make,low,high] = lofts[at(0,lofts.length-1)]
        make(at(0,3),names[at(0,names.length-1)],at(low,high),at(0,3),signs[at(0,3)])(p)
      }
    }
    p.chunk = (k < 0 ? 'West' : 'East')+' Reach '+Math.floor((Math.abs(k)-11)/6)+'.'+Math.floor((n+1)/6)
    yield p
  }
  // The ramps themselves, to run on and under.
  for (const sign of [-1,1]) {
    const {yaw,point} = landing(sign), turn = Math.atan(11.03/55)
    const deck = (a,b,y,slope) => {
      const [x,,z] = point(0,0,(a+b)/2)
      ctx.solid(x,y-.5,z,31,1,(b-a)/Math.cos(yaw),{yaw,slope,tag:'bridge'})
    }
    // Filled ground under it, but for the cross street's way through.
    const fill=(a,b,top)=>{ const [x,,z]=point(0,0,(a+b)/2); ctx.solid(x,(top-19.2)/2,z,30.8,top+19.2,b-a,{yaw,tag:'bridge'}) }
    fill(15,27,-11.6)
    fill(43,58,-17.8)
    deck(15,70,-8-11.03/2,-Math.tan(turn))
  }
}

// The opposite bank beside the old blocks: its ground, a walk along the
// river with planters, benches and a rail.
function bank(ctx) {
  const b = new Batch(), {quay,top} = area.over, y = -19.2
  const stone = [0xaf9a8b,0xa08c86,0xb8a594], iron = 0x3b3f58, wood = 0x8f6543, leaf = [0x5f7a4f,0x7f8a4a,0xb9793f]
  const r = rng(40861)
  const back = (area.over.edge+top)/2
  ctx.solid(12,y-.5,back,1930,1,area.over.edge-top,{tag:'ground',grip:false})
  for (const side of [-1,1]) {
    const inner = side < 0 ? -948 : 972, outer = side < 0 ? area.left-60 : area.right+60
    const west = Math.min(inner,outer), east = Math.max(inner,outer), w = east-west
    ctx.solid((west+east)/2,y-.5,(top+quay)/2,w,1,quay-top,{tag:'ground',grip:false})
    b.box((west+east)/2,y-.32,(quay-699)/2,w,.64+.3,quay+699,stone[0])
    ctx.solid((west+east)/2,y,(quay-699)/2,w,.3,quay+699,{tag:'sidewalk',grip:false})
    b.box((west+east)/2,y-3.4,quay+.3,w,7.4,.6,0x77666b)
    b.box((west+east)/2,y+.3,quay-.35,w,.34,.7,stone[2])
    for (let x = west+4; x < east-4; x += 8) {
      b.box(x,y+.16,quay-16,.16,.02,31,0x8d7b76)
      b.box(x,y+.95,quay-.35,.12,1.1,.12,iron)
      if (Math.round((x-west)/8)%4 === 1) {
        b.box(x+4,y+.5,quay-9,3.4,.8,3.4,stone[1])
        b.box(x+4,y+1.5,quay-9,2.9,1.3,2.9,leaf[Math.floor(r()*3)])
        ctx.solid(x+4,y+1,quay-9,3.4,2.2,3.4,{grip:false})
        b.box(x+9,y+.6,quay-6,3,.14,.7,wood)
        b.box(x+9,y+1,quay-6.35,3,.5,.1,wood)
        for (const s of [-1,1]) b.box(x+9+1.2*s,y+.36,quay-6,.12,.45,.6,iron)
      }
    }
    // The plots the side bridges come down over: lawns, beds and trees,
    // clear of the road above them.
    for (const [k,n] of reaches()) if (Math.sign(k) === side && underRamp(k,n)) {
      const cx = 82*k+12, cz = n === -1 ? -82.5 : 74*n-2, deep = n === -1 ? 17 : 19
      const road = n < -1 ? k > 0 ? 1430+.2*(-cz-398) : -1370-.25*(-cz-398) : landing(side).x(cz)
      for (const u of [-16,0,16]) for (const v of [-deep*.55,deep*.55]) {
        const x = cx+u, z = cz+v
        if (Math.abs(x-road) < 29) continue
        b.box(x,y+.34,z,13,.34,deep*.9,stone[1])
        b.box(x,y+.46,z,12.2,.24,deep*.9-.8,leaf[0])
        ctx.solid(x,y+.34,z,13,.5,deep*.9,{tag:'park',grip:false})
        for (const s of [-1,1]) {
          const tall = 4.2+2*r(), tx = x+3.4*s, tz = z+(r()-.5)*deep*.5
          b.box(tx,y+.5+tall*.3,tz,.34,tall*.6,.34,wood)
          for (let i = 0; i < 4; i++) b.box(tx+(r()-.5)*1.8,y+tall*.62+i*.62,tz+(r()-.5)*1.8,3.4-i*.55,1.25,3.2-i*.5,leaf[Math.floor(r()*3)],r()*3)
        }
        b.box(x,y+.72,z+deep*.45+1.2,3,.14,.7,wood)
        for (const s of [-1,1]) b.box(x+1.2*s,y+.42,z+deep*.45+1.2,.12,.5,.6,iron)
      }
    }
    for (const h of [.75,1.45]) b.box((west+east)/2,y+h,quay-.35,w,.08,.08,iron)
  }
  b.build(ctx,{name:'Opposite bank walk'})
}

export function reach(ctx) {
  if (ctx.borough !== true) return
  bank(ctx)
  build(ctx,{
    name:'Reach', coarse:true, later:{wake:560, sleep:720, near:60}, chunks:p=>p.chunk,
    sites, fronts, shop, iron, attic, yards, makeIron,
    makeLetter:() => atlas(ctx,makeLetter), makePark:() => atlas(ctx,makePark)
  })
}
