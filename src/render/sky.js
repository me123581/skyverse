import * as T from 'three'
import {daylightCode} from './real.js'

export function firmament(ctx,sky){
  const mat=new T.ShaderMaterial({
    name:'Hour of the swifts',
    uniforms:{...ctx.u,night:ctx.u.dusk,dye:{value:sky},leeward:{value:ctx.art.east??sky}},
    vertexShader:`
      varying vec3 direction;
      void main(){
        direction=position;
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=p.xyww;
        #ifdef USE_REVERSED_DEPTH_BUFFER
        gl_Position.z=0.;
        #endif
      }`,
    fragmentShader:`
      uniform float time,night,paint,day,dawn;
      uniform sampler2D dye,leeward;
      uniform vec3 sun;
      varying vec3 direction;
      ${daylightCode}
      float skySeed(vec3 p) {
        p=fract(p*vec3(.1142,.1031,.1227));
        p+=dot(p,p.yzx+29.17);
        return fract((p.x+p.y)*p.z);
      }
      vec3 twilight(vec3 d,float h) {
        if(h<.074)return vec3(0.);
        vec3 field=d*148.;
        vec3 cell=floor(field);
        float spark=skySeed(cell);
        vec3 b=fract(field)-.5;
        float pin=1.-smoothstep(.032,.122,length(b));
        float light=pin*smoothstep(.9,.996,spark)*smoothstep(.076,.345,h);
        vec3 lunar=normalize(vec3(.692,.246,.761));
        vec3 dl=d-lunar;
        float dist=length(dl);
        float glow=.165*exp(-dist*10.)+.29*exp(-dist*47.);
        vec3 sphere=dl/.0179;
        sphere-=lunar*sqrt(max(0.,1.-dot(sphere,sphere)));
        float lit=smoothstep(-.09,.12,dot(sphere,sun));
        float bands=sin(1620.*dl.x+3070.*dl.y)*.023+cos(892.*dl.z-1051.*dl.y)*.037;
        float face=(1.-smoothstep(.017,.0187,dist))*(.115+(.89+bands)*lit);
        return vec3(.449,.638,.96)*(glow+light*.72)+vec3(1.18,1.12,1.04)*face;
      }
      float puff(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1,0),vec2(127.1,311.7)),dot(i+vec2(0,1),vec2(127.1,311.7)),dot(i+1.,vec2(127.1,311.7))))*43758.5453);
        return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
      float billow(vec2 p){float a=.5,v=0.;for(int i=0;i<5;i++){v+=a*puff(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.7;a*=.5;}return v;}
      vec3 realSky(vec3 ray){
        vec3 s=normalize(sun),c=openSkyColour(ray,s,night);
        float low=lowSun(s.y);
        if(ray.y>.015){
          // One sheet of fair-weather cloud, lit from where the sun stands.
          vec2 q=ray.xz/(ray.y+.13)*1.15+vec2(time*.0022,time*.0011);
          float body=billow(q),toSun=billow(q+normalize(s.xz)*.16);
          float thick=smoothstep(.50,.80,body),lit=clamp(.62+2.4*(body-toSun),0.,1.);
          vec3 bright=mix(vec3(1.18,1.16,1.12),vec3(1.35,.74,.46),low),shade=mix(vec3(.50,.56,.66),vec3(.34,.29,.38),low);
          vec3 cloud=mix(mix(shade,bright,lit),vec3(.030,.034,.052),night);
          c=mix(c,cloud,thick*.86*smoothstep(.015,.2,ray.y));
          if(night>.001)c+=pow(max(twilight(ray,asin(ray.y)),0.),vec3(2.2))*night*(1.-thick);
        }
        float d=dot(ray,s);
        c+=(1.-night)*smoothstep(.99989,.99994,d)*mix(vec3(9.,8.4,7.),vec3(8.,4.,1.6),low);
        return pow(max(c,0.),vec3(1./2.2));
      }
      void main(){
        vec3 ray=normalize(direction);
        if(paint<.5){gl_FragColor=vec4(realSky(ray.y<0.?normalize(vec3(ray.x,-ray.y*.15,ray.z)):ray),1.);return;}
        vec2 east=ray.xz/max(length(ray.xz),.001);
        float arc=atan(east.x,-east.y);
        float height=asin(clamp(ray.y,-1.,1.));
        float glowDir=dot(east,normalize(sun.xz));
        // The paintings hang where they were painted, each over the other's
        // join, wherever the sun has gone.
        float west=smoothstep(-.29,.66,dot(east,vec2(.26659,-.96381)));
        float starward=dot(ray,normalize(vec3(sun.x,sun.y-.0688-.25*night,sun.z)));
        float h=smoothstep(-.12,.94,height);
        // The two paintings meet along a soft crescent that follows the sun.
        // Let the highest cirrus slide just a little faster than the cloud bank.
        float u0=.414+arc*.229+.016*sin(.025*time)*(1.+h);
        float v0=.136+.90*(1.-exp(-3.76*max(-.08,height)))+.017*sin(4.*arc+.022*time);
        vec2 unroll=vec2(u0,clamp(v0,.015,.996));
        float skyway=atan(-east.x,east.y);
        vec2 u2=vec2(.445+.224*skyway+.027*sin(.018*time),clamp(.014+1.32*height,.015,.997));
        vec3 back=texture2D(leeward,u2).rgb;
        float cloud=dot(back,vec3(.31,.56,.13));
        vec3 direct=texture2D(dye,unroll).rgb;
        vec3 celadon=mix(vec3(.96,.674,.68),vec3(.239,.292,.585),smoothstep(-.02,.83,height));
        vec3 cool=mix(celadon,back*vec3(.92,.934,1.03)+vec3(.07,-.021,.028),.78);
        vec3 zenith=vec3(.117,.167,.406);
        direct=mix(direct,zenith,smoothstep(.382,.88,height));
        vec3 air=mix(cool,direct,west);
        air=mix(air,zenith,smoothstep(.817,1.445,height));
        float clouds=(mix(cloud,dot(direct,vec3(.31,.56,.13)),west)-.45)*(1.-smoothstep(.54,1.05,height));
        float nightPhase=max(0.,glowDir);
        vec3 evening=mix(vec3(.214,.314,.572)+vec3(.279,.103,.052)*pow(nightPhase,4.),vec3(.025,.071,.203),smoothstep(-.055,.413,height));
        evening+=vec3(.222,.166,.287)*clouds*(1.-.71*h);
        evening+=vec3(.116,.049,.101)*back.r*back.r*(1.-h)*(1.-west);
        evening+=vec3(.068,.005,.082)*smoothstep(-.8,.87,east.x)*(1.-h);
        evening-=vec3(.064,.043,0.)*smoothstep(.045,.23,height)*(1.-h);
        if(night>.001)evening+=twilight(ray,height);

        // A narrow peach wash still catches the underside of the cloud bank.
        float horizonLight=smoothstep(-.08,.038,height)*(1.-smoothstep(.066,.558,height));
        float key=smoothstep(.06,.24,height);
        float rose=(1.-.83*west)*horizonLight;
        float warmth=clamp(.51+2.1*(back.r-back.b),.0,1.);
        vec3 blush=(mix(vec3(.135,-.068,-.067),vec3(.183,-.115,-.126),warmth)*rose+
          (.35+.45*west)*vec3(.089,-.043,-.054)*horizonLight);
        air+=.83*blush*(.94-.34*key);
        // By day the same painted clouds stand white on a clear blue, with a
        // band of gold along the horizon while the sun is low.
        if(day>.001){
          vec3 clear=mix(vec3(.66,.83,.93),vec3(.13,.37,.76),smoothstep(-.02,.72,height));
          float low=exp(-max(0.,height)*5.5);
          vec3 gold=mix(vec3(.98,.80,.66),vec3(1.06,.83,.52),smoothstep(-.2,.9,glowDir));
          clear=mix(clear,gold,dawn*low*(.45+.4*smoothstep(-.6,.9,glowDir)));
          float bank=smoothstep(.36,.74,mix(cloud,dot(direct,vec3(.31,.56,.13)),west))*(1.-smoothstep(.45,1.05,height));
          vec3 white=mix(vec3(.97,.98,1.),vec3(1.05,.88,.76),dawn*.7);
          clear=mix(clear,white,bank*.62);
          air=mix(air,clear,day);
        }
        air=mix(air,evening,night);
        float disc=1.-smoothstep(.000115,.000148,1.-starward);
        vec3 sunset=exp((starward-1.)*19.)*vec3(.223,.117,.068)
          +exp((starward-1.)*85.)*vec3(.406,.195,.055)
          +exp((starward-1.)*570.)*vec3(.531,.34,.116);
        air+=(sunset+disc*vec3(1.88,1.70,1.27))*(1.-night);
        vec3 real=mix(vec3(.982,.716,.572),vec3(.29,.47,.73),smoothstep(-.04,.65,height));
        real+=vec3(.9,.65,.37)*(pow(max(0.,starward),70.)+disc);
        air=mix(real*(1.-.66*night),air,paint);
        air=mix(air,vec3(.26,.227,.446)*(1.-.68*night),1.-smoothstep(-.16,.012,height));
        gl_FragColor=vec4(air,1.);
      }`,
    side:T.BackSide,depthWrite:false
  })
  const shell=new T.Mesh(new T.SphereGeometry(10,40,22),mat)
  shell.name='Evening sky'
  shell.frustumCulled=false
  shell.renderOrder=1000
  ctx.scene.add(shell)
}
