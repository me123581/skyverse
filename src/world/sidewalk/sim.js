// What each person on the pavement does of their own accord, over the walk
// laid out for them: keep their distance from whoever is ahead, hurry or
// dawdle, stop to look at the hero close by, and run from a fight or a hard
// landing, then settle down again. Only people near enough to see think.
const clamp = (x,a,b) => Math.max(a,Math.min(b,x))
const wrap = a => Math.atan2(Math.sin(a),Math.cos(a))
export const FEAR = 15, LOOK = 7.5, MIND = 75, RUN = 2.9

// Turn a walker round on the spot: the same place, walked the other way.
export function turnBack(a,t) {
  const L = a.route.length, walked = s => s*a.speed+a.offset+.739*Math.sin(a.seed+s*.173)+.46*Math.sin(a.seed*2+s*.131)
  const d = walked(t-a.slip), at = ((a.dir < 0 ? L-d%L : d)%L+L)%L
  a.dir = -a.dir
  const to = a.dir < 0 ? L-at : at
  a.offset += to-d
  // The feet go on from where they were in their step.
  a.beat = (a.beat ?? 0)+(d-to)/(a.stride*a.scale)
}

export function simulation() {
  let alarm = null
  return {
    // Something to run from, for a few seconds: {x, y, z}.
    frighten(x,y,z,t,reach = FEAR) { alarm = {x,y,z,t,reach} },
    // Before the people of a block are placed for this frame.
    think(people,t,dt,player,frame) {
      if (!(dt > 0)) return
      const scare = alarm && t-alarm.t < 2.5 && t >= alarm.t ? alarm : null
      for (let i = 0; i < people.length; i++) {
        const a = people[i]
        if (!a.route || a.held > 0 || a.role !== 'walk' && !a.acts) continue
        const dx = a.x-player.x, dz = a.z-player.z, d2 = dx*dx+dz*dz
        a.slip ??= 0
        a.pace ??= 1
        if (!(d2 < MIND*MIND)) { a.pace = 1; a.want = 1; a.fear = 0; a.role = 'walk'; a.acts = false; continue }
        if (scare && a.scared !== scare.t) {
          const ax = a.x-scare.x, az = a.z-scare.z
          if (ax*ax+az*az < scare.reach**2 && Math.abs(a.y-scare.y) < 6) {
            a.scared = scare.t
            a.fear = 4+a.seed%1*3.5
            // Away from it along the walk.
            if (Math.sin(a.yaw)*ax+Math.cos(a.yaw)*az < 0) turnBack(a,t)
          }
        }
        a.fear = Math.max(0,(a.fear ?? 0)-dt)
        a.gaze = Math.max(0,(a.gaze ?? 0)-dt)
        // Every few frames, in turn: what is ahead, and whether to look.
        if ((frame+i)%6 === 0) {
          const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw)
          let clear = 9
          for (const b of people) {
            if (b === a || b.x === undefined) continue
            const bx = b.x-a.x, bz = b.z-a.z, ahead = bx*fx+bz*fz
            if (ahead <= 0 || ahead > 3 || Math.abs(bx*fz-bz*fx) > .42 || Math.cos(b.yaw-a.yaw) < .5) continue
            clear = Math.min(clear,ahead)
          }
          // Each has a pace of their own, now quicker, now slower.
          const own = 1+.16*Math.sin(a.seed*7.1+t*.11)
          a.want = a.fear > 0 ? RUN : own
          a.want = Math.min(a.want,clamp((clear-.72)/.75,0,RUN))
          const near = d2 < LOOK*LOOK && Math.abs(player.y-a.y) < 3
          if (!near) a.looked = false
          else if (!a.looked && !a.fear) { a.looked = true; if (a.seed*3.7%1 < .34) a.gaze = 2.5+a.seed%1*3 }
          if (a.gaze > 0 && !a.fear) a.want = 0
        }
        a.pace += (a.want-a.pace || 0)*(1-Math.exp(-dt*(a.fear > 0 ? 5 : 3.2)))
        a.slip += dt*(1-a.pace)
        // Running, or standing still, has a pose of its own.
        a.role = a.pace > 1.75 ? 'jog' : a.pace < .1 ? 'wait' : 'walk'
        a.acts = a.role !== 'walk'
      }
    },
    // Once placed: nobody spins round in a single frame.
    settle(a,dt,player) {
      if (!a.route || !(dt > 0)) return
      a.phase += a.beat ?? 0
      a.phase -= Math.floor(a.phase)
      const to = a.gaze > 0 && !a.fear && a.pace < .25 ? Math.atan2(player.x-a.x,player.z-a.z) : a.yaw
      if (a.facing === undefined || a.pace === undefined) a.facing = to
      a.facing += clamp(wrap(to-a.facing),-5.5*dt,5.5*dt)
      a.yaw = a.facing
    }
  }
}
