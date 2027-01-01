// People on the pavement to talk to: who is near, what they say, and the
// errands some of them ask. The drawing and the lights are index.js's.
const lines = [
  'You are the one from the rooftops! My kid draws you every day.','I felt the wind when you went over. Do it again!','Nice wings. Do they fold up for the subway?',
  'Careful up there. The pigeons have the right of way.','I have lived here thirty years and I still look up.','Best bagels are two blocks over. Tell them you flew in.',
  'My train is late again. Any chance of a lift?','You land like that every time? My knees hurt just watching.','The river looks good from the tall roofs at sunset, I hear.',
  'Keep moving, hero. This town never stops either.'
]
export const errands = [
  {name:'Lost Letters',place:'an errand',title:'Catch the letters',count:4,time:80,ask:'My letters blew away! Could you catch them for me?',thanks:'Every one of them! Thank you.'},
  {name:'Runaway Kites',place:'an errand',title:'Fetch the kites',count:3,time:65,ask:'Our kites got loose over the block. Can you bring them back?',thanks:'You got them! The kids will be so happy.'},
  {name:'Lights Out',place:'an errand',title:'Reset the lamps',count:5,time:100,ask:'The lamps on this block keep failing. Tap each one for me?',thanks:'Look at that glow. Thank you!'}
]
// What a call asks for (the words are script.js's `calls`).
export const alarms = [
  {call:'drone',name:'Runaway Drone',parts:[{kind:'chase',hits:3,speed:16,title:'Catch the drone'}]},
  {call:'power',name:'Blackout',parts:[{kind:'gather',count:5,time:75,title:'Reset the power boxes'}]},
  {call:'boiler',name:'Hot Boiler',parts:[{kind:'hold',time:14,every:2.8,title:'Stay by the boiler'}]}
]
export const alarm = a => ({id:'errand',errand:true,call:a.call,name:a.name,place:'close by',villain:{name:a.name,glow:0xff8a3c},end:a.name+': sorted!',parts:a.parts})
// The nearest person within `reach` metres of the player's feet.
export function nearest(people,me,reach = 3.6) {
  let best = null, least = reach*reach
  for (const a of people ?? []) {
    if (a.role === 'jog' || Math.abs(a.y-me.y) > 2.5) continue
    const d = (a.x-me.x)**2+(a.z-me.z)**2
    if (d < least) { least = d; best = a }
  }
  return best
}
// What they say: the way to the mission, an errand, or a word.
export function speech(n,plan,far) {
  if (n%3 === 1) return {errand:errands[Math.floor(n/3)%errands.length]}
  if (n%3 === 2 && plan) return {text:`Trouble in ${plan.place}, about ${far} m that way. Somebody should look into it.`,face:true}
  return {text:lines[Math.floor(n/3)*7%lines.length]}
}
export const job = e => ({id:'errand',errand:true,name:e.name,place:e.place,villain:{name:e.name,glow:0xffcf5c},end:e.thanks,
  parts:[{kind:'gather',title:e.title,count:e.count,time:e.time,say:e.ask}]})
