// Shared by every shader: one low November sun, one sky, one tone curve. No lights, no shadow maps, no post-processing.
import { FIRELIGHT, LIT } from '../firelight';
export const COMMON = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2DArray;
uniform vec3 uCam; uniform float uTime; uniform vec3 uSun; uniform float uN; uniform vec3 uSL; uniform vec3 uKL; uniform sampler2D uGlow;
vec3 lin(vec3 c){return c*(c*(c*.305306011+.682171111)+.012522878);}
vec3 skyBase(vec3 d){
  float h=max(abs(d.z),0.); vec3 c=mix(vec3(.60,.69,.79),vec3(.085,.215,.545),1.-exp(-h*2.9));
  float s=max(dot(d,uSun),0.); c+=vec3(1.,.74,.44)*(pow(s,5.)*.15+pow(s,40.)*.28); c=mix(c,vec3(.82,.74,.62),(1.-smoothstep(0.,.20,h))*pow(s*.5+.5,3.)*.42);
  if(uN>0.){ vec3 n=mix(vec3(.050,.036,.034),vec3(.0048,.0080,.0205),1.-exp(-h*4.5))+vec3(.30,.38,.55)*(pow(s,40.)*.022+pow(s,400.)*.07); c=mix(c,n,uN); } return c;
}
vec3 show(vec3 x){ x*=mix(1.26,1.40,uN); x=mix(vec3(dot(x,vec3(.2126,.7152,.0722))),x,.96); x=max(x,0.); x=x*sqrt(sqrt(x+.02))*1.12; x=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); return pow(x,vec3(.4545)); }
${FIRELIGHT}vec3 haze(vec3 c,vec3 p){ ${LIT}vec3 v=p-uCam; float d=length(v); float f=1.-exp(-pow(d*.000165,1.3)); v/=d; v.z=max(v.z,.02); return mix(c,skyBase(v)*vec3(.94,.97,1.),f); }
#define SUNL uSL
#define SKYL uKL
// Light from the street lamps, looked up at any spot in the city.
vec3 glow(vec2 p){ if(uN<=0.) return vec3(0.); vec2 q=(p+1750.)/3500.; if(min(q.x,q.y)<0.||max(q.x,q.y)>1.) return vec3(.05,.040,.030)*uN; vec3 g=textureLod(uGlow,q,0.).rgb; return 5.0*g*g*uN; }
float h1(float x){ return fract(sin(x*12.9898)*43758.547); }
`;
const V = `uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix;`;
const FLIP = `vec3 mir(vec3 p){ return p; }`;
const MURK = `vec3 murk(vec3 c){ return c; }`;
// The temple: painted timber, plaster, tile and gilt, each with its own place in one baked light map.
export const bridgeV = COMMON + V + /* glsl */ `
in vec3 position; in vec2 aM; in vec2 lit; in vec2 uvs; uniform vec3 uMid; uniform float uSc; out vec2 vUv; centroid out vec2 vLm; out vec3 vP; flat out vec3 vM;
void main(){ vec3 p=position*uSc+uMid; float l=floor(aM.x*255.+.5), sw=step(127.5,l); l-=sw*128.; vUv=l>63.5?uvs/32767.:uvs/512.; vLm=lit; vP=p; vM=vec3(l,aM.y*255./128.,sw); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
export const bridgeF = COMMON + /* glsl */ `
uniform sampler2D uLight; uniform sampler2DArray uLay; uniform sampler2D uSign; uniform vec3 uMean[47]; in vec2 vUv; centroid in vec2 vLm; in vec3 vP; flat in vec3 vM; uniform sampler2D uLightN; out vec4 o;
void main(){ float l=floor(vM.x+.5), d=length(vP-uCam); vec3 dpx=dFdx(vP), dpy=dFdy(vP); bool sign_=l>63.5; float y=l; if(vM.z>.5&&uN>.5) y=l==29.?28.:l==9.?12.:11.;            // after hours the stalls are shuttered and the hall is closed
  vec2 uv=vUv; if(y==28.&&l==29.) uv.x=fract(uv.x*3.); vec2 gx=dFdx(vUv), gy=dFdy(vUv); if(y==28.&&l==29.){ gx.x*=3.; gy.x*=3.; }
  vec3 a=sign_?lin(textureGrad(uSign,uv,gx,gy).rgb):lin(textureGrad(uLay,vec3(uv,y),gx,gy).rgb), pic=a; vec3 N=normalize(cross(dpx,dpy));
  float w=lin(texture(uLay,vec3((vP.x*.7+vP.y)*.11,vP.z*.075,36.)).rgb).g*2., g=lin(texture(uLay,vec3(vP.xy*.16+vP.z*.21,37.)).rgb).g*2., big_=lin(texture(uLay,vec3(vP.x*.017+vP.y*.023,vP.z*.021,37.)).rgb).g*2.; float wall=1.-smoothstep(.35,.8,abs(N.z)); bool tile=l==34.||l==46.||l==23.||l==22.;
  float k=tile?1.:l==39.||l==16.?.9:l==32.||l==45.?.42:.3; a*=mix(1.,w,.22*k*wall)*mix(1.,g,.26*k)*mix(1.,big_,(tile?.42:.16)); if(l==22.) a=mix(vec3(dot(a,vec3(.3,.5,.2))),a,.72)*.86; if(l==46.) a*=vec3(.98,.965,.93);
  vec3 L=texture(uLight,vLm).rgb; L=2.*L*L; { float q=dot(L,vec3(.2126,.7152,.0722)); if(l!=37.) L=mix(L,q*mix(vec3(1.02,1.,1.0),vec3(1.20,.98,.72),smoothstep(.16,.75,q)),.35)*mix(1.18,1.,smoothstep(.05,.40,q)); } // steadies the colour that compression makes wander
#ifdef RELIEF
  if(d<90.&&uN<1.&&!sign_&&(tile||l==32.||l==39.||l==42.||l==31.)){ vec3 s=uSun-N*dot(uSun,N), r1=cross(dpy,N), r2=cross(N,dpx); float dt=dot(dpx,r1); vec2 q=(gx*dot(r1,s)+gy*dot(r2,s))/(abs(dt)<1e-12?1e-12:dt); q=q/max(length(q),1e-5)*(tile?.020:.005); float h=dot(texture(uLay,vec3(vUv+q,l)).rgb-texture(uLay,vec3(vUv-q,l)).rgb,vec3(.333)); a*=1.-clamp(h*(tile?1.15:1.8),-.5,.6)*(1.-smoothstep(40.,90.,d))*smoothstep(.1,.6,L.r)*(1.-uN); }
#endif
  float shop=(y>7.5&&y<10.5)?1.:l==29.&&y==29.?1.:0.; if(shop>0.) L=max(L,vec3(.78,.74,.68)); if(l>23.5&&l<27.5) L=max(L,vec3(.20,.18,.16)); vec3 em=vec3(0.);
  if(uN>0.){ vec3 n=texture(uLightN,vLm).rgb; n=2.*n*n/.62; vec3 am=vec3(.0100,.0108,.0140)+glow(vP.xy)*.42*exp(-max(vP.z-3.,0.)*.16); if(l==37.) am*=min(L*1.5+.10,vec3(1.1)); L=mix(L,n+am,uN); if(sign_&&vUv.y>.532&&vUv.x<.94&&(vUv.y>.766||vUv.x<.31)) em=pic*.42*uN; }
  // gilt and lacquer catch the sky
  float gilt=l==35.?.55:l==28.?.14:l==46.?.05:0.; if(gilt>0.){ vec3 v=normalize(vP-uCam); if(dot(N,v)>0.) N=-N; vec3 r=reflect(v,N); r.z=abs(r.z)*.8+.05; a+=0.; em+=(l==35.?pic*1.6:vec3(1.))*gilt*skyBase(r)*(l==35.?1.:.25+pow(1.-abs(dot(v,N)),4.))*clamp(L.g*1.6,0.,1.); }
  o=vec4(show(haze(a*vM.y*L+em,vP)),1.); }`;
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
  vec3 L=SUNL*max(dot(n,uSun),0.)*.8+SKYL*(.72+.28*n.z); if(uN>0.) L+=uN*glow(vP.xy)*.8*exp(-max(vP.z-8.,0.)*.1)+uN*vec3(.10,.15,.34)*step(700.,vP.x)*(.4+.6*smoothstep(0.,350.,vP.z)); vec3 c=show(haze(murk(lin(vCol)*L),vP)); o=vec4(c,e*vA); }`;
const ROOM = /* glsl */ `
uniform sampler2DArray uRoom;
float h21(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.547); }
// Who is at home: x = how bright, y = which room, z = curtains, w = left-right flip. Zero brightness means dark.
vec4 home(vec2 id,float s,float l,float shop){ vec2 q=id+s*vec2(91.7,47.3); float a=h21(q), b=h21(q+7.7), e=h21(q+3.1), g=h21(q+11.3), off=0., P=shop>.5?.20*(.3+1.4*s):.27*(.45+1.1*s); float on=step(a,P)*smoothstep(b*.6,b*.6+.35,uN); return vec4(on*mix(.45,1.75,b*b),shop>.5?(e<.6?2.:7.):(e<.55?floor(e*3.63):e<.62?3.:e<.8?5.:6.),g,step(.5,fract(e*37.))); }
vec3 drape(float k){ return k<.34?vec3(.95,.88,.76):k<.52?vec3(.86,.70,.50):k<.84?vec3(.90,.89,.86):vec3(.62,.66,.60); }
vec3 roomAvg(float y){ return lin(textureLod(uRoom,vec3(.5,.56,y),6.).rgb); }
`;

// Houses near the centre, in their true outline. The same wall and roof painting serves the simple boxes further out.
const FRONT = /* glsl */ `
uniform sampler2DArray uLay; uniform vec3 uMean[47]; uniform sampler2DArray uWin; uniform sampler2D uRect; in vec2 vUv; in vec3 vP; in vec2 vSk; flat in vec3 vN; flat in vec3 vS; flat in vec3 vC; in vec3 vE; out vec4 o;
${ROOM}
void main(){ float d=length(vP-uCam), l=vS.x, s=vS.y; vec3 c, gw=glow(vP.xy); vec3 L=SUNL*vSk.x+SKYL*vSk.y*1.05+SUNL*vec3(.10,.085,.07)*vSk.y;
  if(l>27.5){ float y=l<29.5?21.:23.; vec3 t=l>30.5?vec3(1.):lin(texture(uLay,vec3(vUv*(y==21.?.2:.42),y)).rgb)/uMean[int(y)]; float g=lin(texture(uLay,vec3(vP.xy*.045,37.)).rgb).g*2.; vec3 tone=vC; if(l<30.5) tone=mix(vec3(dot(tone,vec3(.333))),tone,.8); c=tone*mix(vec3(1.),t,.8)*mix(1.,g,l>30.5?.35:.30)*(L*(l>30.5?.80:1.)+gw*(l>30.5?.75:.10)); }
  else { vec3 e=uCam, vv=normalize(vP-e); vec2 T=vec2(-vN.y,vN.x); float hv=h21(vec2(s*17.,3.1)), fl=vUv.y; bool blank=l>8.5; float ground=0., y=l<7.5?l:l<9.5?33.:39.; if(l<7.5&&fl<1.&&vE.z>.5){ y=floor(vE.z+.5); ground=1.; } vec2 uv=blank?vec2(vUv.x*3.45,vP.z)/4.:ground>.5?vec2(vUv.x,vUv.y*.985+.006):vUv*.5; if(blank) uv.x+=s; vec2 gx=dFdx(blank||ground>.5?uv:vUv*.5), gy=dFdy(blank||ground>.5?uv:vUv*.5); float vn=max(-dot(vv,vN),.06), near=(1.-smoothstep(80.,150.,d))*(blank||ground>.5||l>7.5?0.:1.), inn=0., side=0.; vec4 wr=vec4(0.); vec2 vM=vec2(6.6,6.5), vt=vec2(dot(vv.xy,T),vv.z), f0=fract(uv);
    if(near>0.){ int row=f0.y>.5?0:3; for(int i=0;i<3;i++){ vec4 q=texelFetch(uRect,ivec2(row+i,int(l)),0); if(q.z>0.&&f0.x>q.x&&f0.y>q.y&&f0.x<q.z&&f0.y<q.w){ wr=q; inn=1.; break; } }
      if(inn>.5){ vec2 q=f0+vt/vn*.20*near/vM; vec2 lo=wr.xy-q, hi=q-wr.zw; float m=max(max(lo.x,lo.y),max(hi.x,hi.y)); if(m>0.){ inn=0.; side=lo.y==m?1.2:hi.y==m?.36:.66; q=clamp(q,wr.xy-.01,wr.zw+.01); } uv=uv-f0+q; } }
    vec3 t=lin(textureGrad(uLay,vec3(uv,y),gx,gy).rgb); if(side>0.) t=max(t,vec3(.05))*side; float lum=dot(t,vec3(.333)), wl=smoothstep(.10,.26,lum);
    vec3 hue=mix(vec3(.93,.92,.90),vec3(1.10,1.02,.92),h21(vec2(s,9.)))*mix(.86,1.10,hv); if(l<1.5||l==4.||l==6.) hue*=mix(vec3(1.04,1.03,1.03),vec3(1.02,.92,.80),h21(vec2(s,4.))); if(blank) hue*=y==33.?mix(vec3(.80,.80,.80),vec3(.72,.64,.55),h21(vec2(s,21.))):mix(vec3(.62,.63,.65),vec3(.50,.40,.34),h21(vec2(s,21.))); t*=mix(vec3(1.),hue,ground>.5?.15:.95); t=mix(vec3(dot(t,vec3(.36,.5,.14))),t,ground>.5?.95:.80);
    float w=lin(texture(uLay,vec3((vP.x+vP.y)*.071+s*3.,vP.z*.052+s,36.)).rgb).g*2., top=1.-smoothstep(0.,2.6,vE.y), foot=1.-smoothstep(0.,1.3,vE.x);
    t*=mix(1.,w,wl*(.14+.20*top+.12*foot)); t=mix(t,t*vec3(.78,.74,.70),foot*wl*.25);
    c=t*(L*mix(.72,1.,smoothstep(0.,1.8,vE.x))*1.+gw*1.0*exp(-max(vE.x-3.,0.)*.15)); if(ground>.5&&y<14.5&&y>7.5&&y!=11.&&y!=12.) c+=t*(y==14.?.34:.20)*(1.-uN);
    if(!blank){
      float gs=1.-smoothstep(.015,.06,lum); vec3 r=reflect(vv,vN); r.z=abs(r.z); c+=gs*skyBase(r)*(.03+.5*pow(1.-abs(dot(vv,vN)),3.))*mix(1.,.6,uN);
      if(uN>0.&&ground>.5){ float on=y==14.?step(.35,h21(vec2(s,5.)+floor(vUv.x)*0.)):y==13.?step(.5,h21(vec2(s,6.))):y==15.?.5:0.; vec3 q=t*(y==14.?vec3(1.05,.92,.74):y==13.?vec3(.85,.52,.26):vec3(.5,.45,.36)); c+=q*on*uN*1.25; }
      if(uN>0.&&l<7.5&&ground<.5){ vec2 q=vUv, id=floor(q), fw=fwidth(q); float shop=l==2.||l==3.||l==4.?1.:0., fr=smoothstep(.45,1.3,max(fw.x,fw.y)); vec4 H=home(id,fract(s*7.3),l,shop); H.y=min(H.y,7.);
        if(H.x>0.||fr>0.){ float mk=textureGrad(uWin,vec3(uv,l),gx,gy).r; vec3 AV=roomAvg(H.y), K=drape(H.z), RR=AV*mix(vec3(1.),K,.6);
          if(near>0.&&inn>.5){ vec2 f=fract(uv), wc=(wr.xy+wr.zw)*.5, ws=(wr.zw-wr.xy)*vM; float hw=max(ws.x*.70,1.2), hh=max(ws.y*.66,1.1), D=3.4; vec2 p=vec2((f.x-wc.x)*vM.x/hw,(f.y-wc.y)*vM.y/hh); vec3 dr=vec3(vt.x/hw,vt.y/hh,vn/D); vec2 tt=(sign(dr.xy)-p)/(dr.xy+sign(dr.xy)*1e-4+vec2(1e-6)); float th=min(min(tt.x,tt.y),1./dr.z); vec3 h=vec3(p,0.)+dr*th; float px=max(length(dFdx(vP)),length(dFdy(vP))), lod=log2(max(px*256./(2.*hw),1.)); vec2 ru=h.xy/(1.+h.z)*.5+.5; if(H.w>.5) ru.x=1.-ru.x; vec3 I=lin(textureLod(uRoom,vec3(ru,H.y),lod).rgb); RR=mix(RR,I*mix(vec3(1.),K,.25),near); }
          c+=mix(mk*RR*H.x*2.4,mk*vec3(.36,.25,.15)*(shop>.5?.5:.27*(.45+1.1*fract(s*7.3)))*2.0*uN,fr); if(side>0.) c+=t*AV*H.x*.6; } } } }
  o=vec4(show(haze(c,vP)),1.); }`;
export const buildV = COMMON + V + /* glsl */ `
in vec3 position; in vec2 aL; in vec2 aU; in vec4 aA; in vec4 aB; out vec2 vUv; out vec3 vP; out vec2 vSk; flat out vec3 vN; flat out vec3 vS; flat out vec3 vC; out vec3 vE;
void main(){ vec3 p=position/50.; vP=p; vUv=aU/100.; vSk=aL; vec2 n=(aA.zw-128.)/127.; vN=vec3(n,sqrt(max(0.,1.-dot(n,n)))); bool roof=aA.x>27.5; if(!roof) vN=vec3(normalize(n+1e-5),0.); vS=vec3(aA.x,aA.y/255.,0.); vC=roof?lin(aB.rgb/255.):vec3(.5); vE=roof?vec3(9.,9.,0.):vec3(aB.xy/6.,aB.z); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
export const buildF = COMMON + FRONT;
export const houseV = COMMON + V + /* glsl */ `
in vec3 position; in vec3 normal; in vec4 iP; in vec4 iS; out vec2 vUv; out vec3 vP; out vec2 vSk; flat out vec3 vN; flat out vec3 vS; flat out vec3 vC; out vec3 vE;
void main(){ vec2 c=iP.xy/7., wd=iP.zw*.01; float h=iS.x*.01, z0=iS.y*.01, z=mod(iS.z+65536.,65536.), rc=mod(iS.w+65536.,65536.), an=mod(z,1024.)/1023.*3.14159265, sty=mod(floor(z/1024.),16.), hip=mod(floor(z/16384.),2.); vC=lin(vec3(floor(rc/2048.),mod(floor(rc/32.),64.)*.5,mod(rc,32.))/31.); float sd=fract(sin(dot(iP.xy,vec2(.01271,.04311)))*4375.5);
  float rise=hip*min(wd.y*.22,2.4), ov=hip*.45, par=0.; vec3 p,N; float wall=step(position.z,1.5);
  if(wall>.5){ p=vec3(position.xy*wd*.5,position.z*h); N=normal; float L=abs(normal.x)>.5?wd.y:wd.x, t=abs(normal.x)>.5?position.y*normal.x:-position.x*normal.y, bays=max(1.,floor(L/3.3+.5)), fl=max(1.,floor((h-par)/3.25+.5)); vUv=vec2((t*.5+.5)*bays+floor(sd*2.),position.z*fl*h/max(h-par,1.)); }
  else { float rg=step(2.5,position.z); p=mix(vec3(position.xy*(wd*.5+ov),h-ov*.2-par),vec3(position.x*(wd.x-wd.y)*.5,0.,h+rise-par),rg); N=normalize(vec3(normal.xy*rise,wd.y*.5)); vec2 pr=vec2(-normal.y,normal.x); vUv=hip>.5?vec2(dot(p.xy,pr),wd.y*.5-abs(dot(p.xy,normal.xy))):(p.xy+sd*9.); }
  float ca=cos(an), sa=sin(an); mat2 R=mat2(ca,sa,-sa,ca); vec3 w=vec3(R*p.xy+c,p.z+z0), n=vec3(R*N.xy,N.z); float nl=max(dot(n,uSun),0.); vN=n; vS=vec3(wall>.5?sty:hip>.5?30.:28.,sd,0.); vSk=vec2(nl*(wall>.5?mix(.35,1.,smoothstep(.0,1.,position.z)):1.),wall>.5?mix(.42,.80,position.z):.96); vE=wall>.5?vec3(p.z,h-p.z,sd<.45?15.:sd<.6?14.:0.):vec3(9.,9.,0.); vP=w; gl_Position=projectionMatrix*modelViewMatrix*vec4(w,1.); }`;
// Plants. Each one is a photograph-like picture of a fully modelled tree, taken from 12 directions and 2 heights in this same sunlight.
// The shader picks the pictures that match where you stand and blends them. Six triangles a tree, thousands of leaves on screen.
export const treeV = COMMON + V + FLIP + /* glsl */ `
in vec3 position; in vec4 iP; in vec4 iS; uniform float uSize[6]; uniform float uNearK; out float vF2; flat out float vSn; out vec2 vQ; flat out vec4 vF; out vec3 vP; flat out vec3 vT; flat out float vE;
void main(){ vec2 c=iP.xy/18.; float h=iP.w*.01, sp=floor(iS.x/4096.), s=mod(iS.x,4096.)/4096.; vSn=iS.y*.001; vec3 C=vec3(c,iP.z*.01+h*.5), v=uCam-C; float d=length(v); v/=d; vF2=uNearK<=0.?1.:smoothstep(.70,.86,d/(h*uNearK)); float a=atan(v.y,v.x)/6.2831853*12.; a=mod(a+12.,12.); float f=floor(a), el=clamp(asin(clamp(v.z,-1.,1.))*57.2958,0.,58.);
  vF=vec4(f,mod(f+1.,12.),sp*2.,smoothstep(.28,.72,a-f)); vE=smoothstep(25.,31.,el+(s-.5)*6.);
#ifndef LEAFY
  vE=step(.5,vE); vF.w=step(.5,a-f);
#endif
  float e=el/57.2958, R=h*uSize[int(sp)]*.5; vec2 r=normalize(vec2(-v.y,v.x)+1e-6); vec3 up=vec3(-normalize(v.xy+1e-6)*sin(e),cos(e)); vec2 q=position.xy; vQ=q;
  float sw=max(q.y,0.); vec3 p=C+vec3(r,0.)*(q.x*R+sw*sw*h*.012*sin(uTime*1.25+c.x*.11+c.y*.07+s*6.))+up*q.y*R; vP=p; vT=mix(vec3(.80,.86,.82),vec3(1.22,1.13,.95),fract(s*7.31))*mix(.86,1.12,s); gl_Position=vF2<=0.?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*vec4(mir(p),1.); }`;
export const treeF = COMMON + MURK + /* glsl */ `
uniform sampler2D uPl; flat in float vSn; in float vF2; in vec2 vQ; flat in vec4 vF; in vec3 vP; flat in vec3 vT; flat in float vE; out vec4 o;
void main(){ vec2 u=vQ*.494+.5, gx=dFdx(u)/12., gy=dFdy(u)/12.; 
#ifdef LEAFY
  vec4 t=mix(textureGrad(uPl,(vec2(vF.x,vF.z+step(1.,vE))+u)/12.,gx,gy),textureGrad(uPl,(vec2(vF.y,vF.z+step(1.,vE))+u)/12.,gx,gy),vF.w);
  if(vE>0.&&vE<1.) t=mix(t,mix(textureGrad(uPl,(vec2(vF.x,vF.z+1.)+u)/12.,gx,gy),textureGrad(uPl,(vec2(vF.y,vF.z+1.)+u)/12.,gx,gy),vF.w),vE);
#else
  vec4 t=textureGrad(uPl,(vec2(mix(vF.x,vF.y,vF.w),vF.z+vE)+u)/12.,gx,gy);
#endif
  float px=max(length(gx),length(gy))*3072., al=t.a*(1.+clamp(log2(max(px,1.)),0.,4.)*.22); float w=max(fwidth(al),.12); al=clamp((al-.42)/w+.5,0.,1.)*vF2; if(al<.08) discard; vec3 tc=lin(t.rgb)*vT*1.12; tc*=mix(vec3(.40,.47,.62),vec3(1.),vSn); if(uN>0.) tc=tc*mix(vec3(1.),vec3(.030,.043,.075),uN)+tc*glow(vP.xy)*.95*exp(-max(vP.z-uCam.z*0.-14.,0.)*.08)*.7; o=vec4(show(haze(murk(tc),vP)),al); }`;
// The few plants beside you, in real 3D: bark tubes and leaf clusters that turn to face you, carrying the light traced at their own spot in the crown.
// They fade in over the picture first, and only then does the picture fade out, so nothing pops and nothing goes see-through.
export const nearV = COMMON + V + /* glsl */ `
in vec4 aP; in vec4 aL; in vec4 iP; in vec4 iS; flat out float vSn; uniform float uNearK; uniform float uW; uniform float uCrown; out vec2 vUv; out vec3 vL; out vec3 vP; out float vFa; flat out float vBark; flat out vec3 vT;
void main(){ vec2 c=iP.xy/18.; float h=iP.w*.01, z0=iP.z*.01, s=mod(iS.x,4096.)/4096., k=aL.w, w=aP.w/32000.; vSn=iS.y*.001; vec3 B=vec3(c,z0), p=B+aP.xyz/20000.*h; float d=length(uCam-vec3(c,z0+h*.5)); vFa=uNearK>0.?1.-smoothstep(.86,1.,d/(h*uNearK)):0.;
  vL=aL.rgb/255.; vL=2.*vL*vL; vBark=0.; if(k>63.){ vBark=1.; vL/=3.; vUv=vec2(0.); } else if(k>15.){ float q=k-16.; vUv=vec2(floor(q*.5)/7.*.93+.01,mod(q,2.)*.97+.015); }
  else { p=B+aP.xyz/20000.*h*mix(vec3(.84,.84,.93),vec3(1.),vFa); vec2 q=vec2(k==1.||k==2.?1.:-1.,k>1.5?1.:-1.); vUv=vec2(w>.5?-q.x:q.x,q.y)*.496+.5; float ro=(fract(w*37.)-.5)*1.0, z=uW*h*.5*uCrown*mix(.84,1.18,fract(w*91.))*mix(.55,1.,vFa); vec3 v=normalize(uCam-p), r=normalize(vec3(-v.y,v.x,0.)+1e-5), u=cross(v,r); vec2 e=vec2(q.x*cos(ro)-q.y*sin(ro),q.x*sin(ro)+q.y*cos(ro))*z; p+=r*e.x+u*e.y; p+=vec3(.6,.4,.25)*sin(uTime*1.9+w*40.+c.x)*.012*q.y; }
  float up=max(p.z-B.z-h*.35,0.); p.xy+=normalize(vec2(-uCam.y+c.y,uCam.x-c.x)+1e-5)*up*up/h*.022*sin(uTime*1.25+c.x*.11+c.y*.07+s*6.); vP=p; vT=mix(vec3(.80,.86,.82),vec3(1.22,1.13,.95),fract(s*7.31))*mix(.86,1.12,s); gl_Position=vFa<=0.?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
export const nearF = COMMON + /* glsl */ `
uniform sampler2DArray uLeaf; uniform sampler2DArray uLay; uniform float uSp; uniform vec3 uLm; in vec2 vUv; in vec3 vL; in vec3 vP; in float vFa; flat in float vBark; flat in vec3 vT; flat in float vSn; out vec4 o;
void main(){ vec3 c; float al=1.; if(vBark>.5){ float a=lin(texture(uLay,vec3((vP.x+vP.y)*.55,vP.z*.16,44.)).rgb).g*2., b=lin(texture(uLay,vec3((vP.x-vP.y)*.9,vP.z*.5,37.)).rgb).g*2.; c=vL*mix(1.,a,.75)*mix(1.,b,.5)*2.6; }
  else { vec4 t=texture(uLeaf,vec3(vUv,uSp)); vec2 q=fwidth(vUv)*256.; float px=max(q.x,q.y); al=t.a*(1.+clamp(log2(max(px,1.)),0.,4.)*.25); float w=max(fwidth(al),.10); al=clamp((al-.45)/w+.5,0.,1.); c=lin(t.rgb)*uLm*(vL+.035)*vT; }
  c*=mix(vec3(.40,.47,.62),vec3(1.),vSn); al*=vFa; if(al<.08) discard; if(uN>0.) c=c*mix(vec3(1.),vec3(.030,.043,.075),uN)+c*glow(vP.xy)*.95*exp(-max(vP.z-14.,0.)*.08)*.7; o=vec4(show(haze(c,vP)),al); }`;

export const landV = COMMON + V + /* glsl */ `in vec3 position; out vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
export const landF = COMMON + /* glsl */ `
uniform sampler2D uFar; uniform sampler2D uM1; uniform sampler2D uM2; uniform sampler2D uGN; uniform sampler2DArray uLay; uniform vec2 uC0; uniform vec3 uMean[47]; in vec3 vP; out vec4 o;
// Two maps say what each spot is made of and how much light it gets; their soft edges are cut sharp here, so a coarse map gives crisp kerbs.
vec3 mt(vec2 u,float l,vec2 x,vec2 y){ return lin(textureGrad(uLay,vec3(u,l),x,y).rgb); }
vec3 two(vec2 p,float l,float s,vec2 x,vec2 y){ return mix(mt(p/s,l,x/s,y/s),mt(p.yx/(s*2.7)+.3,l,x.yx/(s*2.7),y.yx/(s*2.7)),.38); }
vec3 one(vec2 p,float l,float s,vec2 x,vec2 y){ return mt(p/s,l,x/s,y/s); }
void main(){ vec2 p=vP.xy, a=(p-uC0+512.)/1024., b=(p+1800.)/3600.; vec2 e=min(a,1.-a), dx=dFdx(p), dy=dFdy(p); float k=smoothstep(0.,.03,min(e.x,e.y)), d=length(vP-uCam), eb=min(min(b.x,b.y),min(1.-b.x,1.-b.y)); vec3 gw=glow(p); vec3 v=normalize(vP-uCam);
  float n0=lin(texture(uLay,vec3(p*.0009,37.)).rgb).g*2.; vec3 city=mix(vec3(.19,.19,.19),vec3(.30,.30,.30),smoothstep(.6,1.4,lin(texture(uLay,vec3(p*.012,37.)).rgb).g*2.))*mix(vec3(1.),vec3(.7,.85,.6),smoothstep(1.1,1.6,n0)*.7);
  vec3 f=eb>0.?mix(city,lin(texture(uFar,b).rgb),smoothstep(0.,.03,eb)):city; float n1=lin(texture(uLay,vec3(p*.0021,37.)).rgb).g*2.;
  vec3 lite=mix(vec3(1.),vec3(.016,.022,.040),uN); vec3 c=f*mix(1.,n1,.15)*lite+f*gw*.9; float w=k*(1.-smoothstep(1100.,1700.,d));
  float river=eb>0.?smoothstep(.006,.020,f.b-f.r)*0.:0.;
  if(w>0.){ vec4 m=texture(uM1,a), m2=texture(uM2,a); m.a=(m.a-.1608)/.8392; m2.a=(m2.a-.1608)/.8392; float q=lin(texture(uLay,vec3(p*.043,37.)).rgb).g*2., q2=lin(texture(uLay,vec3(p.yx*.31,37.)).rgb).g*2., q3=lin(texture(uLay,vec3(p*.0131,37.)).rgb).g*2., j=(q2-1.)*.05, aa=clamp(length(dx)*.7,.03,.3);
    vec2 t=vec2(p.x*.99540-p.y*.09585,p.y*.99540+p.x*.09585); vec2 tx=dFdx(t), ty=dFdy(t);
    float road=smoothstep(.5-aa,.5+aa,m.a), wk=smoothstep(.5-aa,.5+aa,m2.a), sl=smoothstep(.5-aa,.5+aa,m.g), gr=smoothstep(.36,.60,m.r+(q-1.)*.16+(q3-1.)*.18+j*2.), gv=smoothstep(.45,.55,m2.g+j*2.), wt=smoothstep(.5-aa,.5+aa,m2.r), kerb=smoothstep(.30-aa,.30+aa,m.a)*(1.-road)*wk;
    vec3 g=two(p,21.,5.,dx,dy)*vec3(.60,.59,.57)*mix(1.,q3,.25);
    if(gv>0.) g=mix(g,two(p,19.,2.6,dx,dy)*vec3(1.0,.96,.90)*mix(1.,q,.25),gv);
    if(gr>0.) g=mix(g,mix(two(p,20.,2.2,dx,dy),two(p,19.,2.,dx,dy)*vec3(.62,.55,.42),smoothstep(.9,1.35,q3)*.7)*mix(1.,q,.35),gr);
    if(wk>0.) g=mix(g,one(t,18.,2.2,tx,ty)*vec3(.98,.95,.91)*mix(1.,q,.24)*mix(1.,q3,.22),wk);
    if(sl>0.) g=mix(g,one(t.yx,16.,3.9,tx.yx,ty.yx)*vec3(1.02,.985,.94)*mix(1.,q,.16)*mix(1.,q3,.16),sl);
    if(kerb>0.) g=mix(g,uMean[39]*.72*mix(1.,q2,.25),kerb*.85);
    if(road>0.) g=mix(g,two(p,17.,4.6,dx,dy)*vec3(.92,.92,.93)*mix(1.,q,.22)*mix(1.,q3,.18),road);
    vec3 L=SUNL*uSun.z*m.b+SKYL*mix(.20,1.,m2.b)*1.05+SUNL*.06*m2.b; if(uN>0.){ vec3 gn=texture(uGN,a).rgb; gn=2.*gn*gn/.62; L=mix(L,vec3(.0110,.0118,.0150)*(.4+.6*m2.b)+gn+gw*.95*mix(.45,1.,m2.b),uN); }
    vec3 s=g*L;
    // smooth stone shines a little towards the light, more so at night when it has just been swept
    if(sl+wk>0.){ float fr=pow(1.-abs(v.z),5.); vec3 r=vec3(v.xy,abs(v.z)); s+=(sl*.8+wk*.35)*fr*skyBase(r)*.16*L/(L+.25); if(uN>0.) s+=(sl+wk*.5)*fr*L*.45*mix(.5,1.,q2*.5); }
    if(wt>0.){ vec2 rp=vec2(lin(texture(uLay,vec3(p*.21+uTime*.013,37.)).rgb).g,lin(texture(uLay,vec3(p.yx*.17-uTime*.011,37.)).rgb).g)-.21; vec3 r=normalize(vec3(v.xy+rp*.10,abs(v.z)+.02)); float fr=.04+.96*pow(1.-clamp(abs(v.z),0.,1.),5.); s=mix(s,vec3(.030,.042,.036)*(L+.02)+skyBase(r)*fr*.8*mix(.5,1.,m2.b)+gw*.05,wt); }
    c=mix(c,s,w); }
  o=vec4(show(haze(c,vP)),1.); }`;
export const skyV = COMMON + /* glsl */ `in vec3 position; uniform mat4 uInv; out vec3 vD; void main(){ gl_Position=vec4(position.xy,.99999,1.); vec4 p=uInv*vec4(position.xy,1.,1.); vD=p.xyz/p.w-uCam; }`;
export const skyF = COMMON + /* glsl */ `
uniform sampler2D uCloud; in vec3 vD; out vec4 o;
void main(){ vec3 d=normalize(vD); vec3 u=vec3(d.xy,abs(d.z)); vec3 c=skyBase(u); { float az=atan(d.x,d.y), q=az*95., i=floor(q), k=.0035+.014*pow(h1(i),3.)+.007*pow(h1(floor(az*41.)+7.),4.); float r=smoothstep(k+.0012,k-.0012,d.z)*smoothstep(-.02,.0,d.z); vec3 ci=mix(skyBase(vec3(d.xy,.03))*vec3(.80,.86,.93),vec3(.018,.018,.024),uN); if(uN>0.){ vec2 wi=vec2(floor(q*7.),floor(d.z*900.)); ci+=vec3(1.,.8,.5)*step(.80,h1(wi.x+wi.y*57.))*.10*uN; } c=mix(c,ci,r*.75); } float el=asin(clamp(u.z,0.,1.))/1.5707963; vec2 q=vec2(atan(u.y,u.x)/6.2831853+uTime*.00035,pow(max(el,.0005),.7407)); vec4 t=textureLod(uCloud,q,0.); float s=max(dot(u,uSun),0.);
  vec3 cl=mix(vec3(.50,.56,.64),vec3(1.22,1.18,1.10),smoothstep(.45,.95,t.g))+vec3(1.,.75,.5)*pow(s,12.)*.5; if(uN>0.){ cl=mix(cl,mix(vec3(.030,.024,.020),vec3(.012,.014,.022),smoothstep(.0,.5,u.z))*(.6+.8*t.g)+vec3(.10,.12,.16)*pow(s,10.),uN); }
  float cv=t.r*.60*smoothstep(.0,.10,u.z); c=mix(c,cl,cv); c+=mix(vec3(4.2,3.7,2.8),vec3(1.1,1.12,1.05)*(1.-.22*smoothstep(.4,.6,fract(sin(dot(floor(u.xy*900.),vec2(3.1,7.7)))*91.))),uN)*smoothstep(mix(.99955,.99988,uN),mix(.9998,.99992,uN),s)*(1.-cv*uN*.8);
  if(uN>0.&&u.z>.04){ vec3 g3=u*170.; vec3 ce=floor(g3); vec3 fr=fract(g3)-.5; float r=fract(sin(dot(ce,vec3(12.99,78.23,37.72)))*43758.5); float st=step(.993,r)*smoothstep(.32,.05,length(fr)); c+=vec3(.8,.88,1.)*st*(.10+.45*fract(r*911.))*uN*(1.-cv)*smoothstep(.04,.35,u.z); } o=vec4(show(c),1.); }`;
// Skytree's solid parts: plain painted steel in the same sun.
export const towerV = COMMON + V + /* glsl */ `in vec3 position; in vec3 col; out vec3 vP; out vec3 vC; void main(){ vP=position; vC=col; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
export const towerF = COMMON + /* glsl */ `in vec3 vP; in vec3 vC; out vec4 o; void main(){ vec3 N=normalize(cross(dFdx(vP),dFdy(vP))), v=normalize(vP-uCam); if(dot(N,v)>0.) N=-N; vec3 L=SUNL*max(dot(N,uSun),0.)+SKYL*(.75+.25*N.z); vec3 r=reflect(v,N); r.z=abs(r.z); vec3 c=vC*vC*L*1.1+skyBase(r)*.12; if(uN>0.){ float b=smoothstep(340.,352.,vP.z)*(1.-smoothstep(368.,376.,vP.z))+smoothstep(440.,450.,vP.z)*(1.-smoothstep(460.,470.,vP.z)); c=mix(c,vC*vec3(.05,.07,.13)+b*vec3(.20,.30,.62)*(.6+.4*step(.5,fract(atan(vP.y+501.,vP.x-1319.)*9.)))+smoothstep(495.,634.,vP.z)*vec3(.30,.36,.60),uN); } o=vec4(show(haze(c,vP)),1.); }`;
// Lamps seen directly: small soft discs that never shrink below a pixel. Upside down they stretch into the streaks lights make on water.
export const lampV = COMMON + V + /* glsl */ `
in vec3 position; in vec4 iA; in vec4 iB; uniform vec2 uRes; out vec2 vQ; out vec3 vC; out float vK; flat out float vCo;
void main(){ vec3 p=iA.xyz; bool bloom=iB.w>3.5&&iB.w<4.5; vCo=bloom?0.:1.; if(bloom) p+=normalize(uCam-p)*3.;  vec4 c=projectionMatrix*modelViewMatrix*vec4(p,1.); float d=length(p-uCam), k=projectionMatrix[1][1]*uRes.y*.5/max(c.w,.01), r=iA.w*k, R=clamp(r*1.35,3.2,uRes.y*.18); vK=min(1.,.42+r/2.6)*(1.-smoothstep(5000.,9000.,d))*uN; if(iB.w>1.5&&iB.w<2.5) vK*=.75; if(bloom) vK*=.8;
  vec2 s=vec2(R);  vQ=position.xy; vC=iB.rgb/255.; c.xy+=position.xy*s*2./uRes*c.w; c.z-=.0004*c.w; gl_Position=c.w>.5?c:vec4(2.,2.,2.,1.); }`;
export const lampF = COMMON + /* glsl */ `
in vec2 vQ; in vec3 vC; in float vK; flat in float vCo; out vec4 o;
void main(){ float r=dot(vQ,vQ); if(r>1.) discard; float e=1.-r; vec3 c; if(false){ float x=vQ.x+.22*sin(vQ.y*17.+uTime*1.6)+.13*sin(vQ.y*41.-uTime*2.3), w=.72+.28*sin(vQ.y*29.+uTime*1.1); c=vC*vC*e*w*exp(-x*x*7.)*(1.-vQ.y*vQ.y)*1.05; } else c=vC*vC*(e*e*e*.26+exp(-r*16.)*.5)+vec3(exp(-r*70.))*vCo; o=vec4(c*vK,1.); }`;
