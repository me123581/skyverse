// The Controls page of the pause menu: every control the game has, for
// the device in use first (a keyboard and mouse, a touch screen or a
// gamepad), with tabs for the other two. Each line is what it does and
// the keys, buttons or gestures that do it, as controls.js, pointers.js
// and gamepad.js bind them.
import { head } from './ink.js'
import { padArt, kindOf } from './pad-art.js'
import { SLOWEST, FASTEST, STEP } from './sense.js'

// [what it does, ...keys]. A key is a <kbd>; words (a gesture) are plain.
export const GUIDE = {
  keyboard: {name:'Keyboard', rows:[
    ['Move', 'W', 'A', 'S', 'D'],
    ['Sprint', 'Shift'],
    ['Walk (hold)', 'C'],
    ['Swing (hold)', 'E'],
    ['Jump', 'Space'],
    ['Wings, or the view in a car', 'X'],
    ['Horn or siren, in a car', '1'],
    ['Climb a wall', '~Walk into it. Let go to hold still, S to come down'],
    ['Shoot the rope', '1', '~Click, with the mouse steering'],
    ['Strike, or talk to someone', 'Z'],
    ['Get in, board, or get out', 'Z'],
    ['Drive', 'W', 'A', 'S', 'D', 'Shift'],
    ['Dive', 'Q', 'Ctrl'],
    ['Look', 'Mouse', '← → ↑ ↓'],
    ['Zoom', 'Mouse wheel'],
    ['Face the checkpoint', 'F', 'T'],
    ['Go to the mission', 'J'],
    ['Next mission', 'B'],
    ['Big map', 'N'],
    ['Leaderboard', 'Tab'],
    ['Restart', 'R', 'V'],
    ['Radio on or off', 'M'],
    ['Radio tuner', 'U'],
    ['Dance, and change it', 'G', '← →'],
    ['Hide the HUD', 'H'],
    ['Pause', 'Esc', 'P']
  ], note:'Click the game to steer the view with the mouse; Esc lets the mouse go.'},
  touch: {name:'Touch', rows:[
    ['Move', '~Drag low on the left'],
    ['Run', '~Push the stick far'],
    ['Look', '~Drag anywhere else'],
    ['Zoom', '~Pinch'],
    ['Swing (hold)', '~Swing button'],
    ['Aim the swing', '~Drag on Swing'],
    ['Take a corner', '~Throw Swing sideways'],
    ['Jump', '~Jump button'],
    ['Get in, board, or get out', '~Hand button'],
    ['Dive', '~Dive button'],
    ['Wings, or the view in a car', '~Wings button'],
    ['Shoot the rope, or the horn in a car', '~Rope button'],
    ['Climb a wall', '~Push the stick at it. Let go to hold still'],
    ['Strike, or talk to someone', '~Hand button'],
    ['Go to the mission', '~Flag button'],
    ['Dance', '~Note button'],
    ['Face the checkpoint', '~Tap the arrow'],
    ['Big map', '~Map button'],
    ['Pause', '~Pause, top right']
  ], note:'Slide between Swing, Jump and Dive without lifting your thumb.'},
  gamepad: {name:'Gamepad', rows:[
    ['Move', 'Left stick'],
    ['Look', 'Right stick'],
    ['Shoot the rope', 'RB', 'R1'],
    ['Horn or siren, in a car', 'RB', 'R1'],
    ['Climb a wall', '~Push the stick at it. Let go to hold still'],
    ['Zoom', 'LB', 'L1'],
    ['Run', 'RT', 'R2'],
    ['Swing (hold, in the air)', 'RT', 'R2'],
    ['Jump, and zip in the air', 'A', 'Cross'],
    ['Zip', 'LT + RT', 'L2 + R2'],
    ['Wings, or the view in a car', 'Y', 'Triangle'],
    ['Strike, or talk to someone', 'X', 'Square'],
    ['Get in, board, or get out', 'X', 'Square'],
    ['Drive', 'Left stick', 'RT', 'R2'],
    ['Dive', 'B', 'Circle', '~Click the left stick'],
    ['Look to the mission', '~Click the right stick'],
    ['Big map', 'D-pad up'],
    ['Go to the mission', 'D-pad right'],
    ['Next mission, or give up', 'D-pad left'],
    ['Dance, and change it', 'D-pad down', '~Left and right'],
    ['Radio tuner', 'LB + Up', 'L1 + Up'],
    ['Radio on or off', 'LB + Left', 'L1 + Left'],
    ['Leaderboard', 'LB + Right', 'L1 + Right'],
    ['Hide the HUD', 'LB + Down', 'L1 + Down'],
    ['Restart', 'View', 'Create'],
    ['Menu, map and skins', 'Menu', 'Touchpad', 'PS']
  ], note:'In the menu: the D-pad or left stick moves, A or Cross chooses, and B or Circle goes back. Left and right turn a slider. On the map, the left stick moves it and the shoulders zoom.'}
}
export const DEVICES = ['keyboard','touch','gamepad']

const escape = text => String(text).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';')
const key = k => k.startsWith('~') ? `<span>${escape(k.slice(1))}</span>` : `<kbd>${escape(k)}</kbd>`

// The pad drawn is the one plugged in; its two buttons show the other.
let pad = null
const plugged = () => kindOf([...(globalThis.navigator?.getGamepads?.() ?? [])].find(g=>g?.connected)?.id)
const art = () => { const on = pad ?? plugged(); return `<div class="pads">${['playstation','xbox'].map(k=>`<button type="button" data-kind="${k}" aria-pressed="${k === on}">${k === 'xbox' ? 'Xbox' : 'PlayStation'}</button>`).join('')}</div>${padArt(on)}` }

// One device's list: a table of two columns, what and how.
export const list = device => {
  const {rows, note} = GUIDE[device]
  return (device === 'gamepad' ? art() : '')+`<dl class="binds">${rows.map(([what,...keys])=>
    `<div><dt>${escape(what)}</dt><dd>${keys.map(key).join('<i>or</i>')}</dd></div>`).join('')}</dl>`+
    `<p class="note">${escape(note)}</p>`
}

// A look speed as the page shows it: 1×, 0.75×, 2.5×.
export const times = speed => `${+speed.toFixed(2)}×`

// The camera's settings under the lists (sense.js), the same on every tab:
// the vertical look the other way round, and how fast every look turns.
export const camera = ({invert = false, speed = 1} = {}) =>
  `<section class="camera" aria-labelledby="camera-title"><h3 id="camera-title">Camera</h3>`+
  `<div class="row"><span id="invert-label">Invert vertical look</span>`+
  `<button type="button" class="flip" data-act="invert" aria-pressed="${invert}" aria-labelledby="invert-label">${invert ? 'On' : 'Off'}</button></div>`+
  `<div class="row speed"><label for="look-speed">Look speed</label>`+
  `<input type="range" id="look-speed" data-act="speed" min="${SLOWEST}" max="${FASTEST}" step="${STEP}" value="${speed}" aria-valuetext="${times(speed)}">`+
  `<output for="look-speed">${times(speed)}</output></div>`+
  `<p class="note">For the mouse, touch, the arrow keys and a gamepad's stick. 1× is the game's own.</p></section>`

// The page, on `device` ('keyboard', 'touch' or 'gamepad'). `direct`: opened
// straight from play, with an X back to the game. `sense`: the camera's
// settings, shown under the list when given.
export const markup = (device, direct = false, sense = null) => head('controls-title','Controls',direct)+
  `<div class="tabs" role="tablist" aria-label="Device">${DEVICES.map(d=>
    `<button type="button" role="tab" id="controls-${d}" data-device="${d}" aria-selected="${d === device}" aria-controls="controls-list">${GUIDE[d].name}</button>`).join('')}</div>`+
  `<div class="list" id="controls-list" role="tabpanel" tabindex="0" aria-labelledby="controls-${device}">${list(device)}</div>`+
  (sense ? camera(sense) : '')

// For the menu (overlay.js offer(…, 'controls')): `device()`, the one in use;
// `sense`, the camera's settings (sense.js), changed here and kept at once.
export function controlsPanel({device, sense = null}) {
  const node = document.createElement('div')
  node.className = 'guide'
  node.setAttribute('role','group')
  node.setAttribute('aria-labelledby','controls-title')
  let back = () => {}, close = () => {}, shown = 'keyboard'
  function paint(on, direct) {
    shown = on
    node.innerHTML = markup(on,direct,sense)
  }
  // The slider moves the view's speed as it goes, and says it.
  node.addEventListener('input',e=>{
    if (e.target.dataset?.act !== 'speed' || !sense) return
    sense.setSpeed(e.target.value)
    const said = times(sense.speed)
    e.target.setAttribute('aria-valuetext',said)
    node.querySelector('output[for="look-speed"]').textContent = said
  })
  node.addEventListener('click',e=>{
    const hit = e.target.closest('button')
    if (!hit) return
    if (hit.dataset.kind) {
      pad = hit.dataset.kind
      node.querySelector('.list').innerHTML = list('gamepad')
      node.querySelector(`[data-kind="${pad}"]`).focus({preventScroll:true})
      return
    }
    if (hit.dataset.act === 'back') return back()
    if (hit.dataset.act === 'close') return close()
    if (hit.dataset.act === 'invert' && sense) {
      sense.setInvert(!sense.invert)
      hit.setAttribute('aria-pressed',String(sense.invert))
      hit.textContent = sense.invert ? 'On' : 'Off'
      return
    }
    if (hit.dataset.device && hit.dataset.device !== shown) {
      const direct = !!node.querySelector('[data-act="close"]')
      paint(hit.dataset.device,direct)
      node.querySelector(`[data-device="${shown}"]`).focus({preventScroll:true})
    }
  })
  return {node, label:'Controls',
    open(panel, done, from = 'menu', shut = done) {
      back = done
      close = shut
      paint(DEVICES.includes(device()) ? device() : 'keyboard',from === 'play')
      panel.append(node)
      node.querySelector('[aria-selected="true"]').focus({preventScroll:true})
    }}
}
