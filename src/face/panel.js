// Scanning a face, and the looks that go with it: a part of the Skins panel.
// The face stays in this browser, and is never shared with other players.
import { bare } from '../place.js'
import { css } from '../player/wardrobe.js'
import { unpack } from './build.js'
import { address, fresh, scanner, unseal } from './link.js'
import { picture, wearFace } from './wear.js'
import { cuts, readHair } from './hair.js'
import './face.css'

export const styles = [['rook','Big puffs'],['tam','Beanie'],['nia','Braids'],['kai','Mohawk'],['vesper','Braid crown'],['relay','Messy'],['static','Short locs']]

export function facePanel({design,shelf,tell,actor,person,become,change,keep}) {
  const node = document.createElement('div')
  node.className = 'scan'
  node.innerHTML = '<p>Your own face on a hero:</p><div class="tools"><button type="button" data-face="scan">Scan my face</button><button type="button" data-face="off"></button><button type="button" data-face="forget">Delete my face</button></div>'+
    '<div class="code" hidden><div class="qr"></div><p class="how"></p><p class="state" role="status"></p><div class="tools"><button type="button" data-face="here">Use this device’s camera</button><button type="button" data-face="file">Open a face file</button><button type="button" data-face="cancel">Cancel</button></div></div>'+
    '<div class="looks" hidden><p>Hairstyle:</p><div class="tools hairs"><button type="button" data-hair="mine" aria-pressed="false">Copy my own hair</button>'+Object.entries(cuts).map(([id,[name]])=>`<button type="button" data-hair="${id}" aria-pressed="false">${name}</button>`).join('')+styles.map(([id,name])=>`<button type="button" data-hair="${id}" aria-pressed="false">${name}</button>`).join('')+'<button type="button" data-hair="none" aria-pressed="false">No hair</button></div>'+
    '<div class="tools tune"><label class="wide"><input type="range" data-tune="length" min="-1" max="1" step="0.05"><span>Hair length</span></label><label class="wide"><input type="range" data-tune="volume" min="-1" max="1" step="0.05"><span>Hair volume</span></label><label class="wide"><input type="range" data-tune="curl" min="-1" max="1" step="0.05"><span>Straight or curly</span></label></div>'+
    '<div class="tools"><label><input type="color" data-look="hair"><span>Hair color</span></label><button type="button" data-face="own">Natural hair color</button><label class="wide"><input type="range" data-look="light" min="-0.8" max="0.8" step="0.05"><span>Face lighter or darker</span></label></div>'+
    '<p>For clothes, pick an outfit above, or turn on Wear my design to choose your own colors.</p></div><input type="file" accept=".json,application/json" hidden>'
  const $ = q => node.querySelector(q), state = words => { $('.state').textContent = words }
  let scan = null, drawn = null, peer = null, code = null, late = 0, frame = null, asked = 0

  const grown = () => readHair(scan?.hair)?.rgb ?? [58,36,24]
  function show() {
    const on = !!scan && design.face.on
    $('[data-face="scan"]').textContent = scan ? 'Scan again' : 'Scan my face'
    $('[data-face="off"]').hidden = $('[data-face="forget"]').hidden = !scan
    $('[data-face="off"]').textContent = on ? 'Take it off' : 'Wear my face'
    $('.looks').hidden = !on
    $('[data-look="hair"]').value = css(design.face.hair ?? grown().reduce((s,v)=>s*256+v,0))
    $('.tune').hidden = !design.face.style || design.face.bald
    for (const r of node.querySelectorAll('[data-tune]')) r.value = design.face.tune[r.dataset.tune]
    $('[data-look="light"]').value = design.face.light
    for (const b of node.querySelectorAll('[data-hair]')) b.setAttribute('aria-pressed',String(design.face.bald ? b.dataset.hair === 'none' : design.face.style ? b.dataset.hair === design.face.style : b.dataset.hair === person().replace('masked','')))
  }
  // On the figure in play, whoever that is now.
  function dress() {
    const who = actor()
    try { wearFace(who,scan && drawn && design.face.on ? {points:scan.points,...drawn,hair:design.face.hair,bald:design.face.bald,style:design.face.style,tune:design.face.tune,grown:readHair(scan.hair)} : null) }
    catch (error) { console.warn('Face',error); tell('Your face could not be put on this hero.',true) }
    show()
  }
  async function draw() { const mine = ++asked, next = scan && await picture(scan,design.face.light); if (mine === asked) drawn = next }
  // A scan that has arrived, by whichever way.
  async function take(value) {
    const next = unpack(value)
    if (!next) return false
    const was = scan
    scan = next
    try { await draw() } catch { scan = was; return false }
    close()
    await shelf('readwrite',s=>s.put(value,'face')).catch(()=>tell('This browser is full, so your face will be lost when you close the page.',true))
    // Their own hair, if the phone could read it.
    if (readHair(scan.hair) && person() !== 'kai') await become('kai')
    if (readHair(scan.hair)) Object.assign(design.face,{style:'mine',bald:readHair(scan.hair).bald,hair:null,tune:{length:0,volume:0,curl:0}})
    await wear(true)
    keep()
    tell('That’s you! Now pick your hairstyle and clothes.')
    node.scrollIntoView?.({block:'nearest'})
    return true
  }
  async function wear(on) {
    design.face.on = on
    // A mask would hide it.
    if (on && /masked$/.test(person())) { await become(person().replace('masked','')); design.face.on = true }
    change()
  }
  function close() {
    clearTimeout(late)
    peer?.destroy(); peer = null; code = null
    frame?.remove(); frame = null
    removeEventListener('message',heard)
    $('.code').hidden = true
  }
  // `page`: where the phone goes. A game on the website uses its own.
  const page = () => location.hostname.endsWith('.github.io') ? new URL('scan/',location.href.replace(/[?#].*/,'')).href : scanner
  async function open() {
    close()
    $('.code').hidden = false
    $('.qr').hidden = false
    $('[data-face="here"]').hidden = !(bare() || location.hostname === 'localhost')
    $('.how').textContent = 'Point your phone’s camera at this code and open the link. Your phone shows you what to do.'
    state('Getting a code…')
    const mine = code = fresh()
    try {
      const [{Peer},{default:qrcode}] = await Promise.all([import('peerjs'),import('qrcode-generator')])
      if (code !== mine) return
      const qr = qrcode(0,'M')
      qr.addData(address(mine,page())); qr.make()
      const n = qr.getModuleCount()
      let d = ''
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y,x)) d += `M${x+4} ${y+4}h1v1h-1z`
      peer = new Peer(mine.id)
      peer.on('open',()=>{ $('.qr').innerHTML = `<svg viewBox="0 0 ${n+8} ${n+8}" role="img" aria-label="Code to scan with your phone" shape-rendering="crispEdges"><path fill="#fff" d="M0 0H${n+8}V${n+8}H0z"/><path fill="#120f2a" d="${d}"/></svg>`; state('Waiting for your phone…') })
      peer.on('connection',line=>{
        state('Your phone is connected…')
        line.on('data',async data=>{
          let ok = false
          try { if (code === mine && data?.byteLength < 8e6) { const value = await unseal(mine.key,data); if (unpack(value)) { line.send('got'); await new Promise(r=>setTimeout(r,500)); ok = await take(value) } } } catch { /* Not ours. */ }
          if (!ok && line.open) { line.send('no'); state('That scan could not be read. Try again.') }
        })
      })
      peer.on('error',error=>{ console.warn('Link',error.type); if (!$('.qr').innerHTML || !peer?.open) state('The code could not be made. Check your internet connection, then press Scan my face again.') })
      late = setTimeout(()=>{ close(); tell('The code ran out. Press Scan my face for a new one.') },600000)
    } catch (error) { console.warn(error); state('The code could not be made. Check your internet connection, then try again.') }
  }
  // The same page, here, for a game played on the phone itself.
  function here() {
    close()
    $('.code').hidden = false; $('.qr').hidden = true; $('.qr').innerHTML = ''; $('.how').textContent = ''; state(''); $('[data-face="here"]').hidden = true
    frame = Object.assign(document.createElement('iframe'),{src:page()+'#here',title:'Scan your face'})
    frame.allow = 'camera'
    $('.qr').after(frame)
    addEventListener('message',heard)
  }
  function heard(e) { if (frame && e.source === frame.contentWindow && e.origin === new URL(page()).origin) take(e.data) }

  node.addEventListener('click',async e=>{
    const b = e.target.closest('button'), what = b?.dataset.face, hair = b?.dataset.hair
    if (!b) return
    e.stopPropagation()
    if (what === 'scan') open()
    else if (what === 'cancel') close()
    else if (what === 'here') here()
    else if (what === 'file') $('[type="file"]').click()
    else if (what === 'off') wear(!design.face.on)
    else if (what === 'own') { design.face.hair = null; change() }
    else if (what === 'forget') {
      scan = drawn = null
      design.face = {on:false,hair:null,bald:false,light:0,style:null,tune:{length:0,volume:0,curl:0}}
      change()
      await shelf('readwrite',s=>s.delete('face')).catch(()=>{})
      tell('Your face was deleted from this device.')
    } else if (hair === 'none') {
      // On the one head that wears nothing else.
      if (person() !== 'kai') { tell('Changing your hair…'); await become('kai'); tell('') }
      design.face.on = design.face.bald = true
      change()
    }
    else if (hair === 'mine' || cuts[hair]) {
      const mine = hair === 'mine' ? readHair(scan?.hair) : null
      if (hair === 'mine' && !mine) return tell('This scan is from before hair was read. Press Scan again, then pick this.',true)
      // Grown on the one head that wears nothing else.
      if (person() !== 'kai') { tell('Changing your hair…'); await become('kai'); tell('') }
      Object.assign(design.face,{on:true,bald:!!mine?.bald,style:hair,tune:{length:0,volume:0,curl:0}})
      change()
    }
    else if (hair) {
      design.face.style = null
      design.face.bald = false
      if (hair !== person()) { tell('Changing your hair…'); await become(hair); tell('') }
      design.face.on = true
      change()
    }
  })
  let later = 0
  node.addEventListener('input',e=>{
    const what = e.target.dataset.look ?? e.target.dataset.tune
    if (!what) return
    e.stopPropagation()
    clearTimeout(later)
    later = setTimeout(async()=>{
      if (what === 'hair') { design.face.hair = parseInt(e.target.value.slice(1),16); design.face.bald = false }
      else if (e.target.dataset.tune) design.face.tune[what] = Number(e.target.value)
      else { design.face.light = Number(e.target.value); await draw().catch(()=>{}) }
      change()
    },120)
  })
  $('[type="file"]').addEventListener('change',async e=>{
    const file = e.target.files?.[0]
    e.stopPropagation(); e.target.value = ''
    let ok = false
    try { ok = !!file && file.size < 8e6 && await take(JSON.parse(await file.text())) } catch { /* Not one. */ }
    if (file && !ok) state('That file is not a face saved by the scanner.')
  })
  // The one kept from before.
  const ready = (async()=>{
    const kept = await shelf('readonly',s=>s.get('face')).catch(()=>null)
    scan = kept ? unpack(kept) : null
    if (scan) try { await draw() } catch { scan = null }
    if (!scan) design.face.on = false
    show()
  })()
  return {node,ready,dress,show,wear,get card(){return scan?.face ?? null},get on(){return !!scan && design.face.on}}
}
