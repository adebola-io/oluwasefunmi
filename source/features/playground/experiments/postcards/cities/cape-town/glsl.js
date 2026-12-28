// Shared by every shader: one sun, one sky, one tone curve. No lights, no shadow maps, no post-processing. Grown from the Lagos, Rome and London scenes.
import { FIRELIGHT, LIT } from '../firelight';
export const COMMON = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2DArray;
uniform vec3 uCam; uniform float uTime; uniform vec3 uSun; uniform float uN; uniform vec3 uSL; uniform vec3 uKL; uniform sampler2D uGlow; uniform sampler2D uShade; uniform sampler2D uLow; uniform sampler2D uMat;
vec3 lin(vec3 c){return c*(c*(c*.305306011+.682171111)+.012522878);}
vec3 skyBase(vec3 d){
  float h=max(abs(d.z),0.); vec3 c=mix(vec3(.50,.63,.78),vec3(.070,.180,.45),1.-exp(-h*2.7));
  float s=max(dot(d,uSun),0.); c+=vec3(1.,.74,.46)*(pow(s,6.)*.13+pow(s,60.)*.30);
  if(uN>0.){ vec3 n=mix(vec3(.036,.036,.046),vec3(.0045,.0085,.0230),1.-exp(-h*5.0))+vec3(.030,.014,.004)*exp(-h*11.)*smoothstep(.3,-.9,d.y); c=mix(c,n,uN); } return c;
}
vec3 show(vec3 x){ x*=mix(1.06,1.5,uN); x=mix(vec3(dot(x,vec3(.2126,.7152,.0722))),x,mix(1.17,1.10,uN)); x=max(x,0.); x=x*sqrt(sqrt(x+.02))*1.10; x=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); return pow(x,vec3(mix(.432,.4545,uN))); }
${FIRELIGHT}vec3 haze(vec3 c,vec3 p){ ${LIT}vec3 v=p-uCam; float d=length(v); float f=1.-exp(-pow(d*.000062,1.25)); v/=d; v.z=max(v.z,.03); return mix(c,skyBase(v)*vec3(.92,.97,1.04),f); }
#define SUNL uSL
#define SKYL uKL
vec2 mapuv(vec2 p){ return (p+1300.)/vec2(2600.,1950.); }   // the near maps run from 1300 m south to 650 m north, where the land ends
float inmap(vec2 u){ vec2 e=min(u,1.-u); return smoothstep(0.,.012,min(e.x,e.y)); }
// Street light, looked up at any spot: the city's amber sodium lamps and its white ones.
vec3 glow(vec2 p){ if(uN<=0.) return vec3(0.); vec2 u=mapuv(p), g=textureLod(uGlow,u,0.).rg; return (vec3(1.,.60,.26)*g.r*g.r+vec3(1.,.93,.80)*g.g*g.g)*4.*uN*inmap(u); }
// How high the shade reaches over every spot in this sun, traced over the lidar. Anything above that height is lit.
float lit(vec3 p){ vec2 u=mapuv(p.xy); float h=textureLod(uLow,u,0.).r*318.75-3.+textureLod(uShade,u,0.).r*76.5; return mix(1.,smoothstep(-.6,.7,p.z-h),inmap(u)); }
float open_(vec2 p){ vec2 u=mapuv(p); return mix(.8,textureLod(uMat,u,0.).a,inmap(u)); }
float h21(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*7.13+p.y*3.7); }
float vn2(vec2 q){ vec2 i=floor(q), f=fract(q); f*=f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
`;
const V = `uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix;`;
// ------------------------------------------------------------------------------------------------ the stadium
export const heroV = COMMON + V + /* glsl */ `
in vec3 aP; in vec4 aN; in vec2 aU; in vec2 aL; out vec3 vP; out vec3 vN; out vec2 vU; out vec2 vL; flat out int vM;
void main(){ vP=aP/64.; vN=aN.xyz; vM=int(aN.w*127.+.5); vU=aU/64.; vL=aL; gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.); }`;
export const heroF = COMMON + /* glsl */ `
uniform sampler2D uLight; uniform sampler2DArray uLay; in vec3 vP; in vec3 vN; in vec2 vU; in vec2 vL; flat in int vM; out vec4 o;
float line(float x,float w){ float f=fwidth(x); float d=abs(fract(x-.5)-.5); return (1.-smoothstep(w,w+f,d))*min(1.,2.2*w/max(f,1e-5)+.0)*step(f,.7); }   // thin line at whole numbers, fading rather than flickering
float box1(float x,float a,float b,float w){ return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x)); }
vec3 pitch(vec2 p,float d){ float w=max(length(fwidth(p))*.6,.02), k=0.; vec2 a=abs(p); 
  #define SEG(x,c,h) (1.-smoothstep(h,h+w,abs((x)-(c))))
  float inx=1.-smoothstep(34.,34.+w,a.x), iny=1.-smoothstep(57.,57.+w,a.y); k=max(k,SEG(a.x,34.,.06)*iny); k=max(k,SEG(a.y,57.,.06)*inx); k=max(k,SEG(a.y,50.,.07)*inx); k=max(k,SEG(a.y,28.,.06)*inx); k=max(k,SEG(p.y,0.,.06)*inx);
  float dash=step(.5,fract(p.x/10.+.25))*inx; k=max(k,SEG(a.y,10.,.05)*dash); float dy=step(.5,fract(p.y/10.+.25))*iny; k=max(k,max(SEG(a.x,29.,.05),SEG(a.x,19.,.05))*dy); return vec3(k*min(1.,.10/w*1.6)); }
void main(){ vec3 v=vP-uCam; float d=length(v); v/=d; vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec4 q=texture(uLight,vL); q*=q; q.g*=1.1; float sn=q.r, sk=q.g, bn=q.b, ni=q.a*1.15*uN;
  vec3 L=SUNL*sn+SKYL*sk*1.12+vec3(1.10,1.02,.90)*bn*(1.-uN*.985), a=vec3(.5), E=vec3(0.); float refl=0., al=1.; vec3 nl=vec3(1.,.97,.90)*ni*(vM==8?1.9:1.); vec3 R=reflect(v,N); R.z=abs(R.z); float F=pow(1.-max(-dot(v,N),0.),5.); vec2 fw=fwidth(vU);
  if(vM==0){ // the skin: silver mesh stretched between white rings and ribs
    float b=fract(vU.y), id=floor(vU.y); a=vec3(.445,.455,.45)*(.93+.12*vn2(vec2(vU.x*.7,id*3.1))); a*=1.-.10*smoothstep(.0,.55,b)*smoothstep(1.,.6,b); a*=.96+.08*vn2(vec2(vU.x*38.,vU.y*34.))*exp(-d*.02);
    float rib=max(line(vU.x,.019)*.8,line(vU.x*.5,.014)), ring_=smoothstep(.90,.93,b)*(1.-smoothstep(1.,1.01,b)); a=mix(a,vec3(.72,.72,.70),max(rib*.8,ring_*.85)); a*=1.-.35*smoothstep(.10,.0,b); refl=.05;
    if(uN>0.){ vec3 t=normalize(vec3(-N.y,N.x,0.)); float c=max(-dot(v,N),.12), dep=5.5; float X=vU.x*.5+dot(v,t)/c*dep/11.4, Z=vP.z+v.z/c*dep*.8; float col=box1(fract(X),.38,.62,.03+fw.x*.5), sl=0.; for(int i=0;i<5;i++) sl=max(sl,box1(Z,20.8+float(i)*5.9,21.7+float(i)*5.9,.12+fwidth(vP.z)*.6));
      float lev=mix(1.15,.55,smoothstep(18.,50.,vP.z)), room=h21(vec2(floor(X*3.),floor((Z-21.)/5.9))); vec3 w=mix(vec3(1.,.74,.42),vec3(1.,.91,.76),smoothstep(19.,40.,vP.z)); float g=mix(.22+.12*room,.80,col); g=mix(g,.10,sl*.85); E+=w*g*lev*.50*uN*(1.-.45*max(rib,0.))*(1.-.35*ring_); }
  } else if(vM==1){ a=vec3(.76,.765,.75); refl=.04; if(uN>0.) E+=a*vec3(1.,.96,.88)*.10*uN; }
  else if(vM==2){ // milky glass over the stands, in 360 by 33 panes
    a=vec3(.46,.545,.525)*(.95+.09*h21(floor(vU))); float g=max(line(vU.x,.035),line(vU.y,.035)), g2=max(line(vU.x*.2,.012),0.); a=mix(a,a*.60,g*.75); a=mix(a,vec3(.36,.37,.36),g2*.7); refl=.20; if(uN>0.) E+=vec3(.92,1.,.90)*(.085+.085*(1.-abs(vU.y/33.-.45)*1.6)+.05*(.5+.5*sin(vU.x*1.2566)))*(1.-.55*g)*uN; }
  else if(vM==3){ // clear glass round the opening
    a=vec3(.62,.68,.68); float g=max(line(vU.x*.5,.05),line(vU.y/1.44,.035)); al=mix(.34+.55*F,.92,g*.85); a=mix(vec3(.50,.55,.55),vec3(.70),g); refl=mix(.75,.05,g); if(uN>0.) E+=vec3(.9,.95,1.)*.02*uN; }
  else if(vM==4){ // white panels with the row of pitch lamps above
    a=vec3(.74,.74,.72); a*=1.-.35*line(vU.x,.02); float lam=box1(vU.y,.84,.965,fw.y); a=mix(a,vec3(.03),lam); vec2 c=vec2(fract(vU.x*7.)-.5,(vU.y-.90)*4.75/.90); c.x*=1.05; float w=max(fw.x*7.,fw.y*5.); float di=1.-smoothstep(.24,.26+w,length(c)); di*=1./(1.+w*1.2); a=mix(a,vec3(.75),di*lam); E+=vec3(1.,.98,.92)*di*lam*mix(.0,5.,uN); if(uN>0.) E+=a*.35*uN; }
  else if(vM==5){ // the mesh ceiling
    a=vec3(.66,.615,.505); a*=1.-.40*line(vU.x,.022); a*=1.-.10*line(vU.x*6.,.06); a*=1.-.10*line(vU.y*8.,.03); if(uN>0.) E+=a*vec3(1.,.92,.72)*.38*uN; }
  else if(vM==6){ // seats: a scatter of whites, greys and slate, with aisles and doorways
    float row=vU.y/.82, per=vU.x*(vU.y<32.?9.5:vU.y<50.?12.5:15.)*2.; vec2 c=vec2(floor(per),floor(row)); float r=h21(c+floor(vU.y/50.)*7.), low=1.-smoothstep(24.,40.,vU.y); vec3 s=r<.40?vec3(.60,.61,.61):r<.66?vec3(.42,.435,.45):r<.86?vec3(.27,.295,.33):vec3(.74,.74,.73); s=mix(s*vec3(1.05,1.02,.96),s*vec3(.88,.93,1.0),low*.7);
    vec2 f=vec2(fract(per),fract(row)); float far_=smoothstep(.35,1.1,max(fwidth(per),fwidth(row))); float seat=box1(f.x,.08,.92,.04)*box1(f.y,.18,.80,.05); vec3 fl=vec3(.42,.415,.40); vec3 m=mix(fl*mix(.45,1.,step(.8,f.y)),s*(.72+.45*f.y),seat); vec3 av=vec3(.40,.415,.43); av=mix(av*vec3(1.05,1.02,.96),av*vec3(.90,.94,.99),low*.7); av*=.90+.24*vn2(vec2(per*.14,row*.24)); a=mix(m,av,far_);
    float ais=1.-smoothstep(.030,.030+fwidth(vU.x)*1.2,abs(fract(vU.x*.5)-.5)*2.*.5); a=mix(a,vec3(.44,.435,.42)*mix(1.,.72+.4*step(.5,f.y),1.-far_),ais); 
    float vom=vU.y>32.&&vU.y<50.?box1(vU.y,35.4,39.,.05+fw.y)*(1.-smoothstep(.085,.09+fw.x,abs(fract(vU.x*.5)-.5)*2.*.5)):vU.y>50.?box1(vU.y,57.,60.6,.05+fw.y)*(1.-smoothstep(.075,.08+fw.x,abs(fract(vU.x*.5)-.5)*2.*.5)):0.; a=mix(a,vec3(.05),vom); if(uN>0.) E+=vec3(1.,.84,.58)*vom*.16*uN; }
  else if(vM==7){ a=vec3(.42,.415,.395)*(.88+.22*vn2(vP.xy*.9+vP.z*1.7)); }
  else if(vM==8){ vec2 p=vU; float fade=exp(-d*.012), n0=lin(texture(uLay,vec3(p/2.,10.)).rgb).g/.157, n1=lin(texture(uLay,vec3(p.yx/9.3,10.)).rgb).g/.157, st=step(.5,fract(p.y/11.4+.25)); a=vec3(.062,.115,.030)*mix(1.,n0,fade*.8)*mix(.80,1.18,n1*.5)*mix(.90,1.12,st)*(.9+.2*vn2(p*.09)); vec2 b=abs(p); float in_=(1.-smoothstep(39.,39.3,b.x))*(1.-smoothstep(60.5,60.8,b.y)); a=mix(vec3(.13,.15,.13),a,in_); a=mix(a,vec3(.70),pitch(p,d).r*in_*.85); }
  else if(vM==9){ float g=line(vU.x,.03); a=mix(vec3(.05,.06,.065),vec3(.4),g); refl=.5*(1.-g); if(uN>0.){ float r=h21(vec2(floor(vU.x),floor(vU.y))), y=fract(vU.y), on=smoothstep(.18,.34,r); E+=mix(vec3(1.,.70,.38),vec3(1.,.84,.60),r)*mix(.012,.085+.07*r,on)*(.35+.9*smoothstep(.0,.95,y)-.5*step(.97,y))*(1.-g)*uN; } }
  else { a=vec3(.44,.43,.41); a=mix(a,vec3(.6),max(line(vU.x,.03),line(vU.y,.05))*.7); if(uN>0.) E+=a*vec3(1.,.9,.7)*.5*uN; }
  vec3 c=a*(L+nl); c+=skyBase(R)*(refl*(.10+.90*F)+F*.10*step(.5,float(vM)))*mix(1.,.55,float(vM==9)); if(vM==2||vM==3){ float s=max(dot(R,uSun),0.); c+=SUNL*(pow(s,900.)*5.+pow(s,60.)*.10)*step(.01,sn)*(1.-uN); }
  if(uN>0.) c+=a*glow(vP.xy)*exp(-max(vP.z-22.,0.)*.16)*.8; c+=E; o=vec4(show(haze(c,vP)),al); if(vM==3) o.rgb*=al; }`;
// ------------------------------------------------------------------------------------------------ thin steel and posts
export const wireV = COMMON + V + /* glsl */ `
in vec3 position; in vec4 iA; in vec4 iB; in vec3 iC; uniform vec2 uRes; out vec3 vCol; out float vX; out float vHalf; out float vA; out vec3 vP; out vec3 vS; out float vW;
void main(){ vec3 a=iA.xyz, b=iB.xyz; vec4 ca=projectionMatrix*modelViewMatrix*vec4(a,1.), cb=projectionMatrix*modelViewMatrix*vec4(b,1.);
  float n=.3; if(ca.w<n&&cb.w>n){ float t=(n-ca.w)/(cb.w-ca.w); ca=mix(ca,cb,t);} else if(cb.w<n&&ca.w>n){ float t=(n-cb.w)/(ca.w-cb.w); cb=mix(cb,ca,t);}
  vec4 c=mix(ca,cb,position.y); vec2 sa=ca.xy/ca.w*uRes*.5, sb=cb.xy/cb.w*uRes*.5; vec2 d=sb-sa; float L=length(d); d=L>1e-4?d/L:vec2(0,1); vec2 q=vec2(-d.y,d.x);
  float r=mix(iA.w,iB.w,position.y)*projectionMatrix[1][1]*uRes.y*.5/max(c.w,.001); float R=max(r,.62); vHalf=R+.75; vA=min(1.,r/.62); vX=position.x*vHalf;
  c.xy+=q*position.x*vHalf*2./uRes*c.w; vW=max(c.w,.001); vX*=vW; vHalf*=vW; gl_Position=(ca.w<n&&cb.w<n)||vA<.06?vec4(2.,2.,2.,1.):c; vP=mix(a,b,position.y); vCol=iC;
  vec3 ax=normalize(b-a), view=normalize(uCam-vP); vec3 side=normalize(cross(ax,view)); float s=dot((projectionMatrix*modelViewMatrix*vec4(side,0.)).xy,q)>=0.?1.:-1.; vS=side*s; }`;
export const wireF = COMMON + /* glsl */ `
in vec3 vCol; in float vX; in float vHalf; in float vA; in vec3 vP; in vec3 vS; in float vW; out vec4 o;
void main(){ float X=vX/vW, R=vHalf/vW-.75, e=clamp(R+.5-abs(X),0.,1.); float t=clamp(X/max(R,.001),-1.,1.); vec3 n=normalize(vS*t+normalize(uCam-vP)*sqrt(max(0.,1.-t*t)));
  vec3 L=SUNL*max(dot(n,uSun),0.)*.9+SKYL*(.72+.28*n.z); if(uN>0.) L+=uN*(glow(vP.xy)*.5+step(.8,vCol.r)*vec3(.55,.52,.46)); vec3 c=show(haze(lin(vCol)*L,vP)); o=vec4(c,e*vA); }`;
// ------------------------------------------------------------------------------------------------ trees: pictures of modelled trees, seen from the nearest two sides
export const treeV = COMMON + V + /* glsl */ `
in vec3 position; in vec4 iP; in vec2 iQ; uniform float uSize[6]; uniform float uNearK; out float vF2; out vec2 vQ; flat out vec4 vF; out vec3 vP; flat out vec3 vT; flat out float vE; flat out float vS; flat out float vG;
void main(){ vec2 c=iP.xy*.1; float h=iP.z*.01, sp=floor(iP.w/64.), s=mod(iP.w,64.)/64., zb=iQ.x*.02-.12; vec3 C=vec3(c,zb+h*.5), v=uCam-C; float d=length(v); v/=d; vF2=1.; float a=atan(v.y,v.x)/6.2831853*12.; a=mod(a+12.,12.); float f=floor(a), el=clamp(asin(clamp(v.z,-1.,1.))*57.2958,0.,58.);
  vF=vec4(f,mod(f+1.,12.),sp*2.,smoothstep(.28,.72,a-f)); vE=smoothstep(25.,31.,el+(s-.5)*6.);
#ifndef LEAFY
  vE=step(.5,vE); vF.w=step(.5,a-f);
#endif
  float e=el/57.2958, R=h*uSize[int(sp)]*.5; vec2 r=normalize(vec2(-v.y,v.x)+1e-6); vec3 up=vec3(-normalize(v.xy+1e-6)*sin(e),cos(e)); vec2 q=position.xy; vQ=q;
  float sw=max(q.y,0.); vec3 p=C+vec3(r,0.)*(q.x*R*mix(.84,1.22,fract(s*3.77))+sw*sw*h*.014*sin(uTime*1.35+c.x*.11+c.y*.07+s*6.))+up*q.y*R; vP=p; vS=lit(vec3(c+uSun.xy*h*.35,zb+h*.75)); vG=zb; vT=mix(vec3(.84,.86,.80),vec3(1.20,1.10,.92),fract(s*7.31))*mix(.86,1.12,s); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
export const treeF = COMMON + /* glsl */ `
uniform sampler2D uPl; in float vF2; in vec2 vQ; flat in vec4 vF; in vec3 vP; flat in vec3 vT; flat in float vE; flat in float vS; flat in float vG; out vec4 o;
void main(){ vec2 u=vQ*.494+.5, gx=dFdx(u)/12., gy=dFdy(u)/12.;
#ifdef LEAFY
  vec4 t=mix(textureGrad(uPl,(vec2(vF.x,vF.z+step(1.,vE))+u)/12.,gx,gy),textureGrad(uPl,(vec2(vF.y,vF.z+step(1.,vE))+u)/12.,gx,gy),vF.w);
  if(vE>0.&&vE<1.) t=mix(t,mix(textureGrad(uPl,(vec2(vF.x,vF.z+1.)+u)/12.,gx,gy),textureGrad(uPl,(vec2(vF.y,vF.z+1.)+u)/12.,gx,gy),vF.w),vE);
#else
  vec4 t=textureGrad(uPl,(vec2(mix(vF.x,vF.y,vF.w),vF.z+vE)+u)/12.,gx,gy);
#endif
  float px=max(length(gx),length(gy))*3072., al=t.a*(1.+clamp(log2(max(px,1.)),0.,4.)*.22); float w=max(fwidth(al),.12); al=clamp((al-.42)/w+.5,0.,1.); if(al<.08) discard; vec3 tc=pow(lin(t.rgb),vec3(.92))*vT*1.55*vec3(1.06,1.,.92); tc*=t.r>t.g*1.08?vec3(.52,.55,.58):vec3(1.); tc*=mix(vec3(.42,.50,.66),vec3(1.),vS); tc*=mix(.55,1.,smoothstep(0.,2.2,vP.z-vG)); if(uN>0.) tc=tc*mix(vec3(1.),vec3(.016,.024,.046),uN)+tc*glow(vP.xy)*1.1*exp(-max(vP.z-vG-9.,0.)*.2); o=vec4(show(haze(tc,vP)),al); }`;
// ------------------------------------------------------------------------------------------------ ground, hills, sky, sea
export const landV = COMMON + V + /* glsl */ `in vec4 aP; uniform vec3 uScale; out vec3 vP;
#ifdef RICH
in vec3 normal; out vec3 vN;
#endif
void main(){ vP=aP.xyz*uScale; gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.);
#ifdef RICH
  vN=normal;
#endif
}`;
export const flatV = COMMON + V + /* glsl */ `in vec3 position; out vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
export const landF = COMMON + /* glsl */ `
uniform sampler2D uBase; uniform sampler2D uHill; uniform sampler2DArray uLay; uniform vec4 uBox; in vec3 vP; out vec4 o;
#ifdef RICH
in vec3 vN;
#endif
#ifdef RICH
// For strong machines: a surface seen close up. The picture is laid at whatever size suits the distance, from s metres up to big, so it is neither a blur nearby nor grain far off.
vec3 fine(vec2 u,vec2 gx,vec2 gy,float l,float s,float big,float d){ float z=clamp(log2(max(d,1.)/(s*4.5)),0.,log2(big/s)), a=floor(z), t=smoothstep(.2,.8,z-a), k=exp2(-a)/s; vec2 r=vec2(.8,.6);
  vec3 A=lin(textureGrad(uLay,vec3(u*k,l),gx*k,gy*k).rgb), B=lin(textureGrad(uLay,vec3(u*k*.5,l),gx*k*.5,gy*k*.5).rgb); k*=.37; vec3 C=lin(textureGrad(uLay,vec3(vec2(u.x*r.x-u.y*r.y,u.x*r.y+u.y*r.x)*k+.3,l),gx*k,gy*k).rgb); return mix(mix(A,B,t),C,.38); }
#endif
vec3 tl(vec2 p,float l,float s,vec3 m){ return lin(texture(uLay,vec3(p/s,l)).rgb)/m; }
void main(){ vec2 p=vP.xy; float d=length(vP-uCam); vec3 c;
#ifdef NEAR
  vec2 u=mapuv(p); vec3 b=lin(texture(uBase,u).rgb); vec4 m=texture(uMat,u); float w=clamp(length(fwidth(p))*.35,.04,.42), road=smoothstep(.5-w,.5+w,m.r), gr=smoothstep(.5-w,.5+w,m.g), pv=smoothstep(.5-w,.5+w,m.b); float k=exp(-d*.0042), k2=exp(-d*.0010);
  float red=smoothstep(1.45,1.95,b.r/max(b.b,.01)), grn=smoothstep(.98,1.16,b.g/max(b.r,.01)), hill=smoothstep(58.,70.,vP.z)*step(p.y,-600.);
  vec3 td=mix(tl(p,13.,3.,vec3(.587,.437,.301)),tl(p.yx*.27,13.,3.,vec3(.587,.437,.301)),.4), tr=mix(tl(p,8.,4.,vec3(.222,.214,.198)),tl(p.yx*.23,8.,4.,vec3(.222,.214,.198)),.55), tg=mix(tl(p,11.,2.,vec3(.378,.274,.146)),tl(p,10.,2.,vec3(.131,.157,.050)),grn), tp=mix(tl(p,12.,4.,vec3(.388,.355,.304)),tl(p,9.,3.,vec3(.417,.233,.181)),red), th=tl(p,14.,8.,vec3(.167,.125,.069));
  tg*=mix(vec3(1.),tl(p.yx*.11,11.,2.,vec3(.378,.274,.146)),.5); vec3 t=td; t=mix(t,tg,gr); t=mix(t,th,gr*hill*.85); t=mix(t,tp,pv*(1.-gr)); t=mix(t,tr,road); t=vec3(dot(t,vec3(.33)))*.55+t*.45;
#ifdef RICH
  if(d>25.&&d<2200.){ vec2 gx=dFdx(p), gy=dFdy(p); vec3 q=vec3(1.); if(gr<1.||hill<1.) q=fine(p,gx,gy,13.,3.,12.,d)/vec3(.583,.433,.299); if(road>.01) q=mix(q,fine(p,gx,gy,8.,4.,12.,d)/vec3(.225,.215,.198),road); if(gr>.01) q=mix(q,mix(fine(p,gx,gy,11.,2.5,14.,d)/vec3(.382,.281,.154),fine(p,gx,gy,14.,8.,34.,d)/vec3(.191,.145,.085),hill),gr); // past the pavement's own pattern, the same surfaces at a size that still shows
    q=vec3(dot(q,vec3(.33)))*.55+q*.45; float on=max(smoothstep(90.,240.,d),hill*gr*smoothstep(25.,60.,d))*(1.-smoothstep(1200.,2200.,d)); b=mix(b,dot(b,vec3(.3,.55,.15))*vec3(1.34,.98,.62),hill*on*.75); b=mix(b,mix(vec3(dot(b,vec3(.3,.55,.15)))*vec3(1.08,1.,.88),b,.6),on*(1.-gr)); t=mix(t,vec3(1.),on); b*=mix(vec3(1.),clamp(q,.35,1.9),on*.85); }
#endif
  b*=mix(vec3(1.),t,max(k,k2*.45)); b=mix(b,b*vec3(1.04,1.08,.82),gr*grn*.5); b*=1.-.30*smoothstep(.30,.42,m.r)*(1.-smoothstep(.50,.62,m.r))*k;                         // a dark line in the gutter
  float s=lit(vP+vec3(0.,0.,.30)); vec3 n=normalize(cross(dFdx(vP),dFdy(vP))); n*=sign(n.z); vec3 L=SUNL*mix(uSun.z,max(dot(n,uSun),0.),smoothstep(30.,60.,vP.z))*s+SKYL*mix(.40,1.05,m.a*m.a)+vec3(1.,.9,.75)*.035*(1.-uN)*m.a; L+=glow(p); if(vP.z<1.1) b=mix(vec3(.10,.09,.07),b,smoothstep(-.4,1.1,vP.z)); c=b*L;
#else
  vec2 u=(p-uBox.xy)/uBox.zw; c=lin(texture(uHill,u).rgb); vec3 n=normalize(cross(dFdx(vP),dFdy(vP))); n*=sign(n.z); float st=smoothstep(.80,.55,n.z);                  // cliffs: beds of sandstone, seen from the side the photo cannot see
  if(st>0.){ float x=dot(p,normalize(vec2(-n.y,n.x)+1e-5)); float s1=vn2(vec2(x*.0022,vP.z*.050)), s2=vn2(vec2(x*.013,vP.z*.13)), s3=vn2(vec2(x*.030,vP.z*.012)); c*=mix(1.,(.50+.42*s1+.40*s2)*(.62+.62*s3),st); }
#ifdef RICH
  if(d<6500.&&vP.z>1.){ vec3 gx=dFdx(vP), gy=dFdy(vP), M=normalize(vN); float mx=max(c.r,max(c.g,c.b)), wild=smoothstep(.22,.38,(mx-min(c.r,min(c.g,c.b)))/max(mx,.01))*smoothstep(25.,70.,vP.z), near=1.-smoothstep(2500.,6500.,d); wild=max(wild,smoothstep(105.,150.,vP.z)); float rock=smoothstep(.84,.70,M.z+(vn2(p*.02)-.5)*.16)*wild; vec3 t=vec3(1.);
    if(wild<1.) t=fine(p,gx.xy,gy.xy,8.,4.,18.,d)/vec3(.225,.215,.198); if(wild>0.) t=mix(t,mix(fine(p,gx.xy,gy.xy,14.,8.,34.,d)/vec3(.191,.145,.085),fine(p,gx.xy,gy.xy,11.,5.,24.,d)/vec3(.382,.281,.154),smoothstep(.40,.65,vn2(p*.011))),wild);
    if(rock>0.){ vec2 h=M.xy*M.xy; h/=h.x+h.y+1e-6; vec3 r=(h.x*fine(vP.yz,gx.yz,gy.yz,15.,12.,110.,d)+h.y*fine(vP.xz,gx.xz,gy.xz,15.,12.,110.,d))/vec3(.208,.183,.152); t=mix(t,r,rock); c=mix(c,vec3(dot(c,vec3(.33)))*vec3(1.10,1.,.88),rock*.6); }
    c=mix(c,dot(c,vec3(.3,.55,.15))*vec3(1.34,.98,.62),wild*(1.-rock)*.5*near); c*=mix(vec3(1.),clamp(t,.2,2.4),near*mix(.6,1.,wild)); }
#endif
  float g=vn2(p*.05)*.5+vn2(p*.013)*.5; c*=mix(1.,.86+.28*g,smoothstep(4000.,400.,d)); if(uN>0.) c*=mix(vec3(1.),vec3(.020,.028,.052),uN);
#endif
  o=vec4(show(haze(c,vP)),1.); }`;
export const skyV = COMMON + /* glsl */ `in vec3 position; uniform mat4 uInv; out vec3 vD; void main(){ gl_Position=vec4(position.xy,.99999,1.); vec4 p=uInv*vec4(position.xy,1.,1.); vD=p.xyz/p.w-uCam; }`;
export const skyF = COMMON + /* glsl */ `
uniform sampler2D uCloud; in vec3 vD; out vec4 o;
void main(){ vec3 u=normalize(vD); u.z=abs(u.z); vec3 c=skyBase(u); float el=asin(clamp(u.z,0.,1.))/1.5707963; vec2 q=vec2(atan(u.y,u.x)/6.2831853+.32+uTime*.0002,pow(max(el,.0005),.7407)); vec4 t=textureLod(uCloud,q,0.); float s=max(dot(u,uSun),0.);
  vec3 cl=mix(vec3(.62,.68,.76),vec3(1.30,1.26,1.20),smoothstep(.40,.95,t.g))+vec3(1.,.75,.5)*pow(s,12.)*.4; if(uN>0.) cl=mix(cl,mix(vec3(.040,.032,.028),vec3(.010,.012,.020),smoothstep(.0,.5,u.z))*(.6+.8*t.g),uN);
  float cv=smoothstep(.15,1.,t.r)*.62*smoothstep(.02,.16,u.z); c=mix(c,cl,cv); c+=vec3(4.2,3.45,2.4)*(1.-uN)*smoothstep(.99955,.9998,s)*(1.-cv);
  if(uN>0.&&u.z>.04){ vec3 g3=u*170.; vec3 ce=floor(g3); vec3 fr=fract(g3)-.5; float r=fract(sin(dot(ce,vec3(12.99,78.23,37.72)))*43758.5); float st=step(.9965,r)*smoothstep(.32,.05,length(fr)); c+=vec3(.8,.88,1.)*st*(.10+.45*fract(r*911.))*uN*(1.-cv)*smoothstep(.04,.35,u.z); } o=vec4(show(c),1.); }`;
export const waterF = COMMON + /* glsl */ `
uniform sampler2D uRip; uniform sampler2D uShore; in vec3 vP; out vec4 o;
void main(){ vec3 v=uCam-vP; float d=length(v); v/=d; vec2 p=vP.xy, su=(p+2800.)/5600.; float inS=step(0.,min(min(su.x,su.y),min(1.-su.x,1.-su.y))); vec3 sh=mix(vec3(1.,0.,.12),texture(uShore,su).rgb,inS); float dist=sh.r*200., calm=1.; 
  calm=mix(.25,1.,max(smoothstep(120.,-120.,p.x-700.+p.y*.0),smoothstep(500.,800.,p.y)));                                             // the harbour lies still, the open coast does not
  vec2 a=texture(uRip,p*.021+vec2(uTime*.024,uTime*.015)).rg-.5, b=texture(uRip,p.yx*.0053+vec2(-uTime*.008,uTime*.011)).rg-.5, c=texture(uRip,p*.085-vec2(uTime*.052,-uTime*.041)).rg-.5, e=texture(uRip,p*.0012+vec2(uTime*.0015,0.)).rg-.5;
  float am=1./(1.+d*.0009); vec2 g=(a*.26+b.yx*.22+c*.36*exp(-d*.006))*am*mix(.45,1.15,calm)+e*.05; vec3 n=normalize(vec3(-g,1.)); float nv=max(dot(n,v),0.), F=.02+.98*pow(1.-nv,5.); F=min(F,.80)*mix(1.,.62,smoothstep(200.,2500.,d));
  vec3 r=reflect(-v,n); r.z=abs(r.z); float shade=1.-lit(vec3(p+g*14.,.4));
  float shal=exp(-dist/34.)*inS, kelp=smoothstep(.10,.03,sh.b)*smoothstep(150.,40.,dist)*inS; vec3 deep=mix(vec3(.010,.040,.058),vec3(.014,.052,.066),texture(uRip,p*.0009).b); deep=mix(deep,vec3(.030,.095,.098),shal*.8); deep=mix(deep,vec3(.012,.022,.018),kelp*.55); deep*=(1.-.45*shade);
  float w=texture(uRip,p*.016+g*.3+vec2(uTime*.010,-uTime*.007)).b, w2=texture(uRip,p*.061-vec2(uTime*.018,uTime*.013)).r, w3=texture(uRip,p*.27).g; float puls=.5+.5*sin(dist*.16+uTime*.55+w*7.+p.x*.013);
  float foam=smoothstep(.42,.95,sh.g*.95+(w-.5)*.7+(w2-.5)*.75+(w3-.5)*.55)*smoothstep(.05,.35,sh.g); foam=max(foam,smoothstep(.62,.80,(1.-dist/7.)*.55+w*.45+w2*.18)*step(dist,14.)*calm); foam=max(foam,smoothstep(.80,.96,puls)*smoothstep(46.,8.,dist)*smoothstep(.42,.70,w2*.55+w3*.5)*calm*.75*inS); foam*=.55+.75*w3*w2*2.; foam=clamp(foam,0.,1.);
  float cap=smoothstep(.665,.72,texture(uRip,p*.011+vec2(uTime*.012,uTime*.004)).b*.6+w2*.42)*smoothstep(3500.,300.,d)*step(120.,dist)*.25*calm; foam=max(foam,cap);
  vec3 dc=deep*mix(vec3(1.),vec3(.10,.13,.20),uN)*mix(1.,1.,uN); vec3 col=mix(dc,skyBase(r)*mix(vec3(.80,.92,1.),vec3(1.),uN),F); float sp=max(dot(r,uSun),0.); col+=SUNL*(pow(sp,380.)*2.2+pow(sp,40.)*.10)*(1.-shade)*(1.-uN);
  vec3 fo=vec3(.82,.86,.88)*(SUNL*uSun.z*(1.-shade)+SKYL*.95)*(1.-uN*.55)+vec3(.82)*glow(p); if(uN>0.) fo=mix(fo,vec3(.020,.026,.040),uN*.8)+glow(p)*.5; col=mix(col,fo,foam*.88); col+=glow(p)*.05*F*10.*(1.-foam); o=vec4(show(haze(col,vP)),1.); }`;
export const pondF = COMMON + /* glsl */ `
uniform sampler2D uRip; in vec3 vP; out vec4 o; void main(){ vec3 v=uCam-vP; float d=length(v); v/=d; vec2 p=vP.xy, g=(texture(uRip,p*.05+uTime*.008).rg-.5)*.10+(texture(uRip,p.yx*.017-uTime*.004).rg-.5)*.05; vec3 n=normalize(vec3(-g,1.)); float F=.02+.98*pow(1.-max(dot(n,v),0.),5.); vec3 r=reflect(-v,n); r.z=abs(r.z); vec3 c=mix(vec3(.022,.034,.016)*mix(1.,.05,uN),skyBase(r)*.85,F); o=vec4(show(haze(c,vP)),1.); }`;
export const paintV = COMMON + V + /* glsl */ `in vec3 position; out vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z-=.00004*gl_Position.w; }`;
export const paintF = COMMON + /* glsl */ `in vec3 vP; out vec4 o; void main(){ float d=length(vP-uCam); vec3 a=vec3(.62,.62,.58)*(.75+.25*h21(floor(vP.xy*7.))); vec3 L=SUNL*uSun.z*lit(vP+vec3(0.,0.,.25))+SKYL*mix(.45,1.,open_(vP.xy))+glow(vP.xy); o=vec4(show(haze(a*L,vP)),.80*(1.-smoothstep(200.,600.,d))); }`;
// ------------------------------------------------------------------------------------------------ night lamps
export const lampV = COMMON + V + /* glsl */ `
in vec3 position; in vec4 iA; in vec4 iB; uniform vec2 uRes; out vec2 vQ; out vec3 vC; out float vK;
void main(){ vec3 p=iA.xyz; vec4 c=projectionMatrix*modelViewMatrix*vec4(p,1.); float d=length(p-uCam), k=projectionMatrix[1][1]*uRes.y*.5/max(c.w,.01), r=iA.w*k, R=clamp(r*3.4,mix(3.,2.1,smoothstep(900.,4000.,d))*uRes.y/900.,uRes.y*.10); vK=min(1.25,.62+r*1.1)*(1.-smoothstep(9000.,14000.,d))*uN*mix(1.,.72,smoothstep(1200.,6000.,d)); if(iB.w>2.5) vK*=1.15;
  vQ=position.xy; vC=iB.rgb/255.; c.xy+=position.xy*R*2./uRes*c.w; c.z-=.0006*c.w; gl_Position=c.w>.5?c:vec4(2.,2.,2.,1.); }`;
export const lampF = COMMON + /* glsl */ `in vec2 vQ; in vec3 vC; in float vK; out vec4 o; void main(){ float r=dot(vQ,vQ); if(r>1.) discard; float e=1.-r; vec3 c=vC*vC*(e*e*e*.30+exp(-r*14.)*.65)+vec3(exp(-r*60.)); o=vec4(c*vK,1.); }`;
// ------------------------------------------------------------------------------------------------ every building
export const wallV = COMMON + V + /* glsl */ `in vec4 aP; in vec2 aU; out vec2 vUv; out vec3 vP; flat out vec4 vI; void main(){ vP=vec3(aP.xy*.05,aP.z*.0125); vUv=aU/256.; float c=aP.w; vI=vec4(mod(c,16.),floor(c/16.),0.,0.); gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.); }`;
export const farV = COMMON + V + /* glsl */ `
in vec3 position; in vec4 iP; in vec4 iS; in vec2 iR; out vec2 vUv; out vec3 vP; flat out vec4 vI;
void main(){ vec2 c=iP.xy/6., wd=iP.zw*.01; float h=iS.x*.01, a=iS.y/32767.*3.14159265, z0=iS.z*.025, hip=iR.y*.01, ca=cos(a), sa=sin(a); mat2 R=mat2(ca,sa,-sa,ca); float id=float(gl_VertexID); bool roof=id>=12.; vec2 e=(uCam.xy-c)*R, q=position.xy*(roof?vec2(1.):vec2(e.x<0.?-1.:1.,e.y<0.?-1.:1.)); float z=position.z*h; 
  if(position.z>1.5){ q=vec2(sign(q.x)*(1.-wd.y/max(wd.x,wd.y)*.96),0.); z=h+hip; } vec3 p=vec3(R*(q*wd*.5)+c,z+z0-(position.z<.5?2.5:0.)); float cd=iS.w; vI=vec4(roof?15.:mod(cd,16.),floor(cd/16.),1.,iR.x); bool sx=id<6.; float L=sx?wd.y:wd.x, t=sx?position.y:position.x, nf=max(1.,floor(h/3.15+.5));
  vUv=vec2((t*.5+.5)*max(1.,floor(L/3.6+.5))*.5,position.z*nf*.5-(position.z<.5?1.25/3.15:0.)); vP=p; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
export const wallF = COMMON + /* glsl */ `
uniform sampler2DArray uLay; uniform sampler2D uBase; uniform vec3 uPal[8]; in vec2 vUv; in vec3 vP; flat in vec4 vI; out vec4 o;
#ifdef RICH
// For strong machines: a surface seen close up. The picture is laid at whatever size suits the distance, from s metres up to big, so it is neither a blur nearby nor grain far off.
vec3 fine(vec2 u,vec2 gx,vec2 gy,float l,float s,float big,float d){ float z=clamp(log2(max(d,1.)/(s*4.5)),0.,log2(big/s)), a=floor(z), t=smoothstep(.2,.8,z-a), k=exp2(-a)/s; vec2 r=vec2(.8,.6);
  vec3 A=lin(textureGrad(uLay,vec3(u*k,l),gx*k,gy*k).rgb), B=lin(textureGrad(uLay,vec3(u*k*.5,l),gx*k*.5,gy*k*.5).rgb); k*=.37; vec3 C=lin(textureGrad(uLay,vec3(vec2(u.x*r.x-u.y*r.y,u.x*r.y+u.y*r.x)*k+.3,l),gx*k,gy*k).rgb); return mix(mix(A,B,t),C,.38); }
#endif
void main(){ vec3 v=vP-uCam; float d=length(v); v/=d; vec3 N=normalize(cross(dFdx(vP),dFdy(vP))); if(dot(N,v)>0.) N=-N; float l=vI.x; vec3 a, L; float g=0.; vec2 gx=dFdx(vUv), gy=dFdy(vUv), u=mapuv(vP.xy); vec3 pal=uPal[int(vI.y+.5)]; float in_=inmap(u);
  if(l>14.5){ vec3 rc=vec3(.35); if(vI.z>.5){ float c=vI.w+65536.*step(vI.w,-.5); rc=vec3(mod(c,32.)/31.,mod(floor(c/32.),64.)/63.,floor(c/2048.)/31.); rc=lin(rc); rc=rc*pow(max(dot(rc,vec3(.21,.72,.07)),.01),.3); } a=mix(rc,lin(textureGrad(uBase,u,dFdx(u),dFdy(u)).rgb),in_); a*=.90+.20*vn2(vP.xy*1.3)*exp(-d*.01);
#ifdef RICH
    if(d<900.&&N.z>.9){ float on=1.-smoothstep(350.,900.,d); vec3 av=lin(textureLod(uBase,u,2.6).rgb); a=mix(a,mix(a,av,.65*in_),on); a*=mix(vec3(1.),clamp(fine(vP.xy,dFdx(vP.xy),dFdy(vP.xy),h21(floor(vI.zw*.13))>.5?12.:8.,5.,14.,d)/(h21(floor(vI.zw*.13))>.5?vec3(.389,.353,.302):vec3(.225,.215,.198)),.4,1.7),on*.7); }
#endif
    if(N.z<.97&&N.z>.2&&a.r>a.b*1.35) a*=1.-.18*smoothstep(.35,.0,fract(vP.z*3.1))*exp(-d*.012); }
  else if(l>13.5){ a=vec3(.60,.595,.575)*pal; }
  else { vec4 t=textureGrad(uLay,vec3(vUv,l),gx,gy); a=lin(t.rgb); float ly=dot(a,vec3(.21,.72,.07)); a=mix(vec3(ly),a,l>6.5?.35:l>5.5?.55:l>4.5?.62:l>3.5?.60:l>.5&&l<1.5?.50:1.)*pal*(l>3.5&&l<4.5?.62:1.); if(l<.5||l>2.5&&l<3.5) a=mix(a,a*1.12,.6); g=t.a; float gf=smoothstep(1.,0.,vUv.y*2.); a*=mix(vec3(.93,.92,.90),vec3(1.05),vn2(vec2(vP.x+vP.y,vP.z)*.23)); }
  float nl=max(dot(N,uSun),0.); vec2 off=N.xy*1.4+uSun.xy*step(.3,N.z)*.6; float s=nl>0.?lit(vec3(vP.xy+off,vP.z+.4*step(.3,N.z))):0.; float ao=open_(vP.xy+N.xy*2.5), f=.5+.5*N.z; if(l>14.5) ao=mix(1.,ao,.35); float side=.80+.35*max(dot(N.xy,uSun.xy),0.);
  L=SUNL*nl*s+SKYL*f*mix(ao,1.,.30)*side*1.45+SUNL*(1.-uN)*.105*(1.-abs(N.z))*ao+glow(vP.xy+N.xy*1.5)*(.55+.45*(1.-abs(N.z)))*exp(-max(vP.z-(vP.z-vUv.y*6.3)-7.,0.)*.16)*step(l,14.5)*.8; if(l>13.5&&uN>0.) L+=glow(vP.xy)*.10;
  vec3 c=a*L; float lod=max(length(gx),length(gy))*512.;
  if(g>.02){ vec2 cell=floor(vUv*2.); vec2 id=cell+floor(vP.xy*.011)*17.; float h=h21(id+l*3.1), h2=h21(id.yx+7.3); vec3 n=normalize(N+vec3(h-.5,h2-.5,(fract(h*7.)-.5)*.6)*.05), q=reflect(v,n); q.z=abs(q.z); float F=.06+.94*pow(1.-max(-dot(v,n),0.),5.); bool gls=l>3.5&&l<4.5; vec3 gc=a*(gls?.62:.80)*L+skyBase(q)*F*(gls?1.5:1.)+SUNL*pow(max(dot(q,uSun),0.),300.)*3.*s*(1.-uN);
    if(uN>0.){ float on=step(h2,gls?.30:.40), br=mix(.25,1.25,h*h), many=smoothstep(60.,200.,lod); on=mix(on,.34,many); br=mix(br,.36,many); vec3 wc=mix(vec3(1.,.64,.32),vec3(1.,.86,.62),fract(h*13.)); if(gls) wc=mix(wc,vec3(.85,.95,1.),.5); gc=mix(gc,gc*.4,uN)+wc*on*br*(.35+1.6*dot(a,vec3(.33)))*uN*.85; }
    c=mix(c,gc,g); }
  o=vec4(show(haze(c,vP)),1.); }`;
