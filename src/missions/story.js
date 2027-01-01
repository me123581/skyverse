// The missions, in order: who is behind each, where in Manhattan it starts,
// and its three parts. Places are metres in the island's frame, as in
// game/routes/places/manhattan.js.
//   gather  reach every light before the time runs out
//   chase   catch up with the villain's flying disc, `hits` times
//   duel    dodge the sparks; strike while the shield is down (`storm`: three
//           sparks at once in its second half)
//   tail    follow them for `time` seconds, in sight but not too near
//   hold    stay by one machine for `time` seconds while sparks come in
export const missions = [
  {id:'toll',name:'The Last Toll',place:'Murray Hill',x:355,z:769,
    villain:{name:'The Tollkeeper',model:'kai',wear:['cape'],colour:0x8c1f3b,glow:0xffb52e,
      set:{id:'toll',name:'Toll',jacket:0x5a1730,lining:0xe0a83a,trousers:0x2a1c26,shoes:0xe0a83a}},
    parts:[
      {kind:'gather',count:5,time:100,title:'Switch off the toll lights'},
      {kind:'chase',hits:3,speed:15,title:'Catch The Tollkeeper'},
      {kind:'duel',hits:3,every:2.6,title:'Bring down The Tollkeeper'}],
    end:'The streets are free again.'},
  {id:'lull',name:'A City Without Sound',place:'Greenwich Village',x:-2138,z:-458,
    villain:{name:'Lull',model:'nia',wear:['scarf'],colour:0xe9f4ee,glow:0x5ff0d8,
      set:{id:'lull',name:'Lull',jacket:0xc9dcd8,lining:0x1d8f86,trousers:0x23414a,shoes:0x1d8f86}},
    parts:[
      {kind:'tail',time:24,speed:13,title:'Follow Lull. Stay out of sight'},
      {kind:'gather',count:6,time:105,title:'Free the stolen sounds'},
      {kind:'chase',hits:4,speed:17,title:'Catch Lull'},
      {kind:'duel',hits:4,every:2.2,title:'Break the silence'}],
    end:'The Village is noisy again. Perfect.'},
  {id:'cinder',name:'Cinderwick Rising',place:'Upper East Side',x:3633,z:798,
    villain:{name:'Cinderwick',model:'tam',wear:['cape','pack'],colour:0x3a3340,glow:0xff5a1f,
      set:{id:'cinder',name:'Cinder',jacket:0x3b3036,lining:0xff6a1f,trousers:0x1f1a22,shoes:0xff6a1f}},
    parts:[
      {kind:'gather',count:7,time:115,title:'Put out the furnaces'},
      {kind:'hold',time:18,every:2.4,title:'Cool the last furnace. Stay close'},
      {kind:'chase',hits:5,speed:19,title:'Catch Cinderwick'},
      {kind:'duel',hits:5,every:1.8,title:'Put out Cinderwick'}],
    end:'The last fire is out.'},
  {id:'gale',name:'The Wind Thief',place:'Washington Heights',x:10952,z:-1596,
    villain:{name:'Gale Harrow',model:'nia',wear:['cape','scarf'],colour:0x3d5fc4,glow:0x9fd0ff,
      set:{id:'gale',name:'Gale',jacket:0x2d3f7a,lining:0xbfe0ff,trousers:0x20283f,shoes:0xbfe0ff}},
    parts:[
      {kind:'tail',time:28,speed:16,title:'Follow Gale Harrow. Keep your distance'},
      {kind:'gather',count:7,time:120,title:'Smash the wind traps'},
      {kind:'chase',hits:5,speed:21,title:'Catch Gale Harrow'},
      {kind:'duel',hits:5,every:1.7,title:'Ground Gale Harrow',storm:true}],
    end:'The wind is back over the Heights.'},
  {id:'dredge',name:'Across the River',place:'Queens waterfront',x:2230,z:3060,
    villain:{name:'The Dredger',model:'kai',wear:['pack'],colour:0x55702c,glow:0xb6ff4a,
      set:{id:'dredge',name:'Dredge',jacket:0x3f5a34,lining:0xc9e04a,trousers:0x2a2f22,shoes:0xc9e04a}},
    parts:[
      {kind:'gather',count:7,time:125,title:'Shut the pumps'},
      {kind:'hold',time:22,every:2.1,title:'Hold the flood gate. Stay close'},
      {kind:'chase',hits:6,speed:20,title:'Catch The Dredger'},
      {kind:'duel',hits:6,every:1.6,title:'Stop The Dredger',storm:true}],
    end:'Both sides of the river are safe tonight.'},
  {id:'glass',name:'Under Glass',place:'Times Square',x:890,z:-495,
    villain:{part:'mentor',name:'The Collector',model:'vesper',wear:['cape'],colour:0xbfe9ff,glow:0x7fd8ff,
      set:{id:'glass',name:'Glass',jacket:0xdfeaf2,lining:0x3a7fb8,trousers:0x2b3550,shoes:0x3a7fb8}},
    parts:[
      {kind:'gather',count:7,time:125,title:'Break the glass'},
      {kind:'hold',time:25,every:1.8,title:'Hold on while the glass cracks'},
      {kind:'chase',hits:5,speed:20,title:'Keep up with the Collector'},
      {kind:'duel',hits:6,every:1.7,title:'Do it your way',storm:true}],
    end:'New York is out from under the glass.'}
]
export const hearts = 4
// How near the body's middle must come, in metres.
export const reach = {start:30,light:9,strike:8.5,lunge:13,spark:1.9,hold:20,sight:85,shy:13}
