// Playing together: two on one screen, each with a half of it, or up to four
// friends who open a link. Either way the city is theirs to roam, and a race
// through its gates starts from the menu.
import {createFiber} from '../game/fiber.js'
import {guest,choose} from './player.js'
import {second} from './second.js'
import {course,contest,fair,clock,bearing,COUNT} from './race.js'
import {puppet,row,real,between,RATE,LATE} from './puppet.js'
import {gates as columns} from './gates.js'
import * as link from './link.js'
import './duo.css'

const TINTS=['#ffcf5c','#5cd6ff','#ff6f91','#8fe388']
const el=(tag,cls,html='')=>{const e=document.createElement(tag);e.className=cls;e.innerHTML=html;return e}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c])

export function duo(o){
  const {ctx,game,say}=o,marks=columns(ctx,TINTS)
  let mate=null,split=false,race=null,room=null,wait=null,rival=localStorage.getItem('skyverse-second')??''
  let clockAt=0,sent=0,hidden=false,ended=0,panel=null
  // Friends by number: {hero,puppet,rows,behind}.
  const friends=new Map()
  const name=id=>o.people().find(p=>p.id===id)?.name??'Friend'
  const hud=el('div','duo-hud','<div class="duo-pane"></div><i class="duo-line"></i><div class="duo-pane"></div><div class="duo-count"></div>')
  hud.hidden=true
  document.body.append(hud)
  const [left,right]=hud.querySelectorAll('.duo-pane'),count=hud.querySelector('.duo-count')

  // ---- Two on one screen ---------------------------------------------
  const spare=used=>o.people().find(p=>!used.includes(p.id))?.id
  const taken=()=>[game.playing,...[...friends.values()].map(f=>f.hero)]
  // Beside the first player where the same floor goes on, else where they are.
  function together(){
    const p=game.motor.position,yaw=game.lens.yaw,here=o.city_()
    let at=p.clone()
    for(const [side,on] of [[1.5,0],[-1.5,0],[0,1.5],[1,1],[-1,1],[0,-1.5]]){
      const x=p.x+Math.cos(yaw)*side-Math.sin(yaw)*on,z=p.z-Math.sin(yaw)*side-Math.cos(yaw)*on,floor=here.ground(x,z)
      if(floor&&!floor.water&&Math.abs(floor.y-p.y)<.6&&here.clear(x,floor.y+.02,z)){at.set(x,floor.y+.02,z);break}
    }
    mate.reset(at,game.motor.yaw,{yaw,pitch:.2,zoom:6.1})
  }
  async function start(){
    if(split||room)return
    const pads=navigator.getGamepads?.(),pad=choose(pads,0)
    second.pad=pad;second.keys=pad===null
    const hero=taken().includes(rival)||!rival?spare(taken()):rival
    let actor
    try{actor=await o.figure(hero)}catch{second.pad=null;second.keys=false;say('That hero could not be loaded. Try another.');return}
    if(split||game.actor===actor)return
    mate??=guest(ctx,game,{pause:o.pause})
    mate.enter(actor)
    split=true
    ctx.pair=true;ctx.partner=mate.motor.position
    together()
    document.documentElement.classList.add('duo')
    game.join(hook);o.fits();o.resume()
    say(second.keys?'Player 2: arrows, Enter to jump, right Shift to swing':'Player 2 is on the '+(other()?'second ':'')+'controller',4)
  }
  const other=()=>[...navigator.getGamepads?.()??[]].filter(g=>g?.connected).length>1
  function stop(){
    if(!split)return
    end()
    split=false
    mate.leave()
    second.pad=null;second.keys=false
    ctx.pair=false;ctx.partner=null
    document.documentElement.classList.remove('duo')
    if(!room)game.join(null)
    o.fits()
  }

  // ---- The race ---------------------------------------------------------
  const open=(x,z)=>{const c=o.city_();return c.within(x,z,30)&&!c.wet?.(x,z)}
  function line(at,side=0){
    const near=o.ground(at.x,at.z),spot=side&&o.ground(at.x+side*2,at.z),use=spot&&near&&Math.abs(spot[1]-near[1])<1?spot:near
    return use&&{x:use[0],y:use[1],z:use[2]}
  }
  function begin(gates,start){
    end()
    const yaw=Math.atan2(-(gates[0].x-start.x),-(gates[0].z-start.z)),view={yaw,pitch:.2,zoom:6.1}
    const place=i=>{const s=line(start,i)??start;return game.motor.position.clone().set(s.x,s.y,s.z)}
    game.reset({position:place(room?.me??0),heading:Math.PI+yaw,view,start:game.t})
    const names=room?[0,1,2,3].map(i=>i===room.me?'You':friends.has(i)?name(friends.get(i).hero):null):['Player 1','Player 2']
    if(split)mate.reset(place(1),Math.PI+yaw,{...view})
    race=contest(gates,names.filter(n=>n!==null))
    // Racers in the order of the numbers they have in the room.
    race.seats=room?[0,1,2,3].filter(i=>names[i]!==null):[0,1]
    ended=0
    hook.hold=true
    o.resume()
  }
  function end(){race=null;hook.hold=false;marks.hide()}
  function go(){
    if(!split&&!(room&&room.me===0))return
    if(o.away())return say('Finish what you are doing first')
    const p=game.motor.position,start=line(p)
    const gates=start&&course(start,open)
    if(!gates)return say('No room for a race here. Move on a little.')
    room?.tell({k:'go',gates,start})
    begin(gates,start)
  }
  function racing(dt){
    if(!race)return
    race.step(dt)
    const before=hook.hold
    hook.hold=race.t<0
    if(before&&!hook.hold)o.ui.rumble?.(.4,.6,120)
    const mine=race.seats.indexOf(room?.me??0),p=game.motor.position
    if(race.at(mine,p.x,p.z)){
      o.ui.rumble?.(.2,.5,70)
      const r=race.racers[mine]
      room?.tell({k:'p',at:r.at,time:r.time})
    }
    if(split){const q=mate.motor.position;race.at(1,q.x,q.z)}
    if(race.state==='done'||race.order[0].time!==null&&race.t>race.order[0].time+60){
      ended+=dt
      if(ended>9)end()
    }
  }

  // ---- Friends on a link --------------------------------------------------
  async function meet(i,hero){
    if(friends.has(i)||i===room?.me)return
    const ids=o.people().map(p=>p.id),wanted=ids.includes(hero)&&!taken().includes(hero)?hero:spare(taken())
    const f={hero:wanted,puppet:null,rows:[],behind:Infinity}
    friends.set(i,f)
    redraw()
    try{
      const actor=await o.figure(wanted)
      if(friends.get(i)!==f)return
      ctx.scene.add(actor.root)
      f.puppet=puppet(ctx,actor,{fiber:createFiber(ctx),camera:ctx.camera})
      f.puppet.show(false)
      say(name(wanted)+' joined')
    }catch{/* Seen on the map of the race only. */}
  }
  function part(i){
    const f=friends.get(i)
    if(!f)return
    friends.delete(i)
    if(f.puppet){f.puppet.show(false);ctx.scene.remove(f.puppet.actor.root)}
    say(name(f.hero)+' left')
    redraw()
  }
  function news(i,m){
    if(m.k==='gone')return part(m.i)
    if(m.k==='r'&&real(m.q)){
      const f=friends.get(i)
      if(!f)return
      const now=performance.now()/1000
      // The quickest news so far sets the clock; it eases back if all is later.
      f.behind=Math.min(f.behind+.002,now-m.q[0])
      if(f.rows.length&&m.q[0]<=f.rows.at(-1)[0])f.rows.length=0
      f.rows.push(m.q)
      if(f.rows.length>40)f.rows.shift()
    }else if(m.k==='p')race?.heard(race.seats.indexOf(i),m.at,m.time)
    else if(m.k==='who'&&Array.isArray(m.all))for(const [n,hero] of m.all.slice(0,4))if(Number.isInteger(n)&&n>=0&&n<4)meet(n,hero)
    else if(m.k==='go'&&i===0&&room?.me&&fair(m.gates)&&[m.start?.x,m.start?.y,m.start?.z].every(Number.isFinite)){
      if(o.away())say('A race is starting')
      begin(m.gates.map(({x,z})=>({x,z})),m.start)
    }
  }
  function lost(text='The link was lost'){if(room)say(text,4);quit()}
  function quit(){
    const was=room
    room=null;wait=null
    was?.close()
    end()
    for(const i of [...friends.keys()])part(i)
    if(!split)game.join(null)
    redraw()
  }
  async function invite(){
    if(room||wait)return
    stop()
    const code=link.fresh(),mine=wait={code,text:'Making your link…'}
    redraw()
    const at=location.hostname.endsWith('.github.io')?location.href.replace(/[?#].*/,''):undefined
    mine.url=link.address(code,o.city,at)
    try{
      const {default:qrcode}=await import('qrcode-generator')
      const qr=qrcode(0,'M');qr.addData(mine.url);qr.make()
      const n=qr.getModuleCount();let d=''
      for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))d+=`M${x+4} ${y+4}h1v1h-1z`
      mine.qr=`<svg viewBox="0 0 ${n+8} ${n+8}" role="img" aria-label="Code for a friend to scan" shape-rendering="crispEdges"><path fill="#fff" d="M0 0H${n+8}V${n+8}H0z"/><path d="${d}"/></svg>`
      const made=await link.host(code,{on:news,lost:()=>lost(),left:part,
        came(i,m){
          meet(i,m.hero)
          const all=[[0,game.playing],...[...friends].map(([n,f])=>[n,f.hero])]
          room.tell({k:'who',all})
        }},o.Peer)
      if(wait!==mine)return made.close()
      room=made;wait.text='Your link is ready. Friends can join now.'
      game.join(hook)
    }catch{if(wait===mine){wait=null;say('No link just now. Check your internet and try again.',4)}}
    redraw()
  }
  async function enter(code){
    if(room||wait)return
    stop()
    const mine=wait={text:'Joining your friend…'}
    redraw()
    say('Joining your friend…')
    try{
      const made=await link.join(code,{hero:game.playing,on:news,lost:()=>lost('Your friend ended the game')},o.Peer)
      if(wait!==mine)return made.close()
      room=made;wait=null
      game.join(hook)
      say('You are in! The one who made the link starts the race.',5)
    }catch(e){if(wait===mine){wait=null;say(e.message==='full'?'That game is full':'Could not join. Ask your friend for a new link.',5)}}
    redraw()
  }

  // ---- Each beat and each picture ---------------------------------------
  const hook={hold:false,
    step(t,dt){
      clockAt+=dt
      if(split){
        const target=race?.next(1)
        const {lost}=mate.step(t,dt,hook.hold,target?{x:target.x,y:mate.motor.position.y,z:target.z}:null)
        if(lost&&second.pad!==null){second.pad=null;second.keys=true;say('Controller gone: player 2 is on the arrow keys',4)}
        // Carried off to another part of the city: the other comes too.
        const a=game.motor.position,b=mate.motor.position
        if(was&&a.distanceTo(was)>90&&!race)together()
        was=(was??a.clone()).copy(a)
        void b
      }
      if(room){
        const now=performance.now()/1000
        if(now-sent>1/RATE-.004){sent=now;room.tell({k:'r',q:row(now,game.motor)})}
        for(const f of friends.values())if(f.puppet&&f.rows.length>1){
          f.puppet.show(true)
          f.puppet.act(between(f.rows,now-f.behind-LATE),t,dt)
        }
      }
      racing(dt)
    },
    draw(){
      const mine=race?race.seats.indexOf(room?.me??0):0
      if(split){
        marks.show(race?.next(1),1,race?.t??0)
        mate.draw()
      }
      // Set for the first player's next picture, drawn before this is asked.
      marks.show(race?.next(mine),0,race?.t??0)
    }}
  let was=null
  const way=(i,motor,lens)=>{
    const g=race.next(i)
    if(!g)return ''
    const p=motor.position,a=bearing(p,g,lens.yaw)
    return `<span class="duo-way"><svg viewBox="-12 -12 24 24" style="transform:rotate(${Math.round(a*360)}deg)"><path d="M0-11 9 9 0 4-9 9z"/></svg><b>${Math.round(Math.hypot(g.x-p.x,g.z-p.z))} m</b></span>`
  }
  function pane(node,i,motor,lens,title){
    let html=title?`<b class="duo-name" style="--tint:${TINTS[i]}">${esc(title)}</b>`:''
    if(race&&i>=0){
      const r=race.racers[i],place=race.order.findIndex(x=>x.i===i)
      html+=r.time!==null?`<span class="duo-big">${place===0?'You win!':['1st','2nd','3rd','4th'][place]}</span><span>${clock(r.time)}</span>`:
        `<span>Gate ${r.at+1} of ${race.gates.length} · ${clock(Math.max(0,race.t))}</span>${way(i,motor,lens)}`
      if(room)html+='<ol>'+race.order.map(x=>`<li>${esc(x.name)} <i>${x.time!==null?clock(x.time):x.at+'/'+race.gates.length}</i></li>`).join('')+'</ol>'
    }
    if(node.dataset.is!==html){node.dataset.is=html;node.innerHTML=html}
  }
  function draw(hide){
    hud.hidden=hide||!(split||race)
    if(hud.hidden)return
    hud.classList.toggle('split',split)
    const mine=race?race.seats.indexOf(room?.me??0):0
    pane(left,mine,game.motor,game.lens,split?'Player 1':'')
    right.hidden=!split
    if(split)pane(right,1,mate.motor,mate.lens,'Player 2')
    const text=race?race.t<0?String(race.count):race.t<1?'Go!':'':''
    if(count.textContent!==text){count.textContent=text;count.classList.remove('hit');void count.offsetWidth;count.classList.add('hit')}
  }

  // ---- The page of the menu ------------------------------------------------
  function redraw(){if(panel?.isConnected)fill()}
  let leavePage=()=>{}
  function fill(){
    const touch=o.device()==='touch',pads=[...navigator.getGamepads?.()??[]].filter(g=>g?.connected).length
    const how=pads>1?'Two controllers found: one each.':pads===1?'Player 1 has the keyboard and mouse, player 2 the controller.':
      'Player 1: W A S D and the mouse. Player 2: arrows, Enter jumps, right Shift swings, / dives, full stop opens the wings. Or connect a controller.'
    const list=o.people().filter(p=>p.id!==game.playing)
    panel.innerHTML=`<header><button class="back" type="button" data-a="back">Back</button><h2>Play together</h2></header>
      <section><h3>On this screen</h3>${split?`<p>Split screen is on.</p><div class="duo-row"><button data-a="race">Start a race</button>${race?'<button data-a="end">End the race</button>':''}<button data-a="stop">One player</button></div>`:
      touch&&!pads?'<p>Split screen needs a keyboard or a controller. On a phone or tablet, race friends with a link.</p>':
      `<p>${how}</p><label>Player 2 is <select data-a="who">${list.map(p=>`<option value="${p.id}"${p.id===rival?' selected':''}>${esc(p.name)}</option>`).join('')}</select></label><div class="duo-row"><button data-a="split">Start split screen</button></div>`}</section>
      <section><h3>With friends, each on their own device</h3>${wait?.code||room&&room.me===0?`<p>${esc(wait?.text??'')}</p>${wait?.qr??''}<div class="duo-row"><button data-a="copy">Copy the link</button></div><p class="duo-who">${friends.size?'Here: '+[...friends.values()].map(f=>esc(name(f.hero))).join(', '):'Waiting for friends. Up to three can join.'}</p>
      <div class="duo-row">${room&&friends.size?'<button data-a="race">Start the race</button>':''}<button data-a="quit">Close the link</button></div>`:
      room?`<p>You are in your friend’s game with ${[...friends.values()].map(f=>esc(name(f.hero))).join(', ')||'them'}. They start the race.</p><div class="duo-row"><button data-a="quit">Leave</button></div>`:
      wait?`<p>${esc(wait.text)}</p>`:'<p>They scan a code or open a link, and the game opens in their browser. Nothing to install.</p><div class="duo-row"><button data-a="invite">Make a link</button></div>'}</section>`
  }
  const act={back:()=>leavePage(),split:start,stop(){stop();o.resume()},race:go,end(){end();o.resume()},invite,quit(){quit()},
    async copy(){try{await navigator.clipboard.writeText(wait.url);say('Link copied')}catch{prompt('Copy this link',wait.url)}}}
  const page={label:'Play together',open(node,back){
    leavePage=back
    panel=el('div','duo-page')
    panel.addEventListener('click',e=>{const a=e.target.closest('button[data-a]')?.dataset.a;if(a)act[a]?.()})
    panel.addEventListener('change',e=>{if(e.target.dataset.a==='who'){rival=e.target.value;try{localStorage.setItem('skyverse-second',rival)}catch{}}})
    node.append(panel)
    fill()
    panel.querySelector('button:not(.back)')?.focus({preventScroll:true})
  }}
  // Opened from a friend's link: in as soon as the city stands.
  const code=link.asked(location.hash)
  if(code&&code.city===o.city){
    history.replaceState(history.state,'',location.pathname+location.search)
    const ready=setInterval(()=>{if(game.state.paused||o.away()||document.querySelector('#dawn:not([hidden])'))return;clearInterval(ready);enter(code)},500)
  }
  return {page,draw,start,stop,go,end,invite,enter,quit,get split(){return split},get race(){return race},get room(){return room},get friends(){return friends},get mate(){return mate},get url(){return wait?.url}}
}
