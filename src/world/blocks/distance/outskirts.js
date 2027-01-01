import { Box3,BufferAttribute,Frustum,Matrix4,Vector3 } from 'three'
import { Batch,rng } from '../../batch.js'
import { lot,cityMesh } from './masonry.js'
import { distanceLight } from './light.js'
import { avenue } from './avenue.js'
import { skylineBlock } from './skyline.js'
import { GLASS,MILL } from './panes.js'
import { distantAir } from './dissolve.js'
import { slipways } from './slipways.js'
import { vast,boxed } from './vast.js'
import { attachment } from '../../attach.js'
import { annex, inland as within, reach } from '../../street/map.js'
import { towered } from '../../manhattan.js'

// Allow the whole orbit of the camera around a player at any edge.
const borough={center:544,halfWidth:82*reach.last+60,halfDepth:696,wall:82*reach.last+39,end:1218,ceiling:530}
const crossing={...borough,center:-80,halfDepth:1321,north:-1366}
// The inland annex is a second walkable rectangle beyond the old boundary.
const south={left:reach.left,right:reach.right,end:annex.crossings.at(-1)}
const inland=area=>{
  const reach=south.end+28, top=area.center-area.halfDepth
  return {...area,center:(top+reach)*.5,halfDepth:(reach-top)*.5,annex:south}
}
const center=n=>n===-1?-82.5:74*n-2

// In a long view, skip the subpixel faces of the ironwork and railings.
// Both views use the same vertices, so no facades or silhouettes move.
function streetIndices(geometry,ranges){
  const {position,surface}=geometry.attributes
  const array=geometry.index.array, result=new array.constructor(array.length*2)
  result.set(array)
  const a=new Vector3(),b=new Vector3(),c=new Vector3()
  let j=array.length
  for(const range of ranges){
    range.skip=j
    for(let i=range.first;i<range.end;i+=3){
      const v=array[i]
      if(surface.getX(v)===0){
        a.fromBufferAttribute(position,v)
        b.fromBufferAttribute(position,array[i+1]).sub(a)
        c.fromBufferAttribute(position,array[i+2]).sub(a)
        if(b.cross(c).lengthSq()<1.21)continue
      }
      result[j++]=v
      result[j++]=array[i+1]
      result[j++]=array[i+2]
    }
    range.tail=j
  }
  geometry.setIndex(new BufferAttribute(result.slice(0,j),1))
  geometry.setDrawRange(0,array.length)
}

// Each of the three outer avenues gets one chunk for the shopfronts,
// one for the distant blocks. Use the index range of just the streets
// in the view.
function strip(ctx,material,pieces,near){
  const b=new Batch(), ranges=[]
  for(const piece of pieces){
    const first=b.indexCount
    piece(b)
    ranges.push({first,end:b.indexCount,box:new Box3()})
  }
  const mesh=cityMesh(ctx,b,material,near?'Last avenue':'Beyond the EL',near?3:4,near)
  const {geometry}=mesh
  const position=geometry.attributes.position, indices=geometry.index.array, p=new Vector3()
  for(const r of ranges){
    for(let j=r.first;j<r.end;j++)r.box.expandByPoint(p.fromBufferAttribute(position,indices[j]))
  }
  if(near)streetIndices(geometry,ranges)
  return {mesh,ranges,near}
}

function trimmed({mesh,ranges,near}){
  const {geometry}=mesh
  return (frustum,camera)=>{
    const skip=near && geometry.boundingBox.distanceToPoint(camera.position)>328*camera.projectionMatrix.elements[5]
    let first=Infinity,last=0
    for(const r of ranges)if(frustum.intersectsBox(r.box)){
      first=Math.min(first,skip?r.skip:r.first)
      last=skip?r.tail:r.end
    }
    mesh.visible=last>first
    if(mesh.visible)geometry.setDrawRange(first,last-first)
  }
}

function parcel(extent,b,k,n,tiles,near=false,row=n===17){
  const roll=rng(66411+73571*k+2611*n)
  // At the edge of town the grid gives way to the winding streets
  // beyond it. Keep the waterfront and nearby lanes straight.
  const bend=near || n<2?0:Math.min(1,Math.max(0,Math.abs(k)-reach.last-5,n-25)/9)
  const district=n*.19+k*.036
  const x=k*82+12+bend*(97*Math.sin(district)+15*Math.sin(k*.56+n*.16))
  const z=center(n)+bend*(69*Math.cos(k*.224+n*.098)+12*Math.sin(k*.15-n*.48))
  const yaw=near ? n<-1 ? 0 : row ? Math.PI:-Math.sign(k)*Math.PI*.5 :
    bend*(.21*Math.cos(district)+.091*Math.sin(k*.52+n*.11))
  const site=lot(b,x,z,yaw,roll,extent)
  b.push(x,0,z,yaw)
  if(near)avenue(b,site,k,n,tiles,row)
  else skylineBlock(site,k,n)
  b.pop()
}

function paving(b,x1,x2,z1,z2){
  const l=Math.min(x1,x2), r=Math.max(x1,x2), h=-19.2
  b.quad([l,h,z2],[r,h,z2],[r,h,z1],[l,h,z1],{kind:-3})
}

export function outskirts(ctx,atlas,washes,tiles){
  const material=distanceLight(ctx,atlas,washes,tiles)
  const skyline=distantAir(ctx)
  const place=parcel.bind(null,inland(ctx.crossing===true?crossing:borough))
  const banks=vast(ctx,material,skyline)
  for(const dir of [-1,0,1]){
    const row=[],district=[]
    if(dir){
      // Where the inland district reaches the old side edge, the edge
      // runs on beside it to the inland district's last street.
      const deep=dir<0&&within.west<=-11 ? within.south : 17
      for(let n=-1;n<=reach.south;n++)row.push(b=>place(b,dir*(reach.last+1),n,tiles,true))
      for(let n=-1;n<=40;n++)district.push(b=>{
        if(n===0)slipways(b,dir)
        const off=reach.last-11, first=n<=reach.south?reach.last+2:reach.first
        const a=n<0?-135:n===0?-42:n*74-39, c=n<0?-42:n*74+35
        let k=first
        for(;k<=reach.last+20;k++){
          // Keep the far corners low in detail and inside the far clip.
          if(Math.hypot(Math.max(0,k-12-off)*82,Math.max(0,n-reach.south)*74)>1820)break
          place(b,dir*k,n)
        }
        if(k>first)paving(b,12+dir*(first*82-41),12+dir*(k*82-29),n===reach.south+1?reach.bottom:a,c)
      })
    }else{
      // The inland district pushes the last row inland between two of the
      // avenues and turns a column of fronts to face it on either side.
      const {west,east,north,south:last,bottom}=within
      for(let k=-reach.last-1;k<=reach.last+1;k++){
        // A column of fronts faces the mills' western avenue from row 17 on.
        row.push(b=>place(b,k,last+1,tiles,true,true))
      }
      for(let k=-11;k<=11;k++)district.push(b=>{
        paving(b,-29+k*82,53+k*82,bottom,2995)
        for(let n=last+2;n<=40;n++)place(b,k,n)
      })
    }
    banks.push(strip(ctx,material,row,true),strip(ctx,material,district,false))
  }
  // The opposite bank goes on inland too: a row of fronts facing its last
  // street, then blocks between the towers that were always there.
  if(ctx.crossing===true&&ctx.borough===true){
    const first=reach.over.north-1, row=[], parts=[]
    const open=(k,n)=>!towered(82*k+12,-center(n),29,28)
    for(let k=-reach.last;k<=reach.last;k++)if(open(k,first))row.push(b=>place(b,k,first,tiles,true,true))
    for(let side=-45;side<45;side+=15)parts.push(b=>{
      for(let n=first-1;n>=first-16;n--)for(let k=side;k<side+15;k++)
        if(Math.hypot(Math.max(0,Math.abs(k)-20)*82,(first-n)*74)<1500&&open(k,n))place(b,k,n)
      paving(b,82*side-29,82*side+1201,74*(first-16)-39,reach.over.top)
    })
    banks.push(strip(ctx,material,row,true),strip(ctx,material,parts,false))
  }
  view(ctx,skyline,banks)
}

// The outer city follows the camera on the stage: each bank shows only the
// parts in view, and the haze only when the horizon is.
const view=attachment('outskirts',(ctx,skyline,banks)=>{
  const trims=banks.map(bank=>bank.ranges?trimmed(bank):boxed(bank))
  // A district built only when someone comes near is drawn here, in the
  // light of the far city, from its own buildings while it is away: the
  // same footprints, heights and paint, so only the detail changes when
  // the district itself arrives. Each building is a list of boxes.
  const {material}=banks.find(bank=>bank.ranges).mesh
  const extent=inland(ctx.crossing===true?crossing:borough)
  ctx.distant=(name,sites)=>{
    const pieces=sites.map(({x,z,boxes},i)=>b=>{
      const site=lot(b,x,z,0,rng(66411+7919*i),extent)
      b.push(x,0,z)
      for(const [u,v,base,top,w,d,color,glass] of boxes)site.block(u,v,base,top,w,d,color,glass?GLASS:MILL)
      b.pop()
    })
    const outline=strip(ctx,material,pieces,false), trim=trimmed(outline)
    let shown=true
    trims.push((frustum,camera)=>{
      if(shown)trim(frustum,camera)
      else outline.mesh.visible=false
    })
    ;(ctx.shells??=new Map()).set(name,on=>{shown=on})
  }
  const frustum=new Frustum(),clip=new Matrix4()
  ctx.tick((t,dt,camera)=>{
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem,camera.reversedDepth)
    // Skip the full-screen haze on a dive or when looking straight
    // up. Include both upper corners, even when the camera is banked.
    const world=camera.matrixWorld.elements,projection=camera.projectionMatrix.elements
    const w=1/projection[0],h=1/projection[5],span=Math.hypot(1,w,h)
    const extent=Math.abs(world[1])*w+Math.abs(world[5])*h
    skyline.visible=-world[9]+extent>=-.16*span && -world[9]-extent<=.063*span
    for(const trim of trims)trim(frustum,camera)
  })
})
