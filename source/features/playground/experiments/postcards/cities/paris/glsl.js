// One sun, one sky, one tone curve, shared by every shader. No lights, no shadow maps, no post-processing.
import { FIRELIGHT, LIT } from '../firelight';
export const COMMON = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2DArray;
uniform vec3 uCam; uniform float uTime; uniform vec3 uSun; uniform sampler2D uShade; uniform sampler2D uTs; uniform vec4 uTsP; uniform vec2 uTC; uniform vec2 uWet;
uniform float uN; uniform sampler2D uGlow; uniform sampler2D uFarGlow; uniform vec2 uTower; // uN: 0 day, 1 night. uTower: gold light, sparkle
#define SUNL (vec3(1.36,1.13,.83)*(1.-uN))
#define SKYL mix(vec3(.338,.392,.470),vec3(.0165,.0265,.0560),uN)
#define DAY mix(1.,.03,uN)
// Light from the city's own street lamps, worked out beforehand for every metre and a half of the city.
vec3 lampAt(vec2 p,vec2 x,vec2 y){ vec2 q=(p+vec2(1600.,1700.))/3200.; vec3 t; if(q.x>.001&&q.y>.001&&q.x<.999&&q.y<.999) t=textureGrad(uGlow,q,x/3200.,y/3200.).rgb; else t=mix(textureGrad(uFarGlow,(p+4096.)/8192.,x/8192.,y/8192.).rgb,vec3(0.214,0.183,0.133),smoothstep(3500.,4050.,max(abs(p.x),abs(p.y)))); return t*t*5.6; }
vec3 lampLod(vec2 p,float l){ vec2 q=(p+vec2(1600.,1700.))/3200.; vec3 t=q.x>.001&&q.y>.001&&q.x<.999&&q.y<.999?textureLod(uGlow,q,l).rgb:mix(textureLod(uFarGlow,(p+4096.)/8192.,l).rgb,vec3(0.214,0.183,0.133),smoothstep(3500.,4050.,max(abs(p.x),abs(p.y)))); return t*t*5.6; }
vec3 lin(vec3 c){return c*(c*(c*.305306011+.682171111)+.012522878);}
float h21(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.547); }
vec3 oct(float n){ n=mod(n+65536.,65536.); vec2 q=vec2(mod(n,256.),floor(n/256.)); q=(q-256.*step(127.5,q))/127.; vec3 v=vec3(q,1.-abs(q.x)-abs(q.y)); if(v.z<0.) v.xy=(1.-abs(v.yx))*vec2(v.x>=0.?1.:-1.,v.y>=0.?1.:-1.); return normalize(v); }
vec3 skyBase(vec3 d){ float h=max(abs(d.z),0.); vec3 c=mix(vec3(.70,.77,.83),vec3(.115,.27,.60),1.-exp(-h*3.1)); if(uN>0.){ vec3 n=mix(vec3(.030,.043,.082),vec3(.0052,.0125,.0400),1.-exp(-h*3.2))+vec3(.060,.034,.014)*exp(-h*13.); c=mix(c,n,uN); if(uN>=1.) return c; } float s=max(dot(d,uSun),0.); return c+vec3(1.,.74,.44)*(pow(s,5.)*.15+pow(s,60.)*.35)*(1.-uN); }
vec3 show(vec3 x){ x*=.92; x=mix(vec3(dot(x,vec3(.2126,.7152,.0722))),x,1.16); x=max(x,0.); x=x*sqrt(sqrt(x+.02))*1.10; x=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); return pow(x,vec3(.4545)); }
${FIRELIGHT}vec3 haze(vec3 c,vec3 p){ ${LIT}vec3 v=p-uCam; float d=length(v); float f=1.-exp(-pow(d*.000088,1.35)); v/=d; v.z=max(v.z,.015); return mix(c,skyBase(v)*vec3(.98,.985,1.),f); }
// How much sun reaches a spot: the city's own shadow height, then the tower's lattice shadow read back along the light.
float towerShade(vec3 p){ vec2 sd=-normalize(uSun.xy); vec2 g=p.xy-uTC+sd*(p.z-uTsP.x)*length(uSun.xy)/uSun.z; vec2 q=vec2((dot(g,sd)-uTsP.y)/(uTsP.z-uTsP.y),.5-.5*dot(g,vec2(-sd.y,sd.x))/uTsP.w); if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||dot(p.xy-uTC,sd)<-70.) return 1.; return 1.-texture(uTs,q).r; }
float sunAt(vec3 p,out float ao){ vec2 q=(p.xy+vec2(1600.,1700.))/3200.; vec2 e=min(q,1.-q); ao=1.; if(min(e.x,e.y)<0.) return 1.; vec2 t=textureLod(uShade,q,0.).rg; ao=t.g; return mix(1.,smoothstep(-.30,.62,p.z-(t.r*100.-3.)),smoothstep(0.,.02,min(e.x,e.y)))*towerShade(p); }
`;
const V = `uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix;`;
// Mirror copies are their own small programs: only they throw pixels away, so the chip can skip hidden walls in the real ones.
const FLIP = `
#ifndef MIRROR
vec3 mir(vec3 p){ return p; }
#else
vec3 mir(vec3 p){ float h=max(p.z,0.); vec2 v=p.xy-uCam.xy; float L=max(length(v),1.), z=max(uCam.z,.5), s=z/(z+h), e=z/(L*s); v/=L; float a=atan(v.y,v.x), A=min(L*.0022,1.3)*smoothstep(0.,7.,h)/(1.+z*.012), t=uTime;
  float w1=.6*sin(e*74.+a*21.-t*1.5)+sin(e*163.-a*47.-t*2.8+1.7), w2=.5*sin(a*71.+e*24.+t*1.4)+.8*sin(a*151.-e*70.-t*2.5); return vec3(p.xy+vec2(-v.y,v.x)*A*w1,-p.z+A*.62*w2*step(.01,h)); }
#endif
`;
const MURK = `
#ifdef MIRROR
vec3 murk(vec3 c){ return c*vec3(.74,.80,.76); }
#else
vec3 murk(vec3 c){ return c; }
#endif
`;
const CLIP = `
#ifdef MIRROR
if(vP.z<-.02) discard;
#endif
`;
const FADE = `uniform float uMin; float seenSize(float h,float d){ return smoothstep(uMin,uMin*1.7,h/d); }`; // nothing is switched off: small things shrink away as they become too small to notice
// ---------- buildings
export const cityV = COMMON + V + FLIP + /* glsl */ `
in vec4 aP; in vec4 aQ; uniform float uSc; out vec3 vP; out vec2 vUv; flat out vec3 vN; flat out vec4 vK;
void main(){ vec3 p=aP.xyz*uSc+vec3(0.,-100.,0.); float k=mod(aP.w+65536.,65536.); vK=vec4(mod(k,32.),mod(floor(k/32.),128.),aQ.z,floor(k/4096.)); vN=oct(aQ.w); vUv=vec2(aQ.x/64.,aQ.y/256.); vP=p; gl_Position=projectionMatrix*modelViewMatrix*vec4(mir(p),1.); }`;
export const cityF = COMMON + MURK + /* glsl */ `
uniform float uReach; uniform sampler2DArray uA; uniform sampler2DArray uNm; uniform sampler2DArray uT; uniform vec2 uFm[24]; uniform vec2 uZr[24]; uniform sampler2D uFar; in vec3 vP; in vec2 vUv; flat in vec3 vN; flat in vec4 vK; out vec4 o;
float layer(float st,float f,float nf,float s){ float a=mod(s,3.), b=mod(floor(s/3.),2.);
  if(st<.5){ if(f<.5) return a<1.5?0.:1.; if(f>nf-1.5&&nf>3.5) return 6.; if(f<1.5) return nf>4.5?2.:4.; if(f<2.5&&nf>4.5) return 3.; return b<.5?4.:5.; }
  if(st<1.5) return f<.5&&a<.5?7.:8.; if(st<2.5) return mod(f+b,2.)<.5||f<.5?9.:10.; if(st<3.5) return f<.5?11.:12.; if(st<4.5) return f<.5?13.:(a<1.5?14.:15.); if(st<5.5) return 16.; if(st<6.5) return 17.; if(st<7.5) return f<.5&&nf>1.5?18.:19.; return 20.; }
void main(){ ${CLIP} vec3 N=vN, v=vP-uCam; float d=length(v); v/=d; float st=vK.x, sd=vK.z, r1=h21(vec2(sd,3.1)), r2=h21(vec2(sd,8.7)); vec3 c, tint=mix(vec3(1.05,.985,.885),vec3(.95,.97,1.0),r1)*mix(.80,1.10,r2); float ao; vec3 dx=dFdx(vP), dy=dFdy(vP);
  if(st>9.5){ // roofs
    vec2 h=N.xy; float l=length(h); vec2 t=l>.02?vec2(-h.y,h.x)/l:vec2(cos(sd),sin(sd)); vec3 T=vec3(t,0.), S=l>.02?normalize(cross(N,T)):vec3(-t.y,t.x,0.); vec2 m=vec2(dot(vP,T),dot(vP,S)); 
#ifdef CHEAP
    float s=sunAt(vP+vec3(0.,0.,7.),ao); // these roofs are levelled out, so the shadow map is asked a little above them: no false patches
#else
    float s=sunAt(vP+N*.9,ao);
#endif
    vec3 al, n=N; float sp=0.;
    if(st<12.5){ float L=st+11.; vec2 w=uFm[int(L)], u=m/w, gx=vec2(dot(dx,T),dot(dx,S))/w, gy=vec2(dot(dy,T),dot(dy,S))/w; vec4 a=textureGrad(uA,vec3(u,L),gx,gy); vec2 q=textureGrad(uNm,vec3(u,L),gx,gy).rg*2.-1.; n=normalize(N+T*q.x+S*q.y); al=lin(a.rgb)*a.a; 
#ifndef CHEAP
    if(d<700.){ float g2=texture(uT,vec3(m*.14,7.)).r; al*=mix(1.,g2*g2*4.,.16*(1.-smoothstep(420.,700.,d))); }
#else
    al*=mix(.55,1.75,smoothstep(.22,.72,texture(uFar,(vP.xy+4096.)/8192.).b)); // light and dark of the real roofs, from the air
#endif
    al*=mix(.76,1.04,r2); sp=st<10.5?1.:st<11.5?.5:0.; if(st<10.5) al*=mix(vec3(1.02,1.0,.96),vec3(.94,.98,1.05),r1); }
    else { al=st<13.5?mix(vec3(.21,.205,.195),vec3(.36,.345,.315),r1):mix(vec3(.33,.315,.28),vec3(.44,.41,.35),r1);
#ifndef CHEAP
    al*=lin(texture(uT,vec3(vP.xy*(st<13.5?.42:.25)+r2,st<13.5?3.:9.)).rgb)*2.;
#endif
    }
    float nl=max(dot(n,uSun),0.); c=al*(SUNL*nl*s+SKYL*mix(.55,1.,ao)*(.62+.38*n.z)); if(uN>0.) c+=al*lampAt(vP.xy,dx.xy,dy.xy)*.035*uN; vec3 r=reflect(v,n); if(sp>0.) c+=mix(vec3(.55,.58,.62),skyBase(vec3(r.xy,abs(r.z))),.45)*sp*(.030+.16*pow(1.-max(-dot(v,n),0.),4.))+vec3(1.,.86,.62)*sp*.16*s*pow(max(dot(r,uSun),0.),18.)*(1.-uN); }
  else { // walls: a relief picture. Close by, the line of sight is followed down into it, and the sun up out of it.
    float nf=max(vK.y,1.), f=clamp(floor(vUv.y),0.,nf-1.), L=layer(st,f,nf,sd); if(vUv.y<0.) L=20.; vec2 w=uFm[int(L)]; vec2 T=vec2(-N.y,N.x); vec2 uv=vec2(vUv.x*.5+(st<.5||st>6.5?0.:mod(sd,2.)*.5),vUv.y-f), gx=vec2(dFdx(vUv.x)*.5,dFdx(vUv.y)), gy=vec2(dFdy(vUv.x)*.5,dFdy(vUv.y)); uv.y=clamp(uv.y,.002,.998);
    float vr=-dot(v,N), vn=max(vr,.26), sh=1., near=(1.-smoothstep(uReach*.55,uReach,d))*smoothstep(.10,.55,vr); vec2 vt=vec2(dot(v.xy,T),v.z)/vn/w;
#if STEPS>0
    if(near>0.&&L<19.5){ vec2 zr=uZr[int(L)]; float lod=max(0.,.5*log2(max(dot(gx*vec2(512.,256.),gx*vec2(512.,256.)),dot(gy*vec2(512.,256.),gy*vec2(512.,256.))))-.7), span=zr.x-zr.y; int NS=int(ceil(float(STEPS)*span*1.18*mix(.4,1.,clamp(max(1.-d/45.,.0)+(1.-vr)*.6,0.,1.)))); float dH=span/float(NS), hit=zr.y; vec2 k=vt*near;
#define HT(q) (textureLod(uNm,vec3((q).x,clamp((q).y,.002,.998),L),lod).b*.85-.35)
      for(int i=0;i<=NS;i++){ float H=zr.x-dH*float(i); if(HT(uv-k*H)>=H){ float lo=H, hi=min(H+dH,zr.x); for(int j=0;j<4;j++){ float m=(lo+hi)*.5; if(HT(uv-k*m)>=m) lo=m; else hi=m; } hit=(lo+hi)*.5; break; } }
      uv-=k*hit; uv.y=clamp(uv.y,.002,.998);
      float ln=dot(uSun,N); if(ln>.02&&d<uReach*.7){ float z0=HT(uv); vec2 lt=vec2(dot(uSun.xy,T),uSun.z)/max(ln,.18)/w; for(int j=1;j<=SHADOW;j++){ float k=float(j)*(.62/float(SHADOW)); vec2 q2=uv+lt*k; if(q2.y>.998||z0+k>zr.x) break; sh=min(sh,1.-smoothstep(.02,.10,HT(q2)-z0-k)); } sh=mix(1.,sh,near*(1.-smoothstep(uReach*.5,uReach*.7,d))); } }
#endif
    vec4 a=textureGrad(uA,vec3(uv,L),gx,gy), q=textureGrad(uNm,vec3(uv,L),gx,gy); float gl=clamp((q.a-.1608)/.8392,0.,1.); vec2 nn=q.rg*2.-1.; vec3 n=normalize(N*sqrt(max(1.-dot(nn,nn),.05))+vec3(T,0.)*nn.x+vec3(0.,0.,1.)*nn.y); vec3 al=lin(a.rgb);
    float hz=vUv.y*w.y, s=sunAt(vP+N*1.7+vec3(0.,0.,.4),ao); al*=mix(tint,vec3(1.),gl); if(st>7.5) al*=mix(vec3(1.),vec3(.72,.55,.42),step(.80,r1)*.9); 
#ifndef CHEAP
    if(d<260.){ float g=texture(uT,vec3(vec2(dot(vP.xy,T),vP.z)*vec2(.055,.043)+r1,7.)).r; al*=mix(1.,g*g*4.,.16*(1.-gl)*(1.-smoothstep(160.,260.,d))); }
#endif
     al*=mix(.74,1.,smoothstep(0.,1.4,hz));
    float nl=max(dot(n,uSun),0.)*step(0.,dot(N,uSun)+.02), up=clamp(ao+(1.-ao)*smoothstep(2.,24.,hz),0.,1.); vec3 am=SKYL*(.60+.40*n.z)*mix(.34,1.,up)+vec3(.21,.175,.125)*(1.-.45*n.z)*mix(.55,1.,ao)*1.05*DAY; c=al*(SUNL*nl*s*sh+am*mix(.35,1.,a.a));
    if(uN>0.){ // street lamps wash the lower floors; monuments that photographs show floodlit are lit from their foot
      float up_=max(hz-4.5,0.)/5.5; c+=al*lampAt(vP.xy+N.xy*2.6,dx.xy,dy.xy)*(.62/(1.+up_*up_)+.03)*(.55+.45*clamp(dot(n,N)*.7-n.z*.6,0.,1.))*mix(.35,1.,a.a)*uN;
      if(st>5.5&&st<6.5||st>6.5&&st<7.5&&distance(vP.xy,vec2(645.8,-649.4))<235.) c+=al*vec3(1.,.72,.40)*(st<6.5?.62:.50)*exp(-hz/(st<6.5?13.:11.))*(.45+.55*clamp(dot(n,N)-n.z*.8,0.,1.))*mix(.3,1.,a.a)*uN; }
    if(gl>.02){ vec2 id=floor(vec2(vUv.x*(L<15.5||L>17.5?1.:2.),vUv.y))+sd; vec3 rn=normalize(N+vec3(h21(id)-.5,h21(id+5.)-.5,h21(id+9.)-.5)*.07); vec3 r=reflect(v,rn); float fr=.07+.93*pow(1.-max(-dot(v,rn),0.),5.), bl=smoothstep(-.02,.25,r.z); vec3 en=mix(vec3(.20,.19,.17)*mix(.5,1.,ao),skyBase(vec3(r.xy,abs(r.z))),bl); c=mix(c,c*(1.-fr)+en*fr*1.25+vec3(1.,.82,.55)*3.*s*pow(max(dot(r,uSun),0.),300.)*(1.-uN),gl);
      if(uN>0.){ // rooms: about one home in four is lit, most shops, few offices; too far to tell apart, they melt into their average
        vec2 cell=vec2(vUv.x*(L<15.5||L>17.5?1.:2.),vUv.y), wi=floor(cell)+vec2(sd*.37,sd); float q1=h21(wi), q2=h21(wi+17.3), fw=max(fwidth(cell.x),fwidth(cell.y)); bool shop=L<.5||L>6.5&&L<7.5, office=L>15.5&&L<16.5||L>12.5&&L<13.5; float pr=shop?.72:office?.22:L>16.5&&L<17.5?.55:L>17.5&&L<19.5?.14:.25; if(office) q1=h21(vec2(wi.y,sd))*.6+q1*.4;
        float on=mix(step(1.-pr,q1),pr,smoothstep(.55,1.3,fw)), lv=mix(mix(.30,1.35,q2*q2),.62,smoothstep(.55,1.3,fw)); vec3 lc=office?vec3(.86,.92,.90):mix(vec3(1.,.55,.21),vec3(1.,.77,.48),q2); vec3 pic=shop?al*2.6+al*al*7.:al*2.0+.075*mix(1.25,.7,fract(cell.y)); c+=lc*pic*on*lv*smoothstep(.03,.30,gl)*(shop?1.15:.95)*uN; } }
  }
  o=vec4(show(haze(murk(c),vP)),1.); }`;
// ---------- ground
export const landV = COMMON + V + FLIP + /* glsl */ `in vec4 aP; uniform float uSc; out vec3 vP; out vec3 vN; void main(){ vP=aP.xyz*uSc+vec3(0.,-100.,0.); vN=oct(aP.w); gl_Position=projectionMatrix*modelViewMatrix*vec4(mir(vP),1.); }`;
export const landF = COMMON + MURK + /* glsl */ `
uniform sampler2D uMat; uniform sampler2D uRoad; uniform sampler2D uFar; uniform sampler2D uOrt; uniform sampler2DArray uT; in vec3 vP; in vec3 vN; out vec4 o;
vec3 mt(vec2 u,float l,vec2 x,vec2 y){ return lin(textureGrad(uT,vec3(u,l),x,y).rgb)*2.; }
const vec3 PAVE=vec3(.300,.290,.268), ROAD=vec3(.112,.111,.113), KERB=vec3(.40,.385,.355);
void main(){ ${CLIP} vec2 p=vP.xy, dx=dFdx(p), dy=dFdy(p); float d=length(vP-uCam); vec3 c;
#ifdef FAR
  // the streets further out: the same photographed surfaces, laid out from the road records; the aerial photo only lends its colour in the distance
  vec3 g=lin(texture(uOrt,(p+6000.)/12000.).rgb); float l=dot(g,vec3(.33)); g=(mix(vec3(l),g,1.2)*1.1+.012)*vec3(1.04,1.,.93); float t=smoothstep(900.,2600.,d); c=g; vec2 e=abs(p);
  if(t<1.&&max(e.x,e.y)<4090.){ vec3 m=texture(uFar,(p+4096.)/8192.).rgb; float rd=smoothstep(.32,.62,m.g), gr=smoothstep(.38,.62,m.r); vec3 n=PAVE*mt(p/3.,1.,dx/3.,dy/3.)*mix(.72,1.1,m.b); if(gr>0.) n=mix(n,vec3(.052,.080,.026)*mt(p/9.,2.,dx/9.,dy/9.)*mix(.8,1.15,m.b),gr); if(rd>0.) n=mix(n,ROAD*mt(p/1.9,0.,dx/1.9,dy/1.9),rd); c=mix(n,g,t); }
  c*=SUNL*uSun.z*.92+SKYL+(uN>0.?lampAt(p,dx,dy)*.80*uN:vec3(0.));
#else
  vec3 nrm=normalize(vN), gn=normalize(cross(dFdx(vP),dFdy(vP))); gn*=sign(gn.z+1e-6); float ao, s=sunAt(vP+vec3(0.,0.,.25),ao), steep=smoothstep(.86,.70,gn.z); vec2 wh=normalize(vN.xy+gn.xy*.35+1e-5); nrm=normalize(mix(nrm,vec3(wh,.12),steep));
  if(steep<1.){ vec2 q=(p+vec2(1600.,1700.))/3200.; vec4 m=texture(uMat,q);
#ifdef ROADS
    m.a=texture(uRoad,q).r;
#endif
    m.a=clamp((m.a-.1608)/.8392,0.,1.); float aa=clamp(length(dx)*.35,.02,.25), n1=texture(uT,vec3(p*.021,6.)).r, sl=.90+.20*n1;
    float road=smoothstep(.5-aa,.5+aa,m.a), kerb=smoothstep(.33-aa,.33+aa,m.a)*(1.-road), gr=smoothstep(.5-aa,.5+aa,m.r), sa=smoothstep(.5-aa,.5+aa,m.g), rd=smoothstep(.45,.55,m.b), low=smoothstep(5.0,4.5,vP.z);
    c=PAVE*mt(p/3.,1.,dx/3.,dy/3.); if(low>0.) c=mix(c,vec3(.235,.225,.205)*mt(p/1.6,8.,dx/1.6,dy/1.6),low);
    if(sa>.003) c=mix(c,vec3(.49,.415,.295)*mt(p/2.2,3.,dx/2.2,dy/2.2),sa);
    if(gr>.003){ vec3 g=mt(p/2.7,2.,dx/2.7,dy/2.7); if(d<220.) g=mix(g,mt(p.yx/6.7+.3,2.,dx.yx/6.7,dy.yx/6.7),.4*(1.-smoothstep(90.,220.,d))); g*=mix(vec3(.084,.116,.038),vec3(.108,.132,.048),n1); g*=1.+.05*smoothstep(-.12,.12,sin((p.x*.713-p.y*.701)*.9))-.025; c=mix(c,g,gr); }
    if(rd>.003) c=mix(c,vec3(.36,.10,.065)*mt(p/2.,1.,dx/2.,dy/2.),rd);
    c=mix(c,KERB,kerb*(1.-gr*.7)*.8); if(road>.003) c=mix(c,ROAD*mt(p/1.9,0.,dx/1.9,dy/1.9),road); c*=sl; }
  if(steep>0.){ float wa=floor(atan(wh.x,-wh.y)*2.5464791+.5)*.39269908; vec2 t=vec2(cos(wa),sin(wa)), u=vec2(dot(p,t),vP.z); vec3 w=vec3(.43,.385,.31)*lin(texture(uT,vec3(u/3.9,4.)).rgb)*2.*mix(.60,1.,smoothstep(.2,2.6,vP.z)); w=mix(w,vec3(.10,.115,.06),(1.-smoothstep(.15,.9,vP.z))*.8); c=mix(c,w,steep); }
  c*=SUNL*max(dot(nrm,uSun),0.)*s+SKYL*(.6+.4*nrm.z)*mix(.42,1.,ao)+vec3(.05,.04,.028)*DAY+(uN>0.?lampAt(p,dx,dy)*(steep>.5?.27:.80)*uN:vec3(0.));
#endif
  o=vec4(show(haze(murk(c),vP)),1.); }`;
export const plazaV = COMMON + V + /* glsl */ `in vec3 position; in vec2 uv; out vec3 vP; out vec2 vUv; void main(){ vP=position; vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z-=.00008*gl_Position.w; }`;
export const plazaF = COMMON + /* glsl */ `uniform sampler2DArray uT; in vec3 vP; in vec2 vUv; out vec4 o; void main(){ float ao, s=sunAt(vP+vec3(0.,0.,.3),ao), n=texture(uT,vec3(vP.xy*.07,6.)).r; vec3 c=lin(texture(uT,vec3(vUv,5.)).rgb)*mix(1.,n*n*4.,.08); vec3 v=normalize(vP-uCam); vec3 r=reflect(v,vec3(0.,0.,1.)); c=c*(SUNL*uSun.z*s+SKYL*mix(.5,1.,ao)+(uN>0.?lampAt(vP.xy,dFdx(vP.xy),dFdy(vP.xy))*.85*uN:vec3(0.)))+skyBase(r)*.10*pow(1.-max(-v.z,0.),4.); o=vec4(show(haze(c,vP)),1.); }`;
export const crossV = COMMON + V + /* glsl */ `in vec3 position; in vec4 iP; in vec4 iS; out vec3 vP; out vec2 vQ; void main(){ float a=iS.x/32767.*3.14159265; vec2 d=vec2(cos(a),sin(a)), n=vec2(-d.y,d.x); float w=iP.w*.01; vQ=vec2(position.x*w*.5,position.y*1.5); vP=vec3(iP.xy*.0625+vec2(0.,-100.)+n*vQ.x+d*vQ.y,iP.z*.0625+.05); gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.); gl_Position.z-=.00035*gl_Position.w; }`;
export const crossF = COMMON + /* glsl */ `uniform sampler2DArray uT; in vec3 vP; in vec2 vQ; out vec4 o; void main(){ float w=fwidth(vQ.x), s=abs(fract(vQ.x)-.5), a=1.-smoothstep(.25-w,.25+w,s); if(w>.6) a=.5; float n=texture(uT,vec3(vP.xy*.4,6.)).r; float ao, q=sunAt(vP+vec3(0.,0.,.25),ao); vec3 c=vec3(.60)*(SUNL*uSun.z*q+SKYL*mix(.42,1.,ao)+(uN>0.?lampAt(vP.xy,dFdx(vP.xy),dFdy(vP.xy))*.80*uN:vec3(0.))); o=vec4(show(haze(c,vP)),a*smoothstep(.22,.5,n)*.88*(1.-smoothstep(350.,520.,length(vP-uCam)))); }`;
// ---------- the tower: every corner carries its own traced sunlight and skylight, for both sides of the iron
export const towerV = COMMON + V + FLIP + /* glsl */ `
in vec4 aP; in vec4 aQ; in vec2 aR; in vec2 aG; uniform vec3 uMid; out vec3 vP; out vec2 vUv; out vec4 vL; out vec2 vG; flat out vec3 vN; flat out vec2 vK;
void main(){ vec4 u=mod(aQ+65536.,65536.); float k=mod(aP.w+65536.,65536.); vP=aP.xyz*.01+uMid; vUv=aQ.xy/256.; vL=vec4(mod(u.z,256.),floor(u.z/256.),mod(u.w,256.),floor(u.w/256.))/255.; vL*=vL; vG=aG; vN=oct(aR.x); vK=vec2(mod(k,256.),floor(k/256.)*.01); gl_Position=projectionMatrix*modelViewMatrix*vec4(mir(vP),1.); }`;
export const towerF = COMMON + MURK + /* glsl */ `
uniform sampler2DArray uI; in vec3 vP; in vec2 vUv; in vec4 vL; in vec2 vG; flat in vec3 vN; flat in vec2 vK; out vec4 o;
void main(){ ${CLIP} vec3 v=vP-uCam; float d=length(v); v/=d; float s=dot(v,vN)<0.?1.:-1., L=vK.x; vec3 n=vN*s; vec2 l=s>0.?vL.xy:vL.zw; l.y=max(l.y,.20); vec3 c; float al=1.;
  vec3 li=SUNL*max(dot(n,uSun),0.)*l.x+SKYL*l.y*(.70+.30*n.z)*1.25+(vec3(.20,.17,.125)*(.55-.45*n.z)*mix(.55,1.,l.y)*smoothstep(330.,0.,vP.z)*1.25+vec3(.24,.205,.150)*max(-n.z,0.)*smoothstep(150.,20.,vP.z)+vec3(.050,.045,.036)*smoothstep(140.,20.,vP.z))*DAY;
  if(uN>0.){ float gq=s>0.?vG.x:vG.y; gq*=gq; float gb=gq*mix(1.,1.8,smoothstep(300.,1500.,d)); gb=gb/(1.+gb*1.5*smoothstep(160.,20.,d)+gb*.35); li+=(vec3(16.5,6.7,1.75)*gb+vec3(.62,.28,.075)*smoothstep(-.1,.5,gq+.12))*uTower.x*uN+lampLod(vP.xy,1.)*.22*exp(-max(vP.z-12.,0.)/9.)*uN; } vec3 r=reflect(v,n); float sp=pow(max(dot(r,uSun),0.),14.)*l.x*(1.-uN);
  if(L>15.5){ if(L<16.5||L>17.5){ float m=smoothstep(.055,.03,abs(fract(vUv.x)-.5)*-1.+.5)+smoothstep(.05,.03,min(vUv.y,1.-vUv.y)); m=min(m,1.); vec3 g=L>17.?vec3(.085,.018,.016):vec3(.03,.04,.045); vec3 e=skyBase(vec3(r.xy,abs(r.z)))*mix(.35,1.,l.y); c=mix(g*li+e*(.10+.75*pow(1.-max(-dot(v,n),0.),4.)),(L>17.?vec3(.16,.03,.026):vec3(.30,.20,.12))*li,m); if(uN>0.) c+=(1.-m)*vec3(1.,.66,.32)*mix(.10,.42,h21(floor(vUv*vec2(1.,1.))+vK.y))*uN; } else c=vec3(.72,.71,.68)*li; }
  else { vec4 t=texture(uI,vec3(vUv,L)); vec2 w=max(abs(dFdx(vUv)),abs(dFdy(vUv))); float lod=log2(max(max(w.x,w.y)*512.,1.)); float sharp=clamp((t.a-.45)/max(fwidth(t.a),.10)+.5,0.,1.); al=mix(sharp,t.a,smoothstep(1.2,3.6,lod));
    if(L>9.5&&L<13.5) c=vec3(.80,.55,.17)*li*1.15+vec3(1.,.75,.3)*sp*.6; else { vec3 paint=L>13.5&&L<14.5?vec3(.60,.53,.42):mix(vec3(.300,.208,.128),vec3(.332,.236,.150),smoothstep(0.,300.,vP.z)); float g=lin(t.rgb).g*2.05; g=mix(g,.98,smoothstep(2.5,5.,lod)); c=paint*vK.y*g*li+vec3(1.,.85,.62)*sp*.16*step(L,13.5); } }
  if(al<.06) discard; o=vec4(show(haze(murk(c),vP)),al); }`;
// ---------- bridges, statues, domes
export const modelV = COMMON + V + FLIP + /* glsl */ `
in vec4 aP; in vec4 aQ; uniform vec3 uMid; uniform float uSc; out vec3 vP; out vec3 vN; out vec4 vC; flat out float vK; out float vS;
void main(){ vec4 q=mod(aQ+65536.,65536.); vP=aP.xyz/32767.*uSc+uMid; vK=mod(aP.w+65536.,65536.); vec4 c=vec4(mod(q.x,256.),floor(q.x/256.),mod(q.y,256.),floor(q.y/256.))/255.; vC=vec4(c.rgb*c.rgb,c.a); vN=oct(q.z); vS=q.w/255.; gl_Position=projectionMatrix*modelViewMatrix*vec4(mir(vP),1.); }`;
export const modelF = COMMON + MURK + /* glsl */ `
uniform sampler2DArray uT; in vec3 vP; in vec3 vN; in vec4 vC; flat in float vK; in float vS; out vec4 o;
void main(){ ${CLIP} vec3 n=normalize(vN), v=normalize(vP-uCam); float ao=1., s=1.; if(vP.x>-1600.&&vP.x<1600.&&vP.y>-1700.&&vP.y<1500.) s=mix(1.,towerShade(vP),1.); s*=vS; vec3 al=vC.rgb; float up=abs(n.z); vec2 t=normalize(vec2(-n.y,n.x)+1e-5); vec2 u=vec2(dot(vP.xy,t),vP.z);
  float st=texture(uT,vec3(vP.xy*.05+vP.z*.03,6.)).r; al*=mix(1.,st*st*4.,.12);
  if(vK==1.){ if(up<.7) al*=lin(texture(uT,vec3(u/3.,9.)).rgb)*2.; al*=mix(.62,1.,smoothstep(-.2,2.4,vP.z)); float w=texture(uT,vec3(u*vec2(.09,.05),7.)).r; al*=mix(1.,w*w*4.,.18); }
  else if(vK==0.&&up>.9){ float dk=max(al.r,max(al.g,al.b)); al*=lin(texture(uT,vec3(vP.xy/(dk<.2?1.9:3.),dk<.2?0.:1.)).rgb)*2.; }
  else if(vK==4.) al*=lin(texture(uT,vec3(vP.xy/3.,1.)).rgb)*2.; 
#ifdef HOLES
  else if(vK==5.){ vec2 q=fract(u*vec2(1.6,1.1)); if(up<.5&&length(q-.5)<.24+.08*sin(atan(q.y-.5,q.x-.5)*4.)&&length(fwidth(u))<.12) discard; }
#endif
  else if(vK==7.){ float b=smoothstep(.40,.46,abs(fract(u.x*.55+u.y*.12)-.5)); al=mix(vec3(.035,.06,.065),al,b); }
  vec3 r=reflect(v,n), e=skyBase(vec3(r.xy,abs(r.z))); vec3 c=al*(SUNL*max(dot(n,uSun),0.)*s+SKYL*vC.a*(.66+.34*n.z)*1.12+vec3(.17,.145,.10)*(.6-.4*n.z)*vC.a*DAY); if(uN>0.){ vec3 g=lampLod(vP.xy+n.xy*1.5,1.); c+=al*g*(.30+.22*max(-n.z,0.))*exp(-max(vP.z-15.,0.)/9.)*mix(.4,1.,vC.a)*mix(1.,.10,smoothstep(.2,.8,n.z)*smoothstep(12.,15.,vP.z))*mix(.16,1.,smoothstep(2.5,7.5,vP.z))*uN; if(vK==2.) c+=vC.rgb*vec3(1.,.80,.50)*(.55+.45*max(-n.z,0.))*mix(.35,1.,vC.a)*.95*uN; else if(vP.z>30.&&distance(vP.xy,vec2(1322.5,-383.1))<60.) c+=al*vec3(1.,.72,.40)*.55*uN; }
  if(vK==2.) c+=vC.rgb*(e*.60*vC.a+vec3(1.,.88,.62)*1.3*s*pow(max(dot(r,uSun),0.),20.)*(1.-uN)); else if(vK==3.) c+=vec3(.10)*s*pow(max(dot(r,uSun),0.),18.)*(1.-uN)+e*.03; else if(vK==6.||vK==7.) c+=e*(.05+.8*pow(1.-max(-dot(v,n),0.),5.))*vC.a*(vK==7.?.35:1.);
  o=vec4(show(haze(murk(c),vP)),1.); }`;
// ---------- dormer windows and chimney stacks
export const dormV = COMMON + V + FLIP + FADE + /* glsl */ `
in vec3 position; in vec3 normal; in float part; in vec4 iP; in vec4 iS; out vec3 vP; out vec3 vN; out vec2 vQ; flat out vec2 vK;
void main(){ float a=iS.x/32767.*3.14159265, s=iS.z*.001; vec2 n=vec2(cos(a),sin(a)), t=vec2(-n.y,n.x); vec3 p=position*vec3(.66,1.,1.95*max(s,.62))*seenSize(2.2,distance(vec3(iP.xy*.0625+vec2(0.,-100.),iP.z*.0625),uCam)); vQ=position.xz; vP=vec3(iP.xy*.0625+vec2(0.,-100.)+t*p.x+n*p.y,iP.z*.0625+p.z); vN=vec3(t*normal.x+n*normal.y,normal.z); vK=vec2(part,mod(iS.w,97.)); gl_Position=projectionMatrix*modelViewMatrix*vec4(mir(vP),1.); }`;
export const dormF = COMMON + MURK + /* glsl */ `
in vec3 vP; in vec3 vN; in vec2 vQ; flat in vec2 vK; out vec4 o;
void main(){ vec3 n=normalize(vN), v=normalize(vP-uCam); float ao, s=sunAt(vP+n*1.+vec3(0.,0.,.5),ao); vec3 al=vec3(.34,.375,.405); float gl=0.; if(vK.x>.5){ vec2 q=vQ; al=vec3(.62,.60,.55); vec2 e=abs(vec2(q.x,q.y-.50)); float fw=fwidth(q.x); if(e.x<.66&&e.y<.42){ gl=1.; float m=min(min(.66-e.x,abs(q.x)),min(.42-e.y,min(abs(q.y-.36),abs(q.y-.64)))); gl=smoothstep(.035-fw*.5,.05+fw*.5,m); if(q.y<.40&&fract(q.x*7.)<.22) gl*=.55; } }
  vec3 li=SUNL*max(dot(n,uSun),0.)*s+SKYL*(.66+.34*n.z)*mix(.55,1.,ao); vec3 r=reflect(v,n); vec3 c=al*li; c=mix(c,vec3(.02)+skyBase(vec3(r.xy,abs(r.z)))*(.10+.8*pow(1.-max(-dot(v,n),0.),5.)),gl); if(uN>0.) c+=vec3(1.,.64,.31)*step(.80,h21(vec2(vK.y,vK.y*1.7)))*mix(.18,.60,fract(vK.y*.37))*gl*uN; o=vec4(show(haze(murk(c),vP)),1.); }`;
export const chimV = COMMON + V + FLIP + FADE + /* glsl */ `
in vec3 position; in vec3 normal; in float part; in vec4 iP; in vec4 iS; out vec3 vP; out vec3 vN; out vec2 vQ; flat out vec2 vK;
void main(){ float a=iS.x/32767.*3.14159265, L=iP.w*.01, sd=iS.w; vec2 t=vec2(cos(a),sin(a)), n=vec2(-t.y,t.x); float H=1.15+fract(sd*.137)*.9; vec3 p=vec3(position.x*L*.5,position.y*(part>.5?.12:.27),part>.5?H+position.z*.62:position.z*H)*seenSize(L*1.15,distance(vec3(iP.xy*.0625+vec2(0.,-100.),iP.z*.0625),uCam)); vQ=vec2(position.x*L*.5,position.z); vP=vec3(iP.xy*.0625+vec2(0.,-100.)+t*p.x+n*p.y,iP.z*.0625+p.z); vN=vec3(t*normal.x+n*normal.y,normal.z); vK=vec2(part,sd); gl_Position=projectionMatrix*modelViewMatrix*vec4(mir(vP),1.); }`;
export const chimF = COMMON + MURK + /* glsl */ `
in vec3 vP; in vec3 vN; in vec2 vQ; flat in vec2 vK; out vec4 o;
void main(){ vec3 n=normalize(vN), al=mix(vec3(.56,.52,.44),vec3(.36,.19,.125),step(.62,fract(vK.y*.317))); float al2=1.; if(vK.x>.5){ float x=vQ.x/.33, i=floor(x), f=fract(x)-.5, h=.62+.38*h21(vec2(i,vK.y)), w=fwidth(x); al2=1.-smoothstep(.36-w*.5,.36+w*.5,abs(f)*(1.+.18*vQ.y)); if(w>.7) al2=.72; if(vQ.y>h||al2<.08) discard; al=mix(vec3(.46,.155,.070),vec3(.33,.12,.065),h21(vec2(i,vK.y+3.))); float b=clamp(f/.36,-1.,1.); n=normalize(n*sqrt(max(1.-b*b,.0))+vec3(-n.y,n.x,0.)*b); al*=mix(1.,.45,smoothstep(h-.12,h-.06,vQ.y)*step(vQ.y,h-.02)); } else al*=mix(.72,1.,step(vQ.y,.90))*mix(.8,1.,vQ.y);
  float ao, s=sunAt(vP+vec3(0.,0.,1.1),ao); vec3 c=al*(SUNL*max(dot(n,uSun),0.)*s+SKYL*(.66+.34*n.z)); o=vec4(show(haze(murk(c),vP)),al2); }`;
export const lampV = COMMON + V + FADE + /* glsl */ `in vec3 position; in vec3 normal; in float part; in vec4 iP; out vec3 vP; out vec3 vN; flat out float vK; void main(){ float hp=iP.w*.01; vP=vec3(iP.xy*.0625+vec2(0.,-100.),iP.z*.0625)+position*vec3(vec2(mix(.75,1.,clamp(hp/6.8,0.,1.))),hp/6.85)*seenSize(hp*.36,distance(vec3(iP.xy*.0625+vec2(0.,-100.),iP.z*.0625),uCam)); vN=normal; vK=part; gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.); }`;
export const lampF = COMMON + /* glsl */ `in vec3 vP; in vec3 vN; flat in float vK; out vec4 o; void main(){ vec3 n=normalize(vN); float ao, s=sunAt(vP,ao); vec3 al=vK>.5?vec3(.66,.64,.58):vec3(.030,.040,.036); o=vec4(show(haze(al*(SUNL*max(dot(n,uSun),0.)*s+SKYL*(.7+.3*n.z))+(uN>0.?(vK>.5?vec3(1.9,1.35,.80):al*lampLod(vP.xy,1.)*.5)*uN:vec3(0.)),vP)),1.); }`;
// ---------- trees: pictures of fully modelled trees, taken from 12 directions and 2 heights in this same sunlight
export const treeV = COMMON + V + FLIP + FADE + /* glsl */ `
in vec3 position; in vec4 iP; in vec4 iS; uniform float uSize[7]; uniform vec2 uHull[84]; out vec2 vQ; out float vS; flat out vec4 vHz; out vec3 vGl; flat out vec4 vF; out vec3 vP; flat out vec3 vT; flat out float vE; flat out vec2 vH;
void main(){ vec2 c=iP.xy*.0625+vec2(0.,-100.); float h=iP.w*.01, sp=iS.y, s=iS.z*.001, zb=iP.z*.0625; h*=seenSize(h*(sp==4.?.8:1.),distance(vec3(c,zb+h*.5),uCam)); vec3 C=vec3(c,zb+h*.5), v=uCam-C; float d=length(v); v/=d; float a=atan(v.y,v.x)/6.2831853*12.; a=mod(a+12.,12.); float f=floor(a), el=clamp(asin(clamp(v.z,-1.,1.))*57.2958,0.,62.);
  vF=vec4(f,mod(f+1.,12.),sp*2.,smoothstep(.28,.72,a-f)); vE=smoothstep(24.,30.,el+(s-.5)*6.);
#ifndef LEAFY
  vE=step(.5,vE); vF.w=step(.5,a-f);
#endif
  float e=el/57.2958, R=h*uSize[int(sp)]*.5; vec2 r=normalize(vec2(-v.y,v.x)+1e-6); vec3 up=vec3(-normalize(v.xy+1e-6)*sin(e),cos(e)); vec2 q=uHull[int(sp)*12+int(position.z+.5)]; vQ=q;
  float sw=max(q.y,0.); vec3 p=C+vec3(r,0.)*(q.x*R+sw*sw*h*.010*sin(uTime*1.1+c.x*.11+c.y*.07+s*6.))+up*q.y*R; vP=p; vH=vec2(zb,h); vT=(sp==3.||sp==6.?vec3(1.):mix(vec3(.84,.90,.84),vec3(1.20,1.10,.90),fract(s*7.31)))*mix(.88,1.10,s); gl_Position=projectionMatrix*modelViewMatrix*vec4(mir(p),1.);
  vGl=vec3(0.); if(uN>0.){ float u=max(p.z-zb-5.5,0.)/4.5; vGl=lampLod(p.xy,2.)*(.60/(1.+u*u)+.02)*uN; } float ao; vS=sunAt(vec3(p.xy,max(p.z,zb+h*.55)+2.2),ao); v=-v; v.z=max(v.z,.015); vHz=vec4(skyBase(v)*vec3(.98,.985,1.),1.-exp(-pow(d*.000088,1.35))); }`;
export const treeF = COMMON + MURK + /* glsl */ `
uniform sampler2D uPl; in vec2 vQ; flat in vec4 vF; in vec3 vP; flat in vec3 vT; flat in float vE; flat in vec2 vH; in float vS; flat in vec4 vHz; in vec3 vGl; out vec4 o; const vec2 G=vec2(12.,14.);
void main(){ ${CLIP} vec2 u=vQ*.492+.5, gx=dFdx(u)/G, gy=dFdy(u)/G;
#ifdef LEAFY
  float r0=vF.z+step(1.,vE); vec4 t=textureGrad(uPl,(vec2(vF.w<1.?vF.x:vF.y,r0)+u)/G,gx,gy); if(vF.w>0.&&vF.w<1.) t=mix(t,textureGrad(uPl,(vec2(vF.y,r0)+u)/G,gx,gy),vF.w);
  if(vE>0.&&vE<1.) t=mix(t,textureGrad(uPl,(vec2(vF.w<.5?vF.x:vF.y,vF.z+1.)+u)/G,gx,gy),vE);
#else
  vec4 t=textureGrad(uPl,(vec2(mix(vF.x,vF.y,vF.w),vF.z+vE)+u)/G,gx,gy);
#endif
  float px=max(length(gx),length(gy))*3072., al=t.a*(1.+clamp(log2(max(px,1.)),0.,4.)*.22); float w=max(fwidth(al),.12); al=clamp((al-.42)/w+.5,0.,1.); if(al<.08) discard; vec3 tl=lin(t.rgb); float bk=1.-smoothstep(.30,.52,(tl.g-tl.b)/max(tl.g,.004)); vec3 tc=mix(tl*vT*1.62,tl*vec3(.66,.60,.50),bk); tc*=mix(vec3(.48,.54,.64),vec3(1.),vS)*mix(.80,1.,clamp((vP.z-vH.x)/vH.y*1.6,0.,1.)); if(uN>0.) tc=tc*mix(vec3(1.),vec3(.022,.031,.056),uN)+mix(vec3(dot(tl,vec3(.3,.6,.1))),tl,.78)*vT*vec3(1.35,1.30,1.05)*vGl; o=vec4(show(mix(murk(tc),vHz.rgb,vHz.a)),al); }`;
// ---------- sky and water
export const skyV = COMMON + /* glsl */ `in vec3 position; uniform mat4 uInv; out vec3 vD; void main(){ gl_Position=vec4(position.xy,.99999,1.); vec4 p=uInv*vec4(position.xy,1.,1.); vD=p.xyz/p.w-uCam; }`;
export const skyF = COMMON + /* glsl */ `uniform sampler2D uCloud; in vec3 vD; out vec4 o;
void main(){ vec3 d=normalize(vD), u=vec3(d.xy,abs(d.z)); vec3 c=skyBase(vec3(d.xy,d.z<0.?-d.z*mix(1.,.08,uN):d.z)); float el=asin(clamp(u.z,0.,1.))/1.5707963; vec2 q=vec2(atan(u.y,u.x)/6.2831853+uTime*.00030,pow(max(el,.0005),.7407)); vec4 t=textureLod(uCloud,q,0.); float s=max(dot(u,uSun),0.);
  vec3 cl=mix(mix(vec3(.56,.62,.70),vec3(1.26,1.21,1.12),smoothstep(.45,.95,t.g))+vec3(1.,.75,.5)*pow(s,12.)*.5,vec3(.026,.026,.036)+vec3(.024,.014,.008)*exp(-u.z*5.),uN); float cv=t.r*.80*smoothstep(0.,.10,u.z); c=mix(c,cl,cv); c+=vec3(4.2,3.45,2.4)*smoothstep(.99955,.9998,s)*(1.-cv*.6)*(1.-uN); if(uN>0.&&u.z>.05){ vec2 g=vec2(atan(u.y,u.x)*190.,asin(u.z)*230.); vec2 i=floor(g), f=fract(g)-.5; float h=h21(i); if(h>.9955){ vec2 o_=vec2(h21(i+3.),h21(i+7.))*.6-.3; float w=max(fwidth(g.y),.05); c+=vec3(.85,.90,1.)*.12*(h-.9955)*220.*smoothstep(w*1.6,0.,length(f-o_))*smoothstep(.05,.30,u.z)*(1.-cv)*uN; } } o=vec4(show(c),1.); }`;
export const waterV = COMMON + V + /* glsl */ `in vec3 position; out vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
export const waterF = COMMON + /* glsl */ `uniform sampler2D uRip; in vec3 vP; out vec4 o;
void main(){ vec3 v=uCam-vP; float d=length(v); v/=d; vec2 p=vP.xy; vec2 a=texture(uRip,p*.021+vec2(uTime*.017,uTime*.011)).rg-.5, b=texture(uRip,p.yx*.0063+vec2(-uTime*.006,uTime*.009)).rg-.5, c=vec2(0.); if(d<700.) c=texture(uRip,p*.085-vec2(uTime*.044,-uTime*.035)).rg-.5;
  float am=1./(1.+d*.0018); vec2 g=(a*.17+b.yx*.13+c*.22*exp(-d*.006))*am; vec3 n=normalize(vec3(-g,1.)); float nv=max(dot(n,v),0.); float F=min(.02+.98*pow(1.-nv,5.),.88); vec3 r=reflect(-v,n), r0=vec3(-v.xy,v.z); r.z=abs(r.z); float ao, sh=sunAt(vec3(p+g*1.5,.1),ao);
  float sil=texture(uRip,p*.0011).b; vec3 deep=mix(vec3(.016,.092,.150),vec3(.030,.128,.180),sil)*(.55+.62*sh); deep=mix(deep*mix(1.,.05,uN),skyBase(vec3(0.,0.,1.))*.12,.22); vec3 wh=haze(deep,vP); float hz=1.-exp(-pow(d*.000088,1.35)); float al=mix(1.-F,1.,hz*.65);
  vec3 s=show(wh)*al+(show(skyBase(r))-show(skyBase(r0)))*F*1.5; float sp=max(dot(r,uSun),0.); sp=(pow(sp,420.)*1.5+pow(sp,46.)*.13)*sh*(1.-uN); float cut=smoothstep(.004,.085,dot(g,normalize(v.xy)))*.66*(1.-hz); cut=max(cut,1.-uWet.x*(1.-smoothstep(uWet.y*.45,uWet.y*.9,d))); s=mix(s,mix(show(wh),show(skyBase(r)),F),cut); al=mix(al,1.,cut); s+=vec3(1.,.84,.62)*min(sp*1.6,1.)*(1.-hz); o=vec4(max(s,0.),al); }`;
export const poolV = COMMON + V + /* glsl */ `in vec4 position; out vec3 vP; flat out float vK; void main(){ vP=position.xyz; vK=position.w; gl_Position=projectionMatrix*modelViewMatrix*vec4(position.xyz,1.); gl_Position.z-=.00005*gl_Position.w; }`;
export const poolF = COMMON + /* glsl */ `uniform sampler2D uRip; in vec3 vP; flat in float vK; out vec4 o; void main(){ vec3 v=normalize(vP-uCam); vec2 p=vP.xy; float d=length(vP-uCam); vec2 g=(texture(uRip,p*.09+uTime*vec2(.03,.02)).rg-.5)*.20+(texture(uRip,p.yx*.031-uTime*.012).rg-.5)*.12; g*=(vK>.5?1.3:.55)/(1.+d*.004); vec3 n=normalize(vec3(-g,1.)), r=reflect(v,n); r.z=abs(r.z); float F=.02+.98*pow(1.-max(-dot(v,n),0.),5.); float ao, s=sunAt(vP+vec3(0.,0.,.2),ao);
  vec3 c=(vK>.5?vec3(.120,.290,.215):vec3(.050,.075,.040))*(SUNL*.5*s+SKYL*.8*mix(.5,1.,ao)); c=mix(c,skyBase(r)*mix(.55,1.,ao),F)+vec3(1.,.85,.6)*pow(max(dot(r,uSun),0.),260.)*2.*s*(1.-uN); if(uN>0.&&vK>.5) c+=vec3(.012,.040,.042)*uN; o=vec4(show(haze(c,vP)),1.); }`;
// ---------- fountains: each jet is thrown along a true arc and thins out into spray
export const jetV = COMMON + V + /* glsl */ `in vec3 position; in vec4 iA; in vec4 iB; out vec2 vQ; out vec3 vP; flat out vec2 vK; out float vT;
void main(){ float t=position.y; bool can=iB.w>0.; vec3 p; float w; if(can){ float V=26.5+1.2*sin(iA.x*7.+uTime*.7), T=2.*V*sin(iB.w)/9.81*1.12, q=t*T; vec2 h=normalize(iB.xy)*V*cos(iB.w)*q*(1.-.07*q); p=iA.xyz+vec3(h,V*sin(iB.w)*q-4.905*q*q); w=.16+1.25*t+.75*t*t; } else { float H=iA.w*(1.+.05*sin(uTime*2.+iA.x)); p=iA.xyz+vec3(0.,0.,t*H); w=.14+.42*t*(1.2-t*.55); }
  vec3 v=normalize(p-uCam), ax=can?normalize(vec3(iB.xy*cos(iB.w),sin(iB.w)*(1.-2.*t))):vec3(0.,0.,1.), s=normalize(cross(ax,v)); p+=s*position.x*w; vQ=vec2(position.x,t); vT=t; vP=p; vK=vec2(iA.x+iA.y,can?1.:0.); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
export const jetF = COMMON + /* glsl */ `uniform sampler2D uRip; in vec2 vQ; in vec3 vP; flat in vec2 vK; in float vT; out vec4 o; void main(){ float sp=vK.y>.5?1.15:2.4; vec2 u=vec2(vQ.x*.16+vK.x*.37,vT*(vK.y>.5?1.7:.6)-uTime*sp*(vK.y>.5?.36:.42)); float n=texture(uRip,u).b*.6+texture(uRip,u*vec2(2.7,2.3)).b*.4; float e=1.-vQ.x*vQ.x, a=smoothstep(.12,.75,e*(.42+n*.95)-(vK.y>.5?.30*vT:.36*vT*vT)); a*=vK.y>.5?mix(.80,.20,smoothstep(.0,.8,vT))*smoothstep(1.,.94,vT):mix(.85,.45,vT)*smoothstep(1.,.90,vT); float ao, s=sunAt(vP+vec3(0.,0.,2.),ao); vec3 v=normalize(vP-uCam); vec3 c=vec3(.80,.86,.88)*(SUNL*(.42+.55*pow(max(dot(v,uSun),0.),3.))*s+SKYL*.95)+vec3(.78,.86,1.)*mix(.44,.17,vT)*uN; if(a<.01) discard; o=vec4(show(haze(c,vP)),a); }`;

// ---------- the lights themselves: small soft discs, never smaller than a dot on the screen. Upside down they stretch into the streaks lamps draw on water.
export const glintV = COMMON + V + FADE + /* glsl */ `
in vec3 position; in vec4 iP; in vec4 iS; uniform vec2 uPx; uniform vec3 uGrid; uniform float uMirror; out vec2 vQ; flat out vec3 vC;
vec3 warm(float k){ return k<200.?vec3(1.5,.80,.22):k<250.?mix(vec3(1.5,.80,.22),vec3(1.32,.92,.44),(k-200.)/50.):k<300.?mix(vec3(1.32,.92,.44),vec3(1.20,.95,.62),(k-250.)/50.):mix(vec3(1.20,.95,.62),vec3(1.,1.,.92),clamp((k-300.)/110.,0.,1.)); }
void main(){ vec3 p=vec3(iP.xy*uGrid.x+vec2(0.,uGrid.y),iP.z*uGrid.x); float s=iP.w*.01, d=distance(p,uCam), k=seenSize(s,d); p+=normalize(uCam-p)*min(.6,d*.3); if(uMirror>0.) p.z=-p.z; vec4 c=projectionMatrix*modelViewMatrix*vec4(p,1.); float px=projectionMatrix[1][1]*uPx.y*.5/max(c.w,.1), r=(.20+.13*s)*px, R=max(r*4.2,uPx.x*2.7);
  float e=clamp(r/(uPx.x*.55),.55,1.)*mix(.62,1.35,clamp(s*.5,0.,1.)); vec2 z=uMirror>0.?vec2(R*.8,min(R*mix(7.,3.,clamp(uCam.z/90.,0.,1.)),uPx.y*.16)):vec2(R); vQ=position.xy; vC=warm(iS.y)*e*k*uN*(uMirror>0.?.50:1.)*exp(-pow(d*.000088,1.35)); c.xy+=position.xy*z*2./vec2(uPx.y*projectionMatrix[1][1]/projectionMatrix[0][0],uPx.y)*c.w; c.z-=.00015*c.w; gl_Position=k>.01&&c.w>.5&&uN>0.?c:vec4(2.,2.,2.,1.); }`;
export const glintF = COMMON + /* glsl */ `uniform float uMirror; in vec2 vQ; flat in vec3 vC; out vec4 o; void main(){ float q=dot(vQ,vQ); if(q>1.) discard; float a=uMirror>0.?exp(-vQ.x*vQ.x*7.-vQ.y*vQ.y*3.)*(.55+.45*sin(vQ.y*23.+uTime*3.+vC.r*40.)):exp(-q*26.)*1.25+exp(-q*5.)*.16*(1.-q); o=vec4(vC*a,0.); }`;
// twenty thousand flash bulbs on the real tower; each blinks for a moment, at its own time
export const sparkV = COMMON + V + /* glsl */ `
in vec3 position; in vec4 iP; uniform vec2 uPx; uniform vec3 uMid; uniform float uMirror; out vec2 vQ; flat out float vE;
void main(){ float t=uTime*7.+iP.w*.0137, q=h21(vec2(floor(t),iP.w)); vE=q<.085?sin(fract(t)*3.14159)*uTower.y*uN:0.; if(vE<.02){ gl_Position=vec4(2.,2.,2.,1.); return; } vec3 p=iP.xyz*.01+uMid; p+=normalize(uCam-p)*1.2; if(uMirror>0.) p.z=-p.z; vec4 c=projectionMatrix*modelViewMatrix*vec4(p,1.); float px=projectionMatrix[1][1]*uPx.y*.5/max(c.w,.1), R=max(px*.95,uPx.x*2.3); vQ=position.xy; c.xy+=position.xy*R*2./vec2(uPx.y*projectionMatrix[1][1]/projectionMatrix[0][0],uPx.y)*c.w; gl_Position=c.w>.5?c:vec4(2.,2.,2.,1.); }`;
export const sparkF = COMMON + /* glsl */ `in vec2 vQ; flat in float vE; out vec4 o; void main(){ float q=dot(vQ,vQ); if(q>1.) discard; o=vec4(vec3(1.05,1.08,1.18)*(exp(-q*20.)*1.5+exp(-q*4.)*.20*(1.-q))*vE,0.); }`;
// the beacon: two beams at a right angle, turning together
export const beamV = COMMON + V + /* glsl */ `in vec3 position; uniform vec3 uTop; out vec2 vQ; out vec3 vP; flat out float vF; void main(){ float a=uTime*.26+position.z*1.5708, t=position.y, l=t*t*2600.; vec3 d=normalize(vec3(cos(a),sin(a),.035)); vec3 p=uTop+d*l, v=normalize(p-uCam), s=normalize(cross(d,v)+1e-5); p+=s*position.x*(1.2+l*.028); vQ=vec2(position.x,t); vP=p; vF=dot(normalize(uCam-uTop),d); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
export const beamF = COMMON + /* glsl */ `in vec2 vQ; in vec3 vP; flat in float vF; out vec4 o; void main(){ float x=1.-vQ.x*vQ.x, t=vQ.y; float a=x*x*(1.-t)*(1.-t)*smoothstep(0.,.02,t)*(.10+.30*pow(max(vF,0.),5.)); o=vec4(vec3(.50,.68,1.)*a*uTower.x*uN,0.); }`;
// the warm air around the lit tower, and the flash when the beacon looks this way
export const haloV = COMMON + V + /* glsl */ `in vec3 position; uniform vec3 uTop; out vec2 vQ; flat out float vK; flat out float vE; void main(){ vK=position.z; vec3 c=vK>.5?uTop:vec3(uTop.xy,130.), v=normalize(vec3(uCam.xy-c.xy,vK>.5?uCam.z-c.z:0.)+1e-4), r=normalize(cross(vec3(0.,0.,1.),v)), u=vK>.5?normalize(cross(v,r)):vec3(0.,0.,1.); float a=uTime*.26, g=max(abs(dot(v,vec3(cos(a),sin(a),0.)))*step(0.,dot(v,vec3(cos(a),sin(a),0.))),max(dot(v,vec3(-sin(a),cos(a),0.)),0.)); vE=vK>.5?.35+1.1*pow(g,60.):1.; vec2 z=vK>.5?vec2(14.+20.*pow(g,60.)):vec2(150.,215.); vec3 p=c+r*position.x*z.x+u*position.y*z.y+v*(vK>.5?3.:-40.); vQ=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
export const haloF = COMMON + /* glsl */ `in vec2 vQ; flat in float vK; flat in float vE; out vec4 o; void main(){ float q=min(dot(vQ,vQ),1.); vec3 c=vK>.5?vec3(.75,.88,1.)*(exp(-q*30.)*1.1+exp(-q*6.)*.22*(1.-q)):vec3(.100,.055,.015)*pow(1.-q,2.2); o=vec4(c*vE*uTower.x*uN,0.); }`;
