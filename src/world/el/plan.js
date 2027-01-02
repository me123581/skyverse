// The inland elevated line. It runs east and west above the cross street
// south of the raised park, through the row houses and the towers, from
// one car barn to the other. Kept high, so the street beneath is clear.
import { clock as ahead } from '../rail/clock.js'

export const line = {
  z: 1589,
  bay: 82/3,
  // Underside of every girder and cap beam: fourteen metres over the road.
  under: -5.2,
  deck: -2.5,
  floor: -2.45,
  columns: 6.6,
  truss: 5,
  tracks: 2.25,
  speed: 15
}

// Bents stand every third of a block, one pair either side of each avenue,
// from beyond the mills' western avenue to beyond the towers. They are
// counted from the first bent west of the row houses, so the bents there
// and east of it stand exactly where they did before the line was extended.
const first = 82*-8+39+1/3, before = 12, count = 71
export const bents = Array.from({length:count},(_,i) => first+(i-before)*line.bay)
export const west = bents[0], east = bents.at(-1)

// The trains of a service call at every station (el/stations.js): they brake
// to a stand with their middle at the platform's, wait, and pull away.
export const halt = 18, braking = 10.4
// `stops`: metres travelled at each, in order. at(t): {s, dwell, stop}, dwell
// the seconds since it came to rest at that stop, negative while it brakes.
export function timetable(run,stops,v = line.speed) {
  const lost = halt+braking, arrive = stops.map((s,i) => s/v+i*lost+braking/2)
  function at(t) {
    for (let i = 0; i < stops.length; i++) {
      const d = t-arrive[i]
      if (d < -braking) return {s:(t-i*lost)*v,dwell:null,stop:null}
      if (d <= halt+braking) return {s:stops[i]+(d < 0 ? -.5*v*d*d/braking : d < halt ? 0 : .5*v*(d-halt)**2/braking),dwell:d,stop:i}
    }
    return {s:(t-stops.length*lost)*v,dwell:null,stop:null}
  }
  return {total:run/v+stops.length*lost,at}
}

// The city's own stations stand on these bents: clear of the avenues.
export const halts = [9,24,38,52,63]
// Two services, each of three trains, evenly apart.
const cars = [6,5]
// A train from end to end, the longer service's: on a map's line a train
// runs this far past either end, into its barn.
export const longest = Math.max(...cars)*18.6
function train(x,inside,z,w,s,direction) {
  return {
    x, y:inside ? line.floor+1.8 : -400, z, w, h:3.6, d:3.05,
    vx:0, vz:0, yaw:0, r:0,
    line:s, direction, inside,
    rail:'el', tag:'train', roof:true, grip:false, camera:true, player:true
  }
}
export function schedule(t) {
  return clock(t+ahead.el)
}

// The same services on a map's own lines: polylines [x, z, ...] in place of
// the city's one straight line. Bents stand a bay apart by arc length, each
// bay turned to its chord, with a car barn at either end; the trains run by
// arc length, two to a track, each turned to the line where its middle is.
// Their clock is long enough for each run, so the two to a track never meet.
export function along(polylines) {
  return polylines.map((points,index) => {
    const at = [0]
    for (let k = 2; k < points.length; k += 2) at.push(at.at(-1)+Math.hypot(points[k]-points[k-2],points[k+1]-points[k-1]))
    const length = at.at(-1)
    // The point and direction at arc length a, past the ends straight on.
    const point = a => {
      let k = 1
      while (k < at.length-1 && at[k] < a) k++
      const t = (a-at[k-1])/(at[k]-at[k-1] || 1)
      const ax = points[2*k-2], az = points[2*k-1], bx = points[2*k], bz = points[2*k+1]
      const l = Math.hypot(bx-ax,bz-az) || 1
      return {x:ax+(bx-ax)*t,z:az+(bz-az)*t,ux:(bx-ax)/l,uz:(bz-az)/l}
    }
    const n = Math.max(1,Math.floor(length/line.bay)), first = (length-n*line.bay)/2
    const bents = Array.from({length:n+1},(_,i) => point(first+i*line.bay))
    // Each bay along its chord; local X along the track, as the city's are.
    const bays = bents.slice(0,-1).map((p,i) => {
      const q = bents[i+1], l = Math.hypot(q.x-p.x,q.z-p.z)
      return {x:p.x,z:p.z,ux:(q.x-p.x)/l,uz:(q.z-p.z)/l,length:l,yaw:Math.atan2(p.z-q.z,q.x-p.x)}
    })
    const last = bays.at(-1)
    const ends = [{...bents[0],ux:bays[0].ux,uz:bays[0].uz,yaw:bays[0].yaw,out:-1},
      {...bents.at(-1),ux:last.ux,uz:last.uz,yaw:last.yaw,out:1}]
    const from = first, to = first+n*line.bay
    const runs = cars.map(c => to-from+c*18.6)
    // Stations where a platform's length of bays runs straight, well apart.
    const turn = (a,b) => Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))
    const stops = []
    for (let i = 5; i < n-4; i++) {
      if (stops.length && i-stops.at(-1) < 15) continue
      if ([-3,-2,-1,1,2].every(k => turn(bays[i+k].yaw,bays[i].yaw) < .004)) stops.push(i)
    }
    const marks = stops.map(i => first+i*line.bay)
    const tables = cars.map((c,s) => timetable(runs[s],(s ? [...marks].reverse().map(a => to+c*9.3-a) : marks.map(a => a-from+c*9.3))))
    const loop = Math.ceil((Math.max(...tables.map(k => k.total))+20)/2)*2
    function trains(time) {
      const boxes = [], t = time+ahead.el
      for (let s = 0; s < 2; s++) {
        const direction = s ? -1 : 1, w = cars[s]*18.6, run = runs[s]
        for (let i = 0; i < 2; i++) {
          const out = ((t+i*loop/2+s*37+index*23)%loop+loop)%loop, now = tables[s].at(out), travelled = now.s
          const inside = travelled < run, pace = inside ? 60*(tables[s].at(out+1/60).s-travelled) : 0
          const dwell = now.dwell, station = now.stop === null ? null : s ? stops.length-1-now.stop : now.stop
          const a = direction > 0 ? from-w*.5+travelled : to+w*.5-travelled
          // The train is rigid: its ends on the line, its middle between.
          const q = point(a-w*.5), r = point(a+w*.5), l = Math.hypot(r.x-q.x,r.z-q.z)
          const ux = (r.x-q.x)/l, uz = (r.z-q.z)/l, across = direction*line.tracks
          boxes.push({
            x:(q.x+r.x)*.5-uz*across, y:inside ? line.floor+1.8 : -400, z:(q.z+r.z)*.5+ux*across, w, h:3.6, d:3.05,
            vx:direction*pace*ux, vz:direction*pace*uz,
            yaw:Math.atan2(-uz,ux), r:0, ux, uz,
            line:s, direction, inside, rail:'el', way:index, station:inside ? station : null, dwell:inside ? dwell : null,
            tag:'train', roof:true, grip:false, camera:true, player:true
          })
        }
      }
      return boxes
    }
    return {points,length,bents,bays,ends,trains,stops,loop}
  })
}

const span = east-west, marks = halts.map(i => bents[i]-west)
const tables = cars.map((c,s) => timetable(span+c*18.6,s ? [...marks].reverse().map(a => span+c*9.3-a) : marks.map(a => a+c*9.3)))
const loop = Math.ceil((Math.max(...tables.map(k => k.total))+20)/3)*3
function clock(t) {
  const boxes = []
  for (let s = 0; s < 2; s++) {
    const direction = s ? -1 : 1, w = cars[s]*18.6, z = line.z+direction*line.tracks
    for (let i = 0; i < 3; i++) {
      const out = ((t+i*loop/3+s*37)%loop+loop)%loop, now = tables[s].at(out), inside = now.s < span+w
      const box = train(direction > 0 ? west-w*.5+now.s : east+w*.5-now.s,inside,z,w,s,direction)
      if (inside) Object.assign(box,{vx:direction*60*(tables[s].at(out+1/60).s-now.s),dwell:now.dwell,way:0,station:now.stop === null ? null : s ? halts.length-1-now.stop : now.stop})
      boxes.push(box)
    }
  }
  return boxes
}
