// Shared by every shader: one low evening sun, one sky, one tone curve. No lights, no shadow maps, no post-processing.
import { FIRELIGHT, LIT } from '../firelight';
export const COMMON = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2DArray;
uniform vec3 uCam; uniform float uTime; uniform vec3 uSun; uniform float uN; uniform vec3 uSL; uniform vec3 uKL; uniform sampler2D uGlow;
vec3 lin(vec3 c){return c*(c*(c*.305306011+.682171111)+.012522878);}
vec3 skyBase(vec3 d){
  float h=max(abs(d.z),0.); vec3 c=mix(vec3(.66,.69,.70),vec3(.120,.250,.540),1.-exp(-h*3.1));
  float s=max(dot(d,uSun),0.); c+=vec3(1.,.66,.34)*(pow(s,5.)*.20+pow(s,40.)*.30); c=mix(c,vec3(.80,.66,.52),(1.-smoothstep(0.,.16,h))*pow(s*.5+.5,3.)*.45);
  if(uN>0.){ vec3 n=mix(vec3(.040,.030,.024),vec3(.0042,.0072,.0190),1.-exp(-h*5.5))+vec3(.30,.38,.55)*(pow(s,40.)*.030+pow(s,400.)*.08); c=mix(c,n,uN); } return c;
}
vec3 show(vec3 x){ x*=mix(1.04,1.45,uN); x=mix(vec3(dot(x,vec3(.2126,.7152,.0722))),x,1.12); x=max(x,0.); x=x*sqrt(sqrt(x+.02))*1.10; x=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); return pow(x,vec3(.4545)); }
${FIRELIGHT}vec3 haze(vec3 c,vec3 p){ ${LIT}vec3 v=p-uCam; float d=length(v); float f=1.-exp(-pow(d*.000205,1.35)); v/=d; v.z=max(v.z,.02); return mix(c,skyBase(v)*vec3(.95,.97,1.),f); }
#define SUNL uSL
#define SKYL uKL
// Light from the street lamps, looked up at any spot in the city.
vec3 glow(vec2 p){ if(uN<=0.) return vec3(0.); vec2 q=(p+1750.)/3500.; if(min(q.x,q.y)<0.||max(q.x,q.y)>1.) return vec3(.02,.014,.008)*uN; vec3 g=textureLod(uGlow,q,0.).rgb; return 3.0*g*g*uN; }
`;
const V = `uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix;`;
const FLIP = `vec3 mir(vec3 p){ return p; }`;
const MURK = `vec3 murk(vec3 c){ return c; }`;
// The monuments: stone and brick pictures laid level round the building, lit by one baked light map.
export const bridgeV = COMMON + V + /* glsl */ `
in vec3 position; in vec2 aM; in vec2 lit; in vec2 uvs; uniform vec3 uMid; uniform float uSc; out vec2 vUv; centroid out vec2 vLm; out vec3 vP; flat out vec2 vM;
void main(){ vec3 p=position*uSc+uMid; vUv=uvs/512.; vLm=lit; vP=p; vM=vec2(aM.x*255.,aM.y*255./128.); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
export const bridgeF = COMMON + /* glsl */ `
uniform sampler2D uLight; uniform sampler2DArray uLay; float big0(vec3 p){ return lin(texture(uLay,vec3(p.x*.031+p.y*.043,p.z*.057,25.)).rgb).g*2.; } uniform vec3 uMean[37]; in vec2 vUv; centroid in vec2 vLm; in vec3 vP; flat in vec2 vM; uniform sampler2D uLightN; out vec4 o;
void main(){ float l=floor(vM.x+.5), d=length(vP-uCam); vec3 dpx=dFdx(vP), dpy=dFdy(vP); vec3 a=lin(texture(uLay,vec3(vUv,l)).rgb), m=uMean[int(l)];
  // a second, larger copy of the same stone hides the repeat; stains and grit are laid over both
  float far=smoothstep(30.,190.,d); vec3 a2=lin(texture(uLay,vec3(vUv*.37+.37,l)).rgb); if(l<29.5) a=mix(a,a2*a/max(m,.02),.38); else a*=1.05; if(l<29.5) a=mix(a,m*(a/m*.45+.55),l==9.?.42+.2*far:far*.6); float gy=dot(a,vec3(.35,.5,.15)); a=l==9.?mix(vec3(gy),a,.62)*1.28:l==10.?mix(vec3(gy)*vec3(1.08,1.,.90),a,.66):l==11.?mix(vec3(gy)*vec3(1.05,1.,.93),a,.72):l==12.||l==13.?mix(vec3(gy)*vec3(1.05,1.,.92),a,.70)*1.12:a;
  float w=lin(texture(uLay,vec3((vP.x*.7+vP.y)*.047,vP.z*.036,24.)).rgb).g*2., w2=lin(texture(uLay,vec3((vP.x*.83-vP.y*.55)*.083+vP.z*.031,vP.z*.071-(vP.x+vP.y)*.017,25.)).rgb).g*2., g=lin(texture(uLay,vec3(vP.xy*.10+vP.z*.13,25.)).rgb).g*2.; vec3 N=normalize(cross(dpx,dpy)); float wall=1.-smoothstep(.35,.8,abs(N.z));
  if((l==9.||l==8.)&&wall>.5&&d<240.){ // the holes left where the iron clamps were dug out: small, dark, never repeating
    vec2 q=vUv*(l==9.?3.4:3.4), c0=floor(q/.52); float fw=max(length(vec2(dFdx(q.x),dFdy(q.x))),length(vec2(dFdx(q.y),dFdy(q.y)))); float H=0., R=0.; for(int i=0;i<4;i++){ vec2 c=c0+vec2(float(i&1),float(i>>1))-step(fract(q/.52),vec2(.5)); vec3 r=fract(sin(vec3(dot(c,vec2(127.1,311.7)),dot(c,vec2(269.5,183.3)),dot(c,vec2(419.2,371.9))))*43758.5453); float on=step(r.z,(l==9.?.34:.10)*smoothstep(.35,1.25,big0(vP))); vec2 e=q-(c+.5+(r.xy-.5)*.7)*.52; e.y*=1.25; float s=mix(.035,.085,fract(r.z*57.)), D=mix(length(e),max(abs(e.x),abs(e.y)),.45)+(g-1.)*.022-s; H=max(H,on*(1.-smoothstep(-fw*.6,fw*.6+.006,D))); R=max(R,on*(1.-smoothstep(0.,.05+fw,D))); }
    float k=1.-smoothstep(.06,.22,fw); a*=1.-.30*(R-H)*k*step(H,.5); a=mix(a,vec3(.030,.024,.018),H*k*.93); }
  if(l==29.&&vM.y>1.3){ float fw=fwidth(vUv.x)*3.4, x=abs(fract(vUv.x*3.4/1.1)-.5)*1.1; a=vec3(.060,.060,.058)*mix(1.,.45,1.-smoothstep(.012,.022+fw,.55-x)); }
  float soot=l>29.5?.35:l==9.?.7:l<9.5?1.:.8, big_=lin(texture(uLay,vec3(vP.x*.013+vP.y*.021,vP.z*.019,25.)).rgb).g*2.; a*=mix(1.,w,.30*soot*wall)*mix(1.,w2,.24*wall)*mix(1.,g,.30)*mix(1.,big_,.30); if(l<9.5) a=mix(a,a*vec3(.62,.58,.54),smoothstep(.95,.45,w*w2)*.45*wall); if(N.z>.5&&l>9.5&&l<13.5) a=mix(a,vec3(.12,.13,.055),smoothstep(.8,1.3,g*w2)*.45);
  vec3 L=texture(uLight,vLm).rgb; L=2.*L*L; { float y=dot(L,vec3(.2126,.7152,.0722)); L=mix(L,y*mix(vec3(.99,1.,1.03),vec3(1.24,.965,.66),smoothstep(.16,.62,y)),.6)*mix(1.62,1.,smoothstep(.07,.55,y)); } // steadies the colour that compression makes wander
#ifdef RELIEF
  if(d<90.&&uN<1.){ vec2 dux=dFdx(vUv), duy=dFdy(vUv); vec3 s=uSun-N*dot(uSun,N), r1=cross(dpy,N), r2=cross(N,dpx); float dt=dot(dpx,r1); vec2 q=(dux*dot(r1,s)+duy*dot(r2,s))/(abs(dt)<1e-12?1e-12:dt); q=q/max(length(q),1e-5)*.0045; float h=dot(texture(uLay,vec3(vUv+q,l)).rgb-texture(uLay,vec3(vUv-q,l)).rgb,vec3(.333)); a*=1.-clamp(h*2.4,-.55,.55)*(1.-smoothstep(45.,90.,d))*smoothstep(.1,.6,L.r)*(1.-uN); }
#endif
  if(uN>0.){ vec3 n=texture(uLightN,vLm).rgb; n=2.*n*n; L=mix(L,n+vec3(.0055,.0075,.0125)+glow(vP.xy)*.55*exp(-max(vP.z-3.,0.)*.13),uN); }
  o=vec4(show(haze(a*vM.y*L,vP)),1.); }`;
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
  vec3 L=SUNL*max(dot(n,uSun),0.)*.8+SKYL*(.72+.28*n.z); if(uN>0.) L+=uN*glow(vP.xy)*.8; vec3 c=show(haze(murk(lin(vCol)*L),vP)); o=vec4(c,e*vA); }`;
const ROOM = /* glsl */ `
uniform sampler2DArray uRoom;
float h21(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.547); }
// Who is at home: x = how bright, y = which room, z = curtains, w = left-right flip. Zero brightness means dark.
vec4 home(vec2 id,float s,float l,float shop){ vec2 q=id+s*vec2(91.7,47.3); float a=h21(q), b=h21(q+7.7), e=h21(q+3.1), g=h21(q+11.3), off=0., P=shop>.5?.5:.40*(.45+1.1*s); float on=step(a,P)*smoothstep(b*.6,b*.6+.35,uN); return vec4(on*mix(.45,1.75,b*b),off>.5?2.:shop>.5?6.:(e<.5?floor(e*2.)*4.:floor(e*7.99)),g,step(.5,fract(e*37.))); }
vec3 drape(float k){ return k<.34?vec3(.95,.86,.70):k<.52?vec3(.82,.58,.34):k<.80?vec3(.90,.88,.84):k<.90?vec3(.60,.36,.28):vec3(.58,.62,.46); }
vec3 roomAvg(float y){ return lin(textureLod(uRoom,vec3(.5,.56,y),6.).rgb); }
`;

// Houses near the centre, in their true outline. The same wall and roof painting serves the simple boxes further out.
const FRONT = /* glsl */ `
uniform sampler2DArray uLay; uniform vec3 uMean[37]; uniform sampler2DArray uWin; uniform sampler2D uRect; in vec2 vUv; in vec3 vP; in vec2 vSk; flat in vec3 vN; flat in vec3 vS; flat in vec3 vC; in vec2 vE; out vec4 o;
${ROOM}
void main(){ float d=length(vP-uCam), l=vS.x, s=vS.y; vec3 c, gw=glow(vP.xy); vec3 L=SUNL*vSk.x+SKYL*vSk.y*1.05+SUNL*vec3(.10,.085,.07)*vSk.y;
  if(l>27.5){ float y=l<29.5?21.:l<30.5?22.:25.; vec3 t=lin(texture(uLay,vec3(vUv,y)).rgb)/uMean[int(y)]; float g=lin(texture(uLay,vec3(vP.xy*.045,24.)).rgb).g*2.; vec3 tone=vC; if(y!=21.) tone=mix(tone,vec3(dot(tone,vec3(.333)))*vec3(1.13,.98,.82),.75)*.86; c=tone*mix(vec3(1.),t,y==21.?.92:.7)*mix(1.,g,.28)*(L+gw*.10); }
  else { vec3 e=uCam, vv=normalize(vP-e); vec2 T=vec2(-vN.y,vN.x); float hv=h21(vec2(s*17.,3.1)), fl=vUv.y; bool blank=l>8.5; float ground=0.;
    if(l<7.5&&l!=5.&&fl<1.&&(l==4.||l==2.||hv>.42)){ l=6.; ground=1.; }
    float y=l<7.5?l:l<8.5?28.:l<9.5?26.:10.; vec2 uv=blank?vec2(vUv.x*3.45,vP.z)/(y==10.?2.1:4.):vUv*.5; if(blank) uv.x+=s; vec2 gx=dFdx(blank?uv:vUv*.5), gy=dFdy(blank?uv:vUv*.5); float vn=max(-dot(vv,vN),.06), near=(1.-smoothstep(80.,150.,d))*(blank||l>7.5?0.:1.), inn=0., side=0.; vec4 wr=vec4(0.); vec2 vM=vec2(6.9,7.8), vt=vec2(dot(vv.xy,T),vv.z), f0=fract(uv);
    if(near>0.){ int row=f0.y>.5?0:3; for(int i=0;i<3;i++){ vec4 q=texelFetch(uRect,ivec2(row+i,int(l)),0); if(q.z>0.&&f0.x>q.x&&f0.y>q.y&&f0.x<q.z&&f0.y<q.w){ wr=q; inn=1.; break; } }
      if(inn>.5){ vec2 q=f0+vt/vn*.20*near/vM; vec2 lo=wr.xy-q, hi=q-wr.zw; float m=max(max(lo.x,lo.y),max(hi.x,hi.y)); if(m>0.){ inn=0.; side=lo.y==m?1.2:hi.y==m?.36:.66; q=clamp(q,wr.xy-.01,wr.zw+.01); } uv=uv-f0+q; } }
    vec3 t=lin(textureGrad(uLay,vec3(uv,y),gx,gy).rgb); if(side>0.) t=max(t,vec3(.05))*side; float lum=dot(t,vec3(.333)), wl=smoothstep(.10,.26,lum);
    vec3 hue=mix(vec3(.93,.92,.90),vec3(1.10,1.02,.92),h21(vec2(s,9.)))*mix(.86,1.10,hv); if(l<4.5||y==26.) hue*=mix(vec3(1.),vec3(1.,.90,.80),h21(vec2(s,4.))); if(y==26.) hue*=mix(vec3(1.12,1.1,1.05),vec3(1.05,.82,.70),h21(vec2(s,21.))); t*=mix(vec3(1.),hue,ground>.5?.3:.9); t=mix(vec3(dot(t,vec3(.36,.5,.14)))*vec3(1.05,1.,.93),t,.70);
    float w=lin(texture(uLay,vec3((vP.x+vP.y)*.071+s*3.,vP.z*.052+s,24.)).rgb).g*2., top=1.-smoothstep(0.,2.6,vE.y), foot=1.-smoothstep(0.,1.3,vE.x);
    t*=mix(1.,w,wl*(.16+.24*top+.22*foot)); t=mix(t,t*vec3(.78,.74,.70),foot*wl*.55);
    if(l<8.5&&y!=26.){ float k=smoothstep(.62,.56,vE.y)*smoothstep(.0,.06,vE.y); t=mix(t,vec3(.40,.36,.30)*mix(.55,1.,smoothstep(.10,.30,abs(vE.y-.36))),k*.8); }
    c=t*(L*mix(.72,1.,smoothstep(0.,1.8,vE.x))*mix(.74,1.,smoothstep(.55,1.15,vE.y))+gw*1.0*exp(-max(vE.x-3.,0.)*.15));
    if(y==26.&&vE.y+vE.x>7.){ float u=abs(fract(vUv.x*.5)-.5)*6.9; c*=mix(1.14,1.,smoothstep(.42,.46,u))*mix(1.,.62,smoothstep(.42,.45,u)*smoothstep(.62,.46,u)); } if(!gl_FrontFacing) c=vec3(.30,.27,.23)*L*.7; else if(!blank){
      float gs=1.-smoothstep(.015,.06,lum); vec3 r=reflect(vv,vN); r.z=abs(r.z); c+=gs*skyBase(r)*(.03+.5*pow(1.-abs(dot(vv,vN)),3.))*mix(1.,.6,uN);
      if(uN>0.&&l<7.5){ vec2 q=vUv, id=floor(q), fw=fwidth(q); float shop=ground, fr=smoothstep(.45,1.3,max(fw.x,fw.y)); vec4 H=home(id,fract(s*7.3),l,shop); H.y=min(H.y,7.);
        if(H.x>0.||fr>0.){ float mk=textureGrad(uWin,vec3(uv,l),gx,gy).r; vec3 AV=roomAvg(H.y), K=drape(H.z), RR=AV*mix(vec3(1.),K,.6);
          if(near>0.&&inn>.5){ vec2 f=fract(uv), wc=(wr.xy+wr.zw)*.5, ws=(wr.zw-wr.xy)*vM; float hw=max(ws.x*.70,1.2), hh=max(ws.y*.66,1.1), D=3.4; vec2 p=vec2((f.x-wc.x)*vM.x/hw,(f.y-wc.y)*vM.y/hh); vec3 dr=vec3(vt.x/hw,vt.y/hh,vn/D); vec2 tt=(sign(dr.xy)-p)/(dr.xy+sign(dr.xy)*1e-4+vec2(1e-6)); float th=min(min(tt.x,tt.y),1./dr.z); vec3 h=vec3(p,0.)+dr*th; float px=max(length(dFdx(vP)),length(dFdy(vP))), lod=log2(max(px*256./(2.*hw),1.)); vec2 ru=h.xy/(1.+h.z)*.5+.5; if(H.w>.5) ru.x=1.-ru.x; vec3 I=lin(textureLod(uRoom,vec3(ru,H.y),lod).rgb); RR=mix(RR,I*mix(vec3(1.),K,.25),near); }
          c+=mix(mk*RR*H.x*2.4,mk*vec3(.36,.25,.15)*(shop>.5?.5:.40*(.45+1.1*fract(s*7.3)))*2.0*uN,fr); if(side>0.) c+=t*AV*H.x*.6; } } } }
  o=vec4(show(haze(c,vP)),1.); }`;
export const buildV = COMMON + V + /* glsl */ `
in vec3 position; in vec2 aL; in vec2 aU; in vec4 aA; in vec4 aB; out vec2 vUv; out vec3 vP; out vec2 vSk; flat out vec3 vN; flat out vec3 vS; flat out vec3 vC; out vec2 vE;
void main(){ vec3 p=position/18.; vP=p; vUv=aU/100.; vSk=aL; vec2 n=(aA.zw-128.)/127.; vN=vec3(n,sqrt(max(0.,1.-dot(n,n)))); bool roof=aA.x>27.5; if(!roof) vN=vec3(normalize(n+1e-5),0.); vS=vec3(aA.x,aA.y/255.,0.); vC=roof?lin(aB.rgb/255.):vec3(.5); vE=roof?vec2(9.):aB.xy/6.; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
export const buildF = COMMON + FRONT;
export const houseV = COMMON + V + /* glsl */ `
in vec3 position; in vec3 normal; in vec4 iP; in vec4 iS; out vec2 vUv; out vec3 vP; out vec2 vSk; flat out vec3 vN; flat out vec3 vS; flat out vec3 vC; out vec2 vE;
void main(){ vec2 c=iP.xy/7., wd=iP.zw*.01; float h=iS.x*.01, z0=iS.y*.01, z=mod(iS.z+65536.,65536.), rc=mod(iS.w+65536.,65536.), an=mod(z,1024.)/1023.*3.14159265, sty=mod(floor(z/1024.),16.), hip=mod(floor(z/16384.),2.); vC=lin(vec3(floor(rc/2048.),mod(floor(rc/32.),64.)*.5,mod(rc,32.))/31.); float sd=fract(sin(dot(iP.xy,vec2(.01271,.04311)))*4375.5);
  float rise=hip*wd.y*.17, ov=hip*.45, par=hip<.5?.8:0.; vec3 p,N; float wall=step(position.z,1.5); vec3 Po=position, No=normal;
#ifdef TWO
  if(wall>.5&&dot(uCam.xy-c,mat2(cos(an),sin(an),-sin(an),cos(an))*No.xy)<0.){ Po.xy=-Po.xy; No.xy=-No.xy; } // only the two sides that face you are drawn, each turned to whichever side that is
#endif

  if(wall>.5){ p=vec3(Po.xy*wd*.5,Po.z*h); N=No; float L=abs(No.x)>.5?wd.y:wd.x, t=abs(No.x)>.5?Po.y*No.x:-Po.x*No.y, bays=max(1.,floor(L/3.45+.5)), fl=max(1.,floor((h-par)/3.9+.5)); vUv=vec2((t*.5+.5)*bays+floor(sd*2.),Po.z*fl*h/max(h-par,1.)); }
  else { float rg=step(2.5,Po.z); p=mix(vec3(Po.xy*(wd*.5+ov),h-ov*.2-par),vec3(Po.x*(wd.x-wd.y)*.5,0.,h+rise-par),rg); N=normalize(vec3(No.xy*rise,wd.y*.5)); vec2 pr=vec2(-No.y,No.x); vUv=hip>.5?vec2(dot(p.xy,pr),wd.y*.5-abs(dot(p.xy,No.xy)))*.30:(p.xy+sd*9.)*.29; }
  float ca=cos(an), sa=sin(an); mat2 R=mat2(ca,sa,-sa,ca); vec3 w=vec3(R*p.xy+c,p.z+z0), n=vec3(R*N.xy,N.z); float nl=max(dot(n,uSun),0.); vN=n; vS=vec3(wall>.5?sty:hip>.5?29.:30.,sd,0.); vSk=vec2(nl*(wall>.5?mix(.35,1.,smoothstep(.0,1.,Po.z)):1.),wall>.5?mix(.42,.80,Po.z):.96); vE=wall>.5?vec2(p.z,h-p.z):vec2(9.); vP=w; gl_Position=projectionMatrix*modelViewMatrix*vec4(w,1.); }`;
// Ruins and garden walls: one short box each.
export const wallV = COMMON + V + /* glsl */ `
in vec3 position; in vec3 normal; in vec4 iP; in vec4 iS; uniform sampler2D uM1; uniform sampler2D uM2; out vec2 vUv; out vec3 vP; out vec3 vL; flat out vec3 vN; flat out float vLa; out float vH;
void main(){ vec2 c=iP.xy/18.; float z0=iP.z*.01, h=iP.w*.01, own=fract(sin(dot(iP.xy+iS.xy,vec2(.0371,.0917)))*2741.7), l=iS.x*.01+own*.05, a=iS.y/32767.*3.14159265, th=iS.z*.01+own*.07; h+=own*.06; mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a)); float ruin=step(iS.w,9.), sd=fract(sin(dot(iP.xy,vec2(.0127,.0431)))*4375.5); vec3 Po=position, No=normal;
#ifdef TWO
  if(No.z<.5&&dot(uCam.xy-c,R*No.xy)<0.){ Po.xy=-Po.xy; No.xy=-No.xy; }
#endif
  vec3 p=vec3(Po.x*l*.5,Po.y*th*.5,Po.z*h); p.z-=Po.z*ruin*min(h*.35,.6)*fract(sd*7.+Po.x*.37); vec3 n=vec3(R*No.xy,No.z); vP=vec3(R*p.xy+c,p.z+z0); vN=n; vLa=iS.w; vH=p.z;
  vec2 q=c+n.xy*(th*.5+1.2); vec2 u=(q+768.)/1536.; bool in_=min(u.x,u.y)>0.&&max(u.x,u.y)<1.; float s=in_?textureLod(uM1,u,1.).b:.8, k=in_?textureLod(uM2,u,2.).b:.8; s=mix(s,1.,smoothstep(1.,5.,p.z)); vL=SUNL*max(dot(n,uSun),0.)*s+(SKYL*1.05+SUNL*.09)*mix(k,1.,.25+.5*step(.5,n.z)); vUv=No.z>.5?vP.xy:vec2(p.x+sd*7.+(abs(No.x)>.5?p.y:0.),vP.z); gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.); }`;
export const wallF = COMMON + /* glsl */ `
uniform sampler2DArray uLay; in vec2 vUv; in vec3 vP; in vec3 vL; flat in vec3 vN; flat in float vLa; in float vH; out vec4 o;
void main(){ float y=vLa<3.?10.:vLa<9.?12.:vLa<10.5?13.:26.; vec3 t=lin(texture(uLay,vec3(vUv/(y==10.?2.1:y==26.?4.:3.4),y)).rgb); float w=lin(texture(uLay,vec3((vP.x+vP.y)*.09,vP.z*.07,24.)).rgb).g*2., g=lin(texture(uLay,vec3(vP.xy*.12,25.)).rgb).g*2.; t*=mix(1.,w,.45); if(vN.z>.5) t=mix(t,vec3(.13,.135,.055),smoothstep(.7,1.2,g)*.6); t*=mix(.62,1.,smoothstep(.2,1.3,vH)); vec3 L=vL; if(uN>0.) L+=glow(vP.xy)*exp(-max(vP.z-4.,0.)*.1); o=vec4(show(haze(t*L,vP)),1.); }`;
// Plants. Each one is a photograph-like picture of a fully modelled tree, taken from 12 directions and 2 heights in this same sunlight.
// The shader picks the pictures that match where you stand and blends them. Six triangles a tree, thousands of leaves on screen.
export const treeV = COMMON + V + FLIP + /* glsl */ `
in vec3 position; in vec4 iP; in vec4 iS; uniform float uSize[9]; uniform float uNearK; out float vF2; flat out float vSn; out vec2 vQ; flat out vec4 vF; out vec3 vP; flat out vec3 vT; flat out float vE;
void main(){ vec2 c=iP.xy/18.; float h=iP.w*.01, sp=mod(floor(iS.x/4096.),16.), s=mod(iS.x,4096.)/4096., fl=step(.5,fract(s*13.7)), wd=.90+.22*fract(s*29.3); vSn=iS.y*.001; vec3 C=vec3(c,iP.z*.01+h*.5), v=uCam-C; float d=length(v); v/=d; vF2=uNearK<=0.?1.:smoothstep(.87,.93,d/(h*uNearK)); float a=(fl>.5?5.97606-atan(v.y,v.x):atan(v.y,v.x))/6.2831853*12.; a=mod(a+12.,12.); float f=floor(a), el=clamp(asin(clamp(v.z,-1.,1.))*57.2958,0.,58.);
  vF=vec4(f,mod(f+1.,12.),sp*2.,smoothstep(.28,.72,a-f)); vE=smoothstep(25.,31.,el+(s-.5)*6.);
#ifndef LEAFY
  vE=step(.5,vE); vF.w=step(.5,a-f);
#endif
  float e=el/57.2958, R=h*uSize[int(sp)]*.5; vec2 r=normalize(vec2(-v.y,v.x)+1e-6); vec3 up=vec3(-normalize(v.xy+1e-6)*sin(e),cos(e)); vec2 q=position.xy; vQ=fl>.5?vec2(-q.x,q.y):q;
  float sw=max(q.y,0.); vec3 p=C+vec3(r,0.)*(q.x*R*wd+sw*sw*h*.012*sin(uTime*1.25+c.x*.11+c.y*.07+s*6.))+up*q.y*R; vP=p; vT=mix(vec3(.80,.86,.82),vec3(1.22,1.13,.95),fract(s*7.31))*mix(.86,1.12,s); gl_Position=vF2<=0.?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*vec4(mir(p),1.); }`;
export const treeF = COMMON + MURK + /* glsl */ `
uniform sampler2D uPl; flat in float vSn; in float vF2; in vec2 vQ; flat in vec4 vF; in vec3 vP; flat in vec3 vT; flat in float vE; out vec4 o;
void main(){ vec2 u=vQ*.494+.5, G=vec2(12.,18.), gx=dFdx(u)/G, gy=dFdy(u)/G, ts=vec2(textureSize(uPl,0)); 
#ifdef LEAFY
  vec4 t=mix(textureGrad(uPl,(vec2(vF.x,vF.z+step(1.,vE))+u)/G,gx,gy),textureGrad(uPl,(vec2(vF.y,vF.z+step(1.,vE))+u)/G,gx,gy),vF.w);
  if(vE>0.&&vE<1.) t=mix(t,mix(textureGrad(uPl,(vec2(vF.x,vF.z+1.)+u)/G,gx,gy),textureGrad(uPl,(vec2(vF.y,vF.z+1.)+u)/G,gx,gy),vF.w),vE);
#else
  vec4 t=textureGrad(uPl,(vec2(mix(vF.x,vF.y,vF.w),vF.z+vE)+u)/G,gx,gy);
#endif
  float px=max(length(gx*ts),length(gy*ts)), al=t.a*(1.+clamp(log2(max(px,1.)),0.,4.)*.22); float w=max(fwidth(al),.12); al=clamp((al-.42)/w+.5,0.,1.)*vF2; if(al<.08) discard; vec3 tc=lin(t.rgb)*vT*1.12; tc*=mix(vec3(.40,.47,.62),vec3(1.),vSn); if(uN>0.) tc=tc*mix(vec3(1.),vec3(.030,.043,.075),uN)+tc*glow(vP.xy)*.95*exp(-max(vP.z-uCam.z*0.-14.,0.)*.08)*.7; o=vec4(show(haze(murk(tc),vP)),al); }`;
// The few plants beside you, in real 3D: bark tubes and leaf clusters that turn to face you, carrying the light traced at their own spot in the crown.
// They fade in over the picture first, and only then does the picture fade out, so nothing pops and nothing goes see-through.
export const nearV = COMMON + V + /* glsl */ `
in vec4 aP; in vec4 aL; in vec4 iP; in vec4 iS; flat out float vSn; uniform float uNearK; uniform float uW; uniform float uCrown; out vec2 vUv; out vec3 vL; out vec3 vP; out float vFa; flat out float vBark; flat out vec3 vT;
void main(){ vec2 c=iP.xy/18.; float h=iP.w*.01, z0=iP.z*.01, s=mod(iS.x,4096.)/4096., k=aL.w, w=aP.w/32000.; vec3 T=aP.xyz/20000.*h; if(fract(s*13.7)>=.5){ const vec2 m=vec2(-.15299,-.98823); T.xy-=2.*dot(T.xy,m)*m; } T.xy*=.90+.22*fract(s*29.3); vSn=iS.y*.001; vec3 B=vec3(c,z0), p=B+T; float d=length(uCam-vec3(c,z0+h*.5)); vFa=uNearK>0.?1.-smoothstep(.93,1.,d/(h*uNearK)):0.;
  vL=aL.rgb/255.; vL=2.*vL*vL; vBark=0.; if(k>63.){ vBark=1.; vL/=3.; vUv=vec2(0.); } else if(k>15.){ float q=k-16.; vUv=vec2(floor(q*.5)/7.*.93+.01,mod(q,2.)*.97+.015); }
  else { p=B+T*mix(vec3(.84,.84,.93),vec3(1.),vFa); vec2 q=vec2(k==1.||k==2.?1.:-1.,k>1.5?1.:-1.); vUv=vec2(w>.5?-q.x:q.x,q.y)*.496+.5; float ro=(fract(w*37.)-.5)*1.0, z=uW*h*.5*uCrown*mix(.84,1.18,fract(w*91.))*mix(.55,1.,vFa); vec3 v=normalize(uCam-p), r=normalize(vec3(-v.y,v.x,0.)+1e-5), u=cross(v,r); vec2 e=vec2(q.x*cos(ro)-q.y*sin(ro),q.x*sin(ro)+q.y*cos(ro))*z; p+=r*e.x+u*e.y; p+=vec3(.6,.4,.25)*sin(uTime*1.9+w*40.+c.x)*.012*q.y; }
  float up=max(p.z-B.z-h*.35,0.); p.xy+=normalize(vec2(-uCam.y+c.y,uCam.x-c.x)+1e-5)*up*up/h*.022*sin(uTime*1.25+c.x*.11+c.y*.07+s*6.); vP=p; vT=mix(vec3(.80,.86,.82),vec3(1.22,1.13,.95),fract(s*7.31))*mix(.86,1.12,s); gl_Position=vFa<=0.?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
export const nearF = COMMON + /* glsl */ `
uniform sampler2DArray uLeaf; uniform sampler2DArray uLay; uniform float uSp; uniform vec3 uLm; in vec2 vUv; in vec3 vL; in vec3 vP; in float vFa; flat in float vBark; flat in vec3 vT; flat in float vSn; out vec4 o;
void main(){ vec3 c; float al=1.; if(vBark>.5){ float a=lin(texture(uLay,vec3((vP.x+vP.y)*.55,vP.z*.16,24.)).rgb).g*2., b=lin(texture(uLay,vec3((vP.x-vP.y)*.9,vP.z*.5,25.)).rgb).g*2.; c=vL*mix(1.,a,.75)*mix(1.,b,.5)*1.75; }
  else { vec4 t=texture(uLeaf,vec3(vUv,uSp)); vec2 q=fwidth(vUv)*256.; float px=max(q.x,q.y); al=t.a*(1.+clamp(log2(max(px,1.)),0.,4.)*.25); float w=max(fwidth(al),.10); al=clamp((al-.45)/w+.5,0.,1.); vec3 av=textureLod(uLeaf,vec3(.5,.5,uSp),6.).rgb; c=lin(mix(av,t.rgb,uSp<.5?.42:.75))*uLm*(vL*.86+.055)*vT; }
  c*=mix(vec3(.40,.47,.62),vec3(1.),vSn); al*=vFa; if(al<.08) discard; if(uN>0.) c=c*mix(vec3(1.),vec3(.030,.043,.075),uN)+c*glow(vP.xy)*.95*exp(-max(vP.z-14.,0.)*.08)*.7; o=vec4(show(haze(c,vP)),al); }`;

export const landV = COMMON + V + /* glsl */ `in vec3 position; out vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
export const landF = COMMON + /* glsl */ `
uniform sampler2D uFar; uniform sampler2D uM1; uniform sampler2D uM2; uniform sampler2DArray uLay; uniform vec3 uMean[37]; in vec3 vP; out vec4 o;
// Two maps say what each spot is made of and how much light it gets; their soft edges are cut sharp here, so a coarse map gives crisp kerbs.
vec3 mt(vec2 u,float l,vec2 x,vec2 y){ return lin(textureGrad(uLay,vec3(u,l),x,y).rgb); }
vec3 two(vec2 p,float l,float s,vec2 x,vec2 y){ return mix(mt(p/s,l,x/s,y/s),mt(p.yx/(s*2.7)+.3,l,x.yx/(s*2.7),y.yx/(s*2.7)),.38); }
void main(){ vec2 p=vP.xy, a=(p+768.)/1536., b=(p+1750.)/3500.; vec2 e=min(a,1.-a), dx=dFdx(p), dy=dFdy(p); float k=smoothstep(0.,.03,min(e.x,e.y)), d=length(vP-uCam), eb=min(min(b.x,b.y),min(1.-b.x,1.-b.y)); vec3 gw=glow(p);
  vec3 f=eb>0.?lin(texture(uFar,b).rgb):vec3(.17,.155,.125); float n1=lin(texture(uLay,vec3(p*.0021,25.)).rgb).g*2.; if(eb<.02){ vec3 q=mix(vec3(.21,.165,.125),vec3(.075,.095,.045),smoothstep(.75,1.25,lin(texture(uLay,vec3(p*.00047,25.)).rgb).g*2.))*mix(.6,1.3,lin(texture(uLay,vec3(p*.013,25.)).rgb).g); f=mix(q,f,smoothstep(0.,.02,eb)); }
  vec3 c=f*mix(1.,n1,.2)*mix(vec3(1.),vec3(.030,.043,.075),uN)+f*gw*.9; float w=k*(1.-smoothstep(900.,1500.,d));
  if(w>0.){ vec4 m=texture(uM1,a), m2=texture(uM2,a); m.a=(m.a-.1608)/.8392; m2.a=(m2.a-.1608)/.8392; float q=lin(texture(uLay,vec3(p*.043,25.)).rgb).g*2., q2=lin(texture(uLay,vec3(p.yx*.31,25.)).rgb).g*2., q3=lin(texture(uLay,vec3(p*.0131,25.)).rgb).g*2., j=(q2-1.)*.05, aa=clamp(length(dx)*.35,.02,.25);
    float road=smoothstep(.5-aa,.5+aa,m.a+j*.35), gr=smoothstep(.38,.62,m.r+(q-1.)*.20+(q3-1.)*.22+j*2.), cb=smoothstep(.42-aa,.42+aa,m.g+j*.6), wk=smoothstep(.45-aa,.45+aa,m2.a+j*.3), sl=smoothstep(.5-aa,.5+aa,m2.r), ba=smoothstep(.42,.58,m2.g+j*2.); float kerb=smoothstep(.34-aa,.34+aa,m.a)*(1.-road)*wk;
    vec3 g=two(p,20.,3.4,dx,dy)*mix(vec3(1.),vec3(1.10,1.02,.90),q3*.5);
    if(gr>0.) g=mix(g,two(p,19.,2.7,dx,dy)*mix(vec3(1.05,1.0,.78),vec3(1.25,1.10,.70),clamp(q3-.6,0.,1.))*mix(1.,q,.45)*1.05,gr);
    if(cb>0.) g=mix(g,two(p,17.,2.3,dx,dy)*vec3(1.75,1.62,1.50)*mix(1.,q,.38)*mix(1.,q3,.3)+.006,cb*(1.-gr*.9));
    if(wk>0.) g=mix(g,mix(two(p,16.,4.1,dx,dy)*vec3(1.42,1.36,1.28),uMean[18]*.62,.25)*mix(1.,q,.25),wk);
    if(ba>0.) g=mix(g,two(p,23.,4.,dx,dy)*1.35*mix(1.,q,.3),ba); if(sl>0.) g=mix(g,two(p,18.,5.,dx,dy)*.92,sl);
    if(kerb>0.) g=mix(g,uMean[18]*.72*mix(1.,q2,.25),kerb*.9);
    if(road>0.) g=mix(g,two(p,16.,4.6,dx,dy)*vec3(.92,.90,.90)*mix(1.,q,.34)*mix(1.,q3,.22),road);
    vec3 L=SUNL*uSun.z*m.b+SKYL*mix(.30,1.,m2.b)*1.05+SUNL*.07*m2.b; if(uN>0.) L+=gw*mix(.6,1.,m2.b); c=mix(c,g*L,w); }
  o=vec4(show(haze(c,vP)),1.); }`;
export const skyV = COMMON + /* glsl */ `in vec3 position; uniform mat4 uInv; out vec3 vD; void main(){ gl_Position=vec4(position.xy,.99999,1.); vec4 p=uInv*vec4(position.xy,1.,1.); vD=p.xyz/p.w-uCam; }`;
export const skyF = COMMON + /* glsl */ `
uniform sampler2D uCloud; in vec3 vD; out vec4 o;
void main(){ vec3 d=normalize(vD); if(d.z<-.05){ o=vec4(show(vec3(.33,.315,.29)*mix(1.,.06,uN)),1.); return; } // looking down there is no sky: a gap in the ground shows paving
  vec3 u=vec3(d.xy,abs(d.z)); vec3 c=skyBase(u); { float az=atan(d.x,d.y), k=exp(-pow((az-2.35)/.42,2.))*.052+exp(-pow((az-1.35)/.55,2.))*.040+exp(-pow((az-.55)/.30,2.))*.020; k*=.80+.20*sin(az*9.+1.)+.10*sin(az*23.+2.)+.05*sin(az*61.); float r=smoothstep(k+.0015,k-.0015,d.z)*step(.004,k)*smoothstep(-.004,.022,d.z); c=mix(c,mix(c,vec3(.30,.38,.52)*mix(1.,.08,uN),.55),r); } float el=asin(clamp(u.z,0.,1.))/1.5707963; vec2 q=vec2(atan(u.y,u.x)/6.2831853+uTime*.00035,pow(max(el,.0005),.7407)); vec4 t=textureLod(uCloud,q,0.); float s=max(dot(u,uSun),0.);
  vec3 cl=mix(vec3(.50,.56,.64),vec3(1.22,1.18,1.10),smoothstep(.45,.95,t.g))+vec3(1.,.75,.5)*pow(s,12.)*.5; if(uN>0.){ cl=mix(cl,mix(vec3(.030,.024,.020),vec3(.012,.014,.022),smoothstep(.0,.5,u.z))*(.6+.8*t.g)+vec3(.10,.12,.16)*pow(s,10.),uN); }
  float cv=t.r*.86*smoothstep(.0,.10,u.z); c=mix(c,cl,cv); c+=mix(vec3(4.2,3.45,2.4),vec3(1.1,1.12,1.05)*(1.-.22*smoothstep(.4,.6,fract(sin(dot(floor(u.xy*900.),vec2(3.1,7.7)))*91.))),uN)*smoothstep(mix(.99955,.99988,uN),mix(.9998,.99992,uN),s)*(1.-cv*uN*.8);
  if(uN>0.&&u.z>.04){ vec3 g3=u*170.; vec3 ce=floor(g3); vec3 fr=fract(g3)-.5; float r=fract(sin(dot(ce,vec3(12.99,78.23,37.72)))*43758.5); float st=step(.993,r)*smoothstep(.32,.05,length(fr)); c+=vec3(.8,.88,1.)*st*(.10+.45*fract(r*911.))*uN*(1.-cv)*smoothstep(.04,.35,u.z); } o=vec4(show(c),1.); }`;
// Lamps seen directly: small soft discs that never shrink below a pixel. Upside down they stretch into the streaks lights make on water.
export const lampV = COMMON + V + /* glsl */ `
in vec3 position; in vec4 iA; in vec4 iB; uniform vec2 uRes; out vec2 vQ; out vec3 vC; out float vK; flat out float vCo;
void main(){ vec3 p=iA.xyz; bool bloom=iB.w>3.5&&iB.w<4.5; vCo=bloom?0.:1.; if(bloom) p+=normalize(uCam-p)*3.;  vec4 c=projectionMatrix*modelViewMatrix*vec4(p,1.); float d=length(p-uCam), k=projectionMatrix[1][1]*uRes.y*.5/max(c.w,.01), r=iA.w*k, R=clamp(r*1.35,3.2,uRes.y*.18); vK=min(1.,.42+r/2.6)*(1.-smoothstep(5000.,9000.,d))*uN; if(iB.w>1.5&&iB.w<2.5) vK*=.75; if(bloom) vK*=.8;
  vec2 s=vec2(R);  vQ=position.xy; vC=iB.rgb/255.; c.xy+=position.xy*s*2./uRes*c.w; c.z-=.0004*c.w; gl_Position=c.w>.5?c:vec4(2.,2.,2.,1.); }`;
export const lampF = COMMON + /* glsl */ `
in vec2 vQ; in vec3 vC; in float vK; flat in float vCo; out vec4 o;
void main(){ float r=dot(vQ,vQ); if(r>1.) discard; float e=1.-r; vec3 c; if(false){ float x=vQ.x+.22*sin(vQ.y*17.+uTime*1.6)+.13*sin(vQ.y*41.-uTime*2.3), w=.72+.28*sin(vQ.y*29.+uTime*1.1); c=vC*vC*e*w*exp(-x*x*7.)*(1.-vQ.y*vQ.y)*1.05; } else c=vC*vC*(e*e*e*.26+exp(-r*16.)*.5)+vec3(exp(-r*70.))*vCo; o=vec4(c*vK,1.); }`;
