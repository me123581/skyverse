// What the cinema shows, over and over: films whose makers let anyone show
// them so long as they are named (creativecommons.org/licenses/by/3.0), played
// from where Wikimedia Commons keeps them, whole, with their own credits.
const commons = 'https://upload.wikimedia.org/wikipedia/commons/transcoded/'
const at = (folder,name) => commons+folder+'/'+name+'/'+name+'.480p.vp9.webm'
export const films = [
  {name:'Sintel',minutes:15,by:'Blender Foundation, durian.blender.org',src:at('f/f1','Sintel_movie_4K.webm')},
  {name:'Tears of Steel',minutes:12,by:'Blender Foundation, mango.blender.org',src:at('1/10','Tears_of_Steel_in_4k_-_Official_Blender_Foundation_release.webm')}
]
export const credit = f => f.by ? `“${f.name}” © ${f.by} (CC BY 3.0)` : `“${f.name}”`

// The programme: the trailer, then each film, then round again. One that will
// not play is passed over, and with none that will, the trailer plays on.
export function programme(list) {
  let i = 0, bad = 0
  return {
    get now() { return list[i] },
    next() { i = (i+1)%list.length; return list[i] },
    failed() { if (++bad > list.length*2) return null; i = bad >= list.length-1 ? 0 : (i+1)%list.length; return list[i] },
    fine() { bad = i ? 0 : Math.min(bad,list.length) }
  }
}
