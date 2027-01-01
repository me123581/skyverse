// Two looks for the same city. Comic is the painted one it was made in;
// realistic lights every surface as the eye sees it: sun and sky, soft
// shade where things meet, glass that mirrors the sky and natural air.
// `paint` carries the choice to every shader: 1 comic, 0 realistic.
export const styles = ['comic','real']
export const styleNames = {comic:'Comic',real:'Realistic'}
const key = 'swing-look-style'
export function chosenStyle() {
  const asked = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('style')
  if (styles.includes(asked)) return asked
  try { const v = localStorage.getItem(key); return styles.includes(v) ? v : 'comic' } catch { return 'comic' }
}
export function setStyle(ctx,style,keep = true) {
  ctx.style = style
  ctx.u.paint.value = style === 'real' ? 0 : 1
  if (ctx.u.solar_soft) ctx.u.solar_soft.value = style === 'real' ? 1 : 0
  if (keep) try { localStorage.setItem(key,style) } catch { /* This page only. */ }
}

export const naturalCode = /* glsl */`
// A painted colour as the thing itself would be: stone, brick, steel, tar.
// Greens stay greens; violet, pink and turquoise paint goes to its grey.
vec3 natural(vec3 c){
  float l=dot(c,vec3(.27,.60,.13)),top=max(c.r,max(c.g,c.b)),low=min(c.r,min(c.g,c.b));
  float sat=(top-low)/max(.04,top);
  float warm=smoothstep(0.,.25,(c.r-c.b)/max(.05,top))*smoothstep(-.02,.06,c.r-c.g);
  float leaf=smoothstep(.02,.14,(c.g-max(c.r,c.b))/max(.05,top));
  // Pink is red paint with too much blue in it: a brick once that is out.
  vec3 brick=vec3(l*1.24,l*.93,l*.74),stone=mix(vec3(l*1.03,l,l*.94),vec3(l*.94,l,l*1.08),smoothstep(0.,.3,(c.b-c.r)/max(.05,top)));
  vec3 plain=mix(stone,brick,warm*smoothstep(.12,.5,sat));
  return mix(plain,c,mix(.16,.62,leaf))*(1.-.10*sat);
}
`

// The light of the hour, in linear light. y: the sun's height, 0 to 1.
export const daylightCode = /* glsl */`
${naturalCode}float lowSun(float y){return 1.-smoothstep(.2,.52,y);}
vec3 sunTint(float y){return mix(vec3(3.1,2.86,2.5),vec3(3.3,1.72,.82),lowSun(y));}
vec3 skyTint(float y,float dark){return mix(mix(vec3(.40,.56,.86),vec3(.42,.46,.66),lowSun(y)),vec3(.022,.032,.068),dark);}
// The sky a pane or a wet street mirrors, and the far air fades into.
vec3 openSkyColour(vec3 ray,vec3 s,float dark){
  float low=lowSun(s.y),h=max(0.,ray.y),toward=max(0.,dot(ray,s));
  vec3 zenith=mix(vec3(.075,.20,.52),vec3(.10,.17,.38),low),rim=mix(vec3(.50,.66,.84),vec3(.62,.54,.56),low);
  vec3 c=mix(rim,zenith,1.-exp(-h*3.2));
  float flatTo=dot(normalize(ray.xz+1e-4),normalize(s.xz+1e-4))*.5+.5;
  c=mix(c,vec3(1.15,.50,.20),low*.72*pow(flatTo,2.5)*exp(-h*5.5));
  c+=mix(vec3(1.,.9,.7),vec3(1.2,.55,.2),low)*(pow(toward,24.)*.16+pow(toward,350.)*.6);
  vec3 late=mix(vec3(.045,.055,.095),vec3(.006,.011,.030),1.-exp(-h*3.));
  return mix(c,late,dark);
}
// Open water: the sky on its slopes, the deep below them, glints and foam.
vec3 openWater(vec3 at,vec2 lean,vec4 seen,float foam,vec3 lights,vec3 s,float dark){
  vec3 to=at-cameraPosition;float away=length(to);to/=max(.01,away);
  vec3 n=normalize(vec3(lean.x,1.,lean.y));
  vec3 r=reflect(to,n);r.y=abs(r.y)+.01;
  float f=.02+.98*pow(1.-max(0.,dot(-to,n)),5.);f=min(f,.72);
  vec3 deep=mix(vec3(.018,.052,.060),vec3(.003,.006,.012),dark)*(1.+.6*lean.x);
  vec3 up=openSkyColour(normalize(r),s,dark);
  up=mix(up,pow(max(seen.rgb,0.),vec3(2.2)),clamp(seen.a,0.,1.)*.8);
  vec3 c=mix(deep,up,f);
  float g=max(0.,dot(normalize(r),s));
  c+=sunTint(s.y)*(pow(g,260.)*2.2+pow(g,40.)*.10)*(1.-dark);
  c=mix(c,skyTint(s.y,dark)*.9+sunTint(s.y)*.16*(1.-dark),clamp(foam,0.,.7));
  return pow(max(c+lights*lights*.5,0.),vec3(1./2.2));
}
`
