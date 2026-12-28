// Shared by every shader: one sun, one sky, one tone curve. No lights, no shadow maps, no post-processing.
import { FIRELIGHT, LIT } from '../firelight';
export const COMMON = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2DArray;
uniform vec3 uCam; uniform float uTime; uniform vec3 uSun; uniform float uN; uniform vec3 uSL; uniform vec3 uKL; uniform sampler2D uGlow;
vec3 lin(vec3 c){return c*(c*(c*.305306011+.682171111)+.012522878);}
vec3 skyBase(vec3 d){
  float h=max(abs(d.z),0.); vec3 c=mix(vec3(.52,.60,.70),vec3(.205,.320,.56),1.-exp(-h*2.6));
  float s=max(dot(d,uSun),0.); c+=vec3(1.,.72,.42)*(pow(s,6.)*.16+pow(s,60.)*.35);
  if(uN>0.){ vec3 n=mix(vec3(.034,.025,.020),vec3(.0035,.0060,.0150),1.-exp(-h*5.5))+vec3(.30,.38,.55)*(pow(s,40.)*.035+pow(s,400.)*.10); c=mix(c,n,uN); } return c;
}
vec3 show(vec3 x){ x*=mix(.86,1.45,uN); x=mix(vec3(dot(x,vec3(.2126,.7152,.0722))),x,mix(1.18,1.14,uN)); x=max(x,0.); x=x*sqrt(sqrt(x+.02))*1.10; x=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); return pow(x,vec3(mix(.432,.4545,uN))); }
${FIRELIGHT}vec3 haze(vec3 c,vec3 p){ ${LIT}vec3 v=p-uCam; float d=length(v); float f=1.-exp(-pow(d*.000165,1.4)); v/=d; v.z=max(v.z,.02); return mix(c,skyBase(v)*vec3(.97,.98,1.),f); }
#define SUNL uSL
#define SKYL uKL
// Light from the mapped road lamps, looked up at any spot in the city.
vec3 glow(vec2 p){ if(uN<=0.) return vec3(0.); vec3 g=textureLod(uGlow,(p-vec2(-3000.,-2400.))/vec2(7100.,4800.),0.).rgb; return 3.6*g*g*uN; }
`;
const V = `uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix;`;
// The upside-down copy sways: each point is nudged by the ripple lying where its reflection meets the water, more the higher it stands.
const FLIP = `uniform float uFlip; vec3 mir(vec3 p){ if(uFlip>0.) return p; float h=max(p.z,0.); vec2 v=p.xy-uCam.xy; float L=max(length(v),1.), z=max(uCam.z,.5), s=z/(z+h), e=z/(L*s); v/=L; float a=atan(v.y,v.x), A=min(L*.0024,1.5)*smoothstep(0.,7.,h)/(1.+z*.012), t=uTime;
  float w1=.6*sin(e*74.+a*21.-t*1.7)+sin(e*163.-a*47.-t*3.1+1.7), w2=.5*sin(a*71.+e*24.+t*1.5)+.8*sin(a*151.-e*70.-t*2.7); return vec3(p.xy+vec2(-v.y,v.x)*A*w1,-h+A*.62*w2); }`;
const MURK = `uniform float uFlip; vec3 murk(vec3 c){ return uFlip<0. ? c*vec3(.82,.84,.80) : c; }`;
export const bridgeV = COMMON + V + FLIP + /* glsl */ `
in vec3 position; in vec4 uvs; in vec2 lit; in vec4 nit; uniform vec3 uMid; uniform float uSc;
centroid out vec2 vUv; centroid out vec2 vLm; out vec4 vC; out vec3 vNi; out vec3 vP; flat out float vEm;
void main(){ vec3 p=position*uSc+uMid; vec4 q=(uvs+65536.*step(uvs,vec4(-.5)))/65535.; vec2 k=lit+65536.*step(lit,vec2(-.5)); vUv=q.xy; vLm=q.zw; vC=vec4(mod(k.x,256.),floor(k.x/256.),mod(k.y,256.),floor(k.y/256.))/255.; vP=p; vNi=nit.rgb; vEm=q.y<.876?(q.y>.822&&q.y<.866&&q.x>.158&&q.x<.186?4.:0.):q.x<.124?2.:q.x<.249?3.:q.x>.5&&q.x<.75?1.:0.; gl_Position=projectionMatrix*modelViewMatrix*vec4(mir(p),1.); }`;
export const bridgeF = COMMON + MURK + /* glsl */ `
uniform sampler2D uMap; uniform sampler2D uLight; uniform sampler2DArray uLay; centroid in vec2 vUv; centroid in vec2 vLm; in vec4 vC; in vec3 vNi; in vec3 vP; flat in float vEm; uniform sampler2D uLightN; out vec4 o;
void main(){ vec2 gx=dFdx(vUv),gy=dFdy(vUv); float gk=min(1.,.0085/max(max(length(gx),length(gy)),1e-7)); vec3 a=lin(textureGrad(uMap,vUv,gx*gk,gy*gk).rgb), l=texture(uLight,vLm).rgb, c=vC.rgb; l=2.*l*l; c=2.*c*c; if(uN>0.){ vec3 m=texture(uLightN,vLm).rgb, k=vNi; m=2.*m*m; k=2.*k*k; l=mix(l,m,uN); c=mix(c,k,uN); } vec3 r=a*mix(c,l,vC.a);
  if(vEm>3.5) r=mix(r,vec3(2.4,1.5,.55),uN);
  else if(vEm>2.5) r=vec3(.040,.082,.018)*3.*lin(texture(uLay,vec3(vec2(vP.x*.9+vP.y*.45,vP.z+vP.y*.8-vP.x*.3)*.5,27.)).rgb)*c*1.5;
  else if(vEm>1.5) r=vec3(.66,.80,.56)*mix(lin(texture(uLay,vec3(vP.xy/2.6,22.)).rgb),lin(texture(uLay,vec3(vP.yx/8.7,22.)).rgb),.35)*c;
  else if(vEm>.5){ float w=.75+.35*sin(vP.z*1.3-uTime*1.7+vP.x*.35); r=a*(1.15+w)*mix(1.,.80,uN); }
  o=vec4(show(haze(murk(r),vP)),1.); }`;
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
  vec3 L=SUNL*max(dot(n,uSun),0.)+SKYL*(.72+.28*n.z); if(uN>0.){ float cab=smoothstep(.815,.835,vCol.r); L+=uN*mix(glow(vP.xy)*.8,vec3(.50,.49,.45)*mix(1.,.24,smoothstep(12.,70.,vP.z))*(.62-.38*n.z),cab); } vec3 c=show(haze(murk(lin(vCol)*L),vP)); o=vec4(c,e*vA*(uFlip<0.?.55:1.)); }`;
// --- windows. The glass sits back in the wall, and at night every lit room is traced: the line of sight goes on through the glass until it
// meets a wall, floor or ceiling, and a picture of a real room says what is there. No geometry, about four texture reads, only on lit glass near you.
const ROOM = /* glsl */ `
uniform sampler2DArray uRoom;
float h21(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.547); }
// Who is at home: x = how bright, y = which room, z = curtains, w = left-right flip. Zero brightness means dark.
vec4 home(vec2 id,float s,float l,float shop){ vec2 q=id+s*vec2(91.7,47.3); float a=h21(q), b=h21(q+7.7), e=h21(q+3.1), g=h21(q+11.3), off=step(15.5,l), P=shop>.5?.62:off>.5?.20:.36*(.45+1.1*s); float on=step(a,P)*smoothstep(b*.6,b*.6+.35,uN); return vec4(on*mix(.45,1.75,b*b),off>.5?2.:shop>.5?6.:floor(e*7.99),g,step(.5,fract(e*37.))); }
vec3 drape(float k){ return k<.34?vec3(.95,.86,.70):k<.52?vec3(.82,.58,.34):k<.80?vec3(.90,.88,.84):k<.90?vec3(.60,.36,.28):vec3(.58,.62,.46); }
vec3 roomAvg(float y){ return lin(textureLod(uRoom,vec3(.5,.56,y),6.).rgb); }
`;
// One 14-triangle house, drawn thousands of times. Sixteen bytes hold its place, size, wall, roof type and its true roof colour.
// Walls 0-18 are pictures; 19 is a compound wall and 20 a steel gate.
export const houseV = COMMON + V + FLIP + /* glsl */ `
in vec3 position; in vec3 normal; in vec4 iP; in vec4 iS; uniform vec3 uTint[8];
out vec2 vUv; out vec3 vL; out vec3 vP; flat out vec3 vN; flat out vec3 vK; out vec3 vZ; flat out vec3 vR; flat out float vS; flat out vec2 vM;
void main(){ vM=vec2(1.); vS=fract(sin(dot(iP.xy,vec2(.01271,.04311)))*4375.5); vec2 c=iP.xy/7., wd=iP.zw*.01; float h=iS.x*.01, an=iS.y/32767.*3.14159265; float z=mod(iS.z+65536.,65536.), rc=mod(iS.w+65536.,65536.);
  float sty=mod(z,32.), hip=mod(floor(z/32.),2.), sheet=mod(floor(z/64.),2.), tint=mod(floor(z/128.),8.), sd=floor(z/1024.); vR=lin(vec3(floor(rc/2048.),mod(floor(rc/32.),64.)*.5,mod(rc,32.))/31.); vR=mix(vec3(dot(vR,vec3(.30,.55,.15))),vR,.60)*.76; vR*=mix(vec3(1.),vec3(.95,.83,.70),smoothstep(.10,.34,(vR.r-vR.b)/max(vR.r,.01))); if(hip<.5) vR*=vec3(.74,.70,.64);
  float rise=hip*wd.y*.25, ov=hip*.45, fence=step(18.5,sty), par=(hip<.5&&h>4.2)?.75:0.; vec3 p, N; float wall=step(position.z,1.5);
  if(wall>.5){ p=vec3(position.xy*wd*.5,position.z*h); N=normal; float L=abs(normal.x)>.5?wd.y:wd.x, t=abs(normal.x)>.5?position.y*normal.x:-position.x*normal.y; float bays=max(1.,floor(L/3.4+.5)), fl=max(1.,floor((h-par)/3.1+.5)); vM=vec2(2.*L/bays,2.*(h-par)/fl); vUv=fence>.5?vec2((t*.5+.5)*(sty>19.5?1.:max(1.,floor(L/2.9+.5)))+(sty>19.5?0.:.56),position.z*.99+.004):vec2((t*.5+.5)*bays*.5+mod(sd,2.)*.5,position.z*fl*.5*h/max(h-par,1.)); }
  else { float rg=step(2.5,position.z); p=mix(vec3(position.xy*(wd*.5+ov),h-ov*.25-par),vec3(position.x*(wd.x-wd.y)*.5,0.,h+rise-par),rg); N=normalize(vec3(normal.xy*rise,wd.y*.5)); vec2 pr=vec2(-normal.y,normal.x); vUv=hip>.5?vec2(dot(p.xy,pr),wd.y*.5-abs(dot(p.xy,normal.xy)))/(sheet>.5?2.6:3.2):(p.xy+sd)/6.; }
  float ca=cos(an), sa=sin(an); mat2 R=mat2(ca,sa,-sa,ca); vec3 w=vec3(R*p.xy+c,p.z+1.5); vec3 n=vec3(R*N.xy,N.z); float nl=dot(n,uSun); vN=n; vZ=vec3(p.z,h-par-p.z,sd*.137);
  if(wall>.5){ vK=vec3(sty,0.,hip); vec3 li=nl>.04?SUNL*(nl*.80+.30)+SKYL*.35:SKYL*.60+SUNL*.23; vL=li*mix(vec3(1.),uTint[int(tint)],fence>.5?.45:.28); }
  else { vK=vec3(hip>.5?(sheet>.5?23.:24.):25.,-1.,hip); vL=(SUNL*max(nl,0.)+SKYL)*.92; }
  if(sty>20.5){ vK=vec3(sty,0.,1.); vUv=p.xz; vL=(SUNL*max(nl,0.)*.95+SKYL*(wall>.5?.62:.92)+(wall>.5?SUNL*.10:vec3(0.))); }
  vP=w; gl_Position=projectionMatrix*modelViewMatrix*vec4(mir(w),1.); }`;
export const houseF = COMMON + MURK + /* glsl */ `
uniform sampler2DArray uLay; uniform vec3 uMean[8]; in vec2 vUv; in vec3 vL; in vec3 vP; flat in vec3 vN; flat in vec3 vK; in vec3 vZ; flat in vec3 vR; flat in float vS; flat in vec2 vM; uniform sampler2DArray uWin; uniform sampler2D uRect; out vec4 o;
${ROOM}
void main(){ vec3 c; float d=length(vP-uCam); vec3 gw=glow(vP.xy);
  if(vK.y<-.5){ vec3 t=lin(texture(uLay,vec3(vUv,vK.x)).rgb)/uMean[int(vK.x)-19]; float g=lin(texture(uLay,vec3(vP.xy*.045,28.)).rgb).g*2.; c=vR*t*(vL+gw*.10)*mix(1.,g,.16); }
  else if(vK.x>20.5){ // kerbs: worn concrete, painted black and white along the main roads
    float a=lin(texture(uLay,vec3((vP.x+vP.y)*.9,(vP.x-vP.y)*.9+vP.z*2.,26.)).rgb).g/uMean[7].g, b=lin(texture(uLay,vec3(vP.xy*.21,28.)).rgb).g*2.; vec3 k=vec3(.33,.305,.265); if(vK.x>21.5){ float s=smoothstep(-.02,.02,abs(fract(vUv.x*.5)-.5)-.25); k=mix(vec3(.045),vec3(.56,.55,.51),mix(s,.5,smoothstep(.3,1.2,fwidth(vUv.x)))); k=mix(k,vec3(.30,.28,.25),.30*smoothstep(.9,1.4,b)); } c=k*mix(1.,a,.6)*mix(1.,b,.45)*(vL+gw)*mix(.62,1.,smoothstep(.0,.10,vZ.x)); }
  else { bool fence=vK.x>18.5; float pr=(vK.z<.5&&!fence&&vZ.y<0.)?1.:0.; float l=fence?(vK.x>19.5?31.:30.):vK.x; if(l==2.&&vUv.y>1.) l=1.;
    vec2 uv=vUv, gx=dFdx(vUv), gy=dFdy(vUv), T=vec2(-vN.y,vN.x); vec3 e=vec3(uCam.xy,uCam.z*uFlip), vv=normalize(vP-e); float vn=max(-dot(vv,vN),.06), near=(1.-smoothstep(90.,170.,d))*(fence||pr>.5||!gl_FrontFacing?0.:1.), inn=0., side=0.; vec2 vt=vec2(dot(vv.xy,T),vv.z); vec4 wr=vec4(0.);
    if(near>0.){ vec2 f=fract(vUv); int row=f.y>.5?0:3; for(int i=0;i<3;i++){ vec4 q=texelFetch(uRect,ivec2(row+i,int(l)),0); if(f.x>q.x&&f.y>q.y&&f.x<q.z&&f.y<q.w){ wr=q; inn=1.; break; } }
      if(inn>.5){ vec2 s=vt/vn*(l>15.5?.10:.17)*near/vM, q=f+s; vec2 lo=wr.xy-q, hi=q-wr.zw; float m=max(max(lo.x,lo.y),max(hi.x,hi.y)); if(m>0.){ inn=0.; side=lo.y==m?1.25:hi.y==m?.34:.66; q=clamp(q,wr.xy-.012,wr.zw+.012); q=mix(q,q+sign(q-(wr.xy+wr.zw)*.5)*.012,vec2(max(lo.x,hi.x)==m,max(lo.y,hi.y)==m)); } uv=vUv-f+q; } }
    vec3 t=lin(textureGrad(uLay,vec3(uv,l),gx,gy).rgb); if(side>0.) t=max(t,vec3(.05))*side; if(pr>.5) t=lin(texture(uLay,vec3((vP.x+vP.y)*.3,vP.z*.3,26.)).rgb)*mix(.72,1.,smoothstep(.02,.10,-vZ.y)); float lum=dot(t,vec3(.333)); c=t*(vL+gw*1.1*exp(-max(vZ.x-3.,0.)*.16));
    if(!gl_FrontFacing) c=vec3(.34,.33,.31)*vL*.7;
    else { float s=lin(texture(uLay,vec3((vP.x+vP.y)*.071+vZ.z,vP.z*.052+vZ.z,28.)).rgb).g*2.; float top=1.-smoothstep(0.,2.2,vZ.y), foot=1.-smoothstep(0.,1.1,vZ.x), wl=smoothstep(.10,.26,lum);
      if(!fence){ c*=mix(1.,s,wl*(.10+.22*top+.20*foot)); c=mix(c,c*vec3(.86,.74,.60),foot*wl*.45); c*=mix(.60,1.,smoothstep(0.,1.6,vZ.x)); } if(vK.z>.5) c*=mix(.45,1.,smoothstep(.05,1.0,vZ.y));
      vec3 v=(vP-uCam)/d; float gs=fence?0.:1.-smoothstep(.015,.06,lum); vec3 r=reflect(v,vN); r.z=abs(r.z); c+=gs*skyBase(r)*(mix(.085,.03,uN)+.6*pow(1.-abs(dot(v,vN)),3.));
      if(uN>0.&&!fence&&pr<.5){
        vec2 q=vUv*2., id=floor(q), fw=fwidth(q); float off=step(15.5,l), shop=(l==2.&&vUv.y<1.)?1.:0., far=smoothstep(.45,1.3,max(fw.x,fw.y)); if(off>.5) id.x=floor(id.x*.5); vec4 H=home(id,vS,l,shop);
        if(H.x>0.||far>0.){ float m=textureGrad(uWin,vec3(uv,l),gx,gy).r; vec3 A=roomAvg(H.y), K=drape(H.z), R=A*mix(vec3(1.),K,.6);
          if(near>0.&&inn>.5){ // trace the room
            vec2 f=fract(uv), wc=(wr.xy+wr.zw)*.5, ws=(wr.zw-wr.xy)*vM; float hw=off>.5?ws.x*.55:max(ws.x*.60,1.05), hh=off>.5?ws.y*.6:max(ws.y*.62,.95), D=off>.5?7.:3.2; vec2 p=vec2((f.x-wc.x)*vM.x/hw,(f.y-wc.y)*vM.y/hh); vec3 dr=vec3(vt.x/hw,vt.y/hh,vn/D); vec2 tt=(sign(dr.xy)-p)/(dr.xy+sign(dr.xy)*1e-4+vec2(1e-6)); float th=min(min(tt.x,tt.y),1./dr.z); vec3 h=vec3(p,0.)+dr*th;
            float px=max(length(dFdx(vP)),length(dFdy(vP))), lod=log2(max(px*256./(2.*hw),1.)); vec2 ru=h.xy/(1.+h.z)*.5+.5; if(H.w>.5) ru.x=1.-ru.x; vec3 I;
            if(off>.5){ vec2 g2=vec2(h.x*hw,h.z*D); float cl=step(.98,h.y), tube=cl*smoothstep(.16,.10,abs(fract(g2.y/2.2)-.5))*smoothstep(.36,.32,abs(fract(g2.x/1.8)-.5)); I=vec3(.62,.72,.74)*(tube*2.4+mix(.16,.34,h.y*.5+.5)*mix(1.,.55,h.z)*mix(1.,.5,step(h.y,-.98))); }
            else { I=lin(textureLod(uRoom,vec3(ru,H.y),lod).rgb); if(H.y==3.) I=mix(vec3(dot(I,vec3(.333))),I,.72)*(1.15+.3*sin(uTime*5.1+vS*40.)*sin(uTime*1.7));
              // curtains hang just inside the glass: closed, half drawn or tied back; the lamp shows through them as a soft bright patch
              float k=fract(H.z*7.13), wx=(f.x+vt.x/vn*.14/vM.x-wr.x)/(wr.z-wr.x), open=H.y==2.?1.:k<.30?0.:k<.78?mix(.16,.62,fract(k*9.7)):.86, s=abs(wx-mix(.5,.32+.36*H.w,step(.55,k))), fold=sin(wx*ws.x*21.+3.*sin(wx*ws.x*3.1+H.z*20.)+H.z*40.);
              float aa=px/ws.x, cu=smoothstep(open*.5-aa,open*.5+aa+.004,s+.012*fold); vec3 G=lin(textureLod(uRoom,vec3(mix(ru,vec2(.5,.6),.25),H.y),4.6).rgb)*.8+A*.35; I=mix(I,G*K*mix(1.,.70+.38*fold,exp(-px*22.))*mix(.75,1.1,f.y>.5?f.y*2.-1.:f.y*2.),cu*(k<.30?.97:.93)); }
            R=mix(R,I,near); }
          c+=mix(m*R*H.x*mix(2.2,1.25,off),m*vec3(.34,.25,.17)*(shop>.5?.62:off>.5?.10:.36*(.45+1.1*vS))*2.2*uN,far); if(side>0.) c+=t*A*H.x*.7; }
        if(l==11.&&vS<.6&&far<1.){ // the up-and-down wall lights that are already fixed to this wall
          vec2 f=fract(vUv); f.y=fract(f.y*2.)*.5; vec2 w=vec2(min(abs(f.x-.06),abs(f.x-.968))*vM.x,(f.y-(vUv.y-floor(vUv.y)>.5?.262:.193))*vM.y); float ay=abs(w.y)+.12, cone=smoothstep(ay*.62+.05,ay*.12,w.x)*exp(-ay*1.25)*smoothstep(.05,.25,abs(w.y)); c+=(t*cone*1.5+smoothstep(.10,.03,length(w*vec2(1.,.5)))*.5)*vec3(1.,.68,.36)*uN*(1.-far); } } } }
  o=vec4(show(haze(murk(c),vP)),1.); }`;
// Water tanks on stands.
export const tankV = COMMON + V + FLIP + /* glsl */ `
in vec3 position; in vec3 normal; in float part; in vec4 iP; out vec3 vL; out vec3 vP; out vec3 vQ;
void main(){ vec2 c=iP.xy/7.; float h=iP.z*.01, a=iP.w/32767.*6.28; vec3 p=position; p.z=part<.5?p.z*h:p.z+h; mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a)); vec3 n=vec3(R*normal.xy,normal.z); vP=vec3(R*p.xy+c,p.z+1.5); vQ=vP;
  vec3 k=part<.5?vec3(.16,.15,.14):vec3(.022,.023,.026); vL=k*(SUNL*max(dot(n,uSun),0.)+SKYL*(.75+.35*n.z))+(part<.5?vec3(0.):vec3(.05,.045,.036)*pow(max(dot(normalize(n+vec3(0.,0.,.25)),normalize(uSun+normalize(uCam-vP))),0.),24.)); gl_Position=projectionMatrix*modelViewMatrix*vec4(mir(vP),1.); }`;
// Plants. Each one is a photograph-like picture of a fully modelled tree, taken from 12 directions and 2 heights in this same sunlight.
// The shader picks the pictures that match where you stand and blends them. Six triangles a tree, thousands of leaves on screen.
export const treeV = COMMON + V + FLIP + /* glsl */ `
in vec3 position; in vec4 iP; uniform float uSize[6]; uniform float uNearK; out float vF2; out vec2 vQ; flat out vec4 vF; out vec3 vP; flat out vec3 vT; flat out float vE;
void main(){ vec2 c=iP.xy/7.; float h=iP.z*.01, sp=floor(iP.w/4096.), s=mod(iP.w,4096.)/4096.; vec3 C=vec3(c,1.5+h*.5), v=uCam-C; float d=length(v); v/=d; vF2=uFlip<0.||uNearK<=0.?1.:smoothstep(.70,.86,d/(h*uNearK)); float a=atan(v.y,v.x)/6.2831853*12.; a=mod(a+12.,12.); float f=floor(a), el=clamp(asin(clamp(v.z,-1.,1.))*57.2958,0.,58.);
  vF=vec4(f,mod(f+1.,12.),sp*2.,smoothstep(.28,.72,a-f)); vE=smoothstep(25.,31.,el+(s-.5)*6.);
#ifndef LEAFY
  vE=step(.5,vE); vF.w=step(.5,a-f);
#endif
  float e=el/57.2958, R=h*uSize[int(sp)]*.5; vec2 r=normalize(vec2(-v.y,v.x)+1e-6); vec3 up=vec3(-normalize(v.xy+1e-6)*sin(e),cos(e)); vec2 q=position.xy; vQ=q;
  float sw=max(q.y,0.); vec3 p=C+vec3(r,0.)*(q.x*R+sw*sw*h*.012*sin(uTime*1.25+c.x*.11+c.y*.07+s*6.))+up*q.y*R; vP=p; vT=mix(vec3(.80,.86,.82),vec3(1.22,1.13,.95),fract(s*7.31))*mix(.86,1.12,s); gl_Position=vF2<=0.?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*vec4(mir(p),1.); }`;
export const treeF = COMMON + MURK + /* glsl */ `
uniform sampler2D uPl; in float vF2; in vec2 vQ; flat in vec4 vF; in vec3 vP; flat in vec3 vT; flat in float vE; out vec4 o;
void main(){ vec2 u=vQ*.494+.5, gx=dFdx(u)/12., gy=dFdy(u)/12.; 
#ifdef LEAFY
  vec4 t=mix(textureGrad(uPl,(vec2(vF.x,vF.z+step(1.,vE))+u)/12.,gx,gy),textureGrad(uPl,(vec2(vF.y,vF.z+step(1.,vE))+u)/12.,gx,gy),vF.w);
  if(vE>0.&&vE<1.) t=mix(t,mix(textureGrad(uPl,(vec2(vF.x,vF.z+1.)+u)/12.,gx,gy),textureGrad(uPl,(vec2(vF.y,vF.z+1.)+u)/12.,gx,gy),vF.w),vE);
#else
  vec4 t=textureGrad(uPl,(vec2(mix(vF.x,vF.y,vF.w),vF.z+vE)+u)/12.,gx,gy);
#endif
  float px=max(length(gx),length(gy))*3072., al=t.a*(1.+clamp(log2(max(px,1.)),0.,4.)*.22); float w=max(fwidth(al),.12); al=clamp((al-.42)/w+.5,0.,1.)*vF2; if(al<.08) discard; vec3 tc=lin(t.rgb); tc*=mix(1.,smoothstep(.0,.075,tc.g)*1.10,.55*(1.-uN)); tc*=vT*(t.r>t.g*1.03&&vQ.y<.1?vec3(.62):vec3(1.20,1.06,1.10)); if(uN>0.) tc=tc*mix(vec3(1.),vec3(.030,.043,.075),uN)+tc*glow(vP.xy)*.95*exp(-max(vP.z-9.,0.)*.2); o=vec4(show(haze(murk(tc),vP)),al); }`;
export const boatV = COMMON + V + FLIP + /* glsl */ `
in vec3 position; in vec3 normal; in float part; in vec4 iP; out vec3 vL; out vec3 vP; out float vG; out vec3 vN;
void main(){ float a=iP.z+.03*sin(uTime*.5+iP.x), l=iP.w; vec2 t=vec2(cos(a),sin(a)), b=vec2(-t.y,t.x); vec3 q=position*vec3(l,l,l*.9); q.z+=.10*sin(uTime*1.3+iP.x*.7)+q.x*.012*sin(uTime+iP.y); vP=vec3(iP.xy+t*q.x+b*q.y,q.z); vec3 n=vec3(t*normal.x+b*normal.y,normal.z); vN=n; vG=part>.5?.4:.05; vL=(part>.5?vec3(.02,.03,.04):vec3(.80,.81,.80))*(SUNL*max(dot(n,uSun),0.)+SKYL*(.8+.3*n.z)); gl_Position=projectionMatrix*modelViewMatrix*vec4(mir(vP),1.); }`;
export const glossF = COMMON + MURK + /* glsl */ `
in vec3 vL; in vec3 vP; in float vG; in vec3 vN; out vec4 o;
void main(){ vec3 v=normalize(vP-uCam), n=normalize(vN), r=reflect(v,n); r.z=abs(r.z); vec3 c=vL+skyBase(r)*vG*(.3+.7*pow(1.-abs(dot(v,n)),3.))+vec3(1.,.8,.55)*vG*2.*pow(max(dot(r,uSun),0.),90.); o=vec4(show(haze(murk(c),vP)),1.); }`;
export const plainF = COMMON + MURK + /* glsl */ `in vec3 vL; in vec3 vP; in vec3 vQ; out vec4 o; void main(){ o=vec4(show(haze(murk(vL),vP)),1.); }`;
export const landV = COMMON + V + /* glsl */ `in vec3 position; out vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
export const landF = COMMON + /* glsl */ `
uniform sampler2D uNear; uniform sampler2D uFar; uniform sampler2D uMat; uniform sampler2D uMatB; uniform float uPair; uniform sampler2DArray uLay; uniform vec3 uMean[8]; in vec3 vP; out vec4 o;
// The map says what each spot is made of; its soft edges are cut sharp here, so a 1 m map gives crisp kerbs at any distance.
vec3 mt(vec2 u,float l,vec2 x,vec2 y){ return lin(textureGrad(uLay,vec3(u,l),x,y).rgb); }
void main(){ vec2 p=vP.xy, a=(p-vec2(-1000.,-1450.))/2700., b=(p-vec2(-3000.,-2400.))/vec2(7100.,4800.); vec2 e=min(a,1.-a), dx=dFdx(p), dy=dFdy(p); float k=smoothstep(0.,.03,min(e.x,e.y)), d=length(vP-uCam);
  vec3 n=texture(uNear,a).rgb, f=texture(uFar,b).rgb, c=lin(mix(f,n,k)), gw=glow(p); c=c*mix(vec3(1.),vec3(.030,.043,.075),uN)+c*gw*.9; vec4 m=texture(uMat,a); if(uPair>0.) m=vec4(m.rg,texture(uMatB,a).rg); m=vec4((m.a-.1608)/.8392,m.g,m.b,m.r); float w=k*(1.-smoothstep(500.,1300.,d));
  if(w>0.){ float q=lin(texture(uLay,vec3(p*.043,29.)).rgb).g*2., q2=lin(texture(uLay,vec3(p.yx*.31,29.)).rgb).g*2., j=(q2-1.)*.05, aa=clamp(length(dx)*.35,.02,.25);
    float road=smoothstep(.5-aa,.5+aa,m.r+j*.35), kerb=smoothstep(.36-aa,.36+aa,m.r)*(1.-road), gr=smoothstep(.46,.72,m.b+(q-1.)*.34+j*2.), pv=smoothstep(.40,.50,m.g+j);
    vec3 S=mix(mt(p/3.3,21.,dx/3.3,dy/3.3),mt(p.yx/7.9+.4,21.,dx.yx/7.9,dy.yx/7.9),.45)*vec3(.98,1.02,1.16); vec3 g=S*vec3(.92,.95,.98);
    if(pv>0.) g=mix(g,mt(p/2.9,20.,dx/2.9,dy/2.9)*vec3(.98,.97,.95)*mix(1.,q,.30),pv);
    if(gr>0.) g=mix(g,mix(mt(p/2.4,22.,dx/2.4,dy/2.4),mt(p.yx/6.7+.3,22.,dx.yx/6.7,dy.yx/6.7),.4)*vec3(.92,.82,.62)*mix(1.,q,.45),gr);
    if(kerb>0.) g=mix(g,vec3(.40,.37,.33)*mix(1.,q2,.25)*mix(1.,.72,smoothstep(.40,.50,m.r)),kerb);
    if(road>0.){ float edge=1.-smoothstep(.52,.85,m.r), big=smoothstep(.45,.65,m.g); vec3 T=mix(mt(p/3.4,19.,dx/3.4,dy/3.4),mt(p.yx/9.1+.2,19.,dx.yx/9.1,dy.yx/9.1),.45); T=mix(T*vec3(.88,.90,.94)*mix(1.,q,.28),mix(vec3(.150,.141,.132),T,.28)*mix(1.,q,.35),big); g=mix(g,mix(T,S*.9,edge*clamp(q*1.3-.75,0.,.75)*(1.-.5*big)),road); }
    float sun=clamp((m.a-.35)/.65,0.,1.), ao=min(m.a/.35,1.); g*=SUNL*.559*sun+SKYL*mix(vec3(1.10,1.03,.96),vec3(1.),uN)*mix(.45,1.,ao)+gw*mix(.6,1.,ao); vec3 ph=c/max(dot(c,vec3(.333)),.02); c=mix(c,g*mix(vec3(1.),ph,.10),w); }
  if(vP.z<1.45) c=vec3(.16,.145,.115)*mix(.35,1.,smoothstep(-.3,1.4,vP.z))*mix(vec3(1.),vec3(.03,.043,.075),uN); o=vec4(show(haze(c,vP)),1.); }`;
export const skyV = COMMON + /* glsl */ `in vec3 position; uniform mat4 uInv; out vec3 vD; void main(){ gl_Position=vec4(position.xy,.99999,1.); vec4 p=uInv*vec4(position.xy,1.,1.); vD=p.xyz/p.w-uCam; }`;
export const skyF = COMMON + /* glsl */ `
uniform sampler2D uCloud; in vec3 vD; out vec4 o;
void main(){ vec3 d=normalize(vD); vec3 u=vec3(d.xy,abs(d.z)); vec3 c=skyBase(u); float el=asin(clamp(u.z,0.,1.))/1.5707963; vec2 q=vec2(atan(u.y,u.x)/6.2831853+uTime*.00035,pow(max(el,.0005),.7407)); vec4 t=textureLod(uCloud,q,0.); float s=max(dot(u,uSun),0.);
  vec3 cl=mix(vec3(.50,.56,.64),vec3(1.22,1.18,1.10),smoothstep(.45,.95,t.g))+vec3(1.,.75,.5)*pow(s,12.)*.5; if(uN>0.){ cl=mix(cl,mix(vec3(.030,.024,.020),vec3(.012,.014,.022),smoothstep(.0,.5,u.z))*(.6+.8*t.g)+vec3(.10,.12,.16)*pow(s,10.),uN); }
  float cv=t.r*.86*smoothstep(.0,.10,u.z); c=mix(c,cl,cv); c+=mix(vec3(4.2,3.45,2.4),vec3(1.1,1.12,1.05)*(1.-.22*smoothstep(.4,.6,fract(sin(dot(floor(u.xy*900.),vec2(3.1,7.7)))*91.))),uN)*smoothstep(mix(.99955,.99988,uN),mix(.9998,.99992,uN),s)*(1.-cv*uN*.8);
  if(uN>0.&&u.z>.04){ vec3 g3=u*170.; vec3 ce=floor(g3); vec3 fr=fract(g3)-.5; float r=fract(sin(dot(ce,vec3(12.99,78.23,37.72)))*43758.5); float st=step(.9965,r)*smoothstep(.32,.05,length(fr)); c+=vec3(.8,.88,1.)*st*(.10+.45*fract(r*911.))*uN*(1.-cv)*smoothstep(.04,.35,u.z); } o=vec4(show(c),1.); }`;
// Water: the upside-down bridge and sky are already on screen underneath, so this only decides how much of them shows through.
export const waterF = COMMON + /* glsl */ `
uniform sampler2D uRip; uniform sampler2D uWs; uniform vec4 uWsR; in vec3 vP; out vec4 o;
void main(){ vec3 v=uCam-vP; float d=length(v); v/=d; vec2 p=vP.xy; vec2 a=texture(uRip,p*.021+vec2(uTime*.021,uTime*.013)).rg-.5, b=texture(uRip,p.yx*.0063+vec2(-uTime*.008,uTime*.011)).rg-.5, c=texture(uRip,p*.085-vec2(uTime*.052,-uTime*.041)).rg-.5;
  float am=1./(1.+d*.0018); vec2 g=(a*.12+b.yx*.045+c*.26*exp(-d*.006))*am; vec3 n=normalize(vec3(-g,1.)); float nv=max(dot(n,v),0.), n0=max(v.z,.0); float F=.02+.98*pow(1.-nv,5.); F=min(F,.86);
  vec3 r=reflect(-v,n), r0=vec3(-v.xy,v.z); r.z=abs(r.z); vec2 q=(p-uWsR.xy)/(uWsR.zw-uWsR.xy); float sh=(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)?texture(uWs,q+g*.012).r:0.;
  float sil=texture(uRip,p*.0011).b; vec3 deep=mix(vec3(.026,.140,.200),vec3(.044,.185,.235),sil)*(1.+clamp(dot(g,uSun.xy)*5.,-.35,.55)); if(uN>0.) deep=mix(deep,mix(vec3(.112,.108,.078),vec3(.128,.122,.088),sil)*vec3(.035,.050,.085),uN); deep*=1.-.46*sh; deep=mix(deep,skyBase(vec3(0.,0.,1.))*.10*mix(vec3(1.),vec3(.035,.050,.085),uN),.25);
  vec3 wh=haze(deep,vP); float hz=1.-exp(-pow(d*.000165,1.4)); float al=mix(1.-F,1.,hz*.65);
  vec3 s=show(wh)*al+(show(skyBase(r))-show(skyBase(r0)))*F*1.5; float sp=dot(r,uSun); sp=max(sp,0.); sp=(pow(sp,420.)*1.5+pow(sp,46.)*.16)*(1.-sh);
  float cut=smoothstep(.0,.055,dot(g,normalize(v.xy)))*.80*(1.-hz); s=mix(s,mix(show(wh),show(skyBase(r)),F),cut); al=mix(al,1.,cut); // waves leaning towards you show sky instead of bridge, which breaks the reflection into flecks
  s+=mix(vec3(1.,.82,.58),vec3(.20,.24,.30),uN)*min(sp*1.6,1.)*(1.-hz); o=vec4(max(s,0.),al); }`;
// Lamps seen directly: small soft discs that never shrink below a pixel. Upside down they stretch into the streaks lights make on water.
export const lampV = COMMON + V + /* glsl */ `
in vec3 position; in vec4 iA; in vec4 iB; uniform vec2 uRes; uniform float uFlip; out vec2 vQ; out vec3 vC; out float vK; flat out float vCo;
void main(){ vec3 p=iA.xyz; bool bloom=iB.w>3.5&&iB.w<4.5; vCo=bloom?0.:1.; if(bloom) p+=normalize(uCam-p)*3.; if(uFlip<0.) p.z=-p.z; vec4 c=projectionMatrix*modelViewMatrix*vec4(p,1.); float d=length(p-uCam), k=projectionMatrix[1][1]*uRes.y*.5/max(c.w,.01), r=iA.w*k, R=clamp(r*1.35,3.2,uRes.y*.18); vK=min(1.,.42+r/2.6)*(1.-smoothstep(5000.,9000.,d))*uN; if(iB.w>1.5&&iB.w<2.5) vK*=.75; if(bloom&&uFlip>0.) vK*=.8;
  vec2 s=vec2(R); if(uFlip<0.){ s=vec2(max(R*1.1,4.2),clamp(17.*k*(.35+.65*clamp(uCam.z/60.,0.,1.)),R*3.,uRes.y*.15)); vK*=1.05; } vQ=position.xy; vC=iB.rgb/255.; c.xy+=position.xy*s*2./uRes*c.w; if(uFlip>0.) c.z-=.0004*c.w; gl_Position=c.w>.5?c:vec4(2.,2.,2.,1.); }`;
export const lampF = COMMON + /* glsl */ `
in vec2 vQ; in vec3 vC; in float vK; flat in float vCo; uniform float uFlip; out vec4 o;
void main(){ float r=dot(vQ,vQ); if(r>1.) discard; float e=1.-r; vec3 c; if(uFlip<0.){ float x=vQ.x+.22*sin(vQ.y*17.+uTime*1.6)+.13*sin(vQ.y*41.-uTime*2.3), w=.72+.28*sin(vQ.y*29.+uTime*1.1); c=vC*vC*e*w*exp(-x*x*7.)*(1.-vQ.y*vQ.y)*1.05; } else c=vC*vC*(e*e*e*.26+exp(-r*16.)*.5)+vec3(exp(-r*70.))*vCo; o=vec4(c*vK,1.); }`;
// Coloured light on concrete, added over the baked bridge. The grain of the concrete shows through it, as it does in photographs.
export const stripV = COMMON + V + FLIP + /* glsl */ `in vec3 position; in vec3 color; out vec3 vC; out vec3 vP; void main(){ vC=color; vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(mir(position),1.); gl_Position.z-=.000006*gl_Position.w; }`;
export const stripF = COMMON + /* glsl */ `in vec3 vC; in vec3 vP; uniform float uFlip; uniform sampler2DArray uLay; out vec4 o;
void main(){ vec2 q=vec2(vP.x+vP.y,vP.z); float a=lin(texture(uLay,vec3(q*.13,28.)).rgb).g*2., b=lin(texture(uLay,vec3(q*.41,29.)).rgb).g*2., j=1.-.30*smoothstep(.045,.015,abs(fract(vP.z/3.6-.6)-.5)*3.6); vec3 c=vC*mix(1.,a,.55)*mix(1.,b,.35)*j*uN; o=vec4((show(haze(c,vP))-show(haze(vec3(0.),vP)))*(uFlip<0.?.55:1.),1.); }`;

// Balconies, hoods, awnings, cornices and air conditioners on the houses close to you: boxes pulled out of the wall picture itself, so they match it exactly.
export const partV = COMMON + V + /* glsl */ `
in vec3 position; in vec3 normal; in vec4 iA; in vec4 iB; in vec4 iC; in vec4 iD; uniform vec3 uTint[8]; uniform float uReach;
out vec2 vUv; out vec3 vL; out vec3 vP; out vec3 vQ; flat out vec3 vN; flat out vec4 vI; flat out vec4 vB;
void main(){ float an=iA.z/32767.*3.14159265, code=iC.w, kind=mod(code,8.), sty=mod(floor(code/8.),32.), tint=floor(code/256.); vec2 c=iA.xy/7., n=vec2(cos(an),sin(an)), T=vec2(-n.y,n.x); vec3 sz=iC.xyz*.01;
  vec2 mid=c+n*iB.x*.01+T*iB.y*.01; float g=1.-smoothstep(uReach*.72,uReach*.98,length(vec3(mid,iB.z*.01)-uCam)); vec3 p=position; float out_=p.z*sz.z*g; if(kind==3.) out_*=mix(1.,.06,step(.5,p.y));
  vec3 w=vec3(mid+T*p.x*sz.x*.5+n*(out_+.012),iB.z*.01+1.5+p.y*sz.y*.5); vec3 N=vec3(T*normal.x+n*normal.z,normal.y); if(kind==3.&&normal.z>.5) N=normalize(vec3(n*sz.y,sz.z)); vN=N; vQ=vec3(p.xy,p.z); vB=vec4(sz,kind); vUv=mix(iD.xy,iD.zw,p.xy*.5+.5)/1024.;
  float nl=dot(N,uSun); vL=(nl>.04?SUNL*(nl*.80+.30)+SKYL*.35:SKYL*mix(.45,.85,step(-.5,N.z))+SUNL*.14)*mix(vec3(1.),uTint[int(tint)],.28); if(g<=0.) w.z=-1e5; vP=w;
  float s=fract(sin(dot(iA.xy,vec2(.01271,.04311)))*4375.5); vI=vec4(floor(mix(iD.xy,iD.zw,vec2(.5,.62))/512.),s,sty); gl_Position=projectionMatrix*modelViewMatrix*vec4(w,1.); }`;
export const partF = COMMON + /* glsl */ `
uniform sampler2DArray uLay; in vec2 vUv; in vec3 vL; in vec3 vP; in vec3 vQ; flat in vec3 vN; flat in vec4 vI; flat in vec4 vB; out vec4 o;
${ROOM}
void main(){ float k=vB.w, l=vI.w; vec3 gw=glow(vP.xy), t; vec2 m=vQ.xy*.5+.5, q=m*vB.xy; float al=1.; bool face=vQ.z>.995, flat_=abs(vN.z)>.9;
  t=lin(texture(uLay,vec3(vUv,l)).rgb);
  if(k==1.||k==2.){ float run=face?q.x:vQ.z*vB.z, len=face?vB.x:vB.z, y=q.y; if(flat_){ float e=min(min(q.x,vB.x-q.x),(1.-vQ.z)*vB.z); if(vN.z<0.||e>.045) discard; }
    else if(k==1.){ float w=fwidth(run)*.5, b=abs(fract(run/.12)-.5)*.12, top=smoothstep(vB.y-.055,vB.y-.045,y)+1.-smoothstep(.05,.06,y)+smoothstep(len-.03,len-.02,run)+1.-smoothstep(.02,.03,run); float a=max(clamp(top,0.,1.),smoothstep(.014+w,.014-w,b)); al=mix(a,max(.30,clamp(top,0.,1.)*.6),smoothstep(.04,.12,w)); }
    else { float rim=smoothstep(vB.y-.05,vB.y-.04,y)+smoothstep(.035,.025,abs(fract(run/1.3+.02)-.02)*1.3); al=mix(.34,1.,min(rim,1.)); t=mix(vec3(.16,.20,.21),vec3(.42),min(rim,1.)); }
    if(k==1.) t=l==1.?vec3(.16,.165,.17):vec3(.028); }
  else if(k==4.&&face){ vec2 e=min(q,vB.xy-q); if(min(e.x,e.y)>.13) discard; }
  if(l>25.5) t*=vec3(.40,.37,.34); vec3 c=t*(vL+gw); if(k==0.&&l==5.&&vN.z>.9) c*=.6;
  if(uN>0.&&vB.x<4.8){ vec4 H=home(vI.xy,vI.z,l,l==2.?1.:0.); if(H.x>0.){ float in_=1.-vQ.z*.6; c+=t*roomAvg(H.y)*H.x*(vN.z>.9?1.1*in_:k==1.||k==2.?.25:0.); } }
  if(al<.06) discard; o=vec4(show(haze(c,vP)),al); }`;

// The few plants beside you, in real 3D: bark tubes and leaf clusters that turn to face you, carrying the light traced at their own spot in the crown.
// They fade in over the picture first, and only then does the picture fade out, so nothing pops and nothing goes see-through.
export const nearV = COMMON + V + /* glsl */ `
in vec4 aP; in vec4 aL; in vec4 iP; uniform float uNearK; uniform float uW; uniform float uCrown; out vec2 vUv; out vec3 vL; out vec3 vP; out float vFa; flat out float vBark; flat out vec3 vT;
void main(){ vec2 c=iP.xy/7.; float h=iP.z*.01, s=mod(iP.w,4096.)/4096., k=aL.w, w=aP.w/32000.; vec3 B=vec3(c,1.5), p=B+aP.xyz/20000.*h; float d=length(uCam-vec3(c,1.5+h*.5)); vFa=uNearK>0.?1.-smoothstep(.86,1.,d/(h*uNearK)):0.;
  vL=aL.rgb/255.; vL=2.*vL*vL; vBark=0.; if(k>63.){ vBark=1.; vL/=3.; vUv=vec2(0.); } else if(k>15.){ float q=k-16.; vUv=vec2(floor(q*.5)/7.*.93+.01,mod(q,2.)*.97+.015); }
  else { p=B+aP.xyz/20000.*h*mix(vec3(.84,.84,.93),vec3(1.),vFa); vec2 q=vec2(k==1.||k==2.?1.:-1.,k>1.5?1.:-1.); vUv=vec2(w>.5?-q.x:q.x,q.y)*.496+.5; float ro=(fract(w*37.)-.5)*1.0, z=uW*h*.5*uCrown*mix(.84,1.18,fract(w*91.))*mix(.55,1.,vFa); vec3 v=normalize(uCam-p), r=normalize(vec3(-v.y,v.x,0.)+1e-5), u=cross(v,r); vec2 e=vec2(q.x*cos(ro)-q.y*sin(ro),q.x*sin(ro)+q.y*cos(ro))*z; p+=r*e.x+u*e.y; p+=vec3(.6,.4,.25)*sin(uTime*1.9+w*40.+c.x)*.012*q.y; }
  float up=max(p.z-B.z-h*.35,0.); p.xy+=normalize(vec2(-uCam.y+c.y,uCam.x-c.x)+1e-5)*up*up/h*.022*sin(uTime*1.25+c.x*.11+c.y*.07+s*6.); vP=p; vT=mix(vec3(.80,.86,.82),vec3(1.22,1.13,.95),fract(s*7.31))*mix(.86,1.12,s); gl_Position=vFa<=0.?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
export const nearF = COMMON + /* glsl */ `
uniform sampler2DArray uLeaf; uniform sampler2DArray uLay; uniform float uSp; uniform vec3 uLm; in vec2 vUv; in vec3 vL; in vec3 vP; in float vFa; flat in float vBark; flat in vec3 vT; out vec4 o;
void main(){ vec3 c; float al=1.; if(vBark>.5){ float a=lin(texture(uLay,vec3((vP.x+vP.y)*.55,vP.z*.16,28.)).rgb).g*2., b=lin(texture(uLay,vec3((vP.x-vP.y)*.9,vP.z*.5,29.)).rgb).g*2.; c=vL*mix(1.,a,.75)*mix(1.,b,.5)*1.75; }
  else { vec4 t=texture(uLeaf,vec3(vUv,uSp)); vec2 q=fwidth(vUv)*256.; float px=max(q.x,q.y); al=t.a*(1.+clamp(log2(max(px,1.)),0.,4.)*.25); float w=max(fwidth(al),.10); al=clamp((al-.45)/w+.5,0.,1.); vec3 q3=vL*sqrt(vL+.02)*1.32+.018; c=lin(t.rgb); float hi=max(c.g-.09,0.); c=(c*uLm*vT*vec3(.86,.88,.92)+hi*hi*vec3(.50,.62,.50))*q3; }
  al*=vFa; if(al<.08) discard; if(uN>0.) c=c*mix(vec3(1.),vec3(.030,.043,.075),uN)+c*glow(vP.xy)*.95*exp(-max(vP.z-9.,0.)*.2); o=vec4(show(haze(c,vP)),al); }`;
