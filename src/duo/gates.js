// The gates themselves: a tall shaft of light and a turning ring, one a player.
import * as T from 'three'
export function gates(ctx,tints){
  const all=tints.slice(0,2).map(tint=>{
    const group=new T.Group(),color=new T.Color(tint)
    const shaft=new T.Mesh(new T.CylinderGeometry(3.2,3.2,620,20,1,true),new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
      uniforms:{tint:{value:color}},vertexShader:'varying float h;void main(){h=position.y/620.+.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'uniform vec3 tint;varying float h;void main(){gl_FragColor=vec4(tint*.55*(1.-h)*(1.-h),0.);}'}))
    shaft.position.y=290
    const rings=[0,1,2,3].map(i=>{const r=new T.Mesh(new T.TorusGeometry(13,.35,8,48),new T.MeshBasicMaterial({color}));r.rotation.x=Math.PI/2;r.position.y=-17+i*42;group.add(r);return r})
    group.add(shaft)
    group.visible=false
    group.traverse(x=>{x.frustumCulled=false;x.userData.dynamic=true})
    ctx.scene.add(group)
    return {group,rings}
  })
  return {
    // Player i's next gate, and no one else's.
    show(at,i,t){
      all.forEach((g,k)=>{g.group.visible=!!at&&k===i})
      if(!at)return
      all[i].group.position.set(at.x,0,at.z)
      all[i].rings.forEach((r,k)=>r.scale.setScalar(1+.06*Math.sin(t*4+k)))
    },
    hide(){for(const g of all)g.group.visible=false}}
}
