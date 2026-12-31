// Who can play. Rook is built in, from the scene pack. Each other person is
// a module and a model of their own (see scripts/person.py), fetched only
// when chosen, so the game loads no more for Rook than before. `picture` is
// their portrait, painted by the game itself (head and shoulders, in their
// own outfit), for the Character panel and its menu entry. `outfit` is the
// one they wear until the player picks another. `model` names the model they
// share, where it is not their id: a hero's two entries differ by the mask.
export const people = [
  {id:'rook', picture:new URL('../../../art/people/rook.webp',import.meta.url).href, name:'Rook', outfit:'tide'},
  {id:'tam', picture:new URL('../../../art/people/tam.webp',import.meta.url).href, name:'Tam', outfit:'tide', look:()=>import('./tam.js').then(m=>m.look)},
  {id:'nia', picture:new URL('../../../art/people/nia.webp',import.meta.url).href, name:'Nia', outfit:'chalk', look:()=>import('./nia.js').then(m=>m.look)},
  {id:'kai', picture:new URL('../../../art/people/kai.webp',import.meta.url).href, name:'Kai', outfit:'moss', look:()=>import('./kai.js').then(m=>m.look)},
  {id:'vesper', picture:new URL('../../../art/people/vesper.webp',import.meta.url).href, name:'Vesper', outfit:'verdigris', model:'vesper', look:()=>import('./heroes.js').then(m=>m.heroes.vesper)},
  {id:'vespermasked', picture:new URL('../../../art/people/vespermasked.webp',import.meta.url).href, name:'Vesper masked', outfit:'verdigris', model:'vesper', look:()=>import('./heroes.js').then(m=>m.heroes.vespermasked)},
  {id:'relay', picture:new URL('../../../art/people/relay.webp',import.meta.url).href, name:'Relay', outfit:'courier', model:'relay', look:()=>import('./heroes.js').then(m=>m.heroes.relay)},
  {id:'relaymasked', picture:new URL('../../../art/people/relaymasked.webp',import.meta.url).href, name:'Relay masked', outfit:'courier', model:'relay', look:()=>import('./heroes.js').then(m=>m.heroes.relaymasked)},
  {id:'static', picture:new URL('../../../art/people/static.webp',import.meta.url).href, name:'Static', outfit:'signal', model:'static', look:()=>import('./heroes.js').then(m=>m.heroes.static)},
  {id:'staticmasked', picture:new URL('../../../art/people/staticmasked.webp',import.meta.url).href, name:'Static masked', outfit:'signal', model:'static', look:()=>import('./heroes.js').then(m=>m.heroes.staticmasked)},
]
export const rook = people[0]
export const person = id => people.find(p => p.id === id)
