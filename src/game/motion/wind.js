import { reach } from '../../world/street/map.js'

// As far inland as the opposite bank goes, past its last street.
export const INLAND = -1810

// Where the reaches' land ends at the river, and the river's own edges begin.
export const SHORE = -128
// And the same across the river, on the opposite bank.
export const BANK = -668

// Keep directional input intact at the shoreline and district edges.
// Slow the outward component without turning the player.
export function winds({expanded,borough,crossing,edges:own}) {
  const east = crossing || borough ? 953 : expanded ? 380 : 219
  const north = crossing || borough ? 1218 : expanded ? 553 : 260
  // A world can set its own edges: [axis, limit, +1 for a lower bound or -1].
  const base = own ?? [
    ['x',24-east,1], ['x',east,-1],
    ['z',crossing ? borough ? INLAND : -1272 : -134,1], ['z',north,-1]
  ]
  // On both banks the city is three times as wide as the river is open:
  // together they form an H, so the edges that apply depend on where you are.
  const inland = borough && !own ? {west:reach.left+1, east:reach.right-1, near:SHORE, end:reach.bottom-62} : null
  const far = ['z',inland?.end,-1]
  const within = [['x',inland?.west,1], ['x',inland?.east,-1], ['z',SHORE,1], far]
  const mouth = [['x',inland?.west,1], ['x',inland?.east,-1], base[2], far]
  const over = [['x',inland?.west,1], ['x',inland?.east,-1], base[2], ['z',BANK,-1]]
  let edges = base

  function locate(p) {
    if (!inland) return
    const beside = Math.max(24-east-p.x,p.x-east), near = p.z > (SHORE+BANK)/2
    const out = near ? SHORE-p.z : p.z-BANK
    if (out <= 0) edges = beside < 0 ? mouth : near ? within : over
    // Past both by a step: hold to whichever is nearer.
    else edges = beside <= out ? base : near ? within : over
  }

  function leaving(p,s) {
    locate(p)
    return edges.some(([axis,limit,sign]) => {
      const speed = axis === 'x' ? s.vx : s.vz
      return speed*sign < -1.5 && (p[axis]+speed*1.55-limit)*sign < 0
    })
  }

  function boundary(p,heading) {
    locate(p)
    for (const [axis,limit,sign] of edges) {
      if ((p[axis]-limit)*sign < 8 && heading[axis]*sign < -.23) return true
    }
    return false
  }

  function wind(p,v,dt,air,heading) {
    locate(p)
    for (const [axis,limit,sign] of edges) {
      const distance = (p[axis]-limit)*sign
      const room = Math.max(0,distance)
      // A bow can push a swimmer beyond the current. Ease back in once
      // the hull has passed, preserving any faster inward stroke.
      if (distance < 0 && crossing && axis === 'x' && p.z < -135 && p.z > -662) {
        const speed = Math.min(5,-distance*3)
        v.x = sign*Math.max(v.x*sign,speed)
        continue
      }
      const out = -v[axis]*sign
      if (out <= 0) continue
      const speed = air ? Math.sqrt(2*54*room) : room/dt
      const target = Math.min(out,speed,room/dt)
      if (target < out && heading[axis]*sign < -.23) {
        const k = target/out
        v.x *= k
        v.z *= k
      } else v[axis] = -sign*target
    }
    if (p.y > 480 && v.y > 0) v.y -= dt*(p.y-480)*3
  }
  return {leaving,wind,boundary}
}
