// The story, "Under Glass": five thieves each sell a piece of New York to one
// secret buyer. Who plays each part is the player's choice (cast.js), so the
// words never say a name, and the recorded voices (scripts/voices.py) fit
// whoever is chosen. Each line is [part, words].
export const parts = {
  hero:{title:'The hero',who:'you',name:'You',about:'You. Swings into all of it.'},
  partner:{title:'The voice on the phone',who:'static',name:'Static',about:'Hears everything, and calls you with a plan.'},
  mentor:{title:'The mentor',who:'vesper',name:'Vesper',about:'Wore the mask before you did. Knows more than they say.'},
  toll:{title:'Thief 1: the streets',who:'kai',name:'The Tollkeeper',about:'Charges the city to walk on its own streets.'},
  lull:{title:'Thief 2: the sound',who:'nia',name:'Lull',about:'Keeps a whole neighbourhood’s noise in a jar.'},
  cinder:{title:'Thief 3: the heat',who:'tam',name:'Cinderwick',about:'Boxes up the warmth of uptown.'},
  gale:{title:'Thief 4: the wind',who:'nia',name:'Gale Harrow',about:'Wants even the breeze under your wings.'},
  dredge:{title:'Thief 5: the river',who:'kai',name:'The Dredger',about:'What the river takes, they keep.'}
}
export const script = {
  toll:{
    open:[['toll','Stop right there. This street is mine now. You step on it, you pay for it.'],['hero','Good thing I never touch the street.'],
      ['toll','Then I will charge you for the sky. My lights are already on every corner.']],
    parts:[['partner','Those lights are toll gates. Touch each one and it shuts off for good.'],['toll','You broke my lights? Then try to keep up!'],
      ['partner','See that blue shield? Wait until it drops, then strike.']],
    close:{call:[['partner','The streets are open again! But listen. Somebody paid for all of this.'],['mentor','Somebody with a very large collection, I think. Be careful out there.']]}},
  lull:{
    open:[['lull','Shh. Can you hear that? No. Nobody can. I put the whole Village in a jar.'],['hero','People live in that noise. Give it back.'],
      ['lull','It is already sold. A silent city is worth a fortune.']],
    parts:[['partner','There they go. Follow them, but not too close. I want to see where they keep it.'],['partner','Each light is a stolen sound. Set them free and the Village wakes up.'],['lull','So loud. So clumsy. So slow.'],
      ['partner','Keep moving, dodge the sparks, and strike when the shield is down.']],
    close:{call:[['partner','I can hear the music from here! That makes two thieves, and only one buyer.'],['hero','First the streets, then the sound. Somebody is buying this city piece by piece.']]}},
  cinder:{
    open:[['cinder','Cold night, hero. I lit every furnace uptown to fix that.'],['hero','You are draining the heat from ten thousand homes.'],
      ['cinder','My buyer wants the warmth of New York. So I am boxing it up.']],
    parts:[['partner','Put out the furnaces before the whole grid goes down. Go, go, go!'],['partner','One of them is still climbing! Stay right beside it until it cools.'],['cinder','Careful. I run hot.'],
      ['partner','That shield still has to drop sometime. Be patient, then hit hard.']],
    close:{scene:[['mentor','You look tired. When I wore the mask, we took a night off now and then.'],['hero','There is no night off. Somebody is behind all of this.'],
      ['mentor','And what if that somebody only wanted to keep the city safe? Forever?'],['hero','Nobody keeps a city safe by taking it apart.']]}},
  gale:{
    open:[['gale','Up here, the wind belongs to me. You have been flying on borrowed air.'],['hero','Then call it a long loan.'],
      ['gale','The buyer wants it all by sunrise. Even the breeze under your wings.']],
    parts:[['partner','Shh. That is our thief, heading home. Hang back and see where the wind goes.'],['partner','Those are wind traps. Smash them, and watch your wings up there.'],['gale','Open those little wings. I dare you.'],
      ['partner','Fast one, this. Stay close, and leap when the shield falls.']],
    close:{call:[['partner','I followed the money. It goes to an old studio near Times Square. I know that address.'],['hero','So do I. I trained there.']]}},
  dredge:{
    open:[['dredge','What the river takes, I keep. Next, I take the bridges.'],['hero','Who are you taking them for?'],
      ['dredge','You really do not know? Somebody who taught you how to swing.']],
    parts:[['partner','Shut off the pumps first, or the whole waterfront goes under!'],['partner','The flood gate is jammed! Hold it. Just hold it, and watch for sparks.'],['dredge','You are a long way from your rooftops, hero.'],
      ['partner','This is the last of the five. Finish it.']],
    close:{scene:[['partner','The streets, the sound, the heat, the wind, the river. One buyer for all of it.'],['hero','I know who it is. I just do not want to.'],
      ['partner','Then do not go alone. I will be in your ear the whole way.']]}},
  glass:{
    open:[['mentor','You always did arrive late. Look at it. A whole city, kept safe under glass.'],['hero','You taught me to protect it.'],
      ['mentor','I watched it change every single day. In my collection, nothing will ever be lost again.'],['hero','Nothing will ever be alive again, either.']],
    parts:[['partner','Those lights are the glass going up. Break every one of them!'],['hero','It is cracking. I only have to hold on a little longer.'],['mentor','I taught you every move you know. Try to surprise me.'],
      ['partner','Forget what you were taught. Do it your way.']],
    close:{scene:[['mentor','I was so afraid of losing it, I forgot to live in it.'],['hero','Then start again. Down there, with everyone else.'],['mentor','Is that a second chance?'],
      ['hero','It is New York. Everybody gets one.'],['partner','The whole city is coming back on. You did it! So, same time tomorrow?']]}}
}
// Calls that come in while the player is out and about, each a short job close
// by (talk.js has what there is to do).
export const calls = {
  drone:{ask:'Got one for you. A delivery drone has lost its mind, two streets over. Catch it before it hits somebody?',thanks:'Nice catch. Somebody gets their noodles after all.'},
  power:{ask:'The power is failing on your block. Can you reset the boxes before the whole street goes dark?',thanks:'And we have lights! You are good at this.'},
  boiler:{ask:'Hey, are you close? There is a boiler about to blow. Stay with it until the valve cools down.',thanks:'It is cooling. Everybody is safe. You can breathe now.'}
}
// Every line with a number of its own, which is its recording's too.
export const lines = [...Object.entries(script).flatMap(([id,s])=>[...s.open,...s.parts,...s.close.call ?? s.close.scene].map(([part,words],i)=>({key:id+i,part,words}))),
  ...Object.entries(calls).flatMap(([id,c])=>[{key:id+'0',part:'partner',words:c.ask},{key:id+'1',part:'partner',words:c.thanks}])]
export const keyOf = new Map(lines.map(l=>[l.words,l.key]))
