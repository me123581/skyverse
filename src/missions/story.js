// The missions, in order: who is behind each, where in Manhattan it starts,
// and its three parts. Places are metres in the island's frame, as in
// game/routes/places/manhattan.js.
//   gather  reach every light before the time runs out
//   chase   catch up with the villain's flying disc, `hits` times
//   duel    dodge the sparks; strike while the shield is down
export const missions = [
  {id:'toll',name:'The Last Toll',place:'Murray Hill',x:355,z:769,
    villain:{name:'The Tollkeeper',model:'kai',wear:['cape'],colour:0x8c1f3b,glow:0xffb52e,
      set:{id:'toll',name:'Toll',jacket:0x5a1730,lining:0xe0a83a,trousers:0x2a1c26,shoes:0xe0a83a}},
    parts:[
      {kind:'gather',count:5,time:100,title:'Switch off the toll lights',say:'The Tollkeeper: "Every street in this town is mine. Pay up or walk home."'},
      {kind:'chase',hits:3,speed:15,title:'Catch The Tollkeeper',say:'The Tollkeeper: "You broke my lights? Then try to keep up!"'},
      {kind:'duel',hits:3,every:2.6,title:'Bring down The Tollkeeper',say:'The Tollkeeper: "Nobody crosses for free."'}],
    end:'The streets are free again.'},
  {id:'lull',name:'A City Without Sound',place:'Greenwich Village',x:-2138,z:-458,
    villain:{name:'Lull',model:'nia',wear:['scarf'],colour:0xe9f4ee,glow:0x5ff0d8,
      set:{id:'lull',name:'Lull',jacket:0xc9dcd8,lining:0x1d8f86,trousers:0x23414a,shoes:0x1d8f86}},
    parts:[
      {kind:'gather',count:6,time:105,title:'Free the stolen sounds',say:'Lull: "Shh. I have put the whole Village in a jar."'},
      {kind:'chase',hits:4,speed:17,title:'Catch Lull',say:'Lull: "So loud. So clumsy. So slow."'},
      {kind:'duel',hits:4,every:2.2,title:'Break the silence',say:'Lull: "One last quiet moment, just for you."'}],
    end:'The Village is noisy again. Perfect.'},
  {id:'cinder',name:'Cinderwick Rising',place:'Upper East Side',x:3633,z:798,
    villain:{name:'Cinderwick',model:'tam',wear:['cape','pack'],colour:0x3a3340,glow:0xff5a1f,
      set:{id:'cinder',name:'Cinder',jacket:0x3b3036,lining:0xff6a1f,trousers:0x1f1a22,shoes:0xff6a1f}},
    parts:[
      {kind:'gather',count:7,time:115,title:'Put out the furnaces',say:'Cinderwick: "This city is cold. I brought a match."'},
      {kind:'chase',hits:5,speed:19,title:'Catch Cinderwick',say:'Cinderwick: "Careful. I run hot."'},
      {kind:'duel',hits:5,every:1.8,title:'Put out Cinderwick',say:'Cinderwick: "Burn bright or burn out!"'}],
    end:'The last fire is out.'},
  {id:'gale',name:'The Wind Thief',place:'Washington Heights',x:10952,z:-1596,
    villain:{name:'Gale Harrow',model:'nia',wear:['cape','scarf'],colour:0x3d5fc4,glow:0x9fd0ff,
      set:{id:'gale',name:'Gale',jacket:0x2d3f7a,lining:0xbfe0ff,trousers:0x20283f,shoes:0xbfe0ff}},
    parts:[
      {kind:'gather',count:7,time:120,title:'Smash the wind traps',say:'Gale Harrow: "Up here the wind belongs to me."'},
      {kind:'chase',hits:5,speed:21,title:'Catch Gale Harrow',say:'Gale Harrow: "Open those little wings. I dare you."'},
      {kind:'duel',hits:5,every:1.7,title:'Ground Gale Harrow',say:'Gale Harrow: "Fall, then!"'}],
    end:'The wind is back over the Heights.'},
  {id:'dredge',name:'Across the River',place:'Queens waterfront',x:2230,z:3060,
    villain:{name:'The Dredger',model:'kai',wear:['pack'],colour:0x55702c,glow:0xb6ff4a,
      set:{id:'dredge',name:'Dredge',jacket:0x3f5a34,lining:0xc9e04a,trousers:0x2a2f22,shoes:0xc9e04a}},
    parts:[
      {kind:'gather',count:7,time:125,title:'Shut the pumps',say:'The Dredger: "What the river takes, I keep. Next, the bridges."'},
      {kind:'chase',hits:6,speed:20,title:'Catch The Dredger',say:'The Dredger: "Long way from your rooftops, hero."'},
      {kind:'duel',hits:6,every:1.6,title:'Stop The Dredger',say:'The Dredger: "Then sink with it!"'}],
    end:'Both sides of the river are safe tonight.'}
]
export const hearts = 3
// How near the body's middle must come, in metres.
export const reach = {start:30,light:7,strike:7.5, lunge:11,spark:2.1}
