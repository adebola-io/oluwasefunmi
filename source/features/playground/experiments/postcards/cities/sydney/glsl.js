// Shared by every shader: one sun, one sky, one tone curve. No lights, no shadow maps, no post-processing. Grown from the Lagos and Westminster scenes.
import { FIRELIGHT, LIT } from '../firelight';
export const COMMON = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2DArray;
uniform vec3 uCam; uniform float uTime; uniform vec3 uSun; uniform float uN; uniform vec3 uSL; uniform vec3 uKL; uniform sampler2D uGlow; uniform sampler2D uShadow; uniform sampler2D uAo; uniform sampler2D uSkyB;
vec3 lin(vec3 c){return c*(c*(c*.305306011+.682171111)+.012522878);}
// The sky is one photograph. This is its soft version: it lights the haze, the water and the glass, so they always match what is overhead.
vec3 skyBase(vec3 d){
  float h=min(abs(d.z),1.); vec3 c=textureLod(uSkyB,vec2(atan(d.y,d.x)*.15915494-.3861,sqrt(asin(h)*.63661977)),0.).rgb; c*=c*2.;
  float s=max(dot(d,uSun),0.); c+=vec3(1.,.90,.74)*(pow(s,10.)*.05+pow(s,120.)*.28);
  if(uN>0.){ vec3 n=mix(vec3(.030,.027,.030),vec3(.0030,.0058,.0165),1.-exp(-h*5.5)); c=mix(c,n,uN); } return c;
}
vec3 show(vec3 x){ x*=mix(.80,1.45,uN); x=mix(vec3(dot(x,vec3(.2126,.7152,.0722))),x,mix(1.10,1.12,uN)); x=max(x,0.); x=x*sqrt(sqrt(x+.02))*1.10; x=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); return pow(x,vec3(mix(.432,.4545,uN))); }
${FIRELIGHT}vec3 haze(vec3 c,vec3 p){ ${LIT}vec3 v=p-uCam; float d=length(v); if(d<130.) return c; float f=1.-exp(-pow(d*.000115,1.4)); v/=d; v.z=max(v.z,.02); return mix(c,skyBase(v)*vec3(.97,.98,1.),f); }
#define SUNL uSL
#define SKYL uKL
// Light from the mapped street lamps, looked up at any spot.
vec3 glow(vec2 p){ if(uN<=0.) return vec3(0.); float g=textureLod(uGlow,(p+800.)/1600.,0.).r; vec2 e=abs(p)/800.; return vec3(1.,.70,.40)*2.*g*g*uN*step(max(e.x,e.y),1.); }
// One picture holds, for every spot, how high the shade reaches in this sun. Anything above that height is lit.
float lit(vec3 p){ vec2 u=(p.xy+800.)/1600.; vec2 e=min(u,1.-u); float h=textureLod(uShadow,u,0.).r; h=h*h*230.-3.; return mix(1.,smoothstep(-.55,.75,p.z-h),smoothstep(0.,.02,min(e.x,e.y))); }
vec2 sky2(vec2 p){ vec2 u=(p+800.)/1600.; vec2 e=min(u,1.-u); vec3 a=textureLod(uAo,u,0.).rgb; return mix(vec2(.85,10.),vec2(a.r,a.g*64.),smoothstep(0.,.02,min(e.x,e.y))); }
`;
const V = `uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix;`;
// The upside-down copy sways: each point is nudged by the ripple lying where its reflection meets the water, more the higher it stands.
const FLIP = `uniform float uFlip; vec3 mir(vec3 p){ if(uFlip>0.) return p; float h=max(p.z,0.); vec2 v=p.xy-uCam.xy; float L=max(length(v),1.), z=max(uCam.z,.5), s=z/(z+h), e=z/(L*s); v/=L; float a=atan(v.y,v.x), A=min(L*.0052,3.2)*smoothstep(0.,7.,h)/(1.+z*.012), t=uTime;
  float w1=.6*sin(e*74.+a*21.-t*1.7)+sin(e*163.-a*47.-t*3.1+1.7), w2=.5*sin(a*71.+e*24.+t*1.5)+.8*sin(a*151.-e*70.-t*2.7); return vec3(p.xy+vec2(-v.y,v.x)*A*w1,-h+A*.62*w2); }`;
const MURK = `uniform float uFlip; vec3 murk(vec3 c){ return uFlip<0. ? c*vec3(.66,.76,.78) : c; }`;

export const wireV = COMMON + V + FLIP + /* glsl */ `
in vec3 position; in vec4 iA; in vec4 iB; in vec3 iC; uniform vec2 uRes; out vec3 vCol; out float vX; out float vHalf; out float vA; out vec3 vP; out vec3 vS; out float vW;
void main(){ vec3 a=mir(iA.xyz), b=mir(iB.xyz); vec4 ca=projectionMatrix*modelViewMatrix*vec4(a,1.), cb=projectionMatrix*modelViewMatrix*vec4(b,1.);
  float n=.3; if(ca.w<n&&cb.w>n){ float t=(n-ca.w)/(cb.w-ca.w); ca=mix(ca,cb,t);} else if(cb.w<n&&ca.w>n){ float t=(n-cb.w)/(ca.w-cb.w); cb=mix(cb,ca,t);}
  vec4 c=mix(ca,cb,position.y); vec2 sa=ca.xy/ca.w*uRes*.5, sb=cb.xy/cb.w*uRes*.5; vec2 d=sb-sa; float L=length(d); d=L>1e-4?d/L:vec2(0,1); vec2 q=vec2(-d.y,d.x);
  float r=mix(iA.w,iB.w,position.y)*projectionMatrix[1][1]*uRes.y*.5/max(c.w,.001); float R=max(r,.62); vHalf=R+.75; vA=min(1.,r/.62); vX=position.x*vHalf; vA=mix(vA,1.,.10*step(.05,iA.w));
  c.xy+=q*position.x*vHalf*2./uRes*c.w; vW=max(c.w,.001); vX*=vW; vHalf*=vW; // measured on screen, so a cable running past you stays even across its width
  gl_Position=(ca.w<n&&cb.w<n)?vec4(2.,2.,2.,1.):c; vP=mix(iA.xyz,iB.xyz,position.y); vCol=iC;
  vec3 ax=normalize(iB.xyz-iA.xyz), view=normalize(uCam-vP); vec3 side=normalize(cross(ax,view)); float s=dot((projectionMatrix*modelViewMatrix*vec4(side,0.)).xy,q)>=0.?1.:-1.; vS=side*s; }`;
export const wireF = COMMON + MURK + /* glsl */ `
in vec3 vCol; in float vX; in float vHalf; in float vA; in vec3 vP; in vec3 vS; in float vW; out vec4 o;
void main(){ float X=vX/vW, R=vHalf/vW-.75, e=clamp(R+.5-abs(X),0.,1.); float t=clamp(X/max(R,.001),-1.,1.); vec3 n=normalize(vS*t+normalize(uCam-vP)*sqrt(max(0.,1.-t*t)));
  vec3 L=SUNL*max(dot(n,uSun),0.)+SKYL*(.72+.28*n.z); if(uN>0.){ float gl=step(.9,vCol.r)*step(.85,vCol.g); L+=uN*(glow(vP.xy)*.8+gl*vec3(1.6,1.25,.85)); } vec3 c=show(haze(murk(lin(vCol)*L),vP)); o=vec4(c,e*vA*(uFlip<0.?.55:1.)); }`;
// Each tree is a photograph: one from the side and one from above. The card turns to face you, leans back as you climb, and changes to the view from above when you are high.
export const treeV = COMMON + V + FLIP + /* glsl */ `
in vec3 position; in vec4 iP; uniform float uSize[8]; out vec2 vU; out vec3 vP; out vec3 vL; flat out float vE; out float vD;
void main(){ vec2 c=iP.xy/7.; float h=iP.z*.01, sp=floor(iP.w/4096.), s=mod(iP.w,32.)/32., zb=mod(floor(iP.w/32.),128.)*.5, s2=fract(s*7.31), s3=fract(s*13.7); vec3 B=vec3(c,zb-(sp>6.5?.07:.012)*h), v=uCam-B-vec3(0.,0.,h*.6); float d=length(v); v/=d; vec2 vh=normalize(v.xy+1e-6); vec3 r=vec3(-vh.y,vh.x,0.);
  float el=asin(clamp(v.z,-1.,1.)), R=h*uSize[int(sp)]*.5*mix(.90,1.14,s3), k=sp>6.5?smoothstep(.42,.62,el):smoothstep(.58,.80,el+(s-.5)*.16), e=clamp(el,0.,.9)*.55;
#ifndef LEAFY
  k=step(.5,k);
#endif
  vec2 q=position.xy; float up=q.y*.5+.5, sway=up*up*h*.010*sin(uTime*1.25+c.x*.11+c.y*.07+s*6.); vec3 a=B+r*(q.x*R+sway)+vec3(-vh*sin(e),cos(e))*up*h;
  vec3 b=B+vec3(0.,0.,h*(sp==5.?.45:.62))+r*q.x*R+vec3(-vh*sin(el),cos(el))*q.y*mix(h*.45,R,clamp(v.z*1.3-.2,0.,1.)); vP=mix(a,b,k); vE=k; vU=vec2(((s2>.5?q.x:-q.x)*.496+.5+sp)*.125,(q.y*.496+.5)*.5); vD=d/h;
  vec3 n=normalize(r*q.x*.85+vec3(0.,0.,mix(q.y*.55+.22,1.,k))+vec3(vh,0.)*mix(.75,.25,k)); float sh=lit(vec3(c,zb+h*.75)+uSun*R*1.35), nl=clamp(dot(n,uSun)*.72+.28,0.,1.);
  vL=(SUNL*nl*sh*1.18+SKYL*mix(.62,1.05,mix(up,1.,k)))*mix(vec3(.88,.93,.90),vec3(1.12,1.06,.96),s2)*mix(.88,1.10,s3); if(uN>0.) vL+=glow(c)*1.1*exp(-max(vP.z-9.,0.)*.12)*uN;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(mir(vP),1.); }`;
export const treeF = COMMON + MURK + /* glsl */ `
uniform sampler2D uPl; in vec2 vU; in vec3 vP; in vec3 vL; flat in float vE; in float vD; out vec4 o;
void main(){ vec4 t;
#ifdef LEAFY
  if(vE<=0.) t=texture(uPl,vU+vec2(0.,.5)); else if(vE>=1.) t=texture(uPl,vU); else t=mix(texture(uPl,vU+vec2(0.,.5)),texture(uPl,vU),vE);
#else
  t=texture(uPl,vU+vec2(0.,.5-.5*vE));
#endif
  vec2 z=vec2(textureSize(uPl,0)), gx=dFdx(vU)*z, gy=dFdy(vU)*z; float px=max(length(gx),length(gy)), al=t.a*(1.+clamp(log2(max(px,1.)),0.,5.)*.16), w=max(fwidth(al),.10); al=clamp((al-.42)/w+.5,0.,1.); if(al<.08) discard;
  vec3 c=lin(t.rgb)*vL*vec3(1.05,1.10,1.14); o=vec4(show(haze(murk(c),vP)),al); }`;
export const waterV = COMMON + V + /* glsl */ `in vec3 position; out vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
export const skyV = COMMON + /* glsl */ `in vec3 position; uniform mat4 uInv; out vec3 vD; void main(){ gl_Position=vec4(position.xy,.99999,1.); vec4 p=uInv*vec4(position.xy,1.,1.); vD=p.xyz/p.w-uCam; }`;
export const skyF = COMMON + /* glsl */ `
uniform sampler2D uCloud; in vec3 vD; out vec4 o;
void main(){ vec3 d=normalize(vD); vec3 u=vec3(d.xy,abs(d.z)); float el=asin(min(u.z,1.))*.63661977, az=atan(u.y,u.x)*.15915494-.3861; vec3 lo=textureLod(uSkyB,vec2(az,sqrt(el)),0.).rgb; lo*=lo*2.; float cl=textureLod(uCloud,vec2(az,el),0.).r; cl*=cl*1.6; float s=max(dot(u,uSun),0.); vec3 c=lo+cl*vec3(1.13,1.03,.86)+vec3(1.,.90,.74)*(pow(s,10.)*.05+pow(s,120.)*.28);
  if(uN>0.){ cl=clamp(cl*2.2,0.,1.)*(1.-smoothstep(.62,.88,s)); vec3 n=mix(vec3(.030,.027,.030),vec3(.0030,.0058,.0165),1.-exp(-u.z*5.5))+vec3(.034,.028,.024)*cl; c=mix(c,n,uN); }
  c+=mix(vec3(4.2,3.7,2.9),vec3(1.1,1.12,1.05)*(1.-.22*smoothstep(.4,.6,fract(sin(dot(floor(u.xy*900.),vec2(3.1,7.7)))*91.))),uN)*smoothstep(mix(.99955,.99988,uN),mix(.9998,.99992,uN),s);
  if(uN>0.&&u.z>.04){ vec3 g3=u*170.; vec3 ce=floor(g3); vec3 fr=fract(g3)-.5; float r=fract(sin(dot(ce,vec3(12.99,78.23,37.72)))*43758.5); float st=step(.9965,r)*smoothstep(.32,.05,length(fr)); c+=vec3(.8,.88,1.)*st*(.10+.45*fract(r*911.))*uN*(1.-cl)*smoothstep(.04,.35,u.z); } o=vec4(show(c)+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)-.5)*.006,1.); }`;
export const waterF = COMMON + /* glsl */ `
uniform sampler2D uRip; in vec3 vP; out vec4 o;
void main(){ vec3 v=uCam-vP; float d=length(v); v/=d; vec2 p=vP.xy; vec2 pa=vec2(p.x*.891-p.y*.454,p.x*.454+p.y*.891), pc=vec2(p.x*.602+p.y*.799,p.y*.602-p.x*.799); vec2 a=texture(uRip,pa*.0317+vec2(uTime*.030,uTime*.019)).rg-.5, b=texture(uRip,p.yx*.0091+vec2(-uTime*.012,uTime*.015)).rg-.5, c=vec2(0.); if(d<1500.) c=textureGrad(uRip,pc*.1130-vec2(uTime*.070,-uTime*.053),dFdx(pc)*.1130,dFdy(pc)*.1130).rg-.5; a=vec2(a.x*.891+a.y*.454,a.y*.891-a.x*.454); c=vec2(c.x*.602-c.y*.799,c.y*.602+c.x*.799);
  float am=1./(1.+d*.0009), gust=texture(uRip,p*.00085+uTime*.0006).b; vec2 g=(a*.26+b.yx*.13+c*.40*exp(-d*.010))*am*mix(.65,1.25,gust); vec3 n=normalize(vec3(-g,1.)); float nv=max(dot(n,v),0.); float F=.02+.98*pow(1.-nv,5.); F=min(F,.80);
  vec3 r=reflect(-v,n), r0=vec3(-v.xy,v.z); r.z=abs(r.z); float sh=1.-lit(vec3(p+g*14.,.4));
  vec3 deep=mix(vec3(.0065,.058,.118),vec3(.0110,.082,.150),gust)*(1.-.40*sh); deep+=vec3(.008,.046,.070)*max(a.x+c.y,0.)*am; deep*=mix(vec3(1.),vec3(.05,.065,.10),uN);
  vec3 wh=haze(deep,vP); float hz=1.-exp(-pow(d*.000115,1.4)); float al=mix(1.-F,1.,hz*.65);
  vec3 W=show(wh), S=show(skyBase(r)); vec3 s=W*al+(S-show(skyBase(r0)))*F*1.5; float sp=max(dot(r,uSun),0.); sp=(pow(sp,520.)*1.4+pow(sp,60.)*.10)*(1.-sh)*(1.-uN);
  float cut=smoothstep(.0,.060,dot(g,normalize(v.xy)))*.84*(1.-hz); s=mix(s,mix(W,S,F),cut); al=mix(al,1.,cut); // waves leaning towards you show sky instead of the shells, which breaks the reflection into flecks
  s+=vec3(1.,.93,.80)*min(sp*1.5,1.)*(1.-hz); o=vec4(max(s,0.),al); }`;
export const lampV = COMMON + V + /* glsl */ `
in vec3 position; in vec4 iA; in vec4 iB; uniform vec2 uRes; uniform float uFlip; out vec2 vQ; out vec3 vC; out float vK; flat out float vCo;
void main(){ vec3 p=iA.xyz; bool bloom=iB.w>3.5&&iB.w<4.5; vCo=bloom?0.:1.; if(bloom) p+=normalize(uCam-p)*3.; if(uFlip<0.) p.z=-p.z; vec4 c=projectionMatrix*modelViewMatrix*vec4(p,1.); float d=length(p-uCam), k=projectionMatrix[1][1]*uRes.y*.5/max(c.w,.01), r=iA.w*k, R=clamp(r*1.35,3.2,uRes.y*.18); vK=min(1.,.42+r/2.6)*(1.-smoothstep(5000.,9000.,d))*uN; if(iB.w>1.5&&iB.w<2.5) vK*=.75; if(bloom&&uFlip>0.) vK*=.8;
  vec2 s=vec2(R); if(uFlip<0.){ s=vec2(max(R*1.1,4.2),clamp(17.*k*(.35+.65*clamp(uCam.z/60.,0.,1.)),R*3.,uRes.y*.15)); vK*=1.05; } vQ=position.xy; vC=iB.rgb/255.; c.xy+=position.xy*s*2./uRes*c.w; if(uFlip>0.) c.z-=.0004*c.w; gl_Position=c.w>.5?c:vec4(2.,2.,2.,1.); }`;
export const lampF = COMMON + /* glsl */ `
in vec2 vQ; in vec3 vC; in float vK; flat in float vCo; uniform float uFlip; out vec4 o;
void main(){ float r=dot(vQ,vQ); if(r>1.) discard; float e=1.-r; vec3 c; if(uFlip<0.){ float x=vQ.x+.22*sin(vQ.y*17.+uTime*1.6)+.13*sin(vQ.y*41.-uTime*2.3), w=.72+.28*sin(vQ.y*29.+uTime*1.1); c=vC*vC*e*w*exp(-x*x*7.)*(1.-vQ.y*vQ.y)*1.05; } else c=vC*vC*(e*e*e*.26+exp(-r*16.)*.5)+vec3(exp(-r*70.))*vCo; o=vec4(c*vK,1.); }`;
// Every building. One vertex is 20 bytes; the picture layers hold stone colour, and light on the carving worked out for the sun from either side.
const UNPACK = `float us(float v){ return v+65536.*step(v,-.5); } vec3 oct(vec2 e){ vec3 n=vec3(e,1.-abs(e.x)-abs(e.y)); if(n.z<0.) n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.); return normalize(n); }`;
export const wallV = COMMON + `uniform mat4 modelMatrix; uniform mat4 projectionMatrix; uniform mat4 uRV; uniform mat4 uRI;` + FLIP + UNPACK + /* glsl */ `
in vec3 position; in float aA; in vec4 aU; in vec2 aN; out vec2 vUv; out vec2 vLm; out vec3 vP; out vec3 vN; flat out vec4 vI;
void main(){ vec3 p=(uRI*(modelMatrix*vec4(position,1.))).xyz; float a=us(aA), l=mod(a,32.), nf=mod(floor(a/32.),128.), t=floor(a/4096.); vUv=aU.xy/1024.; vLm=vec2(us(aU.z),us(aU.w))/65535.; vLm.y=1.-vLm.y; vN=oct(aN/32767.); vI=vec4(l,nf,t,0.);
#ifdef CITY
  vLm=vec2(0.);
#endif
  vP=p; gl_Position=projectionMatrix*uRV*vec4(mir(p),1.); }`;
export const farV = COMMON + V + FLIP + /* glsl */ `
in vec3 position; in vec3 normal; in vec4 iP; in vec4 iS; out vec2 vUv; out vec2 vLm; out vec3 vP; out vec3 vN; flat out vec4 vI;
void main(){ vec2 c=iP.xy/7., wd=iP.zw*.01; float h=iS.x*.01, a=iS.y/32767.*3.14159265, z0=iS.z*.01, ca=cos(a), sa=sin(a), kind=floor(iS.w/256.), ly=mod(iS.w,256.), hs=fract(abs(c.x*.713+c.y*.291)); mat2 R=mat2(ca,sa,-sa,ca); bool roof=normal.z>.5; vec2 tc=(uCam.xy-c)*R; vec3 pos=position, nor=normal; if(!roof){ float sg=normal.x>.5?(tc.x<0.?-1.:1.):(tc.y<0.?-1.:1.); pos.xy*=sg; nor.xy*=sg; }
  float rise=kind>.5?min(wd.y*mix(.26,.34,hs),4.2):0., eave=h-rise*.55, over=kind>.5&&roof?.35:0.; vec2 q=pos.xy*(wd*.5+over); float z=pos.z*eave; if(pos.z>1.5){ q=vec2(pos.x*max(wd.x-wd.y,0.)*.5,0.); z=eave+rise; }
  vec3 p=vec3(R*q+c,z+z0-(pos.z<.5?2.:0.)), n=roof?normalize(vec3(nor.xy*rise,wd.y*.5)):nor; if(roof&&kind<.5) n=vec3(0.,0.,1.); vN=vec3(R*n.xy,n.z); float L=abs(nor.x)>.5?wd.y:wd.x, t=abs(nor.x)>.5?pos.y*nor.x:-pos.x*nor.y, nf=max(1.,floor(eave/3.5+.5));
  vec2 ru=abs(nor.x)>.5?vec2(q.y,(pos.z-1.)*length(vec2(rise,wd.y*.5))):vec2(q.x,(pos.z-1.)*length(vec2(rise,wd.y*.5)));
  vUv=roof?(kind>.5?ru/vec2(3.67,2.49):p.xy/vec2(3.33,4.15)):vec2((t*.5+.5)*max(1.,floor(L/3.7+.5))/3.,pos.z*nf*.25); vLm=vec2(z,1.+hs); vI=vec4(roof?(kind<.5?float(FLAT_):kind<1.5?float(ROOF_):float(CORR_)):ly,roof?0.:nf,roof?0.:2.+mod(floor(abs(c.x*3.1+c.y)),7.),4.); vP=p; gl_Position=projectionMatrix*modelViewMatrix*vec4(mir(p),1.); }`;
export const wallF = COMMON + MURK + /* glsl */ `
uniform sampler2DArray uCol; uniform sampler2DArray uRel; uniform sampler2D uLight; uniform sampler2D uLight2; uniform vec3 uPal[10]; uniform vec2 uSz[29]; in vec2 vUv; in vec2 vLm; in vec3 vP; in vec3 vN; flat in vec4 vI; out vec4 o;
float h21(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.547); }
float vn(vec3 p){ vec2 q=vec2(p.x+p.y,p.z+p.x*.37), i=floor(q), f=fract(q); f*=f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float line(float d,float w,float px){ return clamp((w*.5-d)/max(px,1e-4)+.5,0.,1.)*min(1.,w/max(px,1e-4)); }   // a joint of real width; once it is thinner than a pixel it fades instead of flickering
void main(){ int L0=int(vI.x+.5); 
#ifdef CITY
  const bool city=true, side=false, tile=false, gw=false, dk=false;
#else
  const bool city=false; bool side=L0==SIDE_, tile=L0==TILE_||side, gw=L0==GLSW_, dk=L0==DARK_;
#endif
  float l=vI.x, nf=vI.y, d=length(vP-uCam); vec3 N=normalize(vN), v=(vP-uCam)/d; vec3 a; vec4 r=vec4(.5,.5,.8,0.); float gloss=0.;
  if(tile){ // Two kinds of tile on lids 2.28 m long: glossy white inside, matt cream round the edge of each lid, and dark joints between lids
    float X,Y,hw,j; if(side){ X=vUv.x*4.; Y=vUv.y*4.; float row=floor(Y/2.28); float c=X/6.8+row*.37; hw=3.4; X=(fract(c)-.5)*6.8; j=Y/2.28; }
    else { Y=vUv.y*4.; hw=max(75.2*sin(Y/75.2)*.031852,.02); X=(fract(vUv.x)-.5)*2.*hw; j=(Y-abs(X))/2.28; }
    vec2 pq=vec2(Y,Y); float px=length(vec2(length(dFdx(vP)),length(dFdy(vP))))*.75; float jf=fract(j), k=floor(j), dj=min(jf,1.-jf)*2.28*(side?1.:.7071), dr=hw-abs(X), e=min(dj,dr);
    float joint=max(line(dj,.030,px),line(dr,.030,px)), band=mix(smoothstep(.27+px,.27-px,e),.36,smoothstep(.10,.45,px)); vec2 q=vec2(X+Y,Y-X)*.7071/.125, cq=floor(q); float h=h21(cq+k), near=1.-smoothstep(.02,.10,px); vec2 tu=vec2(X,Y)/vec2(.7072,1.4144); float tw=px*1.33; vec2 tx=vec2(tw/.7072,0.), ty=vec2(0.,tw/1.4144);
#ifdef MIR
    vec3 tg=vec3(1.), tm=tg;
#else
    vec3 tg=lin(textureGrad(uCol,vec3(tu,float(TGL_)),tx,ty).rgb)/vec3(.701,.656,.606), tm=lin(textureGrad(uCol,vec3(tu,float(TMT_)),tx,ty).rgb)/vec3(.712,.599,.477);
#endif
    float lid=h21(vec2(k,floor(vUv.x)+float(side)*31.)); gloss=1.-band; a=mix(vec3(.815,.800,.745)*tg,vec3(.690,.640,.545)*tm,band)*(1.+(lid-.5)*.045+(h-.5)*.10*near); a*=mix(vec3(1.),vec3(.95,.93,.90),vn(vP*.09)*.5); a=mix(a,vec3(.200,.185,.165),joint*.85);
    N=normalize(N+(vec3(h,h21(cq.yx+3.),h21(cq+9.))-.5)*.018*near*gloss); }
  else if(gw||dk){ a=vec3(.02); }
  else { vec2 uv=vUv, gx=dFdx(vUv), gy=dFdy(vUv); if(nf>.5){ float w=uv.y*4., f=floor(w), k=f<.5||nf<1.5?0.:f>nf-1.5?3.:1.+mod(f-1.,2.); uv.y=(k+clamp(w-f,.004,.996))*.25; } else { vec2 z=uSz[L0]*vec2(1.,.5); uv*=z; gx*=z; gy*=z; }
    
#ifndef MIR
    if(nf>.5&&l<7.5) r=textureGrad(uRel,vec3(uv,l),gx,gy);
#endif
    a=lin(textureGrad(uCol,vec3(uv,l),gx,gy).rgb); if(L0==CLIF_||L0==SAND_){ vec3 a2=lin(textureGrad(uCol,vec3(uv*vec2(-.71,.71)+vec2(.37,.21),l),gx*.71,gy*.71).rgb); a=mix(a,a2,smoothstep(.38,.62,vn(vP*.21))); a*=mix(vec3(.62,.64,.68),vec3(1.05),vn(vP*.085+7.)); } a*=uPal[int(vI.z+.5)]; if(vLm.y>.9&&nf<.5&&city) a*=mix(.62,1.12,vLm.y-1.); a*=mix(vec3(.90,.89,.87),vec3(1.09,1.085,1.07),vn(vP*.22)); }
  float sunk=2.*(dot(vec2(-N.y,N.x),uSun.xy)>0.?r.g:r.r), ao=r.b*1.25; sunk=mix(sunk,1.,smoothstep(.35,.9,N.z)); vec3 L, gwv=glow(vP.xy), nite=vec3(0.); float sunv=0.;
  if(city){ vec2 off=N.xy*1.1; float nl=max(dot(N,uSun),0.), s=nl>0.?lit(vec3(vP.xy+off+uSun.xy*step(.5,N.z)*.8,vP.z+.35*step(.5,N.z))):0.; sunv=s; vec2 k=sky2(vP.xy+N.xy*2.2); float up=mix(k.x*.62,1.,smoothstep(0.,1.,(vP.z-4.)/(k.y+4.))), f=.5+.5*N.z; if(vLm.y>.9) up=mix(.42,1.,smoothstep(0.,6.,vLm.x)); float sd=.75+.45*max(dot(N.xy,uSun.xy),0.);
    L=SUNL*nl*s*sunk+SKYL*up*f*ao*sd*1.12+SUNL*(1.-uN)*.105*(1.-f)*up*ao+gwv*(.55+.45*(1.-abs(N.z)))*exp(-max(vP.z-9.,0.)*.14); }
  else { 
#ifdef PLAIN
    vec4 q4=texture(uLight,vLm);
#else
    vec4 q4=vec4(texture(uLight,vLm).g,texture(uLight2,vLm).rg,texture(uLight,vLm).r);
#endif
    vec3 q=1.2*q4.a*q4.a*vec3(1.,0.,0.)+1.2*vec3(0.,q4.r*q4.r,q4.g*q4.g); sunv=clamp(q.r/max(dot(N,uSun),.15),0.,1.); L=SUNL*q.r*sunk+SKYL*q.g*ao*1.10+SUNL*vec3(1.,.97,.92)*(1.-uN)*.80*q.b*ao; if(uN>0.){ nite=6.*q4.b*q4.b*(tile||L0==GRNW_||L0==BRON_||dk?vec3(1.08,1.02,.90):L0==PYL_||L0==STEE_||L0==DECK_?vec3(1.34,1.03,.63):vec3(1.24,1.,.76)); if(L0==STEE_) nite*=1.7/(1.+nite.r*7.); L+=nite*uN+gwv*.30*exp(-max(vP.z-8.,0.)*.2); } }
  if(city&&(L0==SAND_||L0==CONC_||L0==CLIF_)){ float wet=1.-smoothstep(.10,.95,vP.z+vn(vP*.5)*.5-.2); a=mix(a,vec3(.062,.060,.040)*(.7+.6*vn(vP*1.7)),wet*.85); }
  vec3 c=a*L;
  
#ifndef MIR
  if(tile){ vec3 q=reflect(v,N); float nv=max(-dot(v,N),0.), F=.045+.955*pow(1.-nv,5.); vec3 qs=vec3(q.xy,abs(q.z)); vec3 sk=skyBase(qs)*mix(.55,1.,smoothstep(-.1,.3,q.z)); c=c*(1.-F*.5*gloss)+sk*F*gloss*.55*smoothstep(0.,.35,L.b/max(SKYL.b*.8,.001))*(1.-uN*.5); float sp=max(dot(q,uSun),0.); c+=SUNL*(pow(sp,260.)*1.1+pow(sp,28.)*.07)*gloss*sunv*(1.-uN); }
#endif
 
  if(gw||dk){ // bronze-framed amber glass over deep foyers
    float X=vUv.x*2., Y=vUv.y*4., px=max(fwidth(X),1e-4), py=max(fwidth(Y),1e-4), mu=gw?line(abs(fract(X)-.5),.085,px):line(abs(fract(vUv.x*1.6)-.5),.05,max(fwidth(vUv.x*1.6),1e-4)), id=floor(X+.5), tr=gw?line(abs(fract(Y/2.7+h21(vec2(id,2.))*.35)-.5)*2.7,.07,py):0.; vec3 n=normalize(N+(vec3(h21(vec2(id,floor(Y/2.7))),h21(vec2(floor(Y/2.7),id)),.5)-.5)*vec3(.030,.030,.075)); vec3 q=reflect(v,n); float dn=smoothstep(-.02,.10,q.z), nv=max(-dot(v,n),0.), F=(gw?.17:.08)+(gw?.83:.92)*pow(1.-nv,5.); vec3 rf=mix(gw?vec3(.10,.085,.065)*(SUNL*.22+SKYL*.4):vec3(.055,.06,.06),skyBase(vec3(q.xy,abs(q.z)))*(gw?vec3(.82,.72,.58):vec3(.7)),dn);
    vec3 pp=vP+v*9.; float rib=.62+.38*smoothstep(-.7,.7,sin(pp.z*.62+vn(pp*.10)*3.))*(.8+.4*vn(pp*.22)), deep=exp(-Y*.03); vec3 in_=gw?vec3(.230,.150,.088)*(.25+.75*rib)*mix(.62,1.10,deep)*(SKYL*.55+SUNL*.17*(1.-uN)):vec3(.012,.012,.012)*SKYL; c=in_*(1.-F)+rf*F*(gw?1.15:.9); if(sunv>.01) c+=SUNL*pow(max(dot(q,uSun),0.),900.)*.7*sunv*(1.-uN);
    c=mix(c,vec3(.200,.165,.125)*L*1.1+rf*.05,max(mu,tr*.8)*.92); if(uN>0.){ float up=gw?mix(1.,.42,smoothstep(0.,16.,Y)):.75, ro=h21(vec2(floor(vUv.x*(gw?.7:1.2)),floor(Y/3.2))); vec3 wm=mix(vec3(1.,.55,.22),vec3(1.,.70,.38),ro); c+=wm*(gw?.66:.40)*up*(.50+.55*rib)*(gw?.86+.20*ro:.40+.80*ro)*uN*(1.-max(mu,tr)*.85); } }
  float g=r.a;
  if(g>.02){ vec2 cell=vec2(floor(vUv.x*3.),floor(vUv.y*4.)), id=cell+floor(vP.xy*.013)*17.; float lod=max(length(dFdx(vUv)*vec2(512.,1024.)),length(dFdy(vUv)*vec2(512.,1024.))), h=h21(id+l*3.1), h2=h21(id.yx+7.3); vec3 n=normalize(N+vec3(h-.5,h2-.5,(fract(h*7.)-.5)*.6)*(L0==GLASS_?.022:.045)), q=reflect(v,n); float hz=smoothstep(-.03,.06,q.z); q.z=abs(q.z); float F=(L0==GLASS_?.16:.07)+(L0==GLASS_?.84:.93)*pow(1.-max(-dot(v,n),0.),5.); vec3 in_=a*(L0==GLASS_?.34:.55)*(SKYL*.7+SUNL*.10)*(.5+h); vec3 gc=in_+mix(vec3(.10,.11,.11)*(SKYL+SUNL*.3),skyBase(q),hz)*F*1.15;
    if(uN>0.){ float on=step(h2,L0==GLASS_||L0==RIBB_||L0==PREC_?.38:.32), br=mix(.25,1.25,h*h), many=smoothstep(45.,150.,lod); on=mix(on,.32,many); br=mix(br,.42,many); vec3 wc=mix(vec3(1.,.66,.33),vec3(1.,.90,.72),fract(h*13.)); if(L0==GLASS_&&nf>1.5) wc=mix(wc,vec3(.88,.95,1.),.30); vec2 w=fract(vec2(vUv.x*3.,vUv.y*4.)); float body=mix(.72+.5*w.y,1.,smoothstep(.4,2.,lod/64.))*(.75+.25*vn(vec3(vUv*vec2(24.,60.),h*9.))); gc+=wc*on*br*body*.55*uN; }
    c=mix(c,gc,g); }
  o=vec4(show(haze(murk(c),vP)),1.); }`;
// The ground. Out to 2 km it knows where every street, garden and paved yard is and takes its colour from the state's aerial photo; the asphalt, grass, paving and rock on top are photographs at true size.
// It looks up only what a spot needs, and the fine grain only where it is close enough to be seen.
export const landV = COMMON + `uniform mat4 modelMatrix; uniform mat4 projectionMatrix; uniform mat4 uRV; uniform mat4 uRI;` + /* glsl */ `in vec3 position; out vec3 vP; void main(){ vP=(uRI*(modelMatrix*vec4(position,1.))).xyz; gl_Position=projectionMatrix*uRV*vec4(vP,1.); }`;
export const landF = COMMON + /* glsl */ `
#define GM vec3(0.1363,0.1405,0.0818)
#define FM vec3(0.4388,0.4176,0.3897)
#define CM vec3(0.5363,0.4696,0.3985)
#define BM vec3(0.3083,0.3192,0.3299)
uniform sampler2D uMat; uniform sampler2D uFar; uniform sampler2D uMid; uniform sampler2D uRoad2; uniform sampler2D uGreen2; uniform sampler2D uSun2; uniform sampler2DArray uCol; in vec3 vP; out vec4 o; vec2 gX, gY;
vec3 tl(vec2 p,float l,vec2 s,vec2 x,vec2 y){ return lin(textureGrad(uCol,vec3(p/s,l),x/s,y/s).rgb); }
float edge(vec2 u){ vec2 e=min(u,1.-u); return smoothstep(0.,.02,min(e.x,e.y)); }
void main(){ vec2 p=vP.xy; gX=dFdx(p); gY=dFdy(p); float fw=length(abs(gX)+abs(gY)); vec3 sl=normalize(cross(dFdx(vP),dFdy(vP))); sl*=sign(sl.z); vec2 u=(p+800.)/1600., u2=(p+2048.)/4096.; float k=edge(u), k2=edge(u2);
  vec3 ph=vec3(0.); if(k2<1.) ph=lin(textureGrad(uFar,(p+4100.)/8200.,gX/8200.,gY/8200.).rgb); if(k2>0.) ph=mix(ph,lin(textureGrad(uMid,u2,gX/4096.,gY/4096.).rgb),k2);
  float w=clamp(fw*.6,.10,4.), road=0., kerb=0., path=0., gr=0., pk=0., rs=-9.;
  if(k<1.&&k2>0.){ rs=(textureGrad(uRoad2,u2,gX/4096.,gY/4096.).r-.5)*16.; float gs=(textureGrad(uGreen2,u2,gX/4096.,gY/4096.).r-.5)*12.; float a=smoothstep(-w,w,rs), b=smoothstep(-.32-w,-.32+w,rs); road=a*k2; kerb=b*(1.-a)*k2; path=smoothstep(-2.3-w,-2.3+w,rs)*(1.-b)*k2*(1.-k); gr=smoothstep(-w,w,gs)*k2; }
  if(k>0.){ vec3 m=textureGrad(uMat,u,gX/1600.,gY/1600.).rgb; float w1=clamp(fw*.4,.03,.4), r1=smoothstep(.5-w1,.5+w1,m.r); pk=smoothstep(.5-w1,.5+w1,m.b)*k; road=mix(road,r1,k); kerb=mix(kerb,smoothstep(.28-w1,.28+w1,m.r)*(1.-r1),k); gr=mix(gr,smoothstep(.5-w1,.5+w1,m.g),k); }
  gr=max(gr,smoothstep(.985,.965,sl.z)*(1.-road)*(1.-kerb)*(1.-pk)*(1.-path)); vec2 rot=vec2(p.x*.97755-p.y*.21071,p.x*.21071+p.y*.97755), rX=vec2(gX.x*.97755-gX.y*.21071,gX.x*.21071+gX.y*.97755), rY=vec2(gY.x*.97755-gY.y*.21071,gY.x*.21071+gY.y*.97755);
  float mott=textureGrad(uCol,vec3(rot*.017,float(CONC_)),rX*.017,rY*.017).g, det=1.-smoothstep(.45,1.3,fw), fine=clamp((det-.6)*2.5,0.,1.); vec3 g=vec3(0.);
  float wg=gr*(1.-path*.9)*(1.-road), wr=road, wo=1.-min(1.,wg+wr+pk*(1.-road));
  if(wo>.004||path+kerb>.004){ vec3 cd=vec3(1.); if(det>0.) cd=mix(cd,k>.5?tl(p,float(BLUE_),vec2(2.17,2.85),gX,gY)/BM:tl(rot,float(FLAT_),vec2(3.33,8.3),rX,rY)/FM,det); vec3 yard=mix(min(max(ph*1.10,vec3(.05)),vec3(.30)+ph*.06),vec3(.24,.23,.215),.22), stone=mix(BM,vec3(.30,.31,.32),1.-det)*vec3(.80,.74,.67); g=mix(yard,mix(stone,yard,.35),k)*cd; g=mix(g,vec3(.31,.30,.28)*cd,path*.85); g=mix(g,vec3(.36,.345,.32)*cd,kerb*mix(1.,(1.-gr)*(1.-pk),k)); }
  if(wg>.004){ vec3 gd=vec3(1.); if(det>0.){ gd=tl(p,float(GRAS_),vec2(1.83,2.87),gX,gY); if(fine>0.) gd=mix(gd,tl(p.yx*.23,float(GRAS_),vec2(1.83,2.87),gX.yx*.23,gY.yx*.23),.55*fine); gd=mix(vec3(1.),gd/GM,det); }
    g=mix(g,mix(vec3(.066,.088,.026),clamp(ph*vec3(1.12,1.2,1.02),0.,.22),mix(.62,.40,k))*gd*mix(.66,1.30,smoothstep(.45,.78,mott)),gr*(1.-path*.9)); }
  if(wr>.004){ vec3 t=vec3(.1541,.1498,.1447); if(det>0.){ vec3 q=tl(p,float(TARM_),vec2(1.49,1.51),gX,gY); if(fine>0.) q=mix(q,tl(p.yx*.29,float(TARM_),vec2(1.49,1.51),gX.yx*.29,gY.yx*.29),.5*fine); t=mix(t,q,det); } g=mix(g,t*vec3(.62,.63,.65)*mix(.86,1.16,mott),road); }
  if(pk>.004){ vec3 q=mix(tl(rot,float(GRAN_),vec2(2.37,3.37),rX,rY),vec3(.46,.37,.315),(1.-det)*.6)*vec3(.70,.69,.69); float bnd=smoothstep(.06,.0,abs(fract((rot.y+107.)/4.95)-.5)-.44)*step(rot.y,-107.); q*=1.-.16*(1.-bnd)*step(rot.y,-107.); g=mix(g,q,pk*(1.-road)); }
  float cl=smoothstep(.86,.74,sl.z)*(1.-road)*(1.-pk); if(cl>.004){ vec2 t=normalize(vec2(-sl.y,sl.x)+1e-5), q=vec2(dot(p,t),vP.z); g=mix(g,tl(q,float(CLIF_),vec2(5.4,10.2),vec2(dot(gX,t),dFdx(vP.z)),vec2(dot(gY,t),dFdy(vP.z))),cl); }
  g*=mix(.93,1.07,mott); g*=mix(vec3(1.),vec3(.55,.56,.50),(1.-smoothstep(.2,1.3,vP.z))*(1.-pk)*.8);
  float s=1., am=1.; if(k<1.&&k2>0.){ s=mix(1.,textureLod(uSun2,u2,0.).r,k2); am=mix(.62,1.,s); } if(k>0.){ s=mix(s,lit(vP+vec3(0.,0.,.25)),k); am=mix(am,mix(.40,1.,sky2(p).x),k); }
  float nl=mix(max(dot(sl,uSun),0.),uSun.z,.4); vec3 L=SUNL*nl*s+SKYL*am*1.05+glow(p)*1.15; if(uN>0.) L+=vec3(1.,.70,.40)*uN*(1.-k)*k2*.16*exp(-max(-rs,0.)*.30); o=vec4(show(haze(g*L,vP)),1.); }`;
// The two flags on the arch: the Australian flag and the Aboriginal flag.
export const flagV = COMMON + V + /* glsl */ `in vec3 position; uniform vec3 uAt; out vec2 vQ; out vec3 vP; out float vS; void main(){ vec2 q=position.xy; vec2 w=normalize(vec2(.90,-.42)), s=vec2(-w.y,w.x); float a=q.x*6.5-uTime*4.2, k=q.x*(1.15-.35*q.x); vec3 p=uAt+vec3(w*q.x*9.+s*sin(a+q.y*.7)*.75*k,-q.y*4.5-1.2*q.x*q.x*.8+.22*sin(a*.7)*k); vS=cos(a+q.y*.7)*k; vQ=q; vP=p; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
export const flagF = COMMON + /* glsl */ `uniform float uKind; in vec2 vQ; in vec3 vP; in float vS; out vec4 o; float star(vec2 p,float r){ float a=atan(p.x,p.y), n=7.; return step(length(p),r*mix(.52,1.,abs(fract(a/6.2831853*n)-.5)*2.)); }
void main(){ vec3 B=vec3(.004,.018,.145),W=vec3(.80),R=vec3(.56,.012,.035),c=B; vec2 q=vec2(vQ.x*2.,1.-vQ.y); if(uKind>.5){ c=q.y>.5?vec3(.006):vec3(.52,.018,.020); if(length(q-vec2(1.,.5))<.25) c=vec3(.86,.62,.02); }
  else { if(q.x<1.&&q.y>.5){ vec2 p=vec2((q.x-.5)*60.,(q.y-.75)*60.); float d1=abs(p.x-2.*p.y)/2.236, d2=abs(p.x+2.*p.y)/2.236, d=min(d1,d2); if(d<3.) c=W; if(d<1.) c=R; if(min(abs(p.x),abs(p.y))<5.) c=W; if(min(abs(p.x),abs(p.y))<3.) c=R; } float s=star(q-vec2(.5,.25),.15)+star(q-vec2(1.5,.166),.075)+star(q-vec2(1.25,.55),.075)+star(q-vec2(1.5,.83),.075)+star(q-vec2(1.72,.61),.075)+star(q-vec2(1.6,.45),.045); c=mix(c,W,min(s,1.)); }
  o=vec4(show(haze(c*(SUNL*(.62+.28*vS)+SKYL*.9+uN*vec3(.35,.3,.22)),vP)),1.); }`;
