import { walk, over, unletter, typed } from './reach.js'
import { second } from '../../duo/second.js'

// Bits follow the browser's standard gamepad button order.
const A=1, B=2, Y=1<<3, LB=1<<4, RB=1<<5, LT=1<<6, RT=1<<7, X=1<<2, VIEW=1<<8, LS=1<<10, RS=1<<11
// The menu: the button with three lines (Options on a PlayStation pad), and
// there the PS button and the touchpad's click too, where the browser tells.
const MENU=1<<9|1<<16|1<<17
const UP=1<<12, DOWN=1<<13, LEFT=1<<14, RIGHT=1<<15

// There is no polling until the browser reports a recognised standard pad.
// Keep the menu responsive even when the simulation is paused.
// What a tap on the left shoulder does to the view: further, close, and back.
export const zooms = [2.4,-5.6,3.2]

export function gamepad(on, state, held, ui, invoke, grounded = ()=>false, dancing = ()=>false, driving = ()=>false) {
  let index, frame, previous = 0, blocked = 0
  let lent = false, taps = 0, tilted = 0, again = 0
  let lastMode = '', lastMove = null
  const pad = {x:0,y:0,run:false,dx:0,dy:0,zoom:0,nudge:0,reset,dispose:disconnect,rumble,feel,haptic}

  // The pad in use, if it can rumble.
  function actuator() {
    if (index === undefined) return null
    const g = navigator.getGamepads?.()[index]
    const act = g?.connected && g.vibrationActuator
    return act?.playEffect ? act : null
  }
  // Whether the pad can rumble: the pause menu offers Vibration for it then.
  function haptic() { return !!actuator() }

  function rumble(strong = 0, weak = 0, duration = 60) {
    // Vibration off in the pause menu silences the pad as it does the phone.
    if (state.haptics === false || ui.device !== 'gamepad') return
    const act = actuator()
    if (!act) return
    try {
      act.playEffect('dual-rumble', {
        startDelay: 0,
        duration,
        weakMagnitude: Math.max(0, Math.min(1, weak)),
        strongMagnitude: Math.max(0, Math.min(1, strong))
      })?.catch?.(() => {})
    } catch {}
  }

  function feel(action) {
    if (!action) return
    const { mode, move, impact } = action
    if (move !== lastMove) {
      if (move === 'corner') rumble(.45, .55, 95)
      else if (move === 'launch') rumble(.3, .5, 70)
      else if (move === 'zip' || move === 'point') rumble(.18, .45, 55)
    }
    if (mode !== lastMode) {
      if (mode === 'swing') rumble(.18, .45, 55)
      else if (mode === 'land' && impact > 8) {
        const k = Math.min(1, (impact - 8) / 22)
        rumble(.25 + .55 * k, .15 + .3 * k, 75)
      }
    }
    lastMode = mode
    lastMove = move
  }

  function reset() {
    blocked |= previous
    previous = 0
    pad.x = pad.y = pad.dx = pad.dy = pad.zoom = pad.nudge = 0
    pad.run = false
    lastMode = ''
    lastMove = null
  }
  function disconnect() {
    if (index === undefined) return
    cancelAnimationFrame(frame)
    for (const key in held) held[key].set('pad',false)
    index = undefined
    reset()
    blocked = 0
    ui.unplug()
  }

  function scale(x, y, dead) {
    const d = Math.hypot(x,y)
    return d < dead ? 0 : Math.min(1,(d-dead)/(1-dead))/d
  }
  function poll() {
    const g = navigator.getGamepads()[index]
    if (!g?.connected) return disconnect()
    frame = requestAnimationFrame(poll)
    // Lent to the second player: it works the menus, and nothing here in play.
    if (second.pad === index && !state.paused) {
      for (const key in held) held[key].set('pad',false)
      pad.x = pad.y = pad.dx = pad.dy = 0; pad.run = false
      previous = 0; blocked = 0x3ffff
      return
    }
    if (!document.hasFocus()) return
    let bits = 0
    for (let i=0;i<18;i++) {
      const b = g.buttons[i]
      if (b?.pressed || b?.value > .3) bits |= 1 << i
    }
    blocked &= bits
    bits &= ~blocked
    const down = bits & ~previous
    const up = previous & ~bits
    previous = bits
    const [x,y,u,v] = g.axes
    const move = scale(x,y,.16), aim = scale(u,v,.14)
    if (move || aim || down) ui.activity('controller')
    if (down & MENU && typed('done')) { blocked |= bits; return }
    if (down & MENU) return invoke('togglePause')
    // View restarts on the summit from anywhere, a race's results card included.
    // While letters are open, the other buttons type too.
    const job = down & X ? 'delete' : down & Y ? 'space' : down & LB ? 'shift' : null
    if (job && typed(job)) { blocked |= bits; return }
    if (down & VIEW) return invoke('reset')
    if (state.paused) {
      // The big map: the left stick moves it under the mark in the middle,
      // the shoulders zoom, and A picks what is there.
      const chart = ui.viewing === 'atlas' ? ui.chart : null
      if (chart && (move || bits & (LB|RB))) chart.move(x*move,y*move,!!(bits & RB)-!!(bits & LB))
      if (down & B) { if (!unletter() && !chart?.back()) invoke('togglePause') }
      else if (down & A) { if (!chart?.press()) ui.navigate(0) }
      else { const step = steps(bits,chart ? 0 : x*move,chart ? 0 : y*move); if (step) ui.navigate(step) }
      // The right stick runs down a long page.
      if (aim && !chart) ui.scroll?.(v*aim*14)
      pad.nudge = 0
      return
    }
    // Something over the game asks for an answer first.
    const card = over()
    if (card) {
      if (down & B) { if (!unletter()) [...card.querySelectorAll('button')].at(-1)?.click(); return }
      if (down & A) { blocked |= A; return void walk(card,0) }
      const step = steps(bits & (UP|DOWN|LEFT|RIGHT),0,0)
      if (step) return void walk(card,step)
      if (bits & (UP|DOWN|LEFT|RIGHT)) return
    }
    // The left shoulder held turns the D-pad to the rest of the game's
    // buttons; tapped alone, it changes how close the view is.
    if (down & LB) lent = false
    if (bits & LB) {
      const more = down & UP ? 'openRadio' : down & LEFT ? 'toggleMusic' : down & RIGHT ? 'leaderboard' : down & DOWN ? 'hide' : null
      if (more) { lent = true; return invoke(more) }
    }
    if (up & LB && !lent) pad.nudge += zooms[taps++%zooms.length]
    // The right stick's click looks to where the mission or race leads. The
    // D-pad: up the big map, right to the mission's streets, left the next
    // one (or out of this one), down a dance, which left and right change.
    if (down & RS) invoke('face')
    if (down & DOWN) invoke('dance')
    if (dancing() && down & (LEFT|RIGHT)) return invoke(down & LEFT ? 'previousDance' : 'nextDance')
    if (down & UP) return invoke('map')
    if (down & RIGHT) return invoke('missionGo')
    if (down & LEFT) return invoke('missionNext')
    if (down & Y) invoke('wings')
    if (down & X) invoke('strike')
    if (down & RB) invoke('shoot')
    pad.x = x*move
    pad.y = -y*move
    pad.dx = -u*aim*2.8
    pad.dy = v*aim*1.6
    // The right trigger runs on the ground and swings in the air; with the
    // left one held as well it is a zip, straight ahead or to a perch.
    const zip = (bits & LT) && (bits & RT) && !grounded()
    pad.run = !!(bits & (LT|RT))
    held.grip.set('pad',!!(bits & RT) && !zip && !grounded())
    held.jump.set('pad',!!(bits & A) || !!zip)
    held.dive.set('pad',!!(bits & (B|LS)))
    // In a car, the left trigger is the brake.
    if (driving()) { pad.run = !!(bits & RT); held.dive.set('pad',!!(bits & (B|LT))); held.jump.set('pad',!!(bits & A)); held.grip.set('pad',false) }
  }

  // A step through a menu from the D-pad or the stick, and again while held.
  function steps(bits,x,y) {
    const now = bits & UP || y < -.6 ? -2 : bits & DOWN || y > .6 ? 2 : bits & LEFT || x < -.6 ? -1 : bits & RIGHT || x > .6 ? 1 : 0
    const t = performance.now()
    if (!now) { tilted = 0; return 0 }
    if (now === tilted && t < again) return 0
    again = t+(now === tilted ? 130 : 420)
    tilted = now
    return now
  }

  on(window,'gamepadconnected',e=>{
    const g = e.gamepad
    if (index !== undefined || g.mapping !== 'standard' || g.axes.length < 4) return
    index = g.index
    frame = requestAnimationFrame(poll)
  })
  on(window,'gamepaddisconnected',e=>{if(e.gamepad.index === index) disconnect()})
  return pad
}
