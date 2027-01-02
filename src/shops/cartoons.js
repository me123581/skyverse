// Cartoons for the cinema, each shown by YouTube's own player from the
// channel of the people who made it. Nothing of them is kept in the game.
export const cartoons = [
  ['aqz-KE-bpKQ','Big Buck Bunny','Blender',11],
  ['FcGPpwFdE1Y','The Spider Within: A Spider-Verse Story','Sony Pictures Animation',7],
  ['SkVqJ1SGeL0','Caminandes: Llamigos','Blender',3],
  ['Z4C82eyhwgU','Caminandes: Gran Dillama','Blender',2],
  ['u9lj-c29dxI','Wing It!','Blender Studio',4],
  ['PVGeM40dABA','Coffee Run','Blender Studio',3],
  ['WhWc3b3KhnY','Spring','Blender Studio',8],
  ['mN0zPOpADL4','Agent 327: Operation Barbershop','Blender Studio',4],
  ['pKmSdY56VtY','Hero','Blender',4],
  ['lqiN98z6Dak','Glass Half','Blender',3],
  ['RJnKaAtBPhA','The Daily Dweebs','Blender Studio',1],
  ['l5OZu-IrXpw','Singularity','Blender Studio',7],
  ['UXqq0ZvbOnk','Charge','Blender Studio',4],
  ['eRsGyueVLvQ','Sintel','Blender',15],
  ['TLkA0RELQ1g','Elephants Dream','Blender',11]
].map(([id,name,by,minutes])=>({id,name,by,minutes}))
export const watch = id => 'https://www.youtube.com/watch?v='+id
// The one chosen, then all the rest, round and round.
export function address(id) {
  const i = Math.max(0,cartoons.findIndex(c=>c.id === id)), rest = [...cartoons.slice(i+1),...cartoons.slice(0,i+1)].map(c=>c.id)
  return 'https://www.youtube.com/embed/'+cartoons[i].id+'?autoplay=1&playsinline=1&rel=0&loop=1&playlist='+rest.join(',')
}
let frame = null
// The player laid exactly over the cinema's screen, wherever that is in view.
export const player = {
  get on(){ return !!frame },
  show(id) {
    this.hide()
    frame = document.createElement('div'); frame.className = 'film-frame'
    const i = document.createElement('iframe'); i.src = address(id); i.title = 'Cinema screen'; i.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture'; i.allowFullscreen = true; i.referrerPolicy = 'strict-origin-when-cross-origin'
    const a = document.createElement('a'); a.href = watch(id); a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Not playing? Open it on YouTube'
    frame.append(i,a); document.body.append(frame)
  },
  fit(x,y,w,h) { if (frame) Object.assign(frame.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'}) },
  hide() { frame?.remove(); frame = null }
}
