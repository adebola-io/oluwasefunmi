// Shared by every shader: one sun by day, one full moon by night, one sky, one tone curve. No lights, no shadow maps, no post-processing.
import { FIRELIGHT, LIT } from '../firelight';
export const COMMON = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2DArray;
uniform vec3 uCam; uniform float uTime; uniform vec3 uSun; uniform vec3 uMoon; uniform float uN; uniform vec3 uSL; uniform vec3 uKL; uniform vec3 uML; uniform float uPl; uniform sampler2D uGlow; uniform sampler2D uShade; uniform sampler2D uNear; uniform sampler2D uSkyAo;
float h21(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.547); }
float vn2(vec2 q){ vec2 i=floor(q), f=fract(q); f*=f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
vec3 lin(vec3 c){return c*(c*(c*.305306011+.682171111)+.012522878);}
// Winter haze over the plain: pale and faintly warm low down.
vec3 skyBase(vec3 d){
  float h=max(abs(d.z),0.); vec3 c=mix(vec3(.555,.575,.580),vec3(.165,.262,.430),1.-exp(-h*2.6));
  float s=max(dot(d,uSun),0.); c+=vec3(1.,.80,.55)*(pow(s,5.)*.10+pow(s,40.)*.22);
  if(uN>0.){ float m=max(dot(d,uMoon),0.); vec3 n=mix(vec3(.046,.054,.072),vec3(.0090,.0160,.0380),1.-exp(-h*3.4))+vec3(.34,.42,.60)*(pow(m,30.)*.030+pow(m,300.)*.10); c=mix(c,n,uN); } return c;
}
// By day a plain photographic curve: shade stays readable, highlights roll off. By night a deeper one.
vec3 show(vec3 x){ x=max(x,0.); vec3 d=pow(1.-exp(-1.52*x),vec3(.4545)); d=mix(d,d*d*(3.-2.*d),.60); if(uN<=0.) return d; x*=1.45; { float l=dot(x,vec3(.2126,.7152,.0722)); x=mix(x,l*vec3(.90,.98,1.14),.38*uN*(1.-smoothstep(.5,2.,x.r/max(x.b,1e-4)*.35))); } x=x*sqrt(sqrt(x+.02))*1.10; x=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); return mix(d,pow(x,vec3(.4545)),uN); }
${FIRELIGHT}vec3 haze(vec3 c,vec3 p){ ${LIT}vec3 v=p-uCam; float d=length(v); float f=1.-exp(-pow(d*mix(.00034,.00022,uN),1.25)); v/=d; v.z=max(v.z,.01); return mix(c,skyBase(v),f); }
#define SUNL uSL
#define SKYL uKL
// Light from the street lamps of the town. The monument itself is not lit at night.
vec3 glow(vec2 p){ if(uN<=0.) return vec3(0.); vec2 e=abs(p)/800.; float g=textureLod(uGlow,(p+800.)/1600.,0.).r; return vec3(1.,.72,.42)*1.7*g*g*uN*step(max(e.x,e.y),1.); }
// For the district: how high the shade reaches in this sun. Anything above that height is lit.
float reach(vec3 p){ vec2 u=(p.xy+1200.)/2400.; vec2 e=min(u,1.-u); float h=textureLod(uShade,u,0.).r*63.; return mix(1.,smoothstep(-.55,.75,p.z-h),smoothstep(0.,.02,min(e.x,e.y))); }
float lit(vec3 p){ return mix(reach(p),.72,step(.5,uN)); }
// For the garden, the courts and what lies round them: the shade itself, sun and moon apart.
float inNear(vec2 p){ vec2 u=(p-vec2(-310.,-525.))/620., e=min(u,1.-u); return smoothstep(0.,.03,min(e.x,e.y)); }
vec3 nearLit(vec2 p){ vec2 u=(p-vec2(-310.,-525.))/620.; return vec3(textureLod(uNear,u,0.).rg,textureLod(uSkyAo,u,0.).r); }
`;
const V = `uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix;`;
// The upside-down copy, turned about the water that is being looked at. On the river it sways with the ripples; in the garden pools it hardly moves.
const FLIP = `uniform float uFlip; vec3 mir(vec3 p){ if(uFlip>0.) return p; float h=max(p.z-uPl,0.); if(uPl<.5&&h<2.4) h=0.; /* the foot of the bank is not mirrored, so the walls reach down to the water */ vec2 v=p.xy-uCam.xy; float L=max(length(v),1.), z=max(uCam.z-uPl,.5), s=z/(z+h), e=z/(L*s); v/=L; float calm=uPl>.5?.10:1.; float a=atan(v.y,v.x), A=min(L*.0036,2.2)*smoothstep(0.,7.,h)/(1.+z*.012)*calm, t=uTime;
  float w1=.6*sin(e*74.+a*21.-t*1.5)+sin(e*163.-a*47.-t*2.6+1.7), w2=.5*sin(a*71.+e*24.+t*1.3)+.8*sin(a*151.-e*70.-t*2.2); return vec3(p.xy+vec2(-v.y,v.x)*A*w1,uPl-h+A*.62*w2); }`;
const MURK = `uniform float uFlip; vec3 murk(vec3 c){ return uFlip<0. ? c*(uPl>.5?vec3(.86,.93,.92):vec3(.80,.82,.76)) : c; }`;
// Trees are photographs of whole trees, one from the side and one from above, standing where the canopy map has a crown.
export const treeV = COMMON + V + FLIP + /* glsl */ `
// Eleven kinds in a sheet of eight by two: from the fifth on there is one picture each, and the lower row holds the casuarina, the bank tangle and the water tank.
in vec3 position; in vec4 iP; uniform float uSize[16]; out vec2 vQ; flat out vec4 vF; out vec3 vP; flat out vec3 vT; flat out vec4 vS; flat out float vB;
void main(){ vec2 c=iP.xy/7.; float h=iP.z*.01, iw=iP.w+65536.*step(iP.w,-.5), sp=floor(iw/4096.), s=mod(iw,64.)/64., zb=mod(floor(iw/64.),64.)*.5, nw=step(7.5,sp), col=sp-nw*4., s2=fract(s*7.31), s3=fract(s*23.7); if(sp>4.5&&sp<6.5) zb=10.06; vec3 v=uCam-vec3(c,zb+h*.5); if(uFlip<0.) v.z=max(uCam.z-uPl,0.)+h*.5; float d=length(v); v/=d;
  float el=clamp(asin(clamp(v.z,-1.,1.))*57.2958,0.,58.), E=smoothstep(24.,33.,el+(s-.5)*8.);
#ifndef LEAFY
  E=step(.5,E);
#endif
  if(sp>3.5) E=nw; vF=vec4(col,s3>.5?-1.:1.,E,h); float e=el/57.2958, clip_=step(4.5,sp)*step(sp,6.5); float W=h*mix(uSize[int(col)*2],uSize[int(col)*2+1],E)*.5*mix(mix(.90,1.14,s2),1.,clip_), H=h*.5; vec2 r=normalize(vec2(-v.y,v.x)+1e-6); vec3 up=vec3(-normalize(v.xy+1e-6)*sin(e),cos(e)); vec2 q=position.xy; vQ=q;
  float sw=max(q.y,0.)*(1.-clip_)*step(sp,9.5); vec3 p=vec3(c,zb)+vec3(r,0.)*(q.x*W+sw*sw*h*.008*sin(uTime*1.1+c.x*.11+c.y*.07+s*6.))+up*((q.y+1.)*H-.02*H); vP=p;
  vec3 t=vec3(r,0.), f=normalize(cross(t,up)); f*=sign(dot(f,v)); vec3 S=uN>.5?uMoon:uSun; float L=lit(vec3(c+uSun.xy*h*.42,zb+h*.72)); if(clip_>.5&&inNear(c)>.5){ vec2 k=nearLit(c+uSun.xy*W*1.9).rg; L=mix(k.r,k.g,step(.5,uN)); }
  vS=vec4(dot(t,S),dot(up,S),dot(f,S),L); vB=clip_; vT=mix(vec3(.62,.76,.70),vec3(.86,.88,.74),s2)*mix(.78,1.05,s3); vT=mix(vT,vec3(.74,.86,.76),clip_); if(sp>9.5) vT=vec3(.95); gl_Position=projectionMatrix*modelViewMatrix*vec4(mir(p),1.); }`;
export const treeF = COMMON + MURK + /* glsl */ `
uniform sampler2D uPt; in vec2 vQ; flat in vec4 vF; in vec3 vP; flat in vec3 vT; flat in vec4 vS; flat in float vB; out vec4 o;
void main(){ vec2 k=vec2(1./8.,.5), q=vec2(vQ.x*vF.y,vQ.y)*.488+.5, u=q*k, gx=dFdx(u), gy=dFdy(u); vec4 t;
  if(vF.z<=0.) t=textureGrad(uPt,u+vec2(vF.x,1.)*k,gx,gy); else if(vF.z>=1.) t=textureGrad(uPt,u+vec2(vF.x,0.)*k,gx,gy); else t=mix(textureGrad(uPt,u+vec2(vF.x,1.)*k,gx,gy),textureGrad(uPt,u+vec2(vF.x,0.)*k,gx,gy),vF.z);
  float px=max(length(gx),length(gy)*.25)*4096., al=t.a*(1.+clamp(log2(max(px,1.)),0.,4.)*.22); vec3 tc=lin(t.rgb)*.86; tc.r=mix(tc.r,min(tc.r,tc.g*.86),smoothstep(-.80,-.55,vQ.y));
  float w=max(fwidth(al),.12); al=clamp((al-.42)/w+.5,0.,1.); if(al<.08) discard; float z2=max(1.-dot(vQ,vQ)*.8,.05); float nl=dot(normalize(vec3(vQ.x,vQ.y*mix(.9,.35,vB)+.15,sqrt(z2)*.8)),vS.xyz);
  float low=smoothstep(-1.,.1,vQ.y); vec3 K=mix(SUNL,uML,step(.5,uN)); vec3 L=K*vS.w*(.14+1.02*clamp(nl*.75+.25,0.,1.))*mix(mix(.45,1.,low),1.,vB*.6)*.92+SKYL*mix(.50,1.05,low)*1.02; tc*=vT*L*mix(vec3(1.),vec3(1.02,1.05,.86),clamp(nl,0.,1.)*vS.w*(1.-uN)); if(uN>0.) tc+=lin(t.rgb)*.6*glow(vP.xy)*exp(-max(vP.z-uCam.z*0.-20.,0.)*.2);
  o=vec4(show(haze(murk(tc),vP)),al); }`;
export const skyV = COMMON + /* glsl */ `in vec3 position; uniform mat4 uInv; out vec3 vD; void main(){ gl_Position=vec4(position.xy,.99999,1.); vec4 p=uInv*vec4(position.xy,1.,1.); vD=p.xyz/p.w-uCam; }`;
export const skyF = COMMON + /* glsl */ `
uniform sampler2D uCloud; in vec3 vD; out vec4 o;
void main(){ vec3 d=normalize(vD); vec3 u=vec3(d.xy,abs(d.z)); vec3 c=skyBase(u); float el=asin(clamp(u.z,0.,1.)), s=max(dot(u,uSun),0.), m=max(dot(u,uMoon),0.); vec2 q=vec2(atan(u.y,u.x)/3.14159265+uTime*.00008,clamp(el/1.30,.002,.998));
  vec3 t=textureLod(uCloud,q,0.).rgb; float edge=smoothstep(.0,.05,u.z)*(1.-smoothstep(1.10,1.30,el)); vec3 night=c;
  vec3 day=mix(show(c),t+vec3(1.,.84,.58)*(pow(s,7.)*.13+pow(s,60.)*.25+smoothstep(.9991,.9997,s)),edge);
  if(uN>0.){ night+=vec3(1.5,1.55,1.5)*(1.-.30*smoothstep(.42,.62,vn2((u.xy-uMoon.xy)*330.+9.)))*smoothstep(.99990,.99993,m);
    if(u.z>.05){ vec3 g3=u*170.; vec3 ce=floor(g3); vec3 fr=fract(g3)-.5; float r=fract(sin(dot(ce,vec3(12.99,78.23,37.72)))*43758.5); float st=step(.9945,r)*smoothstep(.34,.05,length(fr)); night+=vec3(.8,.88,1.)*st*(.05+.55*pow(fract(r*911.),2.5))*smoothstep(.05,.40,u.z)*(1.-smoothstep(.94,.99,m)); } }
  o=vec4(uN<=0.?day:mix(day,show(night),uN),1.); }`;
const WAVES = /* glsl */ `
uniform sampler2D uRip; uniform sampler2D uCloud; in vec3 vP; out vec4 o; uniform float uMirror;
vec3 above(vec3 r,float lod){ float el=asin(clamp(r.z,0.,1.)); vec3 t=textureLod(uCloud,vec2(atan(r.y,r.x)/3.14159265+uTime*.00008,clamp(el/1.30,.002,.998)),lod).rgb; vec3 a=mix(skyBase(r),pow(t,vec3(2.2))*.95,smoothstep(0.,.05,r.z)*(1.-uN)); return a; }`;
export const planeV = COMMON + V + /* glsl */ `in vec3 position; out vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
export const riverF = COMMON + WAVES + /* glsl */ `
// A slow river in still winter air. Faces tilted towards you mirror the sky, the rest mirror the far bank: that breaks a reflection into flecks.
void main(){ vec3 v=uCam-vP; float d=length(v); v/=d; vec2 p=vP.xy; const mat2 R=mat2(.8,.6,-.6,.8); if(max(abs(p.x)-154.,max(p.y-58.,-508.-p.y))<0.) discard;
  float swell=vn2(p*.013+uTime*.01); vec2 g=(texture(uRip,p/23.+vec2(uTime*.010,uTime*.005)).rg-.5)*.34+R*(texture(uRip,R*p/7.3+vec2(-uTime*.026,uTime*.016)).rg-.5)*.24+(texture(uRip,p/71.-uTime*.003).rg-.5)*.20; g*=mix(.25,1.25,smoothstep(.3,.75,swell));
  vec3 n=normalize(vec3(-g,1.)); float nv=max(dot(n,v),.02), F=.02+.98*pow(1.-nv,5.); F=min(F,.86); vec3 r=reflect(-v,n); r.z=abs(r.z)+.02; r=normalize(r); float sh=1.-lit(vec3(p+g*9.,.4)), hz=1.-exp(-pow(d*.00034,1.25));
  vec3 deep=mix(vec3(.030,.098,.150),vec3(.046,.126,.180),vn2(p*.012+2.))*mix(1.,.62,sh); deep*=mix(vec3(1.),vec3(.075,.095,.145),uN);
  float s=dot(g,normalize(v.xy+1e-5)), w=mix(.10,.20,smoothstep(20.,330.,d)), cut=smoothstep(-w,w,s-.085)*.55; cut=mix(1.,cut,uMirror); vec3 S=uN>.5?uMoon:uSun, sky=above(r,3.5); float sp=max(dot(r,S),0.); sp=(pow(sp,700.)*9.+pow(sp,60.)*.30)*(1.-sh*(1.-uN));
  vec3 c=deep*(1.-F)+sky*F*cut+mix(vec3(1.,.88,.70),vec3(.16,.19,.25),uN)*sp*.5; float al=1.-F*(1.-cut); al=mix(al,1.,hz*.55); o=vec4(show(haze(c,vP))*al,al); }`;
export const poolF = COMMON + WAVES + /* glsl */ `
// The garden channels: shallow, still, with a pale turquoise bed that shows when you look down.
void main(){ vec3 v=uCam-vP; float d=length(v); v/=d; vec2 p=vP.xy; vec2 g=((texture(uRip,p/9.+vec2(uTime*.008,uTime*.006)).rg-.5)+(texture(uRip,p.yx/3.7-vec2(uTime*.011,-uTime*.009)).rg-.5)*.7)*.045; vec3 n=normalize(vec3(-g,1.)); float nv=max(dot(n,v),.02), F=min(.03+.97*pow(1.-nv,4.6),.93); vec3 r=reflect(-v,n); r.z=abs(r.z)+.01; r=normalize(r); vec3 k=nearLit(p); vec3 L=SUNL*uSun.z*k.r+uML*uMoon.z*k.g+SKYL*k.b;
  float bed=vn2(p*.9)*.5+vn2(p*3.1)*.5; vec3 deep=mix(vec3(.190,.360,.320),vec3(.250,.430,.385),bed)*L*.66; float s=dot(g,normalize(v.xy+1e-5)), cut=vP.z>uPl+.3?1.:mix(1.,smoothstep(.010,.030,s)*.5,uMirror); vec3 S=uN>.5?uMoon:uSun; float sp=pow(max(dot(r,S),0.),900.)*7.*mix(k.r,k.g,uN);
  vec3 c=deep*(1.-F)+above(r,2.)*F*cut+mix(vec3(1.,.88,.70),vec3(.16,.19,.25),uN)*sp; float al=1.-F*(1.-cut); o=vec4(show(haze(c,vP))*al,al); }`;
export const lampV = COMMON + V + /* glsl */ `
in vec3 position; in vec4 iA; in vec4 iB; uniform vec2 uRes; out vec2 vQ; out vec3 vC; out float vK;
void main(){ vec3 p=iA.xyz; vec4 c=projectionMatrix*modelViewMatrix*vec4(p,1.); float d=length(p-uCam), k=projectionMatrix[1][1]*uRes.y*.5/max(c.w,.01), r=iA.w*k, R=clamp(r*1.6,2.6,uRes.y*.10); vK=min(1.,.40+r/2.6)*(1.-smoothstep(1500.,4200.,d))*uN; vQ=position.xy; vC=iB.rgb/255.; c.xy+=position.xy*R*2./uRes*c.w; c.z-=.0004*c.w; gl_Position=c.w>.5?c:vec4(2.,2.,2.,1.); }`;
export const lampF = COMMON + /* glsl */ `in vec2 vQ; in vec3 vC; in float vK; out vec4 o; void main(){ float r=dot(vQ,vQ); if(r>1.) discard; float e=1.-r; vec3 c=vC*vC*(e*e*e*.24+exp(-r*16.)*.5)+vec3(exp(-r*70.)); o=vec4(c*vK*.9,1.); }`;
const TILES = /* glsl */ `uniform sampler2DArray uFine; uniform sampler2DArray uCoarse; vec3 pick(float l,vec2 uv,vec2 gx,vec2 gy){ return lin(l<6.5?textureGrad(uFine,vec3(uv,l),gx,gy).rgb:textureGrad(uCoarse,vec3(uv,l-7.),gx,gy).rgb); }`;
const UNPACK = `vec2 two(float v){ v+=65536.*step(v,-.5); return vec2(mod(v,256.),floor(v/256.)); } float us(float v){ return v+65536.*step(v,-.5); }`;
export const wallV = COMMON + V + FLIP + UNPACK + /* glsl */ `
in vec4 aP; in vec4 aU; in vec2 aN; uniform vec3 uMid; uniform float uSc; out vec2 vUv; out vec2 vLm; out vec3 vP; out vec3 vN; flat out vec2 vI;
void main(){ vec3 p=aP.xyz/32767.*uSc+uMid; vI=two(aP.w); vUv=aU.xy/2048.; vLm=vec2(us(aU.z),us(aU.w))/65535.; vec2 n=two(aN.x); float a=n.x/256.*6.2831853, z=n.y/255.*2.-1.; vN=vec3(cos(a)*sqrt(max(0.,1.-z*z)),sin(a)*sqrt(max(0.,1.-z*z)),z); vP=p; gl_Position=projectionMatrix*modelViewMatrix*vec4(mir(p),1.); }`;
// The monument. Stone colour comes from the pictures; sun, moon, sky and bounced light were traced and are only looked up.
export const wallF = COMMON + MURK + TILES + /* glsl */ `
uniform sampler2D uLight; in vec2 vUv; in vec2 vLm; in vec3 vP; in vec3 vN; flat in vec2 vI; out vec4 o;
void main(){ float l=vI.x; vec3 N=normalize(vN), v=normalize(vP-uCam); vec2 gx=dFdx(vUv), gy=dFdy(vUv); vec3 a=pick(l,vUv,gx,gy); vec4 q=texture(uLight,vLm); q*=q; bool marble=l<2.5||l==5.||l==6.||l==float(NICH_)||l==float(BLOC_)||l==float(PLIN_)||l==float(MINA_)||l==float(MFLO_), gold=l==float(GOLD_);
  float far=smoothstep(.02,.35,max(length(gx),length(gy))); // broad, slow change of tone from block to block and from rain, so no surface is one flat colour
  a*=mix(vec3(.94,.925,.90),vec3(1.05,1.05,1.045),vn2(vec2(vP.x+vP.y,vP.z*1.3)*.21)*.6+vn2(vec2(vP.x-vP.y,vP.z)*.9)*.4); if(marble) a=mix(a,vec3(dot(a,vec3(.3,.6,.1))),.12)*vec3(1.0,1.02,1.065)*.97; if(l==float(MFLO_)) a*=.86; bool bronze=vI.y>1.5; if(vI.y>.5&&!bronze) a=vec3(.010,.008,.007);
  vec3 L=SUNL*q.r+uML*q.a+SKYL*q.g*1.10+(SUNL*vec3(1.,.95,.84)*1.25+uML*.45)*q.b; vec3 c=a*L;
  float nv=max(-dot(v,N),0.), F=.035+.965*pow(1.-nv,5.); vec3 r=reflect(v,N); r.z=abs(r.z); vec3 S=uN>.5?uMoon:uSun; float hi=max(dot(r,S),0.), vis=smoothstep(.0,.12,mix(q.r,q.a,step(.5,uN)));
  if(marble) c+=(skyBase(r)*F*q.g*.55+mix(SUNL,uML,step(.5,uN))*pow(hi,18.)*.045*vis);
  if(gold){ vec3 g=(bronze?vec3(.20,.135,.085):vec3(.95,.62,.24))*mix(1.,.45,uN); if(bronze) a*=.35; c=a*L*.35+g*(skyBase(r)*(.35+.65*q.g)*.75+mix(SUNL,uML*2.,step(.5,uN))*(pow(hi,14.)*.9+pow(hi,120.)*3.)*(.25+.75*vis)); }
  o=vec4(show(haze(murk(c),vP)),1.); }`;
export const farV = COMMON + V + FLIP + /* glsl */ `
in vec3 position; in vec3 normal; in vec4 iP; in vec4 iS; out vec2 vUv; out vec3 vP; flat out vec3 vN; flat out vec4 vI; flat out float vPt;
void main(){ vec3 pp=position, nn=normal; vec2 c=iP.xy/7., wd=iP.zw*.01; float h=iS.x*.01, a=iS.y/32767.*3.14159265, z0=iS.z*.01, ca=cos(a), sa=sin(a); mat2 R=mat2(ca,sa,-sa,ca); vec2 cl=(uCam.xy-c)*R; vec2 fc=vec2(cl.x<0.?-1.:1.,cl.y<0.?-1.:1.);
  // a box shows at most two sides, so only two are drawn, and the inside of the roof wall on the other two
  bool top=nn.z>.5, inn=nn.z<-.5; float low=step(h,2.6), up=mix(.90,.20,low); if(inn){ pp.xy*=-fc; nn=vec3(nn.xy*fc,0.); wd-=.24; } else if(!top){ pp.xy*=fc; nn.xy*=fc; }
  vec3 p=vec3(R*(pp.xy*wd*.5)+c,top?z0+h:inn?z0+h+pp.z*up:pp.z*(h+up)+z0-(pp.z<.5?2.:0.)); vN=vec3(R*nn.xy,nn.z); float L=abs(nn.x)>.5?wd.y:wd.x, t=abs(nn.x)>.5?pp.y*nn.x:-pp.x*nn.y, nf=max(1.,floor(h/3.1+.35)), nb=max(1.,floor(L/3.0+.5)), id=h21(floor(c*3.)), big=step(700.,wd.x*wd.y);
  vUv=top?p.xy/8.:vec2((t*.5+.5)*nb*.5,inn?.33+pp.z*.10:pp.z*nf*.5); float w=iS.w, bl=inn?1.:step(h21(vec2(id*97.,nn.x*3.+nn.y*7.)),mix(.56,.15,big)); vPt=floor(w/64.); vI=vec4(top?float(ROOF_):mod(w,64.),top?0.:bl,id,top?1.:0.); vP=p; gl_Position=projectionMatrix*modelViewMatrix*vec4(mir(p),1.); }`;
export const farF = COMMON + MURK + TILES + /* glsl */ `
uniform vec4 uGlass[24]; in vec2 vUv; in vec3 vP; flat in vec3 vN; flat in vec4 vI; flat in float vPt; out vec4 o;
void main(){ vec3 N=vN; float d=length(vP-uCam); vec2 gx=dFdx(vUv), gy=dFdy(vUv); vec2 u0=vUv+vec2(floor(vI.z*4.)*.5,0.); float kind=vI.x-float(HOUS_);
  if(vI.y>.5){ vec2 r=kind>4.5||kind<2.5?vec2(.425,.19):kind<3.5?vec2(.435,.145):vec2(.515,.17); u0.x=r.x+r.y*abs(fract(u0.x/(2.*r.y))*2.-1.); } // a side with no windows: the plain stretch of wall between them, back and forth
  vec3 a=pick(vI.x,u0,gx,gy); a*=mix(vec3(.80,.78,.76),vec3(1.10,1.06,1.0),fract(vI.z*7.3));
  if(vPt>.5&&vI.w<.5){ vec3 P=vPt<1.5?vec3(.52,.62,.84):vPt<2.5?vec3(.80,.80,.77):vPt<3.5?vec3(.80,.56,.20):vPt<4.5?vec3(.72,.30,.11):vPt<5.5?vec3(.80,.46,.52):vec3(.50,.68,.60); float m=dot(a,vec3(.3,.55,.15)); P=mix(P,vec3(dot(P,vec3(.33))),.14); a=mix(a,P*m*1.32,smoothstep(.10,.34,m)*.88); } else a=mix(a,vec3(dot(a,vec3(.33))),.12);
  float nl=max(dot(N,uSun),0.), s=nl>0.?lit(vec3(vP.xy+N.xy*1.2+uSun.xy*step(.5,N.z)*.8,vP.z+.35)):0., f=.5+.5*N.z; float hgt=smoothstep(-1.,8.,vP.z-9.); float up=mix(.50,1.,hgt); float side=.78+.42*max(dot(N.xy,uSun.xy),0.);
  vec3 L=SUNL*nl*s+uML*max(dot(N,uMoon),0.)*.7+SKYL*up*f*1.12*side+SUNL*.14*(1.-f)*up+glow(vP.xy)*(.6+.4*(1.-abs(N.z)))*exp(-max(vP.z-19.,0.)*.12); vec3 c=a*L;
  if(uN>0.&&vI.w<.5&&vI.y<.5){ float k=kind; vec2 u=fract(u0), id=floor(vUv*2.)+vI.z*91.; float w=max(fwidth(u.y),.004)*1.2, g=0.; for(int i=0;i<4;i++){ vec4 r=uGlass[int(k+.5)*4+i]; vec2 lo=smoothstep(r.xz-w,r.xz+w,u), hi=smoothstep(r.yw+w,r.yw-w,u); g+=lo.x*lo.y*hi.x*hi.y*step(.01,r.y); } float far=smoothstep(.10,.35,w), h=h21(id), on=mix(step(h,.34),.30,far); g=mix(min(g,1.),.16,far); vec3 wc=mix(vec3(1.,.62,.30),vec3(.86,.92,1.),step(.72,fract(h*13.))); c+=(a*1.6+.10)*wc*on*g*mix(.5,1.6,fract(h*37.))*uN*1.1; }
  o=vec4(show(haze(murk(c),vP)),1.); }`;
export const landV = COMMON + V + /* glsl */ `in vec4 position; out vec3 vP; flat out float vL; void main(){ vP=position.xyz; vL=position.w; gl_Position=projectionMatrix*modelViewMatrix*vec4(position.xyz,1.); }`;
export const landF = COMMON + TILES + /* glsl */ `
uniform sampler2D uMat; uniform sampler2D uBase; uniform vec2 uTile[7]; in vec3 vP; flat in float vL; out vec4 o; // tiles: layer, metres across. walk lawn mfloor scrub sand bank lane
vec3 one(int i,vec2 p,vec2 dx,vec2 dy){ vec2 t=uTile[i]; return pick(t.x,p/t.y,dx/t.y,dy/t.y); }
vec3 twice(int i,vec2 p,vec2 dx,vec2 dy,float n){ mat2 R=mat2(.8,.6,-.6,.8); return mix(one(i,p,dx,dy),one(i,R*p*.83+3.7,R*dx*.83,R*dy*.83),smoothstep(.38,.62,n)); }
void main(){ vec2 p=vP.xy, dx=dFdx(p), dy=dFdy(p); float d=length(vP-uCam), n1=vn2(p*.31), n2=vn2(p*.045+7.); vec3 g, N=vec3(0.,0.,1.); float in_=inNear(p); vec3 nr=nearLit(p);
  if(vL>90.&&vP.z<-.02&&uPl<.5) discard; // the river bed must not hide the reflection
  if(vL<90.){ float code=floor(vL); bool side=fract(vL)>.2; if(side){ N=normalize(cross(dFdx(vP),dFdy(vP))); if(dot(N,uCam-vP)<0.) N=-N; }
    if(side) g=pick(code,vec2(p.x+p.y,vP.z)/6.,vec2(dx.x+dx.y,dFdx(vP.z))/6.,vec2(dy.x+dy.y,dFdy(vP.z))/6.);
    else if(code==uTile[1].x){ g=twice(1,p,dx,dy,n1)*mix(vec3(.72,.80,.62),vec3(1.05,1.02,.86),n2*.55+vn2(p*.012)*.45); }
    else { float m=code==uTile[0].x?uTile[0].y:6.; g=pick(code,p/m,dx/m,dy/m); if(code==uTile[2].x) g*=vec3(.74,.76,.79)*mix(.88,1.06,n1); if(code==uTile[0].x){ g*=mix(vec3(.82,.76,.74),vec3(.98,.93,.90),n2*.6+n1*.4); float edge=max(step(abs(p.x),4.52)*step(abs(abs(p.y+204.1)-76.),59.),step(abs(p.y+204.1),4.52)*step(abs(abs(p.x)-72.),55.)), road=step(p.y,-353.); g=mix(g,vec3(dot(g,vec3(.3,.55,.15)))*mix(vec3(1.06,1.03,.96),vec3(.92,.88,.82),road),max(edge*.75,road*.55)); } }
    vec3 L=SUNL*max(dot(N,uSun),0.)*nr.r+uML*max(dot(N,uMoon),0.)*nr.g+SKYL*(side?.55:mix(.35,1.,nr.b))+(side?SUNL*.10:vec3(0.)); o=vec4(show(haze(g*L,vP)),1.); return; }
  // open country: colour from the satellite, close-up texture on top
  vec2 u=(p+1000.)/2000., e2=min(u,1.-u); float k=smoothstep(0.,.03,min(e2.x,e2.y)); vec3 sat=lin(texture(uBase,(p+3000.)/6000.).rgb); sat=mix(vec3(.105,.105,.070),sat*.78+.012,step(max(abs(p.x),abs(p.y)),2990.)); vec3 m=k>0.?texture(uMat,u).rgb:vec3(0.); float w=clamp((abs(dx.x)+abs(dx.y)+abs(dy.x)+abs(dy.y))*.4,.04,.4), road=smoothstep(.45-w,.45+w,m.r)*k, gr=smoothstep(.20,.75,m.g+(n1-.5)*.5), sd=smoothstep(.25,.6,m.b);
  float near=(1.-smoothstep(60.,420.,d)); float bank=step(abs(p.x),260.)*smoothstep(3.2,2.4,vP.z)*step(50.,p.y)*step(p.y,82.); gr=max(gr,bank); sat=mix(sat,vec3(.050,.062,.026)*mix(.7,1.4,n1),bank*.9); vec3 tx=mix(twice(3,p,dx,dy,n1),twice(5,p,dx,dy,n1)*.8,gr); tx=mix(tx,twice(4,p,dx,dy,n1),max(sd,smoothstep(2.4,1.3,vP.z)*.85*(1.-gr)*step(75.,p.y))); g=mix(sat,tx*mix(vec3(1.),sat/max(dot(sat,vec3(.33)),.01),.45)*.82,mix(.25,.88,near)*max(k,.3)); g=mix(g,twice(6,p,dx,dy,n1)*vec3(.95,.90,.82),road*mix(.6,1.,near));
  g*=mix(.80,1.12,n2*.6+n1*.4); if(vP.z<.9) g*=mix(.45,1.,smoothstep(.1,.9,vP.z)); float s=mix(lit(vP+vec3(0.,0.,.3)),mix(nr.r,nr.g,step(.5,uN)),in_); vec3 S=uN>.5?uMoon:uSun; vec3 L=mix(SUNL,uML,step(.5,uN))*S.z*s+SKYL*mix(.85,mix(.4,1.,nr.b),in_)+glow(p)*1.1;
  o=vec4(show(haze(g*L,vP)),1.); }`;
