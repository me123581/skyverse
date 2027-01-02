// Someone moved from elsewhere: a friend on another screen, or the player's
// own last run. What they did comes in as short rows of numbers, and the
// game's own figure and rope act it out a moment behind.
import {Vector3} from 'three'
export const RATE=20,LATE=.16
const modes=['ground','air','swing','wall','vault','swim','jump','land'],moves=[null,'zip','point','corner','launch','perch','skid','roll']
const r=(v,k=100)=>Math.round((Number.isFinite(v)?v:0)*k)/k
// One row: when, where, how fast, which way, what, and the rope if out.
export function row(t,m){
  const a=m.action,p=m.position,v=m.velocity,line=a.anchor&&a.hand
  return [r(t,1000),r(p.x),r(p.y),r(p.z),r(v.x),r(v.y),r(v.z),r(m.yaw,1000),Math.max(0,modes.indexOf(a.mode)),r(a.age),
    Math.max(0,moves.indexOf(a.move||null)),r(a.moveAge),r(a.impact,10),(a.dive?1:0)|(a.wings?2:0)|(a.hoist!=null?4:0),r(m.runSpeed),
    line?a.hand:0,line?r(a.anchor.x):0,line?r(a.anchor.y):0,line?r(a.anchor.z):0,r(a.tension)]
}
export const real=q=>Array.isArray(q)&&q.length===20&&q.every(Number.isFinite)&&Math.abs(q[1])<2e4&&Math.abs(q[2])<5e3&&Math.abs(q[3])<2e4&&
  modes[q[8]]!==undefined&&moves[q[10]]!==undefined&&[-1,0,1].includes(q[15])
const turn=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k
// Where they were at `t`, between the two rows round it.
export function between(rows,t){
  let hi=rows.length-1
  if(hi<0)return null
  while(hi>0&&rows[hi-1][0]>t)hi--
  const b=rows[hi],a=rows[Math.max(0,hi-1)]
  if(a===b||t>=b[0])return b
  const k=Math.max(0,Math.min(1,(t-a[0])/Math.max(1e-6,b[0]-a[0])))
  // A leap too far to have been run is a move from place to place.
  if(Math.hypot(a[1]-b[1],a[2]-b[2],a[3]-b[3])>40)return k<1?a:b
  const q=(k<.5?a:b).slice()
  q[0]=t
  for(let i=1;i<7;i++)q[i]=a[i]+(b[i]-a[i])*k
  q[7]=turn(a[7],b[7],k)
  q[9]=Math.max(0,q[9]+t-(k<.5?a:b)[0]);q[11]=Math.max(0,q[11]+t-(k<.5?a:b)[0])
  return q
}
export function puppet(ctx,actor,{fiber,camera}){
  const action={mode:'ground',age:0,velocity:new Vector3(),speed:0,hand:0,anchor:null,tension:0,catchAge:Infinity,catchSpeed:0,impact:0,touchdown:Infinity,
    clearance:10,dive:false,windup:false,wetTouch:false,move:null,moveAge:0,hoist:null,runWall:null,wall:null,support:null,grade:null,sample:null,
    releaseQuality:0,releaseRise:0,releaseAge:Infinity,holdDist:0,slack:0,flow:0,hang:0,rise:0,crest:0}
  const body={action,position:new Vector3(),velocity:action.velocity,yaw:0,runSpeed:0},facing=new Vector3()
  let anchor=null,fresh=true
  return {body,actor,
    show(on){actor.root.visible=on;if(!on){fiber.reset();fresh=true}},
    // Drawn at time t of the game, as the row says.
    act(q,t,dt){
      if(!q)return
      body.position.set(q[1],q[2],q[3]);body.velocity.set(q[4],q[5],q[6]);body.yaw=q[7]
      action.mode=modes[q[8]];action.age=q[9];action.move=moves[q[10]];action.moveAge=q[11];action.impact=q[12]
      action.dive=!!(q[13]&1);action.hoist=q[13]&4?q[11]:null;body.runSpeed=q[14];action.speed=action.velocity.length()
      action.hand=q[15];action.tension=q[19]
      if(q[15]){if(!anchor||Math.hypot(anchor.x-q[16],anchor.y-q[17],anchor.z-q[18])>1)anchor=new Vector3(q[16],q[17],q[18])}else anchor=null
      action.anchor=anchor
      action.wall=action.mode==='wall'||action.mode==='vault'?facing.set(-Math.sin(q[7]),0,-Math.cos(q[7])):null
      actor.root.position.copy(body.position);actor.root.rotation.y=q[7]
      actor.limits=null
      actor.update(t,fresh?0:dt,q[14],fresh,action)
      fiber.step(t,fresh?0:dt,body,actor,camera)
      fresh=false
    }}
}
