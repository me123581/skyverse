// A race across the city: gates to pass in order, the same for everyone. Pure,
// so the same rules run for two on one screen, for friends on a link, and for
// a player against their own last run.
export const GATES=5, NEAR=15, COUNT=3
// Gates from a start, each a stretch on from the last, turning as they go and
// staying where `open(x,z)` allows. `random` gives 0 to 1.
export function course(start,open,random=Math.random,n=GATES,far=150){
  const out=[]
  let x=start.x,z=start.z,way=random()*Math.PI*2
  for(let i=0;i<n;i++){
    let best=null
    for(let k=0;k<48&&!best;k++){
      // First near the way already taken, then wider.
      const a=way+(random()-.5)*(1.3+k*.13),d=far*(.8+.5*random())*(k>30?.6:1)
      const p={x:Math.round(x+Math.sin(a)*d),z:Math.round(z+Math.cos(a)*d)}
      if(open(p.x,p.z)&&out.every(o=>Math.hypot(o.x-p.x,o.z-p.z)>far*.5))best={...p,a}
    }
    if(!best)return out.length>1?out:null
    out.push({x:best.x,z:best.z});x=best.x;z=best.z;way=best.a
  }
  return out
}
// Whether a list of gates from elsewhere is one.
export const fair=(gates,open=()=>true)=>Array.isArray(gates)&&gates.length>=2&&gates.length<=12&&
  gates.every(g=>Number.isFinite(g?.x)&&Number.isFinite(g?.z)&&Math.abs(g.x)<2e4&&Math.abs(g.z)<2e4&&open(g.x,g.z))
// `names`: who races. Time runs from the word go.
export function contest(gates,names){
  const racers=names.map(name=>({name,at:0,time:null}))
  let t=-COUNT
  return {gates,racers,
    get t(){return t},get state(){return t<0?'ready':racers.every(r=>r.time!==null)?'done':'run'},
    get count(){return t<0?Math.ceil(-t):0},
    step(dt){t+=dt},
    // Where racer i is now: true as a gate is passed.
    at(i,x,z){
      const r=racers[i],g=gates[r?.at]
      if(!g||t<0||Math.hypot(g.x-x,g.z-z)>NEAR)return false
      if(++r.at===gates.length)r.time=t
      return true
    },
    // Heard from another screen: how far they are, and their time once in.
    heard(i,at,time){
      const r=racers[i]
      if(!r||!Number.isInteger(at)||at<r.at||at>gates.length)return
      r.at=at
      if(at===gates.length&&r.time===null&&Number.isFinite(time)&&time>0)r.time=time
    },
    next:i=>gates[racers[i]?.at]??null,
    // First to last: those in by time, the rest by gates passed.
    get order(){return racers.map((r,i)=>({...r,i})).sort((a,b)=>(a.time??1e9)-(b.time??1e9)||b.at-a.at)}}
}
export const clock=s=>s===null||!Number.isFinite(s)?'':Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')+'.'+Math.floor(s*10%10)
// Which way something lies for an eye turned `yaw`: 0 ahead, a quarter to the right.
export function bearing(from,to,yaw){
  const a=Math.atan2(to.x-from.x,-(to.z-from.z))/(2*Math.PI)+yaw/(2*Math.PI)
  return ((a%1)+1)%1
}
