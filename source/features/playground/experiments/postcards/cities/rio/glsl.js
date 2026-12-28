// Shared by every shader: one winter morning sun, one sky, one tone curve. No lights, no shadow maps, no post-processing.
import { FIRELIGHT, LIT } from '../firelight';
export const COMMON = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2DArray;
uniform vec3 uCam; uniform float uTime; uniform vec3 uSun; uniform float uN; uniform vec3 uSL; uniform vec3 uKL; uniform sampler2D uGlow; uniform sampler2D uCloud;
vec3 lin(vec3 c){return c*(c*(c*.305306011+.682171111)+.012522878);}
float h21(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.547); }
vec3 skyBase(vec3 d){
  float h=max(abs(d.z),0.); vec3 c=mix(vec3(.60,.70,.80),vec3(.085,.205,.520),1.-exp(-h*3.4));
  float s=max(dot(d,uSun),0.); c+=vec3(1.,.82,.58)*(pow(s,6.)*.13+pow(s,48.)*.30); c=mix(c,vec3(.78,.76,.72),(1.-smoothstep(0.,.14,h))*pow(s*.5+.5,3.)*.40);
  if(uN>0.){ vec3 n=mix(vec3(.050,.042,.042),vec3(.0042,.0068,.0165),1.-exp(-h*7.))+vec3(.30,.38,.55)*(pow(s,40.)*.030+pow(s,400.)*.08); c=mix(c,n,uN); } return c;
}
vec3 show(vec3 x){ x*=mix(1.10,1.85,uN); x=mix(vec3(dot(x,vec3(.2126,.7152,.0722))),x,1.10); x=max(x,0.); x=x*sqrt(sqrt(x+.02))*1.10; x=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); return pow(x,vec3(.4545)); }
// Air between you and it: thicker near the sea than up here, so far hills fade from the foot upwards.
${FIRELIGHT}vec3 haze(vec3 c,vec3 p){ ${LIT}vec3 v=p-uCam; float d=length(v); v/=d; float zz=.5*(p.z+uCam.z), k=mix(.000062,.000040,clamp(zz/700.,0.,1.)); float f=1.-exp(-d*k-pow(d*.000016,2.)); v.z=max(v.z,.012); return mix(c,skyBase(v)*mix(vec3(.93,.97,1.02),vec3(1.),uN),f); }
#define SUNL uSL
#define SKYL uKL
// Light from the street lamps, looked up at any spot in the city.
vec3 glow(vec2 p){ if(uN<=0.) return vec3(0.); vec2 q=(p-vec2(-3240.,-5140.))/10240.; vec2 e=min(q,1.-q); float k=smoothstep(0.,.03,min(e.x,e.y)); vec3 g=textureLod(uGlow,q,0.).rgb; return k*1.7*g*g*uN; }
`;
const V = `uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix;`;
// Terraces, walls, stairs: stone pictures at their real size, lit by one baked light map.
export const archV = COMMON + V + /* glsl */ `
in vec3 position; in vec2 aM; in vec2 lit; in vec2 uvs; uniform vec3 uMid; uniform float uSc; out vec2 vUv; centroid out vec2 vLm; out vec3 vP; flat out vec2 vM;
void main(){ vec3 p=position*uSc+uMid; vUv=uvs/512.; vLm=lit; vP=p; vM=vec2(aM.x*255.,aM.y); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
export const archF = COMMON + /* glsl */ `
uniform sampler2D uLight; uniform sampler2D uLightN; uniform sampler2DArray uLay; uniform vec3 uMean[8]; uniform vec3 uTone[15]; in vec2 vUv; centroid in vec2 vLm; in vec3 vP; flat in vec2 vM; out vec4 o;
vec3 tx(vec2 u,float l){ return lin(texture(uLay,vec3(u,l)).rgb)/uMean[int(l)]; }
void main(){ int m=int(vM.x+.5); vec3 N=normalize(cross(dFdx(vP),dFdy(vP))), V_=normalize(vP-uCam); float d=length(vP-uCam); vec3 a=uTone[m];
  // which picture, and how many metres it spans
  float l=m==0?0.:m==1?1.:m==2?2.:m==3?3.:m==4?4.:m==5?5.:-1., s=m==0?2.9:m==1?2.6:m==2?3.6:m==3?1.7:m==4?4.4:20.;
  float g=tx(vP.xy*.083+vP.z*vec2(.031,.057),3.).g, w=tx(vec2((vP.x+vP.y*.7)*.11,vP.z*.035),5.).g;
  if(l>=0.){ vec3 t=tx(vUv/s,l); t=mix(vec3(dot(t,vec3(.33))),t,.55); float far=smoothstep(25.,120.,d); t=mix(t,vec3(1.),far*.35); a*=m==4?mix(vec3(1.),t,.4):m==2?mix(vec3(1.),pow(t,vec3(.62)),.85):m==3?mix(vec3(1.),t,.5):t; a*=mix(1.,g,.35); if(m==2||m==3) a*=mix(1.,clamp(w,.45,1.35),.34*(1.-abs(N.z))); }
  if(m==4){ vec2 j=vUv/vec2(1.12,.56); j.x+=.5*mod(floor(j.y),2.); vec2 e=abs(fract(j)-.5)*vec2(1.12,.56), w2=vec2(1.12,.56)*.5-e; float fw=length(fwidth(vUv)); a*=mix(1.,.45,(1.-smoothstep(.004,.010+fw,min(w2.x,w2.y)))*(1.-smoothstep(.02,.12,fw))); a*=.82+.36*h21(floor(j)); }
  else if(m==9){ a*=.9+.1*step(.5,fract(vUv.x*9.)); }
  else if(m==12) a*=mix(1.,g,.5);
  vec3 L=texture(uLight,vLm).rgb; L=2.*L*L; if(uN>0.){ vec3 n=texture(uLightN,vLm).rgb; n=2.*n*n; L=mix(L,n+vec3(.0060,.0078,.0125),uN); }
  vec3 c=a*vM.y*L; float f=pow(1.-max(-dot(V_,N),0.),5.); vec3 r=reflect(V_,N); r.z=abs(r.z);
  if(m==4){ vec3 q=skyBase(r); c+=mix(vec3(dot(q,vec3(.3,.5,.2))),q,.45)*(.016+.26*f); } if(m==1) c+=skyBase(r)*(.012+.16*f)*min(1.,dot(L,vec3(.6))); if(m==8||m==10) { vec3 q=skyBase(r); c+=mix(vec3(dot(q,vec3(.3,.5,.2))),q,.5)*(m==10?.07+.5*f:.05+.25*f); }
  o=vec4(show(haze(c,vP)),1.); }`;
// The statue: light traced on the full model, carried by a lighter one; the soapstone triangles are drawn in when you are near.
export const statV = COMMON + V + /* glsl */ `in vec3 position; in vec2 uv; in vec3 normal; uniform vec3 uMid; uniform float uSc; out vec2 vU; out vec3 vP; out vec3 vN; void main(){ vec3 p=position*uSc+uMid; vP=p; vU=uv; vN=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
export const statF = COMMON + /* glsl */ `
uniform sampler2D uDay; uniform sampler2D uNight; uniform sampler2DArray uLay; uniform vec3 uMean[8]; in vec2 vU; in vec3 vP; in vec3 vN; out vec4 o;
float tl(vec2 u,float l){ return lin(texture(uLay,vec3(u,l)).rgb).g/uMean[int(l)].g; }
void main(){ vec3 L=texture(uDay,vU).rgb; L=2.*L*L; if(uN>0.){ vec3 n=texture(uNight,vU).rgb; L=mix(L,2.6*n*n+vec3(.004,.006,.011),uN); }
  vec3 n=normalize(vN), v=normalize(vP-uCam), w=abs(n); w=w*w*w; w/=w.x+w.y+w.z; vec2 p=vec2(dot(vP.xy,vec2(.1443,-.9895)),dot(vP.xy,vec2(.9895,.1443))); float d=length(vP-uCam);
  vec3 a=vec3(.452,.446,.402); float wx=dot(n.xy,vec2(.9895,.1443)); float ax=abs(wx)/(abs(wx)+length(n.xy-wx*vec2(.9895,.1443))+.0001);
  vec2 q=mix(vec2(p.y,vP.z),vec2(p.x,vP.z),step(.5,ax)); if(w.z>.6) q=p;
  float mos=tl(q/vec2(.62,.31),6.), k=1.-smoothstep(9.,34.,d); a*=mix(1.,mos,.62*k);
  // patches of a few hand-widths where the triangles came from different batches, and the grey that rain leaves
  float b1=.62+.76*texture(uCloud,q*.047).b, b2=.55+.9*texture(uCloud,q*.0113+.3).b, st=.7+.6*texture(uCloud,vec2(q.x*.09,q.y*.0045)).b; a*=mix(1.,b1,.26)*mix(1.,b2,.30)*mix(1.,clamp(st,.5,1.35),.17); a=mix(a,a*vec3(.80,.80,.76),smoothstep(1.02,1.35,b2)*.5);
  float cr=abs(fract(vP.z/1.26)-.5); a*=1.-.05*smoothstep(.485,.5,cr)*(1.-smoothstep(30.,90.,d));
  vec3 c=a*L; c+=skyBase(reflect(v,n))*(.012+.08*pow(1.-max(-dot(n,v),0.),5.))*min(1.,dot(L,vec3(.5))); o=vec4(show(haze(c,vP)),1.); }`;
// Balusters: two triangles each. The turned shape and its shading are worked out in the pixel.
export const balV = COMMON + V + /* glsl */ `in vec3 position; in vec4 iA; in vec4 iB; out vec2 vQ; out vec3 vP; flat out vec3 vX; flat out vec4 vB; flat out float vF;
void main(){ vec3 c=iA.xyz; vec2 t=normalize(uCam.xy-c.xy+1e-4); vec3 r=vec3(-t.y,t.x,0.); vec3 p=c+r*position.x*.135+vec3(0.,0.,position.y*iA.w)+vec3(t,0.)*.05; vQ=vec2(position.x*.135,position.y*.705); vP=p; vX=r; vB=iB; vF=length(uCam-c); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
export const balF = COMMON + /* glsl */ `uniform sampler2DArray uLay; uniform vec3 uMean[8]; in vec2 vQ; in vec3 vP; flat in vec3 vX; flat in vec4 vB; flat in float vF; out vec4 o;
float prof(float t){ return t<.065?.115:t<.14?mix(.07,.06,(t-.065)/.075):t<.30?mix(.06,.125,smoothstep(.14,.30,t)):t<.56?mix(.125,.055,smoothstep(.30,.56,t)):t<.62?.062:t<.66?mix(.062,.10,(t-.62)/.04):.105; }
void main(){ float r=prof(vQ.y), x=vQ.x/r, px=fwidth(vQ.x); float al=clamp((r-abs(vQ.x))/px+.5,0.,1.); if(al<.05) discard; x=clamp(x,-1.,1.); float e=.012; float sl=-(prof(vQ.y+e)-prof(vQ.y-e))/(2.*e); vec3 f=cross(vec3(0,0,1),vX); f=-f; vec3 n=normalize(vX*x-f*sqrt(1.-x*x)*-1.+vec3(0.,0.,clamp(sl,-1.2,1.2))); if(dot(n,uCam-vP)<0.) n=reflect(n,normalize(uCam-vP));
  float g=lin(texture(uLay,vec3(vQ.x*1.1+vB.w*3.,vP.z*.55,3.)).rgb).g/uMean[3].g; vec3 L=SUNL*max(dot(n,uSun),0.)*vB.x+(SKYL*.9+SUNL*.16)*vB.y*(.66+.34*n.z)*mix(.75,1.,smoothstep(0.,.25,vQ.y)); if(uN>0.) L=mix(L,vec3(1.,.93,.80)*vB.z*(.55+.45*n.z)+vec3(.006,.0078,.0125),uN); o=vec4(show(haze(vec3(.42,.395,.335)*mix(1.,g,.6)*L,vP)),al); }`;
// Thin things: flat ribbons that face the camera. Thinner than a pixel, they stay one pixel wide and fade instead of flickering.
export const wireV = COMMON + V + /* glsl */ `
in vec3 position; in vec4 iA; in vec4 iB; in vec3 iC; uniform vec2 uRes; out vec3 vCol; out float vX; out float vHalf; out float vA; out vec3 vP; out vec3 vS; out float vW;
void main(){ vec3 a=iA.xyz, b=iB.xyz; vec4 ca=projectionMatrix*modelViewMatrix*vec4(a,1.), cb=projectionMatrix*modelViewMatrix*vec4(b,1.);
  float n=.3; if(ca.w<n&&cb.w>n){ float t=(n-ca.w)/(cb.w-ca.w); ca=mix(ca,cb,t);} else if(cb.w<n&&ca.w>n){ float t=(n-cb.w)/(ca.w-cb.w); cb=mix(cb,ca,t);}
  vec4 c=mix(ca,cb,position.y); vec2 sa=ca.xy/ca.w*uRes*.5, sb=cb.xy/cb.w*uRes*.5; vec2 d=sb-sa; float L=length(d); d=L>1e-4?d/L:vec2(0,1); vec2 q=vec2(-d.y,d.x);
  float r=mix(iA.w,iB.w,position.y)*projectionMatrix[1][1]*uRes.y*.5/max(c.w,.001); float R=max(r,.62); vHalf=R+.75; vA=min(1.,r/.62); vX=position.x*vHalf;
  c.xy+=q*position.x*vHalf*2./uRes*c.w; vW=max(c.w,.001); vX*=vW; vHalf*=vW;
  gl_Position=(ca.w<n&&cb.w<n)?vec4(2.,2.,2.,1.):c; vP=mix(iA.xyz,iB.xyz,position.y); vCol=iC;
  vec3 ax=normalize(iB.xyz-iA.xyz), view=normalize(uCam-vP); vec3 side=normalize(cross(ax,view)); float s=dot((projectionMatrix*modelViewMatrix*vec4(side,0.)).xy,q)>=0.?1.:-1.; vS=side*s; }`;
export const wireF = COMMON + /* glsl */ `
in vec3 vCol; in float vX; in float vHalf; in float vA; in vec3 vP; in vec3 vS; in float vW; out vec4 o;
void main(){ float X=vX/vW, R=vHalf/vW-.75, e=clamp(R+.5-abs(X),0.,1.); float t=clamp(X/max(R,.001),-1.,1.); vec3 n=normalize(vS*t+normalize(uCam-vP)*sqrt(max(0.,1.-t*t)));
  vec3 L=SUNL*max(dot(n,uSun),0.)*.8+SKYL*(.72+.28*n.z); vec3 c=show(haze(lin(vCol)*L,vP)); o=vec4(c,e*vA); }`;
// The city from above: 304,000 surveyed buildings, of which the page draws the ones you can make out.
export const houseV = COMMON + V + /* glsl */ `
in vec3 position; in vec3 normal; in vec4 iP; in vec4 iS; out vec2 vUv; out vec3 vP; flat out vec3 vN; flat out vec4 vS; flat out vec3 vC; out vec2 vE; flat out vec2 vNb;
void main(){ vec2 c=iP.xy/3.5, wd=iP.zw*.01; float h=iS.x*.01, z0=iS.y/40., z=mod(iS.z+65536.,65536.), rc=mod(iS.w+65536.,65536.), an=mod(z,1024.)/1023.*3.14159265, k=floor(z/1024.); vC=lin(vec3(floor(rc/2048.),mod(floor(rc/32.),64.)*.5,mod(rc,32.))/31.); float sd=h21(iP.xy*.013);
  float ca=cos(an), sa=sin(an); mat2 R=mat2(ca,sa,-sa,ca); vec3 Po=position, No=normal; float roof=No.z;
#ifdef TWO
  if(roof<.5&&dot(uCam.xy-c,R*No.xy)<0.){ Po.xy=-Po.xy; No.xy=-No.xy; } // only the two sides that face you are drawn, each turned to whichever side that is
#endif
  float foot=-5.; vec3 p=vec3(Po.xy*wd*.5,mix(foot,h,Po.z)); float L=abs(No.x)>.5?wd.y:wd.x, t=abs(No.x)>.5?Po.y*No.x:-Po.x*No.y, bays=max(1.,floor(L/3.3+.5)), fl=max(1.,floor(h/3.05+.5)); vNb=vec2(bays,fl);
  vUv=vec2((t*.5+.5)*bays,p.z/h*fl); vec3 w=vec3(R*p.xy+c,p.z+z0); vN=roof>.5?vec3(0,0,1):vec3(R*No.xy,0.); vS=vec4(k,sd,h21(vec2(sd*91.,dot(No.xy,vec2(1.,2.)))),h); vE=vec2(p.z,h-p.z); vP=w; gl_Position=projectionMatrix*modelViewMatrix*vec4(w,1.); }`;
export const houseF = COMMON + /* glsl */ `
in vec2 vUv; in vec3 vP; flat in vec3 vN; flat in vec4 vS; flat in vec3 vC; in vec2 vE; flat in vec2 vNb; out vec4 o;
void main(){ float k=vS.x, s=vS.y, h=vS.w, d=length(vP-uCam); vec3 c, gw=glow(vP.xy), night=mix(vec3(1.),vec3(.026,.033,.052),uN);
  if(vN.z>.5){ c=vC*1.22*night+vC*gw*.35; o=vec4(show(haze(c,vP)),1.); return; }
  // wall colours counted off photographs: whites, creams, sand, some grey and pink, bare brick in the favelas
  float r1=h21(vec2(s,3.)), r2=h21(vec2(s,7.)), r3=vS.z; bool fav=k>3.5&&k<4.5, tower=h>24.; vec3 a=r1<.40?vec3(.66,.64,.59):r1<.62?vec3(.60,.54,.44):r1<.76?vec3(.50,.43,.34):r1<.88?vec3(.42,.42,.41):r1<.95?vec3(.52,.36,.28):vec3(.34,.25,.20); a*=mix(.62,1.02,r2);
  if(fav) a=r1<.55?vec3(.40,.19,.11)*mix(.8,1.2,r2):r1<.8?vec3(.50,.48,.44):mix(vec3(.55,.42,.22),vec3(.28,.42,.50),r2);
  if(k>4.5) a=vec3(.46,.45,.43);
  bool office=tower&&!fav&&r2>.80&&k<.5; bool blank=k>1.5&&k<3.5||k>4.5||(!office&&r3<(tower?.26:.45)&&vNb.x<9.); vec2 f=fract(vUv), id=floor(vUv), fw=fwidth(vUv); float lod=smoothstep(.35,1.1,max(fw.x,fw.y));
  float band=(tower&&fract(s*17.)>.5)?1.:0.; vec2 lo=band>.5?vec2(.0,.34):vec2(.20,.32), hi=band>.5?vec2(1.,.92):vec2(.80,.84); if(office){ lo=vec2(.05,.18); hi=vec2(.95,.97); }
  vec2 e=smoothstep(lo-fw,lo+fw*.3+.001,f)*(1.-smoothstep(hi-fw*.3-.001,hi+fw,f)); float win=blank?0.:e.x*e.y; float cover=blank?0.:(hi.x-lo.x)*(hi.y-lo.y); win=mix(win,cover,lod); if(vE.x<3.4&&!fav) win=mix(win,.55,.6); win*=step(0.,vE.x);
  float nl=max(dot(vN,uSun),0.), low=smoothstep(-3.,min(26.,h*.9+6.),vE.x); vec3 L=(SUNL*nl*mix(.30,1.,low)+(SKYL*.70+SUNL*.10)*mix(.45,1.,low));
  vec3 vv=normalize(vP-uCam), r=reflect(vv,vN); r.z=abs(r.z); float fr=.06+.7*pow(1.-abs(dot(vv,vN)),4.); vec3 gl=vec3(.035,.042,.048)*L*(office?1.6:2.6)+skyBase(r)*fr*(office?.8:.4)*mix(1.,.3,uN);
  a*=1.-.28*(1.-lod)*band*smoothstep(.30,.0,f.y); vec3 wl=a*(uN>0.?mix(L,L,1.):L); wl+=a*gw*exp(-max(vE.x-4.,0.)*.11)*.8; c=mix(wl,gl,win*.86); if(vE.y<.9) c*=.92;
  if(uN>0.&&!blank){ float on=step(h21(id+s*vec2(91.7,47.3)),office?.16:.34)*step(0.,vE.x), b=h21(id*1.7+s*33.); vec3 lc=mix(vec3(1.,.70,.38),vec3(.92,.95,1.),step(.62,fract(b*7.3+s))); float avg=(office?.16:.34)*.30; c+=lc*uN*win*mix(on*(.14+.75*b*b),avg*.62,lod)*(fav?.6:1.); }
  o=vec4(show(haze(c,vP)),1.); }`;
// Trees: photograph-like pictures of fully modelled trees, taken from 12 directions and 2 heights in this same sunlight, tinted with the colour the aerial photo has at that spot.
export const treeV = COMMON + V + /* glsl */ `
in vec3 position; in vec4 iP; in vec4 iS; uniform float uSize[6]; uniform float uNearK; out float vF2; flat out float vSn; out vec2 vQ; flat out vec4 vF; out vec3 vP; flat out vec3 vT; flat out float vE;
void main(){ vec2 c=iP.xy/24.; float h=iP.w*.01, sp=mod(floor(iS.x/4096.),16.), s=mod(iS.x,4096.)/4096., fl=step(.5,fract(s*13.7)), wd=.88+.26*fract(s*29.3), rc=mod(iS.z+65536.,65536.); vSn=iS.y*.001; vec3 C=vec3(c,iP.z*.025+h*.5), v=uCam-C; float d=length(v); v/=d; vF2=uNearK<=0.?1.:smoothstep(.87,.93,d/(h*uNearK)); float a=(fl>.5?1.88496-atan(v.y,v.x):atan(v.y,v.x))/6.2831853*12.; a=mod(a+12.,12.); float f=floor(a), el=clamp(asin(clamp(v.z,-1.,1.))*57.2958,0.,58.);
  vF=vec4(f,mod(f+1.,12.),sp*2.,smoothstep(.28,.72,a-f)); vE=smoothstep(20.,34.,el+(s-.5)*8.);
#ifndef LEAFY
  vE=step(.5,vE); vF.w=step(.5,a-f);
#endif
  float e=el/57.2958, R=h*uSize[int(sp)]*.5; vec2 r=normalize(vec2(-v.y,v.x)+1e-6); vec3 up=vec3(-normalize(v.xy+1e-6)*sin(e),cos(e)); vec2 q=position.xy; vQ=fl>.5?vec2(-q.x,q.y):q;
  float sw=max(q.y,0.); vec3 p=C+vec3(r,0.)*(q.x*R*wd+sw*sw*h*.010*sin(uTime*1.25+c.x*.11+c.y*.07+s*6.))+up*q.y*R; vP=p; vT=vec3(floor(rc/2048.),mod(floor(rc/32.),64.)*.5,mod(rc,32.))/31.*2.; gl_Position=vF2<=0.?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
export const treeF = COMMON + /* glsl */ `
uniform sampler2D uPl; flat in float vSn; in float vF2; in vec2 vQ; flat in vec4 vF; in vec3 vP; flat in vec3 vT; flat in float vE; out vec4 o;
void main(){ vec2 u=vQ*.494+.5, G=vec2(12.,12.), gx=dFdx(u)/G, gy=dFdy(u)/G, ts=vec2(textureSize(uPl,0));
#ifdef LEAFY
  vec4 t=mix(textureGrad(uPl,(vec2(vF.x,vF.z+step(1.,vE))+u)/G,gx,gy),textureGrad(uPl,(vec2(vF.y,vF.z+step(1.,vE))+u)/G,gx,gy),vF.w);
  if(vE>0.&&vE<1.) t=mix(t,mix(textureGrad(uPl,(vec2(vF.x,vF.z+1.)+u)/G,gx,gy),textureGrad(uPl,(vec2(vF.y,vF.z+1.)+u)/G,gx,gy),vF.w),vE);
#else
  vec4 t=textureGrad(uPl,(vec2(mix(vF.x,vF.y,vF.w),vF.z+vE)+u)/G,gx,gy);
#endif
  float px=max(length(gx*ts),length(gy*ts)), al=t.a*(1.+clamp(log2(max(px,1.)),0.,4.)*.24); float w=max(fwidth(al),.12); al=clamp((al-.42)/w+.5,0.,1.)*vF2; if(al<.08) discard; vec3 tc=lin(t.rgb)*vT; tc*=mix(vec3(.30,.37,.50),vec3(1.),vSn); tc*=1.32*mix(.60,1.05,smoothstep(-.8,.5,vQ.y));
  if(uN>0.) tc*=mix(vec3(1.),vec3(.030,.041,.070),uN); o=vec4(show(haze(tc,vP)),al); }`;
// The few plants beside you, in real 3D: bark tubes and leaf clusters that turn to face you, carrying the light traced at their own spot in the crown.
export const nearV = COMMON + V + /* glsl */ `
in vec4 aP; in vec4 aL; in vec4 iP; in vec4 iS; flat out float vSn; uniform float uNearK; uniform float uW; uniform float uCrown; out vec2 vUv; out vec3 vL; out vec3 vP; out float vFa; flat out float vBark; flat out vec3 vT;
void main(){ vec2 c=iP.xy/24.; float h=iP.w*.01, z0=iP.z*.025, s=mod(iS.x,4096.)/4096., k=aL.w, w=aP.w/32000., rc=mod(iS.z+65536.,65536.); vec3 T=aP.xyz/20000.*h; if(fract(s*13.7)>=.5){ const vec2 m=vec2(-.80902,.58779); T.xy-=2.*dot(T.xy,m)*m; } T.xy*=.88+.26*fract(s*29.3); vSn=iS.y*.001; vec3 B=vec3(c,z0), p=B+T; float d=length(uCam-vec3(c,z0+h*.5)); vFa=uNearK>0.?1.-smoothstep(.93,1.,d/(h*uNearK)):0.;
  vL=aL.rgb/255.; vL=2.*vL*vL; vBark=0.; if(k>63.){ vBark=1.; vL/=3.; vUv=vec2(0.); } else if(k>15.){ float q=k-16.; vUv=vec2(floor(q*.5)/7.*.93+.01,mod(q,2.)*.97+.015); }
  else { p=B+T*mix(vec3(.84,.84,.93),vec3(1.),vFa); vec2 q=vec2(k==1.||k==2.?1.:-1.,k>1.5?1.:-1.); vUv=vec2(w>.5?-q.x:q.x,q.y)*.496+.5; float ro=(fract(w*37.)-.5)*1.0, z=uW*h*.5*uCrown*mix(.84,1.18,fract(w*91.))*mix(.55,1.,vFa); vec3 v=normalize(uCam-p), r=normalize(vec3(-v.y,v.x,0.)+1e-5), u=cross(v,r); vec2 e=vec2(q.x*cos(ro)-q.y*sin(ro),q.x*sin(ro)+q.y*cos(ro))*z; p+=r*e.x+u*e.y; p+=vec3(.6,.4,.25)*sin(uTime*1.9+w*40.+c.x)*.012*q.y; }
  float up=max(p.z-B.z-h*.35,0.); p.xy+=normalize(vec2(-uCam.y+c.y,uCam.x-c.x)+1e-5)*up*up/h*.020*sin(uTime*1.25+c.x*.11+c.y*.07+s*6.); vP=p; vT=vec3(floor(rc/2048.),mod(floor(rc/32.),64.)*.5,mod(rc,32.))/31.*2.; gl_Position=vFa<=0.?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
export const nearF = COMMON + /* glsl */ `
uniform sampler2DArray uLeaf; uniform sampler2DArray uLay; uniform vec3 uMean[8]; uniform float uSp; uniform vec3 uLm; in vec2 vUv; in vec3 vL; in vec3 vP; in float vFa; flat in float vBark; flat in vec3 vT; flat in float vSn; out vec4 o;
void main(){ vec3 c; float al=1.; if(vBark>.5){ float a=lin(texture(uLay,vec3((vP.x+vP.y)*.55,vP.z*.16,5.)).rgb).g/uMean[5].g, b=lin(texture(uLay,vec3((vP.x-vP.y)*.9,vP.z*.5,3.)).rgb).g/uMean[3].g; c=vL*mix(1.,a,.6)*mix(1.,b,.5)*1.75; }
  else { vec4 t=texture(uLeaf,vec3(vUv,uSp)); vec2 q=fwidth(vUv)*256.; float px=max(q.x,q.y); al=t.a*(1.+clamp(log2(max(px,1.)),0.,4.)*.25); float w=max(fwidth(al),.10); al=clamp((al-.45)/w+.5,0.,1.); vec3 av=textureLod(uLeaf,vec3(.5,.5,uSp),6.).rgb; c=lin(mix(av,t.rgb,.62))*uLm*(vL*.86+.055)*vT; }
  c*=mix(vec3(.30,.37,.50),vec3(1.),vSn); al*=vFa; if(al<.08) discard; if(uN>0.) c*=mix(vec3(1.),vec3(.030,.041,.070),uN); o=vec4(show(haze(c,vP)),al); }`;

export const landV = COMMON + V + /* glsl */ `in vec3 position; out vec3 vP;
#ifdef RICH
in vec3 normal; out vec3 vN;
#endif
void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
#ifdef RICH
  vN=normal;
#endif
}`;
export const landF = COMMON + /* glsl */ `
uniform sampler2D uA; uniform sampler2D uB; uniform sampler2D uF; uniform sampler2DArray uLay; uniform vec3 uMean[8]; in vec3 vP; out vec4 o;
vec3 tx(vec2 u,float l){ return lin(texture(uLay,vec3(u,l)).rgb)/uMean[int(l)]; }
#ifdef RICH
in vec3 vN;
#endif
#ifdef RICH
// For strong machines: a surface seen close up. The picture is laid at whatever size suits the distance, from s metres up to big, so it is neither a blur nearby nor grain far off.
vec3 fine(vec2 u,vec2 gx,vec2 gy,float l,float s,float big,float d){ float z=clamp(log2(max(d,1.)/(s*4.5)),0.,log2(big/s)), a=floor(z), t=smoothstep(.2,.8,z-a), k=exp2(-a)/s; vec2 r=vec2(.8,.6);
  vec3 A=lin(textureGrad(uLay,vec3(u*k,l),gx*k,gy*k).rgb), B=lin(textureGrad(uLay,vec3(u*k*.5,l),gx*k*.5,gy*k*.5).rgb); k*=.37; vec3 C=lin(textureGrad(uLay,vec3(vec2(u.x*r.x-u.y*r.y,u.x*r.y+u.y*r.x)*k+.3,l),gx*k,gy*k).rgb); return mix(mix(A,B,t),C,.38); }
#endif
float edge(vec2 q,float w){ vec2 e=min(q,1.-q); return smoothstep(0.,w,min(e.x,e.y)); }
vec2 rip(vec2 p,float t){ vec2 a=texture(uCloud,p*.0021+vec2(t*.0030,t*.0011)).gb-.5, b=texture(uCloud,p.yx*.0083-vec2(t*.0021,-t*.0052)).bg-.5, c=texture(uCloud,p*.037+vec2(-t*.011,t*.008)).gb-.5; return a*.9+b*.8+c*.7; }
void main(){ vec2 p=vP.xy, qa=(p+665.6)/1331.2, qb=(p-vec2(-3240.,-5140.))/10240., qf=(p-vec2(-20000.,-21000.))/48000.; float d=length(vP-uCam); vec3 v=(vP-uCam)/d;
  float key=0.; // open water is painted one strong blue in the pictures; here it is told apart and taken out again
  float kb=edge(qb,.012), ka=edge(qa,.09), kf=edge(qf,.02); vec3 f=lin(texture(uF,clamp(qf,.001,.999)).rgb); key=smoothstep(.10,.40,f.b-max(f.r,f.g)); vec3 c=mix(vec3(.048,.070,.040),f,kf); key=mix(step(vP.z,1.),key,kf);
  if(kb>0.){ vec3 b=lin(texture(uB,qb).rgb); c=mix(c,b,kb); key=mix(key,smoothstep(.20,.42,b.b-max(b.r,b.g)),kb); }
  if(ka>0.){ vec3 a=lin(texture(uA,qa).rgb); c=mix(c,a,ka); }
  vec3 N=normalize(cross(dFdx(vP),dFdy(vP))); if(N.z<0.) N=-N; float near=1.-smoothstep(60.,420.,d);
#ifdef RICH
  if(d<3200.&&vP.z>8.){ // bare rock on the steep parts, which a photo taken from above can only smear; leaves and litter on the rest
    const vec3 DAYSUN=vec3(1.24,1.13,.97), DAYSKY=vec3(.37,.43,.51); // like the photo, lit by day; night darkens it below
    vec3 gx=dFdx(vP), gy=dFdy(vP); N=normalize(vN); float away=1.-smoothstep(1500.,3200.,d), rag=texture(uCloud,vP.xy*.013+vP.z*.007).g-.5, cliff=smoothstep(.79,.67,N.z+rag*.22)*away;
    vec2 h=N.xy*N.xy; h*=h; h/=h.x+h.y+1e-6; 
    if(cliff>0.){ vec3 r=vec3(0.); if(h.x>.03) r+=h.x*fine(vP.yz,gx.yz,gy.yz,5.,16.,110.,d); if(h.y>.03) r+=h.y*fine(vP.xz,gx.xz,gy.xz,5.,16.,110.,d); r/=max(h.x*step(.03,h.x)+h.y*step(.03,h.y),.01)*uMean[5]; r=mix(vec3(dot(r,vec3(.33))),r,.45); r=clamp(r,.12,2.6);
      vec2 s=vec2(dot(vP.xy,normalize(vec2(-N.y,N.x)+1e-5)),vP.z); float run=texture(uCloud,vec2(s.x*.0083,s.y*.0009)).g, run2=texture(uCloud,vec2(s.x*.031,s.y*.0021)).b; // dark stains where water runs down
      float sun=max(dot(N,uSun),0.); vec3 stone=vec3(.150,.136,.118)*(DAYSUN*sun*.95+DAYSKY*1.15)*mix(.55,1.18,smoothstep(.25,.75,run*.6+run2*.5));
      vec3 moss=vec3(.040,.062,.022)*(DAYSUN*sun+DAYSKY*1.3); float grip=smoothstep(.55,.80,N.z+run2*.25)*.8; c=mix(c,mix(stone,moss,grip)*r,cliff); }
    if(cliff<1.){ vec3 g=fine(vP.xy,gx.xy,gy.xy,7.,3.7,30.,d)/uMean[7]; c=mix(c*mix(vec3(1.),clamp(g,.25,2.2),.75*(1.-smoothstep(120.,900.,d))),c,cliff); } }
#else
  if(near>0.){ float cliff=smoothstep(.72,.50,N.z); float g=tx(p/3.7,7.).g; vec2 u=abs(N.x)>abs(N.y)?vP.yz:vP.xz; vec3 r=clamp(tx(u/vec2(23.,27.),5.)*mix(1.,tx(u/5.1,5.).g,.45),.25,1.7); float gr=dot(c,vec3(.33)); c=mix(c,mix(c*mix(1.,g,.7),mix(vec3(gr)*vec3(1.08,1.,.90),c,.5)*r,cliff),near); }
#endif
  float lag=smoothstep(1700.,1400.,length(p-vec2(300.,-2900.))), w=key; if(key>0.||c.b>max(c.r,c.g)*1.6) c.b=min(c.b,max(c.r,c.g)*1.05); float oc=clamp((p.x-5200.-.2*p.y)/2500.,0.,1.)*clamp((3000.-p.y)/4000.,0.,1.); oc=max(oc,clamp((-2600.-p.y)/1500.,0.,1.));
  c=mix(c,mix(mix(vec3(.008,.066,.110),vec3(.007,.074,.140),oc),vec3(.008,.070,.120),lag),w);
  if(uN>0.){ vec3 gw=glow(p); vec3 dk=c*vec3(.026,.033,.052); c=mix(c,dk+c*gw*.62,uN); }
  if(w>0.){ // sea, bay and lagoon: sky in small waves, the sun broken into a path of glitter
    float far=1./(1.+d*.00022); vec2 s=rip(p,uTime)*mix(.115,.045,lag); vec3 n=normalize(vec3(s*mix(.35,1.,far),1.)); float ct=max(-dot(v,n),.0), rough=mix(.075,.04,lag); float F=.02+.98*pow(1.-max(-v.z*.86+rough,0.),5.)*.62;
    vec3 r=reflect(v,n); r.z=abs(r.z)+.05; vec3 sk=skyBase(normalize(r)); vec3 hv=normalize(uSun-v); vec2 sl=hv.xy/hv.z-s*1.4; float sig=mix(.0105,.0040,lag); float gl=exp(-dot(sl,sl)/(2.*sig))/(sig*22.)*.028; float sp=texture(uCloud,p*.11+uTime*.01).g*texture(uCloud,p.yx*.071-uTime*.012).b*3.2; gl*=mix(1.,sp*sp,far*.85);
    vec3 body=c*mix(1.,.9+.35*texture(uCloud,p*.00031).g,.8); vec3 wt=mix(body,sk,F)+uSL*gl*(1.-.90*uN);
    if(uN>0.){ // city lights drawn out across the water
      vec2 to=normalize(v.xy); vec3 g=vec3(0.); float jt=h21(floor(p*.12)); for(int i=0;i<5;i++){ vec2 z=(p+to*(60.+(float(i)+jt)*190.)-vec2(-3240.,-5140.))/10240.; vec3 q=textureLod(uGlow,clamp(z,.0,1.),3.).rgb; g+=q*q; } wt+=g*.030*uN*(.35+sp)*step(max(abs(qb.x-.5),abs(qb.y-.5)),.5); }
    c=mix(c,wt,w); }
  o=vec4(show(haze(c,vP)),1.); }`;
export const skyV = COMMON + /* glsl */ `in vec3 position; uniform mat4 uInv; out vec3 vD; void main(){ gl_Position=vec4(position.xy,.99999,1.); vec4 p=uInv*vec4(position.xy,1.,1.); vD=p.xyz/p.w-uCam; }`;
export const skyF = COMMON + /* glsl */ `
uniform sampler2D uSky; in vec3 vD; out vec4 o;
void main(){ vec3 d=normalize(vD); vec3 u=vec3(d.xy,abs(d.z)); vec3 c=skyBase(u); if(d.z<0.) c=mix(c,skyBase(vec3(d.xy,.004)),.8); float el=asin(clamp(u.z,0.,1.))/1.5707963; vec2 q=vec2(atan(u.y,u.x)/6.2831853+uTime*.00025,pow(max(el,.0005),.7407)); vec4 t=textureLod(uSky,q,0.); float s=max(dot(u,uSun),0.);
  vec3 cl=mix(vec3(.55,.61,.69),vec3(1.24,1.22,1.18),smoothstep(.45,.95,t.g))+vec3(1.,.85,.65)*pow(s,12.)*.4; if(uN>0.){ cl=mix(cl,mix(vec3(.030,.026,.028),vec3(.012,.014,.022),smoothstep(.0,.5,u.z))*(.6+.8*t.g)+vec3(.10,.12,.16)*pow(s,10.),uN); }
  float cv=t.r*.80*smoothstep(.0,.10,u.z); c=mix(c,cl,cv); c+=mix(vec3(4.2,3.75,3.0),vec3(1.1,1.12,1.05)*(1.-.22*smoothstep(.4,.6,h21(floor(u.xy*900.)))),uN)*smoothstep(mix(.99955,.99988,uN),mix(.9998,.99992,uN),s)*(1.-cv*uN*.8);
  if(uN>0.&&u.z>.04){ vec3 g3=u*170.; vec3 ce=floor(g3); vec3 fr=fract(g3)-.5; float r=fract(sin(dot(ce,vec3(12.99,78.23,37.72)))*43758.5); float st=step(.994,r)*smoothstep(.32,.05,length(fr)); c+=vec3(.8,.88,1.)*st*(.08+.40*fract(r*911.))*uN*(1.-cv)*smoothstep(.04,.35,u.z); } o=vec4(show(c),1.); }`;
// Street lamps seen directly: small soft discs that never shrink below a pixel.
export const lampV = COMMON + V + /* glsl */ `
in vec3 position; in vec4 iP; uniform vec2 uRes; out vec2 vQ; flat out vec3 vC; flat out float vK;
void main(){ vec3 p=vec3(iP.xy/3.5,iP.z/40.); float ty=mod(iP.w,8.), sd=h21(iP.xy*.017); vec4 c=projectionMatrix*modelViewMatrix*vec4(p,1.); float d=length(p-uCam), k=projectionMatrix[1][1]*uRes.y*.5/max(c.w,.01), big=ty>3.5?2.6:ty>2.5?1.25:ty>1.5?.95:.75, r=big*k, R=clamp(r*1.5,uRes.y*.00135,uRes.y*.05); vK=min(2.2,r*r*.85/(1.+r*r*.25)+1.45*big)*exp(-d*.000038)*uN*mix(.35,1.5,sd*sd); vQ=position.xy; vC=ty>3.5?vec3(1.,.95,.85):sd<.68?vec3(1.,.86,.64):sd<.9?vec3(1.,.70,.36):vec3(.85,.94,1.);
  c.xy+=position.xy*R*2./uRes*c.w; c.z-=.0006*c.w; gl_Position=c.w>1.5?c:vec4(2.,2.,2.,1.); }`;
export const lampF = COMMON + /* glsl */ `in vec2 vQ; flat in vec3 vC; flat in float vK; out vec4 o; void main(){ float r=dot(vQ,vQ); if(r>1.) discard; float e=1.-r; o=vec4((vC*(e*e*.55+exp(-r*9.)*.7)+vec3(exp(-r*30.))*.25)*vK,1.); }`;
