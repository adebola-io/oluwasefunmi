// Shared by every shader: one sun, one sky, one tone curve. No lights, no shadow maps, no post-processing.
import { FIRELIGHT, LIT } from '../firelight';
export const COMMON = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2DArray;
uniform vec3 uCam; uniform float uTime; uniform vec3 uSun; uniform float uN; uniform vec3 uSL; uniform vec3 uKL; uniform sampler2D uGlow;
vec3 lin(vec3 c){return c*(c*(c*.305306011+.682171111)+.012522878);}
vec3 skyBase(vec3 d){ // the clear sky measured from the photographs
  float h=max(abs(d.z),0.); vec3 c=vec3(.315,.314,.259)*exp(-h*37.2)+vec3(.238,.297,.353)*exp(-h*1.712)+vec3(-.019,.028,.140); c=max(c,vec3(.035,.08,.16));
  float s=max(dot(d,uSun),0.); c+=vec3(1.,.82,.60)*(pow(s,8.)*.05+pow(s,80.)*.20);
  if(uN>0.){ vec3 n=mix(vec3(.028,.028,.036),vec3(.0034,.0066,.0190),1.-exp(-h*5.))+vec3(.30,.38,.55)*(pow(s,40.)*.035+pow(s,400.)*.10); c=mix(c,n,uN); } return c;
}
vec3 show(vec3 x){ // day: a plain photographic curve, no added colour. Night keeps its stronger one.
  vec3 a=max(mix(vec3(dot(x,vec3(.2126,.7152,.0722))),x,1.14),0.)*1.02, b=x*1.45; a*=mix(vec3(1.),sqrt(sqrt(a+.03))*1.24,.62); b=mix(vec3(dot(b,vec3(.2126,.7152,.0722))),b,1.14); b=max(b,0.); b=b*sqrt(sqrt(b+.02))*1.10; x=mix(a,b,uN); x=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); return pow(x,vec3(.4545)); }
uniform sampler2D uShade; const vec4 SHR=vec4(-3200.,-3000.,8800.,9000.);
// x: how much sun reaches this point past the towers; y: how open it is to the sky between its neighbours
vec2 shade(vec3 p){ vec2 u=(p.xy-SHR.xy)/SHR.zw; vec2 e=min(u,1.-u); if(min(e.x,e.y)<.004) return vec2(1.); vec2 t=textureLod(uShade,u,0.).rg; t*=t; float S=t.x*512., A=t.y*256.; return vec2(smoothstep(S-7.,S+5.,p.z)*step(1.5,S)+step(S,1.5),mix(.42,1.,smoothstep(-.2*A-1.,A*1.15+3.,p.z))); }
${FIRELIGHT}vec3 haze(vec3 c,vec3 p){ ${LIT}vec3 v=p-uCam; float d=length(v); float f=1.-exp(-pow(d*.000088,1.35)); v/=d; v.z=max(v.z,.02); return mix(c,skyBase(v)*vec3(.97,.98,1.),f); }
#define SUNL uSL
#define SKYL uKL
// Light from the mapped road lamps, looked up at any spot in the city.
vec3 glow(vec2 p){ if(uN<=0.) return vec3(0.); vec3 g=textureLod(uGlow,(p-vec2(-3200.,-3000.))/vec2(8800.,9000.),0.).rgb; return 3.6*g*g*uN; }
`;
// What the floodlit monument throws back on the trees and lawns round it.
const SPILL = `vec3 spill(vec3 p){ float d=length(p-vec3(0.,0.,42.)); return vec3(.60,.80,.62)*(260./(d*d+900.))*.55; }`;
const V = `uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix;`;
// The upside-down copy sways: each point is nudged by the ripple lying where its reflection meets the water, more the higher it stands.
const FLIP = `uniform float uFlip; vec3 mir(vec3 p){ if(uFlip>0.) return p; float h=max(p.z,0.); vec2 v=p.xy-uCam.xy; float L=max(length(v),1.), z=max(uCam.z,.5), s=z/(z+h), e=z/(L*s); v/=L; float a=atan(v.y,v.x), A=min(L*.0024,1.5)*smoothstep(0.,7.,h)/(1.+z*.012), t=uTime;
  float w1=.6*sin(e*74.+a*21.-t*1.7)+sin(e*163.-a*47.-t*3.1+1.7), w2=.5*sin(a*71.+e*24.+t*1.5)+.8*sin(a*151.-e*70.-t*2.7); return vec3(p.xy+vec2(-v.y,v.x)*A*w1,-h+A*.62*w2); }`;
const MURK = `uniform float uFlip; vec3 murk(vec3 c){ return uFlip<0. ? c*vec3(.82,.84,.80) : c; }`;
// Cables, poles and pylons: flat ribbons that face the camera. Thinner than a pixel, they stay one pixel wide and fade instead of flickering.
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
  vec3 L=SUNL*max(dot(n,uSun),0.)+SKYL*(.72+.28*n.z); if(uN>0.){ L+=uN*glow(vP.xy)*.8+uN*vec3(1.9,1.35,.62)*smoothstep(88.5,89.,vP.z)*step(length(vP.xy),12.); } vec3 c=show(haze(murk(lin(vCol)*L),vP)); o=vec4(c,e*vA*(uFlip<0.?.55:1.)); }`;
// Plants. Each one is a photograph-like picture of a fully modelled tree, taken from 12 directions and 2 heights in this same sunlight.
// The shader picks the pictures that match where you stand and blends them. Six triangles a tree, thousands of leaves on screen.
export const treeV = COMMON + V + FLIP + /* glsl */ `
in vec3 position; in vec4 iP; uniform float uSize[6]; uniform float uNearK; out float vF2; out vec2 vQ; flat out vec4 vF; out vec3 vP; flat out vec3 vT; flat out float vE;
void main(){ vec2 c=iP.xy/7.; float g0=floor(iP.z/512.)*.25, h=mod(iP.z,512.)*.05, sp=floor(iP.w/4096.), s=mod(iP.w,4096.)/4096.; vec3 C=vec3(c,g0+h*.5), v=uCam-C; float d=length(v); v/=d; vF2=uFlip<0.||uNearK<=0.?1.:smoothstep(.70,.86,d/(h*uNearK)); float a=atan(v.y,v.x)/6.2831853*12.; a=mod(a+12.,12.); float f=floor(a), el=clamp(asin(clamp(v.z,-1.,1.))*57.2958,0.,58.);
  vF=vec4(f,mod(f+1.,12.),sp*2.,smoothstep(.28,.72,a-f)); vE=smoothstep(25.,31.,el+(s-.5)*6.);
#ifndef LEAFY
  vE=step(.5,vE); vF.w=step(.5,a-f);
#endif
  float e=el/57.2958, R=h*uSize[int(sp)]*.5; vec2 r=normalize(vec2(-v.y,v.x)+1e-6); vec3 up=vec3(-normalize(v.xy+1e-6)*sin(e),cos(e)); vec2 q=position.xy; vQ=q;
  float sw=max(q.y,0.); vec3 p=C+vec3(r,0.)*(q.x*R+sw*sw*h*.012*sin(uTime*1.25+c.x*.11+c.y*.07+s*6.))+up*q.y*R; vP=p; vT=mix(vec3(.80,.86,.82),vec3(1.22,1.13,.95),fract(s*7.31))*mix(.86,1.12,s); gl_Position=vF2<=0.?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*vec4(mir(p),1.); }`;
export const treeF = COMMON + MURK + SPILL + /* glsl */ `
uniform sampler2D uPl; in float vF2; in vec2 vQ; flat in vec4 vF; in vec3 vP; flat in vec3 vT; flat in float vE; out vec4 o;
void main(){ vec2 u=vQ*.494+.5, gx=dFdx(u)/12., gy=dFdy(u)/12.; 
#ifdef LEAFY
  vec4 t=mix(textureGrad(uPl,(vec2(vF.x,vF.z+step(1.,vE))+u)/12.,gx,gy),textureGrad(uPl,(vec2(vF.y,vF.z+step(1.,vE))+u)/12.,gx,gy),vF.w);
  if(vE>0.&&vE<1.) t=mix(t,mix(textureGrad(uPl,(vec2(vF.x,vF.z+1.)+u)/12.,gx,gy),textureGrad(uPl,(vec2(vF.y,vF.z+1.)+u)/12.,gx,gy),vF.w),vE);
#else
  vec4 t=textureGrad(uPl,(vec2(mix(vF.x,vF.y,vF.w),vF.z+vE)+u)/12.,gx,gy);
#endif
  float px=max(length(gx),length(gy))*3072., al=t.a*(1.+clamp(log2(max(px,1.)),0.,4.)*.22); float w=max(fwidth(al),.12); al=clamp((al-.42)/w+.5,0.,1.)*vF2; if(al<.08) discard; vec3 tc=lin(t.rgb)*vT*(t.r>t.g*1.03&&vQ.y<.1?.62:1.22); if(uN>0.) tc=tc*mix(vec3(1.),vec3(.030,.043,.075),uN)+tc*glow(vP.xy)*.95*exp(-max(vP.z-9.,0.)*.2)+tc*spill(vP)*uN; o=vec4(show(haze(murk(tc),vP)),al); }`;
export const plainF = COMMON + MURK + /* glsl */ `in vec3 vL; in vec3 vP; in vec3 vQ; out vec4 o; void main(){ o=vec4(show(haze(murk(vL),vP)),1.); }`;
export const landV = COMMON + V + /* glsl */ `in vec3 position; out vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
export const skyV = COMMON + /* glsl */ `in vec3 position; uniform mat4 uInv; out vec3 vD; void main(){ gl_Position=vec4(position.xy,.99999,1.); vec4 p=uInv*vec4(position.xy,1.,1.); vD=p.xyz/p.w-uCam; }`;
export const skyF = COMMON + /* glsl */ `
uniform sampler2D uCloud; in vec3 vD; out vec4 o;
void main(){ vec3 d=normalize(vD); vec3 u=vec3(d.xy,abs(d.z)); float el=degrees(asin(clamp(u.z,0.,1.)))/62., az=atan(u.x,u.y)/6.2831853+uTime*.00006; vec2 q=vec2(az,clamp(el,.006,.985)), gx=dFdx(q), gy=dFdy(q); gx.x-=floor(gx.x+.5); gy.x-=floor(gy.x+.5); vec3 t=textureGrad(uCloud,q,gx,gy).rgb; float s=max(dot(u,uSun),0.);
  vec3 c=t+vec3(1.,.93,.80)*(pow(s,10.)*.10+pow(s,60.)*.22+smoothstep(.9994,.9999,s)); 
  if(uN>0.){ float cv=smoothstep(.42,.95,t.r/max(t.b,.05))*smoothstep(.02,.12,u.z); vec3 n=skyBase(u), cl=mix(vec3(.030,.024,.020),vec3(.012,.014,.022),smoothstep(.0,.5,u.z))*(.5+.9*t.g)+vec3(.10,.12,.16)*pow(s,10.); n=mix(n,cl,cv*.75); n+=vec3(1.1,1.12,1.05)*(1.-.22*smoothstep(.4,.6,fract(sin(dot(floor(u.xy*900.),vec2(3.1,7.7)))*91.)))*smoothstep(.99988,.99992,s)*(1.-cv*.8);
    if(u.z>.04){ vec3 g3=u*170., ce=floor(g3), fr=fract(g3)-.5; float r=fract(sin(dot(ce,vec3(12.99,78.23,37.72)))*43758.5); n+=vec3(.8,.88,1.)*step(.9965,r)*smoothstep(.32,.05,length(fr))*(.10+.45*fract(r*911.))*(1.-cv)*smoothstep(.04,.35,u.z); } c=mix(c,show(n),uN); }
  o=vec4(min(c+(fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.2)))*43758.5)-.5)*.006,1.),1.); }`; // the faintest grain, so the blue never bands
// Lamps seen directly: small soft discs that never shrink below a pixel. Upside down they stretch into the streaks lights make on water.
export const lampV = COMMON + V + /* glsl */ `
in vec3 position; in vec4 iA; in vec4 iB; uniform vec2 uRes; uniform float uFlip; out vec2 vQ; out vec3 vC; out float vK; flat out float vCo;
void main(){ vec3 p=iA.xyz; bool bloom=iB.w>3.5&&iB.w<4.5; vCo=bloom?0.:1.; if(bloom) p+=normalize(uCam-p)*3.; if(uFlip<0.) p.z=-p.z; vec4 c=projectionMatrix*modelViewMatrix*vec4(p,1.); float d=length(p-uCam), k=projectionMatrix[1][1]*uRes.y*.5/max(c.w,.01), r=iA.w*k, R=clamp(r*1.35,3.2,uRes.y*.18); vK=min(1.,(iB.w<1.5&&uFlip>0.?.13:.42)+r/2.6)*(1.-smoothstep(6000.,11000.,d))*uN; if(iB.w>1.5&&iB.w<2.5) vK*=.75; if(bloom&&uFlip>0.) vK*=.8;
  vec2 s=vec2(R); if(uFlip<0.){ s=vec2(max(R*1.1,4.2),clamp(26.*k*(.35+.65*clamp(uCam.z/60.,0.,1.)),R*5.,uRes.y*.20)); vK*=.42*(1.-smoothstep(500.,3500.,d)*.55)*(1.-smoothstep(50.,180.,uCam.z)); if(iA.z>45.) vK=0.; } vQ=position.xy; vC=iB.rgb/255.; c.xy+=position.xy*s*2./uRes*c.w; if(uFlip>0.) c.z-=.0004*c.w; gl_Position=c.w>.5?c:vec4(2.,2.,2.,1.); }`;
export const lampF = COMMON + /* glsl */ `
in vec2 vQ; in vec3 vC; in float vK; flat in float vCo; uniform float uFlip; out vec4 o;
void main(){ float r=dot(vQ,vQ); if(r>1.) discard; float e=1.-r; vec3 c; if(uFlip<0.){ float x=vQ.x+.22*sin(vQ.y*17.+uTime*1.6)+.13*sin(vQ.y*41.-uTime*2.3), w=.72+.28*sin(vQ.y*29.+uTime*1.1); c=vC*vC*e*w*exp(-x*x*7.)*(1.-vQ.y*vQ.y)*1.05; } else c=vC*vC*(e*e*e*.26+exp(-r*16.)*.5)+vec3(exp(-r*70.))*vCo; o=vec4(c*vK,1.); }`;

// The few plants beside you, in real 3D: bark tubes and leaf clusters that turn to face you, carrying the light traced at their own spot in the crown.
// They fade in over the picture first, and only then does the picture fade out, so nothing pops and nothing goes see-through.
export const nearV = COMMON + V + /* glsl */ `
in vec4 aP; in vec4 aL; in vec4 iP; uniform float uNearK; uniform float uW; uniform float uCrown; out vec2 vUv; out vec3 vL; out vec3 vP; out float vFa; flat out float vBark; flat out vec3 vT;
void main(){ vec2 c=iP.xy/7.; float g0=floor(iP.z/512.)*.25, h=mod(iP.z,512.)*.05, s=mod(iP.w,4096.)/4096., k=aL.w, w=aP.w/32000.; vec3 B=vec3(c,g0), p=B+aP.xyz/20000.*h; float d=length(uCam-vec3(c,g0+h*.5)); vFa=uNearK>0.?1.-smoothstep(.86,1.,d/(h*uNearK)):0.;
  vL=aL.rgb/255.; vL=2.*vL*vL; vBark=0.; if(k>63.){ vBark=1.; vL/=3.; vUv=vec2(0.); } else if(k>15.){ float q=k-16.; vUv=vec2(floor(q*.5)/7.*.93+.01,mod(q,2.)*.97+.015); }
  else { p=B+aP.xyz/20000.*h*mix(vec3(.84,.84,.93),vec3(1.),vFa); vec2 q=vec2(k==1.||k==2.?1.:-1.,k>1.5?1.:-1.); vUv=vec2(w>.5?-q.x:q.x,q.y)*.496+.5; float ro=(fract(w*37.)-.5)*2.6, z=uW*h*.43*uCrown*mix(.84,1.18,fract(w*91.))*mix(.55,1.,vFa); vec3 v=normalize(uCam-p), r=normalize(vec3(-v.y,v.x,0.)+1e-5), u=cross(v,r); vec2 e=vec2(q.x*cos(ro)-q.y*sin(ro),q.x*sin(ro)+q.y*cos(ro))*z; p+=r*e.x+u*e.y; p+=vec3(.6,.4,.25)*sin(uTime*1.9+w*40.+c.x)*.012*q.y; }
  float up=max(p.z-B.z-h*.35,0.); p.xy+=normalize(vec2(-uCam.y+c.y,uCam.x-c.x)+1e-5)*up*up/h*.022*sin(uTime*1.25+c.x*.11+c.y*.07+s*6.); vP=p; vT=mix(vec3(.80,.86,.82),vec3(1.22,1.13,.95),fract(s*7.31))*mix(.86,1.12,s); gl_Position=vFa<=0.?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
export const nearF = COMMON + SPILL + /* glsl */ `
uniform sampler2DArray uLeaf; uniform sampler2DArray uLay; uniform float uSp; uniform vec3 uLm; in vec2 vUv; in vec3 vL; in vec3 vP; in float vFa; flat in float vBark; flat in vec3 vT; out vec4 o;
void main(){ vec3 c; float al=1.; if(vBark>.5){ float a=lin(texture(uLay,vec3((vP.x+vP.y)*.55,vP.z*.16,24.)).rgb).g*2., b=lin(texture(uLay,vec3((vP.x-vP.y)*.9,vP.z*.5,25.)).rgb).g*2.; c=vL*mix(1.,a,.75)*mix(1.,b,.5)*1.75; }
  else { vec4 t=texture(uLeaf,vec3(vUv,uSp)); vec2 q=fwidth(vUv)*256.; float px=max(q.x,q.y); al=t.a*(1.+clamp(log2(max(px,1.)),0.,4.)*.25); float w=max(fwidth(al),.10); al=clamp((al-.45)/w+.5,0.,1.); c=lin(t.rgb)*uLm*(vL*.88+.085)*vT; }
  al*=vFa; if(al<.08) discard; if(uN>0.) c=c*mix(vec3(1.),vec3(.030,.043,.075),uN)+c*glow(vP.xy)*.95*exp(-max(vP.z-9.,0.)*.2)+c*spill(vP)*uN; o=vec4(show(haze(c,vP)),al); }`;

// Lit windows. Near by, each window decides for itself; far away windows share a decision, so towers keep their sparkle instead of turning flat.
const LIGHTS = /* glsl */ `
float h21(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*43.7); }
vec3 lights(vec2 uv,float l,float s,vec2 fw,float m,float mean){ bool tw=l>28.5; vec2 gd=tw?vec2(l==32.||l==35.?13.:9.,l==31.||l==36.?7.:6.):vec2(2.), q=uv*gd; float f=max(fw.x*gd.x,fw.y*gd.y), k=exp2(max(0.,ceil(log2(max(f*1.3,.001))))); vec2 id=floor(q/k); bool office=tw?l!=34.&&l!=36.:l>5.5&&l!=7.; float a=h21(id+s*vec2(191.7,347.3)), b=h21(id*1.7+s*71.+3.3), row=h21(vec2(id.y,s*413.)); float P,on; vec3 c;
  if(office){ // offices light whole floors at a time: some full, some half, some dark
    P=(.30+.62*s)*smoothstep(.10,.75,row+.25*s); on=k>1.?P*(.72+.45*a):smoothstep(P+.03,P-.03,a*.8+.1)*(.60+.55*b); c=(tw?l<31.5:l>8.5)&&s>.35?vec3(.74,.90,1.):s>.8?vec3(1.,.93,.80):vec3(1.,.79,.45); on*=tw?1.35:.62; }
  else { P=.36*(.55+.9*s); on=k>1.?P*(.35+1.3*a)*mix(1.,.6,smoothstep(2.,16.,k)):smoothstep(P+.02,P-.02,a)*(.35+1.1*b); c=mix(vec3(1.,.66,.34),vec3(1.,.84,.60),b); }
  float M=mix(m,mean,smoothstep(.35,1.1,f)); return c*on*M*.80*uN; }`;
// Everything built by hand: monument, islands, landmark towers. Twenty bytes a corner: place, material, traced light for day and night, facing.
export const solidV = COMMON + V + FLIP + /* glsl */ `
in vec3 position; in float aM; in vec4 aL; in vec4 aN; in vec4 aG; uniform vec3 uMid; uniform float uSc; out vec3 vP; out vec3 vL; out vec3 vG; out vec3 vN; out float vE; flat out int vM;
void main(){ vec3 p=position*uSc+uMid; vec3 n=aN.xyz*255.; n=(n-256.*step(127.5,n))/127.; vN=n; vM=int(aM+.5); vL=2.*aL.rgb*aL.rgb; vG=8.*aG.rgb*aG.rgb; vE=aL.a; vP=p; gl_Position=projectionMatrix*modelViewMatrix*vec4(mir(p),1.); }`;
export const solidF = COMMON + MURK + LIGHTS + /* glsl */ `
uniform sampler2DArray uLay; uniform sampler2DArray uWin; uniform vec4 uMa[42]; uniform vec3 uMc[42]; uniform vec3 uTint[8]; uniform float uMean[16]; uniform float uAng; in vec3 vP; in vec3 vL; in vec3 vG; in vec3 vN; in float vE; flat in int vM; out vec4 o;
vec3 T3(vec2 u,float l){ return lin(texture(uLay,vec3(u,l)).rgb); }
// Sky, water and far shore as a polished surface sees them.
vec3 env(vec3 r){ vec3 k=skyBase(vec3(r.xy,abs(r.z))); return r.z<0.?mix(k*vec3(.34,.38,.37),k,exp(r.z*7.)):k; }
void main(){ vec3 n=normalize(vN), v=normalize(vP-uCam), E=mix(vL,vG,uN), c; float d=length(vP-uCam); bool wall=abs(n.z)<.72; vec2 t=normalize(vec2(-n.y,n.x)+1e-5), q; float ca=cos(uAng), sa=sin(uAng); q=wall?vec2(dot(vP.xy,t),vP.z):vec2(vP.x*ca+vP.y*sa,vP.y*ca-vP.x*sa);
  int m=vM; float ndv=max(-dot(n,v),0.), fr=pow(1.-ndv,5.);
  if(m>=40){ float l=float(m-40); const float A[12]=float[12](36.,34.,34.,34.,33.,33.,35.,35.,30.,29.,31.,29.); l=A[int(l+.5)]; vec2 u=q*vec2(1./22.,1./(l==31.||l==36.?27.:23.4)); vec3 a=T3(u,l), tn=uTint[int(vE*255.+.5)]; bool gl=l<31.5; vec2 fw=fwidth(u), sh=shade(vP+vec3(n.xy*8.,1.)); E=SKYL*(.62+.2*max(n.z,0.))*sh.y+SUNL*.085+SUNL*max(dot(n,uSun),0.)*sh.x; tn/=dot(tn,vec3(.3333)); c=a*(gl?vec3(1.):mix(vec3(1.),tn,.4))*E; c+=env(reflect(v,n))*(gl?.13*(1.-smoothstep(.05,.30,dot(a,vec3(.333))))+.55*fr:.14*fr)*mix(1.,.5,uN); if(uN>0.&&wall){ float s=fract(sin(uMean[0]*91.+floor(vP.x/90.)*12.9+floor(vP.y/90.)*78.2)*437.5); c+=lights(u,l,s,fw,texture(uWin,vec3(u,l-15.)).r,.22); } }
  else if(m==0){ // verdigris: pale on the ridges, dark and brownish where rain and soot sit in the folds, streaked by a century of weather
    vec3 w=abs(n); w/=w.x+w.y+w.z; float g1=(T3(vP.yz*.21,25.).g*w.x+T3(vP.xz*.21,25.).g*w.y+T3(vP.xy*.21,25.).g*w.z)*2., g2=(T3(vP.yz*.95,25.).g*w.x+T3(vP.xz*.95,25.).g*w.y+T3(vP.xy*.95,25.).g*w.z)*2.; float a=atan(vP.y,vP.x), st=T3(vec2(dot(vP.xy,vec2(.80,.60))*.13+w.x*.31,vP.z*.021),24.).g*2., h=vE; float fig=step(47.5,vP.z);
    vec3 pale=vec3(.440,.620,.530), mid=vec3(.290,.455,.385), dark=vec3(.105,.165,.130); c=mix(dark,mid,smoothstep(.18,.52,h)); c=mix(c,pale,smoothstep(.50,.86,h)*.75); c=mix(mid,c,fig); c*=mix(1.,st,.42)*mix(1.,g1,.20)*mix(1.,g2,.22*exp(-d*.02)); c=mix(c,c*vec3(1.12,.92,.78),smoothstep(1.25,.75,st)*.35);
    float px=length(fwidth(vP)); if(px<.12&&fig>.5){ float s1=abs(fract(vP.z/2.35+.21*sin(a*2.))-.5)*2.35, s2=abs(fract(a*7./6.2832+floor(vP.z/2.35)*.5)-.5)*length(vP.xy)*.9; float ln=1.-smoothstep(.012,.03+px,min(s1,s2)); c*=1.-.20*ln*(1.-px/.12); } // the seams between hammered copper sheets
    c=c*E+env(reflect(v,n))*(.018+.16*fr)*min(dot(E,vec3(.4)),1.); }
  else if(m==1){ vec3 g=vec3(1.,.70,.27), r=reflect(v,n); float s=max(dot(r,uSun),0.); float l=dot(vL,vec3(.33)); c=g*g*E*.42+g*env(r)*mix(.95,.10,uN)*(.45+.55*min(l*1.4,1.))+g*vec3(1.,.93,.8)*(pow(s,28.)*1.6+pow(s,240.)*5.)*(1.-uN)*step(.3,l)+uN*g*vec3(1.1,.62,.24)*(.05+.26*pow(ndv,1.6)); }
  else { vec4 k=uMa[m]; vec2 u=q*k.yz; if(m==8) u=vec2(q.x/4.2,(vP.z-2.2)/18.1); vec3 a=uMc[m]; bool stone=m==2||m==3||m==4||m==15||m==5||m==30; if(k.x>=0.){ a*=T3(u,k.x); if(stone){ float w2=smoothstep(.38,.62,texture(uLay,vec3(q*.037+.21,24.)).g*.6+texture(uLay,vec3(q.yx*.021,25.)).g*.4); a=mix(a,T3(u*vec2(-1.,1.)+vec2(.37,0.),k.x)*uMc[m],w2); } } /* two cuts of the same wall, swapped in patches, so the eye finds no repeat */ if(m==30) a=mix(T3(u,k.x+1.)*.9,a,smoothstep(.15,.95,vP.z+.35*(T3(q*.11,25.).g*4.-1.))); if(k.x>=0.){ float s=T3(vec2((vP.x+vP.y)*.055,vP.z*.05+(wall?0.:vP.x*.05)),24.).g*2., g=T3(q*.043,25.).g*2.; a*=mix(1.,s,wall?(stone?.34:.20):.12)*mix(1.,g,stone?.24:.16); if(stone&&wall&&m!=30){ float st=T3(vec2(q.x*.16,vP.z*.012),24.).g*2., foot=m==4?smoothstep(4.6,2.6,vP.z):0.; a*=1.-.30*smoothstep(1.15,.55,st); a*=mix(vec3(1.),vec3(.58,.60,.50),foot); } }
    c=a*E; if(k.w>0.){ vec3 r=reflect(v,n); c+=env(r)*k.w*(.10+.80*fr)*mix(1.,.6,uN); }
    if(m==17) c+=uN*vec3(1.,.55,.20)*.9*(.55+.45*smoothstep(35.7,38.6,vP.z)); else if(m==8&&uN>0.) c+=lights(u*.5,4.,.62,fwidth(u)*.5,texture(uWin,vec3(u,13.)).r,uMean[13])*.7; else if(m==29) c+=uN*vec3(1.,.70,.38)*.42; else if(m==27) c+=uN*vec3(1.,.80,.52)*.10; else if(m==11) c+=uN*vec3(1.,.78,.48)*.10*(1.-fr); }
  o=vec4(show(haze(murk(c),vP)),1.); }`;
// One 14-triangle block, drawn thousands of times. Sixteen bytes hold its place, size, height, wall picture, tint, roof type and its true roof colour.
export const houseV = COMMON + V + FLIP + /* glsl */ `
in vec3 position; in vec3 normal; in vec4 iP; in vec4 iS; uniform vec3 uTint[8]; out vec2 vUv; out vec3 vL; out vec3 vP; flat out vec3 vN; flat out vec3 vK; out vec2 vZ; flat out vec3 vR; flat out float vS; flat out vec3 vT; flat out float vSn;
void main(){ vS=fract(sin(dot(iP.xy,vec2(.01271,.04311)))*4375.5); vec2 c=iP.xy/3., wd=iP.zw*.01; float h=iS.x*.02, an=iS.y/32767.*3.14159265, z=mod(iS.z+65536.,65536.), rc=mod(iS.w+65536.,65536.);
  float sty=mod(z,32.), hip=mod(floor(z/32.),2.), red=mod(floor(z/64.),2.), tint=mod(floor(z/128.),8.), sd=floor(z/1024.); vR=lin(vec3(floor(rc/2048.),mod(floor(rc/32.),64.)*.5,mod(rc,32.))/31.); vR=mix(vec3(dot(vR,vec3(.30,.55,.15))),vR,.75)*.86;
  float rise=hip*wd.y*.27, ov=hip*.5, par=(hip<.5&&h>6.)?.9:0.; vec3 p, N; float wall=step(position.z,1.5);
  if(wall>.5){ p=vec3(position.xy*wd*.5,position.z*h); N=normal; bool ax=abs(normal.x)>.5; float L=ax?wd.y:wd.x, t=ax?position.y*normal.x:-position.x*normal.y, tall=step(5.5,sty); float bays=max(1.,floor(L/3.4+.5)), fl=max(1.,floor((h-par)/mix(3.4,3.8,tall)+.5)); vUv=vec2((t*.5+.5)*bays*.5+mod(sd,2.)*.5,position.z*fl*.5*h/max(h-par,1.)); if(h>25.&&sty<11.5){ const float A[12]=float[12](36.,34.,34.,34.,33.,33.,35.,35.,30.,29.,31.,29.), B2[12]=float[12](34.,36.,33.,36.,32.,33.,35.,36.,30.,31.,29.,30.); int si=int(sty+.5); sty=vS<.5?A[si]:B2[si]; float fh=sty==31.||sty==36.?7.:6.; vUv=vec2((t*.5+.5)*max(1.,floor(L/22.*3.+.5))/3.+floor(sd*.5)/3.,position.z*max(1.,floor((h-par)/3.9+.5))/fh*h/max(h-par,1.)); } }
  else { float rg=step(2.5,position.z); p=mix(vec3(position.xy*(wd*.5+ov),h-ov*.25-par),vec3(position.x*(wd.x-wd.y)*.5,0.,h+rise-par),rg); N=normalize(vec3(normal.xy*rise,wd.y*.5)); vec2 pr=vec2(-normal.y,normal.x); vUv=hip>.5?vec2(dot(p.xy,pr),wd.y*.5-abs(dot(p.xy,normal.xy)))/2.8:(p.xy+sd)/13.; }
  float ca=cos(an), sa=sin(an); mat2 R=mat2(ca,sa,-sa,ca); vec3 w=vec3(R*p.xy+c,p.z+1.5), n=vec3(R*N.xy,N.z); float nl=dot(n,uSun); vN=n; vZ=vec2(p.z,h-par-p.z); vT=uTint[int(tint)];
  vSn=nl; vL=wall>.5?SKYL*(.62+.10*n.z)+SUNL*.085:SKYL*.95; vK=vec3(wall>.5?sty:hip>.5?21.:20.,wall,red); vP=w; gl_Position=projectionMatrix*modelViewMatrix*vec4(mir(w),1.); }`;
export const houseF = COMMON + MURK + LIGHTS + /* glsl */ `
uniform sampler2DArray uLay; uniform sampler2DArray uWin; uniform float uMean[16]; uniform vec3 uRoof[2]; in vec2 vUv; in vec3 vL; in vec3 vP; flat in vec3 vN; flat in vec3 vK; in vec2 vZ; flat in vec3 vR; flat in float vS; flat in vec3 vT; flat in float vSn; out vec4 o;
void main(){ vec2 sh=shade(vP+vec3(vN.xy*8.,1.)); vec3 vL2=vL*sh.y+SUNL*max(vSn,0.)*sh.x; vec3 c, gw=glow(vP.xy); float d=length(vP-uCam); vec3 v=(vP-uCam)/d;
  if(vK.y<.5){ vec3 t=lin(texture(uLay,vec3(vUv,vK.x)).rgb)/uRoof[vK.x>20.5?1:0]; c=(vK.z>.5?vec3(.30,.105,.062):vR)*mix(vec3(1.),t,.8)*(vL2+gw*.10); }
  else { float l=vK.x; bool gl=(l>8.5&&l<11.5)||(l>28.5&&l<31.5), tw=l>28.5; vec2 fw=fwidth(vUv); vec3 t=lin(texture(uLay,vec3(vUv,l)).rgb); float par=smoothstep(-.02,.02,-vZ.y); if(par>0.) t=mix(t,vec3(.46),par*(gl?.5:1.)); float s=lin(texture(uLay,vec3((vP.x+vP.y)*.031+vS,vP.z*.019+vS,24.)).rgb).g*2.; vec3 ti=vT/dot(vT,vec3(.3333)); c=t*(tw?mix(vec3(1.),ti,l>31.5?.45:.15)*mix(.72,1.22,fract(vS*7.3)):gl?mix(vec3(1.),vT,.35):vT)*(vL2+gw*1.2*exp(-max(vZ.x-3.,0.)*.10))*mix(1.,s,gl?.10:.30);
    if(!gl_FrontFacing) c=vec3(.28)*vL2*.7; else { vec3 r=reflect(v,vN); r.z=abs(r.z); float f=pow(1.-abs(dot(v,vN)),5.), g=tw?(gl?.10:.05)*(1.-smoothstep(.05,.30,dot(t,vec3(.333))))+(gl?.55:.12)*f:gl?.26+.60*f:(l==6.||l==8.)?.06+.3*f:.02+.18*f; c+=skyBase(r)*g*mix(1.,.45,uN)*(1.-par); if(uN>0.&&par<.5) c+=lights(vUv,l,vS,fw,texture(uWin,vec3(vUv,tw?l-15.:l)).r,tw?.22:uMean[int(l)]); } }
  o=vec4(show(haze(murk(c),vP)),1.); }`;
export const landF = COMMON + SPILL + /* glsl */ `
uniform sampler2D uFar; uniform sampler2DArray uMat; uniform sampler2DArray uMatB; uniform float uPair; uniform sampler2DArray uLay; uniform vec4 uReg[2]; uniform vec3 uRoof[2]; in vec3 vP; out vec4 o;
#ifdef RICH
// For strong machines: a surface seen close up. The picture is laid at whatever size suits the distance, from s metres up to big, so it is neither a blur nearby nor grain far off.
vec3 fine(vec2 u,vec2 gx,vec2 gy,float l,float s,float big,float d){ float z=clamp(log2(max(d,1.)/(s*4.5)),0.,log2(big/s)), a=floor(z), t=smoothstep(.2,.8,z-a), k=exp2(-a)/s; vec2 r=vec2(.8,.6);
  vec3 A=lin(textureGrad(uLay,vec3(u*k,l),gx*k,gy*k).rgb), B=lin(textureGrad(uLay,vec3(u*k*.5,l),gx*k*.5,gy*k*.5).rgb); k*=.37; vec3 C=lin(textureGrad(uLay,vec3(vec2(u.x*r.x-u.y*r.y,u.x*r.y+u.y*r.x)*k+.3,l),gx*k,gy*k).rgb); return mix(mix(A,B,t),C,.38); }
#endif
vec3 mt(vec2 u,float l,vec2 x,vec2 y){ return lin(textureGrad(uLay,vec3(u,l),x,y).rgb); }
void main(){ vec2 p=vP.xy, dx=dFdx(p), dy=dFdy(p), b=(p-vec2(-3200.,-3000.))/vec2(8800.,9000.); vec3 N=normalize(cross(dFdx(vP),dFdy(vP))); float d=length(vP-uCam); vec2 e=min(b,1.-b); vec3 f=lin(textureGrad(uFar,clamp(b,.002,.998),dx/8800.,dy/9000.).rgb), gw=glow(p), sp=spill(vP)*uN; f=mix(vec3(.105,.125,.115),f*1.05,smoothstep(0.,.02,min(e.x,e.y))); vec2 sd=shade(vP+vec3(0.,0.,1.)); vec3 day=SUNL*.707*.80*sd.x+SKYL*sd.y, c=f*day*mix(1.,.9,uN)+f*gw*1.1;
#ifdef RICH
  if(d<3000.){ float near=1.-smoothstep(1100.,3000.,d), lost=(1.-smoothstep(.148,.166,b.x))*smoothstep(.322,.345,b.y); float q0=textureLod(uLay,vec3(p*.0007,25.),3.).g, q1=texture(uLay,vec3(p.yx*.013,25.)).g; // a corner of the photo is missing: yards and rough grass there instead
    f=mix(f,mix(vec3(.185,.175,.158),vec3(.085,.100,.040),smoothstep(.47,.60,q0*.85+q1*.15)),lost); float lum=dot(f,vec3(.3,.55,.15)), leaf=smoothstep(1.30,1.75,f.g/max(f.b,.004))*smoothstep(.74,.88,f.g/max(f.r,.004)); f=mix(f,mix(vec3(lum)*vec3(1.07,1.,.89),f,.55),1.-leaf); f=mix(f,mix(f,lum*vec3(.92,1.12,.42),.45),leaf); // dry grass is olive in the photo, and still grass
    vec3 t=vec3(0.); if(leaf<1.) t+=(1.-leaf)*fine(p,dx,dy,17.,3.7,22.,d)/vec3(.278,.259,.233); if(leaf>0.) t+=leaf*fine(p,dx,dy,19.,5.3,22.,d)/vec3(.209,.226,.087); f*=mix(vec3(1.),clamp(t,.3,2.)*mix(.78,1.18,smoothstep(.3,.7,q1)),near); c=f*day*mix(1.,.9,uN)+f*gw*1.1; }
#endif
  float w=0.; vec2 a=vec2(0.); float L=0.; for(int i=0;i<2;i++){ vec2 u=(p-uReg[i].xy)/uReg[i].zw, q=min(u,1.-u); float k=smoothstep(0.,.01,min(q.x,q.y)); if(k>w){ w=k; a=u; L=float(i); } } w*=1.-smoothstep(900.,2200.,d);
  if(abs(N.z)<.35){ vec2 t=normalize(vec2(-N.y,N.x)); vec3 s=lin(texture(uLay,vec3(dot(p,t)/2.6,vP.z/1.75,37.)).rgb)*vec3(.82,.79,.74); float nl=max(dot(vec3(N.xy*sign(dot(N.xy,uCam.xy-p)),0.),uSun),0.); c=s*(SUNL*nl+SKYL*.6)*mix(vec3(.42,.46,.36),vec3(1.),smoothstep(.1,1.1,vP.z))+s*gw*.6; }
  else if(w>0.){ vec4 m=texture(uMat,vec3(a,L)); if(uPair>0.) m=vec4(m.rg,texture(uMatB,vec3(a,L)).rg); float q=lin(texture(uLay,vec3(p*.043,25.)).rgb).g*2., q2=lin(texture(uLay,vec3(p.yx*.31,25.)).rgb).g*2., j=(q2-1.)*.06, aa=clamp(length(dx)*.6,.03,.25);
    float br=smoothstep(.5-aa,.5+aa,m.r+j*.3), st=smoothstep(.5-aa,.5+aa,m.g+j*.3), gr=smoothstep(.42,.58,m.b+(q-1.)*.10+j*1.4);
    vec3 g=mix(mt(p/3.7,17.,dx/3.7,dy/3.7),mt(p.yx/9.1+.2,17.,dx.yx/9.1,dy.yx/9.1),.5)*vec3(.62,.63,.66)*mix(1.,q,.25);
    if(gr>0.){ vec3 G=mix(mt(p/5.3,19.,dx/5.3,dy/5.3),mt(p.yx/17.3+.3,19.,dx.yx/17.3,dy.yx/17.3),.5); G*=vec3(.95,.93,.92)*mix(1.,q,.30)*mix(1.,.5+.5*lin(texture(uLay,vec3(p*.009,25.)).rgb).g*2.,.45); g=mix(g,G,gr); }
    if(br>0.){ float ca=cos(.62), sa=sin(.62); mat2 R=mat2(ca,-sa,sa,ca); const vec2 k2=vec2(2.3,3.6); vec2 u=R*p/k2; g=mix(g,mt(u,22.,R*dx/k2,R*dy/k2)*vec3(.80,.80,.80)*mix(1.,q,.35),br); }
    if(st>0.) g=mix(g,mt(p/5.2,18.,dx/5.2,dy/5.2)*vec3(.80,.79,.77)*mix(1.,q,.35),st);
    float sun=clamp((m.a-.35)/.65,0.,1.), ao=min(m.a/.35,1.); c=mix(c,g*(SUNL*.707*sun+SKYL*mix(.45,1.,ao)+(gw+sp)*mix(.5,1.,ao)),w); }
  o=vec4(show(haze(c,vP)),1.); }`;
// Water: a wind-ruffled harbour. The slopes come from a real wave spectrum; the sky photograph is what the waves reflect.
export const waterF = COMMON + /* glsl */ `
uniform sampler2D uRip; uniform sampler2D uCloud; in vec3 vP; out vec4 o;
vec3 skyP(vec3 r,float l){ float el=degrees(asin(clamp(r.z,0.,1.)))/62.; vec3 t=textureLod(uCloud,vec2(atan(r.x,r.y)/6.2831853,clamp(el,.09,.91)),l).rgb; return mix(lin(t)*vec3(1.10,.98,.93),skyBase(r),uN); }
void main(){ if(dot(vP.xy,vP.xy)<2500.){ o=vec4(show(vec3(.085,.075,.062)*mix(1.,.05,uN)),1.); return; } // under the fort there is no water: a gap in its walls shows dark stone
  vec3 v=uCam-vP; float d=length(v); v/=d; vec2 p=vP.xy, vh=normalize(v.xy+1e-5); const mat2 R1=mat2(.829,.559,-.559,.829), R2=mat2(.454,-.891,.891,.454);
  vec2 a=(texture(uRip,p/57.+vec2(uTime*.031,uTime*.018)).rg-.5)*.8, b=transpose(R1)*((texture(uRip,R1*p/173.+vec2(uTime*.013,uTime*.006)).rg-.5)*.8), c=transpose(R2)*((texture(uRip,R2*p/13.7+vec2(uTime*.09,-uTime*.05)).rg-.5)*.8);
  float gust=.60+.8*texture(uRip,p/1900.+uTime*.0004).b, lost=1.-exp(-d*.0030); vec2 g=(a*.62+b*.42+c*.42*exp(-d*.010))*gust*mix(.52,.30,lost); // far off, many waves share one pixel: what is left is a mean tilt towards you
  vec3 n=normalize(vec3(-g+vh*(.075+.050*lost),1.)); float nv=dot(n,v); nv=.5*(nv+sqrt(nv*nv+.030)); float F=.02+.98*pow(1.-min(nv,1.),5.);
  vec3 r=reflect(-v,n); r.z=.5*(r.z+sqrt(r.z*r.z+.035)); r=normalize(r); vec3 sk=mix(skyP(r,6.6+.6*lost),skyBase(r)*1.06,.55), day=SUNL*.707+SKYL; vec3 deep=mix(vec3(.020,.086,.124),vec3(.050,.060,.054),uN)*mix(.86,1.18,texture(uRip,p/690.+.37).b)*day*(1.+2.2*clamp(dot(g,vh)+.03,-.10,.16))*mix(1.,.10,uN);
  vec3 q=mix(deep,sk,F*.92); float sp=max(dot(r,uSun),0.); q+=SUNL*(pow(sp,700.)*8.+pow(sp,90.)*.5)*mix(.8,.25,lost)*F*4.; if(uN>0.){ vec2 f=-vh; float k=.55+2.2*max(dot(g,vh)+.05,0.); q+=(glow(p+f*140.)+glow(p+f*420.)+glow(p+f*900.)*.8)*.16*k; // the lit shore smeared towards you by the waves
    float s=dot(-p,f), w=length(-p-f*s)/(7.+s*.05); q+=uN*vec3(.26,.40,.31)*exp(-w*w)*step(0.,s)*smoothstep(330.,60.,s)*.16*k; }
  o=vec4(show(haze(q,vP)),1.); }`;

// The Statue: weathered copper with its light already in it, a picture for day and a picture for night, both at two centimetres a dot.
export const ladyV = COMMON + V + FLIP + /* glsl */ `
in vec3 position; in vec2 aU; in vec4 aN; uniform vec3 uMid; uniform float uSc; out vec3 vP; out vec2 vU; out vec3 vN;
void main(){ vec3 p=position*uSc+uMid; vP=p; vU=aU; vN=aN.xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(mir(p),1.); }`;
export const ladyF = COMMON + MURK + /* glsl */ `
uniform sampler2D uDay; uniform sampler2D uNight; in vec3 vP; in vec2 vU; in vec3 vN; out vec4 o;
void main(){ vec3 a=texture(uDay,vU).rgb, c=1.3*a*a; if(uN>0.){ vec3 b=texture(uNight,vU).rgb; c=mix(c,1.6*b*b,uN); }
  vec3 n=normalize(vN), v=normalize(vP-uCam); float f=pow(1.-max(-dot(n,v),0.),5.); c+=skyBase(reflect(v,n))*(.010+.10*f)*min(dot(c,vec3(1.1)),1.); // a trace of sky on the skin, only where light gets in
  o=vec4(show(haze(murk(c),vP)),1.); }`;
// The flag behind the Statue, 5.8 by 11 metres. Waves start small at the pole, grow and run out to the free edge; gusts come and go.
export const flagV = COMMON + V + /* glsl */ `
in vec3 position; out vec3 vP; out vec2 vQ; out vec3 vN;
vec3 cloth(vec2 q){ float x=q.x, h=q.y, t=uTime, gust=.80+.20*sin(t*.43+sin(t*.19)*2.), A=(.10+.074*x)*smoothstep(0.,1.6,x)*gust;
  float w=A*(sin(1.22*x-4.3*t+.34*h)+.42*sin(2.35*x-6.6*t-.62*h+1.3)+.16*sin(4.6*x-10.4*t+1.1*h)), sway=.055*x*sin(t*.61+.4);
  float along=x*(.965-.02*gust), drop=-.011*x*x*(1.35-gust*.75)+.05*x*sin(.9*x-3.1*t+.5)*.35; vec2 D=vec2(.547,.837);
  return vec3(-98.12,147.13,33.45+h+drop)+vec3(D*along+vec2(-D.y,D.x)*(w+sway),0.); }
void main(){ vQ=position.xy+.5; vec2 q=vQ*vec2(11.02,5.8); vP=cloth(q); vN=normalize(cross(cloth(q+vec2(.05,0.))-vP,cloth(q+vec2(0.,.05))-vP)); gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.); }`;
export const flagF = COMMON + /* glsl */ `in vec3 vP; in vec2 vQ; in vec3 vN; out vec4 o;
float star(vec2 p,float r){ float a=atan(p.x,p.y), s=1.2566371; a=abs(mod(a+s*.5,s)-s*.5); vec2 q=length(p)*vec2(cos(a),sin(a)); vec2 e=r*vec2(1.-.382*.809017,-.382*.587785); return dot(q-vec2(r,0.),normalize(vec2(-e.y,e.x))); }
void main(){ vec2 q=vQ; float w=max(fwidth(q.y),1e-5)*13., s=q.y*13., f=abs(fract(s*.5+.25)-.5)*2.; // 13 stripes, red at both edges
  float red=mix(smoothstep(.5-w*.5,.5+w*.5,f),.5,smoothstep(.7,1.6,w)); red=1.-red; vec3 c=mix(vec3(.80,.79,.76),vec3(.430,.012,.040),red);
  vec2 k=vec2(q.x/.4,(q.y-6./13.)*13./7.), fw=fwidth(k)+1e-5; float inC=smoothstep(.5,-.5,(k.x-1.)/fw.x)*smoothstep(-.5,.5,k.y/fw.y);
  vec2 g=vec2(k.x*12.,k.y*10.), id=floor(g+.5); float px=length(fwidth(g)), st=0.; // 50 stars, in rows of six and five
  for(int i=0;i<4;i++){ vec2 n=floor(g)+vec2(i&1,i>>1); if(n.x<1.||n.x>11.||n.y<1.||n.y>9.||mod(n.x+n.y,2.)>.5) continue; vec2 d=(g-n)*vec2(.4*1.9/12.,7./13./10.); float e=star(d,.0308), aa=max(fwidth(q.y),1e-5); st=max(st,smoothstep(aa*.6,-aa*.6,e)); }
  st=mix(st,.11,smoothstep(.5,1.3,px)); c=mix(c,mix(vec3(.006,.030,.115),vec3(.80),st),inC);
  vec3 n=normalize(vN), v=normalize(uCam-vP); if(dot(n,v)<0.) n=-n; float l=dot(n,uSun); // thin cloth: sun from behind shines through
  vec3 L=SUNL*(max(l,0.)+.38*max(-l,0.))+SKYL*(.66+.26*n.z); L+=uN*(glow(vP.xy)*.8+vec3(.21,.185,.14)*(.55+.45*abs(n.x)));
  o=vec4(show(haze(c*L,vP)),1.); }`;
