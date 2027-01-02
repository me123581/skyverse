// The two kinds of gamepad, drawn, with what each button does beside it.
const what = {top:'Wings',left:'Strike / Talk',right:'Dive',bottom:'Jump / Zip',l1:'Zoom · hold for more',r1:'Shoot the rope',l2:'Zip (with right trigger)',r2:'Run / Swing (hold)',
  up:'Big map',dl:'Next mission',dr:'Go to mission',down:'Dance',ls:'Move · click to dive',rs:'Look · click for mission'}
export const kindOf = id => /054c|dualsense|dualshock|playstation|sony|^wireless controller/i.test(id || '') ? 'playstation' : 'xbox'
const text = (x,y,t,end) => `<text x="${x}" y="${y}" text-anchor="${end ? 'end' : 'start'}">${t}</text>`
const line = (...p) => `<polyline points="${p.join(' ')}"/>`
const stick = (x,y) => `<circle cx="${x}" cy="${y}" r="25" class="well"/><circle cx="${x}" cy="${y}" r="17" class="cap"/>`
const cross = (x,y) => `<path class="cap" d="M${x-8} ${y-24}h16v16h16v16h-16v16h-16v-16h-16v-16h16z"/>`
export function padArt(kind) {
  const ps = kind === 'playstation'
  // Where things sit: the left stick and the D-pad change places.
  const L = ps ? [345,238] : [292,168], D = ps ? [292,168] : [345,238], R = [455,238], F = [508,168]
  const face = [['top',0,-27],['right',27,0],['bottom',0,27],['left',-27,0]].map(([k,dx,dy])=>{
    const x = F[0]+dx, y = F[1]+dy
    const mark = ps ? {top:`<path d="M${x} ${y-6}l6 11h-12z"/>`,right:`<circle cx="${x}" cy="${y}" r="6"/>`,bottom:`<path d="M${x-5} ${y-5}l10 10m0-10l-10 10"/>`,left:`<path d="M${x-5} ${y-5}h10v10h-10z"/>`}[k]
      : `<text class="letter" x="${x}" y="${y+5}" text-anchor="middle">${{top:'Y',right:'B',bottom:'A',left:'X'}[k]}</text>`
    return `<circle cx="${x}" cy="${y}" r="12.5" class="cap ${k}"/><g class="mark ${k}">${mark}</g>`
  }).join('')
  const middle = ps
    ? '<rect x="348" y="128" width="104" height="56" rx="9" class="cap hot"/><rect x="333" y="128" width="7" height="18" rx="3.5" class="cap"/><rect x="460" y="128" width="7" height="18" rx="3.5" class="cap hot"/><circle cx="400" cy="214" r="9" class="cap hot"/>'
    : '<circle cx="400" cy="138" r="14" class="cap hot"/><circle cx="374" cy="170" r="8" class="cap"/><circle cx="426" cy="170" r="8" class="cap hot"/><path class="bars" d="M422 167h8m-8 3h8m-8 3h8"/>'
  const names = ps ? {l1:'L1',l2:'L2',r1:'R1',r2:'R2',menu:'Touchpad, Options or PS: Menu',view:'Create: Restart'} : {l1:'LB',l2:'LT',r1:'RB',r2:'RT',menu:'Menu (three lines): Menu',view:'View: Restart'}
  const left = [[70,[262,72],`${names.l2}: ${what.l2}`],[108,[262,100],`${names.l1}: ${what.l1}`],
    ...(ps ? [[146,[D[0],D[1]-20],'Up: '+what.up],[180,[D[0]-20,D[1]],'Left: '+what.dl],[214,[D[0]+4,D[1]+20],'Down: '+what.down],[248,[D[0]+20,D[1]+4],'Right: '+what.dr],[296,[L[0]-18,L[1]+12],what.ls]]
      : [[146,[L[0]-18,L[1]-6],what.ls],[196,[D[0]-6,D[1]-20],'Up: '+what.up],[230,[D[0]-20,D[1]],'Left: '+what.dl],[264,[D[0]-4,D[1]+20],'Down: '+what.down],[298,[D[0]+20,D[1]+6],'Right: '+what.dr]])]
  const right = [[70,[538,72],`${names.r2}: ${what.r2}`],[108,[538,100],`${names.r1}: ${what.r1}`],[142,[F[0]+8,F[1]-32],what.top],[172,[F[0]+40,F[1]],what.right],[202,[F[0]+8,F[1]+34],what.bottom],[236,[F[0]-24,F[1]+12],what.left],[296,[R[0]+18,R[1]+12],what.rs]]
  return `<svg class="pad-art ${kind}" viewBox="-70 14 940 376" role="img" aria-label="${ps ? 'PlayStation' : 'Xbox'} controller and what each button does">`+
    '<path class="cap" d="M252 62h72v24h-80zM476 62h72l8 24h-80z"/><path class="well" d="M244 90h84v14h-90zM472 90h84l6 14h-90z"/>'+
    `<path class="shell" d="${ps ? 'M250 104C300 96 500 96 550 104 590 114 618 262 606 318 598 352 560 344 540 306 524 276 500 270 480 270H320C300 270 276 276 260 306 240 344 202 352 194 318 182 262 210 114 250 104Z' : 'M258 104C310 92 490 92 542 104 584 118 624 250 612 312 604 350 566 342 536 304 514 278 498 276 478 276H322C302 276 286 278 264 304 234 342 196 350 188 312 176 250 216 118 258 104Z'}"/>`+
    middle+stick(...L)+stick(...R)+cross(...D)+face+
    '<g class="leads">'+left.map(([y,to])=>line(166,y-5,182,y-5,...to)).join('')+right.map(([y,to])=>line(634,y-5,618,y-5,...to)).join('')+line(400,372-14,400,ps ? 224 : 153)+'</g>'+
    '<g class="says">'+left.map(([y,,t])=>text(160,y,t,true)).join('')+right.map(([y,,t])=>text(640,y,t)).join('')+
    `<text x="400" y="376" text-anchor="middle">${names.menu}</text><text x="400" y="30" text-anchor="middle">${names.view}</text></g></svg>`
}
