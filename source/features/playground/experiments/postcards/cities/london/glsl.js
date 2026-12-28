// Shared by every shader: one sun, one sky, one tone curve. No lights, no shadow maps, no post-processing. Grown from the Lagos scene.
import { FIRELIGHT, LIT } from '../firelight';
export const COMMON = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2DArray;
uniform vec3 uCam; uniform float uTime; uniform vec3 uSun; uniform float uN; uniform vec3 uSL; uniform vec3 uKL; uniform sampler2D uGlow; uniform sampler2D uShadow; uniform sampler2D uAo;
float h21(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.547); }
float vn2(vec2 q){ vec2 i=floor(q), f=fract(q); f*=f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
vec3 lin(vec3 c){return c*(c*(c*.305306011+.682171111)+.012522878);}
vec3 skyBase(vec3 d){
  float h=max(abs(d.z),0.); vec3 c=mix(vec3(.335,.392,.448),vec3(.125,.200,.350),1.-exp(-h*2.4));
  float s=max(dot(d,uSun),0.); c+=vec3(1.,.82,.58)*(pow(s,6.)*.12+pow(s,60.)*.35);
  if(uN>0.){ vec3 n=mix(vec3(.034,.025,.020),vec3(.0035,.0060,.0150),1.-exp(-h*5.5))+vec3(.30,.38,.55)*(pow(s,40.)*.035+pow(s,400.)*.10); c=mix(c,n,uN); } return c;
}
// By day a plain photographic curve: shade stays readable, highlights roll off. By night a deeper one.
vec3 show(vec3 x){ x=max(x,0.); vec3 d=pow(1.-exp(-1.52*x),vec3(.4545)); d=mix(d,d*d*(3.-2.*d),.60); if(uN<=0.) return d; x*=1.45; x=max(mix(vec3(dot(x,vec3(.2126,.7152,.0722))),x,1.12),0.); x=x*sqrt(sqrt(x+.02))*1.10; x=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); return mix(d,pow(x,vec3(.4545)),uN); }
${FIRELIGHT}vec3 haze(vec3 c,vec3 p){ ${LIT}vec3 v=p-uCam; float d=length(v); float f=1.-exp(-pow(d*.00027,1.3)); v/=d; v.z=max(v.z,.02); return mix(c,skyBase(v)*vec3(1.10,1.09,1.08),f); }
#define SUNL uSL
#define SKYL uKL
// Light from the mapped street lamps, looked up at any spot.
vec3 glow(vec2 p){ if(uN<=0.) return vec3(0.); float g=textureLod(uGlow,(p+800.)/1600.,0.).r; vec2 e=abs(p)/800.; return vec3(1.,.70,.40)*2.*g*g*uN*step(max(e.x,e.y),1.); }
// One picture holds, for every spot, how high the shade reaches in this sun. Anything above that height is lit.
float lit(vec3 p){ vec2 u=(p.xy+800.)/1600.; vec2 e=min(u,1.-u); float h=textureLod(uShadow,u,0.).r*115.-3.; return mix(1.,smoothstep(-.55,.75,p.z-h),smoothstep(0.,.02,min(e.x,e.y))); }
vec2 sky2(vec2 p){ vec2 u=(p+800.)/1600.; vec2 e=min(u,1.-u); vec3 a=textureLod(uAo,u,0.).rgb; return mix(vec2(.85,10.),vec2(a.r,a.g*64.),smoothstep(0.,.02,min(e.x,e.y))); }
`;
const V = `uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix;`;
// The upside-down copy sways: each point is nudged by the ripple lying where its reflection meets the water, more the higher it stands.
const FLIP = `uniform float uFlip; vec3 mir(vec3 p){ if(uFlip>0.) return p; float h=max(p.z,0.); vec2 v=p.xy-uCam.xy; float L=max(length(v),1.), z=max(uCam.z,.5), s=z/(z+h), e=z/(L*s); v/=L; float a=atan(v.y,v.x), A=min(L*.0042,2.4)*smoothstep(0.,7.,h)/(1.+z*.012), t=uTime;
  float w1=.6*sin(e*74.+a*21.-t*1.7)+sin(e*163.-a*47.-t*3.1+1.7), w2=.5*sin(a*71.+e*24.+t*1.5)+.8*sin(a*151.-e*70.-t*2.7); return vec3(p.xy+vec2(-v.y,v.x)*A*w1,-h+A*.62*w2); }`;
// The great wheel turns about its axle. Rim and spokes turn whole; each capsule is only carried round, so its floor stays level.
const SPIN = `uniform vec4 uHub; uniform vec2 uAx; vec3 rim(vec3 p){ vec3 t=vec3(-uAx.y,uAx.x,0.), r=p-uHub.xyz; float a=dot(r,t), b=r.z, c=cos(uHub.w), s=sin(uHub.w); return p+t*(a*c-b*s-a)+vec3(0.,0.,a*s+b*c-b); }
vec3 pod(vec3 p){ vec3 t=vec3(-uAx.y,uAx.x,0.), r=p-uHub.xyz; float k=.19634954, f=(floor(atan(r.z,dot(r,t))/k)+.5)*k; vec2 u=(vec2(cos(f+uHub.w),sin(f+uHub.w))-vec2(cos(f),sin(f)))*63.2; return p+t*u.x+vec3(0.,0.,u.y); }`;
const MURK = `uniform float uFlip; vec3 murk(vec3 c){ return uFlip<0. ? c*vec3(.82,.84,.80) : c; }`;

export const wireV = COMMON + V + FLIP + SPIN + /* glsl */ `
in vec3 position; in vec4 iA; in vec4 iB; in vec4 iC; uniform vec2 uRes; out vec3 vCol; out float vX; out float vHalf; out float vA; out vec3 vP; out vec3 vS; out float vW;
void main(){ vec3 A3=iA.xyz, B3=iB.xyz; if(iC.w>.5){ A3=rim(A3); B3=rim(B3); } vec3 a=mir(A3), b=mir(B3); vec4 ca=projectionMatrix*modelViewMatrix*vec4(a,1.), cb=projectionMatrix*modelViewMatrix*vec4(b,1.);
  float n=.3; if(ca.w<n&&cb.w>n){ float t=(n-ca.w)/(cb.w-ca.w); ca=mix(ca,cb,t);} else if(cb.w<n&&ca.w>n){ float t=(n-cb.w)/(ca.w-cb.w); cb=mix(cb,ca,t);}
  vec4 c=mix(ca,cb,position.y); vec2 sa=ca.xy/ca.w*uRes*.5, sb=cb.xy/cb.w*uRes*.5; vec2 d=sb-sa; float L=length(d); d=L>1e-4?d/L:vec2(0,1); vec2 q=vec2(-d.y,d.x);
  float r=mix(iA.w,iB.w,position.y)*projectionMatrix[1][1]*uRes.y*.5/max(c.w,.001); float R=max(r,.62); vHalf=R+.75; vA=min(1.,r/.62); vX=position.x*vHalf; vA=mix(vA,1.,.10*step(.05,iA.w));
  c.xy+=q*position.x*vHalf*2./uRes*c.w; vW=max(c.w,.001); vX*=vW; vHalf*=vW; // measured on screen, so a cable running past you stays even across its width
  gl_Position=(ca.w<n&&cb.w<n)?vec4(2.,2.,2.,1.):c; vP=mix(A3,B3,position.y); vCol=iC.rgb;
  vec3 ax=normalize(B3-A3), view=normalize(uCam-vP); vec3 side=normalize(cross(ax,view)); float s=dot((projectionMatrix*modelViewMatrix*vec4(side,0.)).xy,q)>=0.?1.:-1.; vS=side*s; }`;
export const wireF = COMMON + MURK + /* glsl */ `
in vec3 vCol; in float vX; in float vHalf; in float vA; in vec3 vP; in vec3 vS; in float vW; out vec4 o;
void main(){ float X=vX/vW, R=vHalf/vW-.75, e=clamp(R+.5-abs(X),0.,1.); float t=clamp(X/max(R,.001),-1.,1.); vec3 n=normalize(vS*t+normalize(uCam-vP)*sqrt(max(0.,1.-t*t)));
  vec3 L=SUNL*max(dot(n,uSun),0.)+SKYL*(.72+.28*n.z); if(uN>0.){ float eye=step(.9,vCol.b), au=step(.68,vCol.r)*(1.-eye); L+=uN*(glow(vP.xy)*.8+eye*vec3(1.10,.10,.34)*.55+au*vec3(.75,.50,.22)); } vec3 c=show(haze(murk(lin(vCol)*L),vP)); o=vec4(c,e*vA*(uFlip<0.?.55:1.)); }`;
// Trees are photographs of whole trees, one from the side and one from above, standing where the laser saw a crown. Each keeps its own picture, turned or not, so walking past never changes its shape.
export const treeV = COMMON + V + FLIP + /* glsl */ `
in vec3 position; in vec4 iP; uniform float uSize[16]; out vec2 vQ; flat out vec4 vF; out vec3 vP; flat out vec3 vT; flat out vec4 vS;
void main(){ vec2 c=iP.xy/7.; float h=iP.z*.01, sp=floor(iP.w/4096.), s=mod(iP.w,64.)/64., zb=mod(floor(iP.w/64.),64.)*.5, s2=fract(s*7.31), s3=fract(s*23.7); vec3 v=uCam-vec3(c,zb+h*.5); float d=length(v); v/=d;
  float col=sp<.5?(s>.92?3.:floor(s2*2.999)):sp<1.5?(s>.88?3.:4.+step(.5,s2)):sp<2.5?6.:7., el=clamp(asin(clamp(v.z,-1.,1.))*57.2958,0.,58.), E=smoothstep(22.,30.,el+(s-.5)*8.);
#ifndef LEAFY
  E=step(.5,E);
#endif
  vF=vec4(col,s3>.5?-1.:1.,E,h); float e=el/57.2958, R=h*mix(uSize[int(col)*2],uSize[int(col)*2+1],E)*.5; vec2 r=normalize(vec2(-v.y,v.x)+1e-6); vec3 up=vec3(-normalize(v.xy+1e-6)*sin(e),cos(e)); vec2 q=position.xy; vQ=q;
  float sw=max(q.y,0.); vec3 p=vec3(c,zb)+vec3(r,0.)*(q.x*R*mix(.92,1.10,s2)+sw*sw*h*.010*sin(uTime*1.25+c.x*.11+c.y*.07+s*6.))+up*((q.y+1.)*R-.03*R); vP=p;
  vec3 t=vec3(r,0.), f=normalize(cross(t,up)); f*=sign(dot(f,v)); vS=vec4(dot(t,uSun),dot(up,uSun),dot(f,uSun),lit(vec3(c+uSun.xy*h*.42,zb+h*.75))); vT=mix(vec3(.80,.82,.92),vec3(.98,.90,.88),s2)*mix(.76,1.02,s3); gl_Position=projectionMatrix*modelViewMatrix*vec4(mir(p),1.); }`;
export const treeF = COMMON + MURK + /* glsl */ `
uniform sampler2D uPl; in vec2 vQ; flat in vec4 vF; in vec3 vP; flat in vec3 vT; flat in vec4 vS; out vec4 o;
void main(){ vec2 k=vec2(1./8.,.5), q=vec2(vQ.x*vF.y,vQ.y)*.494+.5, u=q*k, gx=dFdx(u), gy=dFdy(u); vec4 t;
  if(vF.z<=0.) t=textureGrad(uPl,u+vec2(vF.x,0.)*k,gx,gy); else if(vF.z>=1.) t=textureGrad(uPl,u+vec2(vF.x,1.)*k,gx,gy); else t=mix(textureGrad(uPl,u+vec2(vF.x,0.)*k,gx,gy),textureGrad(uPl,u+vec2(vF.x,1.)*k,gx,gy),vF.z);
  float px=max(length(gx),length(gy)*.25)*4096., al=t.a*(1.+clamp(log2(max(px,1.)),0.,4.)*.24); vec3 tc=lin(t.rgb)*.6667; tc.r=min(tc.r,mix(tc.r,tc.g*.86,step(-.72,vQ.y)*step(.10,abs(vQ.x)+max(vQ.y+.45,0.))*.8));
  float near=1.-smoothstep(.22,.75,px); if(near>0.){ vec2 q2=.34+.32*abs(fract(q*vF.w*.30)*2.-1.); vec4 b=textureLod(uPl,(q2+vec2(4.,0.))*k,1.); float gd=lin(b.rgb).g*7.5; tc*=mix(1.,mix(.45,1.5,clamp(gd*.62,0.,1.)),near*.55*step(tc.r,tc.g*1.12)); al+=(gd-.9)*.16*near*step(al,.96); } // standing right beside one: finer leaves over the picture
  float w=max(fwidth(al),.12); al=clamp((al-.40)/w+.5,0.,1.); if(al<.08) discard; float z2=max(1.-dot(vQ,vQ)*.8,.05); float nl=dot(normalize(vec3(vQ.x,vQ.y*.9+.15,sqrt(z2)*.8)),vS.xyz);
  float low=smoothstep(-1.,.1,vQ.y); vec3 L=SUNL*vS.w*(.16+.95*clamp(nl*.75+.25,0.,1.))*mix(.45,1.,low)*.86+SKYL*mix(.55,1.10,low)*1.05; tc*=vT*L*mix(vec3(1.),vec3(1.03,1.06,.90),clamp(nl,0.,1.)*vS.w); if(uN>0.) tc+=lin(t.rgb)*.6667*glow(vP.xy)*1.1*exp(-max(vP.z-9.,0.)*.2);
  o=vec4(show(haze(murk(tc),vP)),al); }`;
export const landV = COMMON + V + /* glsl */ `in vec3 position; out vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
export const skyV = COMMON + /* glsl */ `in vec3 position; uniform mat4 uInv; out vec3 vD; void main(){ gl_Position=vec4(position.xy,.99999,1.); vec4 p=uInv*vec4(position.xy,1.,1.); vD=p.xyz/p.w-uCam; }`;
export const skyF = COMMON + /* glsl */ `
uniform sampler2D uCloud; in vec3 vD; out vec4 o;
void main(){ vec3 d=normalize(vD); vec3 u=vec3(d.xy,abs(d.z)); vec3 c=skyBase(u); float el=asin(clamp(u.z,0.,1.)), s=max(dot(u,uSun),0.); vec2 q=vec2(atan(u.y,u.x)/3.14159265+uTime*.00012,clamp(el/1.22,0.,1.));
  vec2 gx=dFdx(vD.xy)*.3; vec3 t=textureLod(uCloud,vec2(q.x,q.y),0.).rgb; float edge=smoothstep(.0,.055,u.z)*(1.-smoothstep(1.02,1.22,el));
  c+=mix(vec3(4.2,3.45,2.4),vec3(1.1,1.12,1.05)*(1.-.22*smoothstep(.4,.6,h21(floor(u.xy*900.)))),uN)*smoothstep(mix(.99955,.99988,uN),mix(.9998,.99992,uN),s);
  vec3 day=mix(show(c),t+vec3(1.,.86,.62)*(pow(s,9.)*.10+pow(s,90.)*.22+smoothstep(.9992,.9998,s)),edge);
  if(uN>0.){ float cv=smoothstep(-.26,-.04,t.r-t.b)*edge*.8; vec3 cl=mix(vec3(.030,.024,.020),vec3(.012,.014,.022),smoothstep(.0,.5,u.z))*(.35+1.1*t.r*t.r)+vec3(.05,.06,.08)*pow(s,14.); c=mix(c,cl,cv);
    if(u.z>.04){ vec3 g3=u*170.; vec3 ce=floor(g3); vec3 fr=fract(g3)-.5; float r=fract(sin(dot(ce,vec3(12.99,78.23,37.72)))*43758.5); float st=step(.9965,r)*smoothstep(.32,.05,length(fr)); c+=vec3(.8,.88,1.)*st*(.10+.45*fract(r*911.))*uN*(1.-cv)*smoothstep(.04,.35,u.z); } }
  o=vec4(uN<=0.?day:mix(day,show(c),uN),1.); }`;
export const waterF = COMMON + /* glsl */ `
uniform sampler2D uRip; uniform sampler2D uCloud; in vec3 vP; out vec4 o;
vec3 above(vec3 r,float lod){ float el=asin(clamp(r.z,0.,1.)); vec3 t=lin(textureLod(uCloud,vec2(atan(r.y,r.x)/3.14159265+uTime*.00012,clamp(el/1.22,0.,1.)),lod).rgb); return uN>0.?mix(-log(1.-min(t,.93))/1.62,skyBase(r),uN):-log(1.-min(t,.93))/1.62; }
// A tidal river in a light wind, from a real wave spectrum. Faces tilted towards you mirror the sky, the rest mirror the far bank: that is what breaks a reflection into flecks. Far off the faces are too small to see, so only their share is left.
void main(){ vec3 v=uCam-vP; float d=length(v); v/=d; vec2 p=vP.xy; const mat2 R=mat2(.8,.6,-.6,.8);
  vec2 g=(texture(uRip,p/23.+vec2(uTime*.013,uTime*.007)).rg-.5)*.62+R*(texture(uRip,R*p/7.3+vec2(-uTime*.034,uTime*.021)).rg-.5)*.50+(texture(uRip,p/71.-uTime*.004).rg-.5)*.34; float swell=vn2(p*.021+uTime*.02); g*=mix(.62,1.18,swell);
  vec3 n=normalize(vec3(-g,1.)); float nv=max(dot(n,v),.02), F=.02+.98*pow(1.-nv,5.); F=min(F,.82); vec3 r=reflect(-v,n); r.z=abs(r.z)+.02; r=normalize(r); float sh=1.-lit(vec3(p+g*9.,.4)), hz=1.-exp(-pow(d*.00027,1.3));
  float sil=vn2(p*.012+2.); vec3 deep=mix(vec3(.020,.105,.165),vec3(.036,.145,.205),sil)*mix(1.,.62,sh); deep*=mix(vec3(1.),vec3(.035,.050,.085),uN);
  float s=dot(g,normalize(v.xy+1e-5)), w=mix(.055,.20,smoothstep(20.,330.,d)), cut=smoothstep(-w,w,s-.035)*.86; vec3 sky=above(r,4.5); float sp=max(dot(r,uSun),0.); sp=(pow(sp,700.)*9.+pow(sp,60.)*.30)*(1.-sh);
  vec3 c=deep*(1.-F)+sky*F*cut+mix(vec3(1.,.90,.74),vec3(.10,.12,.15),uN)*sp*.5; float al=1.-F*(1.-cut); al=mix(al,1.,hz*.65); // what is left open shows the upside-down bank
  o=vec4(show(haze(c,vP))*al,al); }`;
export const lampV = COMMON + V + /* glsl */ `
in vec3 position; in vec4 iA; in vec4 iB; uniform vec2 uRes; uniform float uFlip; out vec2 vQ; out vec3 vC; out float vK; flat out float vCo;
void main(){ vec3 p=iA.xyz; bool bloom=iB.w>3.5&&iB.w<4.5; vCo=bloom?0.:1.; if(bloom) p+=normalize(uCam-p)*3.; if(uFlip<0.) p.z=-p.z; vec4 c=projectionMatrix*modelViewMatrix*vec4(p,1.); float d=length(p-uCam), k=projectionMatrix[1][1]*uRes.y*.5/max(c.w,.01), r=iA.w*k, R=clamp(r*1.35,3.2,uRes.y*.18); vK=min(1.,.42+r/2.6)*(1.-smoothstep(5000.,9000.,d))*uN; if(iB.w>1.5&&iB.w<2.5) vK*=.75; if(bloom&&uFlip>0.) vK*=.8;
  vec2 s=vec2(R); if(uFlip<0.){ s=vec2(max(R*1.1,4.2),clamp(17.*k*(.35+.65*clamp(uCam.z/60.,0.,1.)),R*3.,uRes.y*.15)); vK*=1.05; } vQ=position.xy; vC=iB.rgb/255.; c.xy+=position.xy*s*2./uRes*c.w; if(uFlip>0.) c.z-=.0004*c.w; gl_Position=c.w>.5?c:vec4(2.,2.,2.,1.); }`;
export const lampF = COMMON + /* glsl */ `
in vec2 vQ; in vec3 vC; in float vK; flat in float vCo; uniform float uFlip; out vec4 o;
void main(){ float r=dot(vQ,vQ); if(r>1.) discard; float e=1.-r; vec3 c; if(uFlip<0.){ float x=vQ.x+.22*sin(vQ.y*17.+uTime*1.6)+.13*sin(vQ.y*41.-uTime*2.3), w=.72+.28*sin(vQ.y*29.+uTime*1.1); c=vC*vC*e*w*exp(-x*x*7.)*(1.-vQ.y*vQ.y)*1.05; } else c=vC*vC*(e*e*e*.26+exp(-r*16.)*.5)+vec3(exp(-r*70.))*vCo; o=vec4(c*vK,1.); }`;
// Every building. One vertex is 20 bytes; the picture layers hold stone colour, and light on the carving worked out for the sun from either side.
const UNPACK = `vec2 two(float v){ v+=65536.*step(v,-.5); return vec2(mod(v,256.),floor(v/256.)); } float us(float v){ return v+65536.*step(v,-.5); }`;
export const wallV = COMMON + V + FLIP + SPIN + UNPACK + /* glsl */ `
in vec4 aP; in vec4 aU; in vec2 aN; uniform vec3 uMid; uniform float uSc; out vec2 vUv; out vec2 vLm; out vec3 vP; flat out vec3 vN; flat out vec4 vI;
void main(){ vec3 p=aP.xyz/32767.*uSc+uMid; vec2 l=two(aP.w), n=two(aN.x), t=two(aN.y); if(t.y>63.5) p=pod(p); vUv=aU.xy/1024.; if(l.x>=float(SLAT_)||l.x==float(IRON_)||l.x==float(PLAT_)) vUv*=4.; vLm=vec2(us(aU.z),us(aU.w))/65535.; float a=n.x/256.*6.2831853, z=n.y/255.*2.-1.; vN=vec3(cos(a)*sqrt(max(0.,1.-z*z)),sin(a)*sqrt(max(0.,1.-z*z)),z); vI=vec4(l,t); vP=p; gl_Position=projectionMatrix*modelViewMatrix*vec4(mir(p),1.); }`;
export const farV = COMMON + V + FLIP + /* glsl */ `
in vec3 position; in vec3 normal; in vec4 iP; in vec4 iS; out vec2 vUv; out vec2 vLm; out vec3 vP; flat out vec3 vN; flat out vec4 vI;
void main(){ vec3 pp=position, nn=normal; vec2 c=iP.xy/7., wd=iP.zw*.01; float h=iS.x*.01, a=iS.y/32767.*3.14159265, z0=iS.z*.01, ca=cos(a), sa=sin(a); mat2 R=mat2(ca,sa,-sa,ca); vec2 cl=(uCam.xy-c)*R; vec2 fc=vec2(cl.x<0.?-1.:1.,cl.y<0.?-1.:1.); if(nn.z<.5){ pp.xy*=fc; nn.xy*=fc; } /* a box shows at most two sides, so only two are drawn */ vec3 p=vec3(R*(pp.xy*wd*.5)+c,pp.z*h+z0-(pp.z<.5?2.:0.)); vN=vec3(R*nn.xy,nn.z); float L=abs(nn.x)>.5?wd.y:wd.x, t=abs(nn.x)>.5?pp.y*nn.x:-pp.x*nn.y, nf=max(1.,floor(h/3.7+.5)); bool top=nn.z>.5;
  vUv=top?p.xy/vec2(8.,16.):vec2((t*.5+.5)*max(1.,floor(L/3.7+.5))*.5,pp.z*nf*.25); vLm=vec2(0.); vI=vec4(top?float(FLAT_):iS.w,top?0.:nf,0.,top?36.:4.); vP=p; gl_Position=projectionMatrix*modelViewMatrix*vec4(mir(p),1.); }`;
export const wallF = COMMON + MURK + /* glsl */ `
uniform sampler2DArray uCol; uniform sampler2DArray uRel; uniform sampler2D uLight; uniform sampler2D uLightN; uniform vec3 uPal[10]; in vec2 vUv; in vec2 vLm; in vec3 vP; flat in vec3 vN; flat in vec4 vI; out vec4 o;
float vn(vec3 p){ return vn2(vec2(p.x+p.y,p.z+p.x*.37)); }
void main(){ int fl=int(vI.w+.5); bool city=(fl&4)!=0, cut=(fl&8)!=0, nowin=(fl&32)!=0; float l=vI.x, nf=vI.y, d=length(vP-uCam); vec2 uv=vUv, gx=dFdx(vUv), gy=dFdy(vUv); vec3 N=vN; if(!gl_FrontFacing==(uFlip>0.)&&cut) N=-N;
  float lod=max(length(gx*vec2(512.,1024.)),length(gy*vec2(512.,1024.))); vec2 cell=vec2(floor(uv.x*3.),floor(uv.y*4.));
  if(nf>.5){ float v=uv.y*4., f=floor(v), k=f<.5||nf<1.5?0.:f>nf-1.5?3.:1.+mod(f-1.,2.); uv.y=(k+clamp(v-f,.004,.996))*.25; }
  vec4 r=textureGrad(uRel,vec3(uv,l),gx,gy); float al=1.; if(cut){ float w=max(fwidth(r.a),.15); al=clamp((r.a-.5)/w+.5,0.,1.); if(al<.1) discard; al=max(al,smoothstep(2.,8.,lod)*.55); r.a=0.; } if(nowin) r.a*=l==float(GLASS_)?1.:0.;
  vec3 a=lin(textureGrad(uCol,vec3(uv,l),gx,gy).rgb)*uPal[int(vI.z+.5)]; a*=mix(vec3(1.),mix(vec3(.90,.885,.86),vec3(1.09,1.085,1.07),vn(vP*.16)*.6+vn(vP*.55)*.4),.55);
  float sunk=dot(vec2(-N.y,N.x),uSun.xy)>0.?r.g:r.r, ao=r.b*1.25; sunk=mix(sunk*2.,1.,smoothstep(.35,.9,N.z)); vec3 L, gw=glow(vP.xy);
  if(city){ vec2 off=N.xy*1.1; float nl=max(dot(N,uSun),0.), s=nl>0.?lit(vec3(vP.xy+off+uSun.xy*step(.5,N.z)*.8,vP.z+.35*step(.5,N.z))):0.; vec2 k=sky2(vP.xy+N.xy*2.2); float up=mix(k.x*.62,1.,smoothstep(0.,1.,(vP.z-4.)/(k.y+4.))), f=.5+.5*N.z; float side=.75+.45*max(dot(N.xy,uSun.xy),0.);
    L=SUNL*nl*s*sunk+SKYL*up*f*ao*side*1.12+SUNL*(1.-uN)*.16*(1.-f)*up*ao+gw*(.55+.45*(1.-abs(N.z)))*exp(-max(vP.z-9.,0.)*.14); }
  else { vec3 q=texture(uLight,vLm).rgb; q=1.2*q*q; L=SUNL*q.r*sunk+SKYL*q.g*ao*1.18+SUNL*vec3(1.,.98,.94)*(1.-uN)*.19*q.b*ao; if(uN>0.){ vec3 m=texture(uLightN,vLm).rgb; m=6.*m*m; L+=m*mix(ao,sunk*.6+ao*.4,.35)*uN+gw*.35*exp(-max(vP.z-8.,0.)*.2); } }
  float wet=(1.-smoothstep(1.6,3.3,vP.z+vn(vP*.5)*.8))*(city?0.:1.); a=mix(a,a*vec3(.36,.40,.24),wet);          // tide line: weed and mud on the river walls
  vec3 c=a*L; float g=r.a;
  if(g>.02){ vec3 v=(vP-uCam)/d; vec2 id=cell+floor(vP.xy*.013)*17.; float h=h21(id+l*3.1), h2=h21(id.yx+7.3); vec3 n=normalize(N+vec3(h-.5,h2-.5,(fract(h*7.)-.5)*.6)*.045), q=reflect(v,n); q.z=abs(q.z); float F=.07+.93*pow(1.-max(-dot(v,n),0.),5.); vec3 in_=a*(SKYL*.95+SUNL*.12)*(.65+.6*h); vec3 gc=in_+skyBase(q)*F*(city?1.15:.42);
    if(uN>0.&&!nowin){ float on=step(h2,city?(l==float(GLASS_)||l==float(POST_)?.34:.30):.42); float br=mix(.35,1.35,h*h), many=smoothstep(45.,150.,lod); on=mix(on,.30,many); br=mix(br,.62,many); vec3 wc=mix(vec3(1.,.66,.33),vec3(1.,.86,.62),fract(h*13.)); vec2 w=fract(vec2(vUv.x*3.,vUv.y*4.)); float body=mix(.72+.5*w.y,1.,smoothstep(.4,2.,lod/64.))*(.75+.25*vn(vec3(vUv*vec2(24.,60.),h*9.))); gc+=wc*on*br*body*(city?.62:.80)*uN; }
    c=mix(c,gc,g); }
  if(l==float(CLOCK_)&&uN>0.) c+=a*.0;
  o=vec4(show(haze(murk(c),vP)),al); }`;
export const landF = COMMON + /* glsl */ `
uniform sampler2D uMat; uniform sampler2D uMatB; uniform float uPair; uniform sampler2D uFar; uniform sampler2DArray uCol; uniform vec4 uTile[7]; in vec3 vP; out vec4 o;
// Real surfaces, photographed from above, at their true size. The second reading is turned and shifted, and noise chooses between the two, so no pattern repeats.
vec3 one(int i,vec2 p,vec2 dx,vec2 dy){ vec4 t=uTile[i]; return lin(textureGrad(uCol,vec3(p*t.xy,t.z),dx*t.xy,dy*t.xy).rgb); }
vec3 two(int i,vec2 p,vec2 dx,vec2 dy,float n){ mat2 R=mat2(.8,.6,-.6,.8); vec3 a=one(i,p,dx,dy), b=one(i,R*p*.87+3.7,R*dx*.87,R*dy*.87); return mix(a,b,smoothstep(.35,.65,n)); }
void main(){ vec2 p=vP.xy, u=(p+800.)/1600., e2=min(u,1.-u), dx=dFdx(p), dy=dFdy(p); float k=smoothstep(0.,.02,min(e2.x,e2.y)), d=length(vP-uCam); vec3 g=vec3(0.);
  if(k<1.){ vec3 f=texture(uFar,(p+4100.)/8200.).rgb; g=mix(vec3(.185,.178,.165),vec3(.070,.098,.036),f.g*.9); g=mix(g,vec3(.150,.140,.128),f.r*.8); g=mix(g,vec3(.10,.13,.12),f.b); }
  float n1=vn2(p*.23), n2=vn2(p*.045+7.), sh=1.;
  if(k>0.){ vec3 m=textureLod(uMat,u,0.).rgb; if(uPair>0.) m.b=textureLod(uMatB,u,0.).r; float w=clamp((abs(dx.x)+abs(dx.y)+abs(dy.x)+abs(dy.y))*.4,.03,.4), road=smoothstep(.5-w,.5+w,m.r), kerb=smoothstep(.30-w,.30+w,m.r)*(1.-road), gr=smoothstep(.5-w*.6,.5+w*.6,m.g)*(1.-road), st=smoothstep(.5-w,.5+w,m.b)*max(road,.6); vec3 n=vec3(0.);
    float pv=(1.-road)*(1.-gr)*(1.-kerb);
    if(road*(1.-st)>.004){ float pt=smoothstep(.47,.53,vn2(p*.06+3.)*.75+n1*.25); vec3 t=pt<.004?two(0,p,dx,dy,n1):pt>.996?two(6,p,dx,dy,n1):mix(one(0,p,dx,dy),one(6,p,dx,dy),pt); t*=mix(.70,1.,smoothstep(.52,.80,m.r))*vec3(.80,.81,.84); n+=t*road*(1.-st); }
    if(st>.004) n+=one(2,p,dx,dy)*st*.92*mix(road,1.,1.-road);
    if(gr>.004) n+=mix(two(3,p,dx,dy,n1),vec3(.115,.118,.052),.30*n2)*vec3(.66,.70,.64)*mix(.80,1.20,n2*.6+n1*.4)*gr;
    if(kerb*(1.-gr)>.004) n+=one(5,p,dx,dy)*kerb*(1.-gr)*.72;
    if(pv>.004){ vec2 q=vec2(p.x*.9964-p.y*.0849,p.x*.0849+p.y*.9964); vec2 qx=vec2(dx.x*.9964-dx.y*.0849,dx.x*.0849+dx.y*.9964), qy=vec2(dy.x*.9964-dy.y*.0849,dy.x*.0849+dy.y*.9964); vec3 t=one(1,q,qx,qy); t=mix(t,vec3(dot(t,vec3(.33))),.35)*vec3(.80,.81,.83); n+=t*pv*(1.-st); }
    g=mix(g,n,k); }
  g*=mix(.86,1.12,n2*.6+n1*.4); float s=lit(vP+vec3(0.,0.,.25)); vec2 a=sky2(p); vec3 L=SUNL*uSun.z*s+SKYL*mix(.45,1.,a.x)*1.05+glow(p)*1.15; if(vP.z<2.) g=vec3(.13,.12,.09);
  o=vec4(show(haze(g*L,vP)),1.); }`;
// The four dials: a drawn face, with hands that keep London time.
export const dialV = COMMON + V + FLIP + /* glsl */ `in vec3 position; in vec2 uv; out vec2 vQ; out vec3 vP; void main(){ vQ=uv; vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(mir(position),1.); }`;
export const dialF = COMMON + MURK + /* glsl */ `
uniform sampler2D uDial; uniform vec2 uHands; uniform vec3 uO; in vec2 vQ; in vec3 vP; out vec4 o;
float seg(vec2 p,float a,float b,float w0,float w1){ float t=clamp((p.y-a)/(b-a),0.,1.); return length(vec2(p.x,p.y-mix(a,b,t)))-mix(w0,w1,t); }
vec2 rot(vec2 p,float a){ float c=cos(a), s=sin(a); return vec2(p.x*c-p.y*s,p.x*s+p.y*c); }
float hands(vec2 q){ vec2 m=rot(q,uHands.y), h=rot(q,uHands.x); float a=seg(m,-.20,.93,.050,.016); a=min(a,length((m-vec2(0.,-.23))*vec2(1.,1.2))-.060); float b=seg(h,-.12,.40,.050,.045); b=min(b,length((h-vec2(0.,.44))*vec2(1.,.8))-.088); b=min(b,seg(h,.46,.60,.058,.003)); b=min(b,length((h-vec2(0.,-.16))*vec2(1.,1.1))-.075); return min(min(a,b),length(q)-.072); }
void main(){ float r=length(vQ); if(r>1.) discard; vec3 t=lin(texture(uDial,vQ*.5/1.03+.5).rgb); float w=fwidth(r)*.75; vec2 lat=vec2(dot(vec2(-uO.y,uO.x),uSun.xy),uSun.z); float nl=max(dot(uO,uSun),0.); vec2 sh=lat*-.075; float s=smoothstep(-w*3.,w*3.+.01,hands(vQ-sh)), rim=smoothstep(0.,.05,(1.-length(vQ-lat*.10))+.02); 
  vec3 L=SUNL*nl*mix(1.,s,.75)*rim+SKYL*.62+SUNL*(1.-uN)*.05; float glass=smoothstep(mix(.25,.07,uN),mix(.5,.30,uN),t.g); vec3 c=t*L*.92; c+=mix(t,vec3(.80,.78,.68),uN*.6)*glass*mix(vec3(0.),vec3(1.35,1.24,1.0)*mix(1.,.86,r*r),uN); float hd=smoothstep(w,-w,hands(vQ)); c=mix(c,vec3(.010,.022,.070)*(SUNL*nl+SKYL)*2.4+vec3(.02)*nl,hd); vec3 v=normalize(vP-uCam), q=reflect(v,uO); q.z=abs(q.z); c+=skyBase(q)*(.02+.4*pow(1.-max(-dot(v,uO),0.),5.))*(1.-hd)*glass;
  o=vec4(show(haze(murk(c),vP)),1.); }`;
export const flagV = COMMON + V + /* glsl */ `in vec3 position; uniform vec3 uAt; out vec2 vQ; out vec3 vP; out float vS; void main(){ vec2 q=position.xy; vec2 w=normalize(vec2(.86,.5)), s=vec2(-w.y,w.x); float a=q.x*6.5-uTime*4.6, k=q.x*(1.15-.35*q.x); vec3 p=uAt+vec3(w*q.x*6.6+s*sin(a+q.y*.7)*.55*k,-q.y*3.4-1.*q.x*q.x*.8+.18*sin(a*.7)*k); vS=cos(a+q.y*.7)*k; vQ=q; vP=p; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
export const flagF = COMMON + /* glsl */ `in vec2 vQ; in vec3 vP; in float vS; out vec4 o; void main(){ vec2 p=vec2((vQ.x-.5)*60.,(.5-vQ.y)*30.); vec3 B=vec3(.008,.022,.16),W=vec3(.80),R=vec3(.56,.012,.035), c=B; float d1=(p.x-2.*p.y)/2.236, d2=(p.x+2.*p.y)/2.236; if(min(abs(d1),abs(d2))<3.) c=W; float sg=p.x*p.y>0.?1.:-1.; if(p.x*p.y>0.){ float e=d1*sign(p.x); if(e<0.&&e>-2.) c=R; } else { float e=d2*sign(p.x); if(e>0.&&e<2.) c=R; } if(min(abs(p.x),abs(p.y))<5.) c=W; if(min(abs(p.x),abs(p.y))<3.) c=R; o=vec4(show(haze(c*(SUNL*(.62+.28*vS)+SKYL*.9+uN*vec3(.25,.18,.1)),vP)),1.); }`;
export const paintV = COMMON + V + /* glsl */ `in vec4 aP; out vec4 vQ; void main(){ vQ=aP; gl_Position=projectionMatrix*modelViewMatrix*vec4(aP.xyz,1.); gl_Position.z-=.00002*gl_Position.w; }`;
export const paintF = COMMON + /* glsl */ `in vec4 vQ; out vec4 o; void main(){ vec3 p=vQ.xyz; float d=length(p-uCam), w=fract(sin(dot(floor(p.xy*7.),vec2(12.9,78.2)))*43758.5); vec3 a=mix(vec3(.60,.60,.57),vec3(.42,.06,.05),vQ.w)*mix(.72,1.,w); vec3 L=SUNL*uSun.z*lit(p+vec3(0.,0.,.25))+SKYL*mix(.45,1.,sky2(p.xy).x)+glow(p.xy)*1.15; o=vec4(show(haze(a*L,p)),.86*(1.-smoothstep(120.,420.,d))); }`;
