// The city patrol: a car quicker than the rest, with a light bar and a siren.
import * as T from 'three'
export const PAINT = 0x20315f
export const QUICK = 1.16
// The light bar at time t: [left, right] lit or not, each twice in turn.
export const flash = t => { const k = Math.floor(t*9)%8; return [k === 0 || k === 2,k === 4 || k === 6] }

export function dressing(ctx,[w,h,d]) {
  const root = new T.Group(), paint = color => new T.MeshBasicMaterial({color})
  root.name = 'City patrol'; root.visible = false; root.userData.dynamic = true
  const box = (x,y,z,a,b,c,mat) => { const m = new T.Mesh(new T.BoxGeometry(a,b,c),mat); m.position.set(x,y,z); m.userData.dynamic = true; root.add(m); return m }
  const red = paint(0x7a1f2b), blue = paint(0x1f3f8a)
  box(0,h+.02,.1,1.06,.05,.3,paint(0x23233a))
  box(-.3,h+.1,.1,.46,.13,.27,red); box(.3,h+.1,.1,.46,.13,.27,blue)
  const c = document.createElement('canvas'), g = c.getContext('2d')
  c.width = 512; c.height = 96
  g.fillStyle = '#f4efe2'; g.fillRect(0,0,512,96); g.fillStyle = '#20315f'; g.fillRect(0,78,512,8)
  g.font = 'italic 800 62px "Barlow Condensed",sans-serif'; g.textAlign = 'center'; g.fillText('CITY PATROL',256,62)
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace
  const sign = new T.MeshBasicMaterial({map,color:0xd8d2c6})
  for (const s of [-1,1]) {
    const m = new T.Mesh(new T.PlaneGeometry(d*.46,d*.46*96/512),sign)
    m.position.set(s*(w/2+.012),.66,0); m.rotation.y = s*Math.PI/2; m.userData.dynamic = true; root.add(m)
  }
  ctx.scene.add(root)
  return {
    place(at,siren,t) {
      root.visible = !!at
      if (!at) return
      root.position.set(at.x,at.y,at.z); root.rotation.y = at.yaw
      const [a,b] = siren ? flash(t) : [false,false]
      red.color.setHex(a ? 0xff5a5f : 0x7a1f2b); blue.color.setHex(b ? 0x6fb2ff : 0x1f3f8a)
    }
  }
}
// One rise and fall of the siren, and a car's horn.
export function wail(audio,out,seconds = 1.25) {
  const o = audio.createOscillator(), soft = audio.createBiquadFilter(), g = audio.createGain(), t = audio.currentTime
  o.type = 'sawtooth'; soft.type = 'lowpass'; soft.frequency.value = 2100
  o.frequency.setValueAtTime(620,t); o.frequency.linearRampToValueAtTime(1280,t+seconds*.5); o.frequency.linearRampToValueAtTime(620,t+seconds)
  g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(.07,t+.03); g.gain.setValueAtTime(.07,t+seconds-.03); g.gain.linearRampToValueAtTime(0,t+seconds)
  o.connect(soft).connect(g).connect(out); o.start(t); o.stop(t+seconds)
}
export function horn(audio,out) {
  const t = audio.currentTime
  for (const f of [392,494]) {
    const o = audio.createOscillator(), g = audio.createGain()
    o.type = 'square'; o.frequency.value = f
    g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(.035,t+.02); g.gain.setValueAtTime(.035,t+.36); g.gain.linearRampToValueAtTime(0,t+.44)
    o.connect(g).connect(out); o.start(t); o.stop(t+.46)
  }
}
