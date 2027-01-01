// The story's recorded voices. A part's lines are one file (scripts/voices.py);
// each is played from where it begins. With the sound off, a line lasts as
// long as it takes to read.
import first from '../../art/voices/times0.json'
import second from '../../art/voices/times1.json'
import { keyOf } from './script.js'

const files = import.meta.glob('../../art/voices/*.mp3',{eager:true,query:'?url',import:'default'})
const times = [first,second]
// `sound(fn)`: runs fn(audio, out) when there is sound to be heard.
export function voices({sound}) {
  const held = new Map()
  let playing = null
  const load = name => {
    if (!held.has(name)) held.set(name,fetch(files[`../../art/voices/${name}.mp3`]).then(r=>r.arrayBuffer())
      .then(b=>new OfflineAudioContext(1,1,24000).decodeAudioData(b)).catch(()=>{ held.delete(name); return null }))
    return held.get(name)
  }
  function hush() { try { playing?.stop() } catch { /* Over already. */ } playing = null }
  // Begins a line. Answers how long it lasts, in seconds.
  function say(part,voice,words,{phone = false} = {}) {
    hush()
    const at = times[voice]?.[keyOf.get(words)]
    if (!at) return 1.5+words.length*.05
    const mine = playing = {stop(){}}
    load(part+voice).then(buffer=>{
      if (!buffer || playing !== mine) return
      sound((audio,out)=>{
        const source = audio.createBufferSource(), gain = audio.createGain()
        source.buffer = buffer; gain.gain.value = phone ? 1.5 : 1.25
        if (phone) {
          const low = audio.createBiquadFilter(), high = audio.createBiquadFilter()
          low.type = 'highpass'; low.frequency.value = 380; high.type = 'lowpass'; high.frequency.value = 3300
          source.connect(low).connect(high).connect(gain)
        } else source.connect(gain)
        gain.connect(out)
        source.start(0,Math.max(0,at[0]-.04),at[1]+.08)
        mine.stop = ()=>source.stop()
      })
    })
    return at[1]+.45
  }
  function ring() {
    sound((audio,out)=>{
      for (const [t,f] of [[0,880],[.12,1175],[.24,880],[.36,1175]]) {
        const o = audio.createOscillator(), g = audio.createGain(), now = audio.currentTime+t
        o.frequency.value = f; g.gain.setValueAtTime(0,now); g.gain.linearRampToValueAtTime(.07,now+.01); g.gain.linearRampToValueAtTime(0,now+.11)
        o.connect(g).connect(out); o.start(now); o.stop(now+.12)
      }
    })
  }
  return {say,hush,ring,ready:(part,voice)=>load(part+voice)}
}
