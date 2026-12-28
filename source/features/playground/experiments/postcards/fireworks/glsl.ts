/** How many shells can be in the air at the same time. */
export const SHELLS = 28;
/** How many clouds of smoke hang about, and how many bursts light them. */
export const PUFFS = 14;
export const GLINTS = 4;

const SHARED = /* glsl */ `
uniform vec4 uFrom[${SHELLS}]; // where it goes up, seconds of climbing
uniform vec4 uAt[${SHELLS}];   // where it opens, seconds since it did
uniform vec4 uHow[${SHELLS}];  // size, life, kind, a number of its own
uniform vec3 uInk[${SHELLS}];
uniform vec3 uInk2[${SHELLS}];
uniform float uFull[${SHELLS}]; uniform vec2 uWind;
uniform float uPixels; uniform float uPixelsHigh; uniform float uTime; uniform float uFade; uniform float uGain; uniform float uSparks;
// Some go up brightly and some hardly glow, but none are out of sight.
float glowUp(int s){ return mix(.42,1.,fract(sin(uHow[s].w*3937.)*43758.5453)); }
// Thrown up fast and slowing down, but still on its way when it opens.
vec3 rise(int s,float t){ float q=clamp(1.+t/uFrom[s].w,0.,1.); return mix(uFrom[s].xyz,uAt[s].xyz,q*(1.65-.65*q)); }
`;

/**
 * Where every spark is, from the time alone. `lag` goes back along its trail,
 * from the spark itself (0) to the end of the trail (1).
 */
const SPARK = /* glsl */ `${SHARED}
in vec4 aWay;   // which way it flies, and its luck
in vec2 aSpark; // its shell, and its share of the shell's sparks

struct Spark { vec3 p; vec3 ink; float shine; float wide; float heat; };

float hash(float n){ return fract(sin(n*127.1)*43758.5453); }
vec3 ball(float n){ float z=hash(n)*2.-1., a=hash(n+.37)*6.2831853, r=sqrt(1.-z*z); return vec3(cos(a)*r,z,sin(a)*r); }
// Thrown out fast, held back by the air, and pulled down once it has slowed.
vec3 fly(vec3 way,float size,float hold,float pull,float t){ float s=1.-exp(-hold*t); return way*size*s-vec3(0.,pull*(t-s/hold)/hold,0.); }

Spark climbing(int s,float age,float lag){ // the shell itself, and embers dropping off behind it
  float climb=uFrom[s].w, size=uHow[s].x, ember=aWay.w*2.5, id=aSpark.y*991.; Spark k; k.shine=0.; if(ember>1.) return k; bool head=ember<.03;
  float back=head?lag*.05:ember*ember*.8+lag*.03, t=age-back; if(t<=-climb) return k; k.p=rise(s,t); if(!head) k.p+=ball(id)*size*.10*ember-vec3(0.,size*.06*ember,0.);
  k.ink=vec3(1.,.70,.36); k.heat=1.-ember; k.wide=size*(head?.020:.009)+(head?.7:.2); k.shine=glowUp(s)*(head?1.1:.5*(1.-ember)*(1.-ember)); return k; }

// Pours for as long as it lasts, each spark over and over.
Spark pouring(int s,float age,float lag,bool isFall){
  float size=uHow[s].x, per=isFall?2.6:1.9, turned=age-aWay.w*per, born=age-mod(turned,per), n=aSpark.y*991.+float(s)*57.+floor(turned/per)*3.7; Spark k; k.shine=0.;
  if(born<0.||born>uHow[s].y) return k; float x=(age-born)/per, t=max(0.,age-born-lag*(isFall?1.15:.24)); vec3 j=ball(n);
  if(isFall){ k.p=mix(uAt[s].xyz,uFrom[s].xyz,hash(n+.9))+vec3(j.x*1.6*t,-size*(.55*t/per+.45*t*t/per/per)*(.75+.25*hash(n+.2)),j.z*1.6*t); k.wide=1.9; }
  else { vec3 v=uFrom[s].xyz; float l=length(v); k.p=uAt[s].xyz+fly(v*(.66+.34*hash(n+.5))+j*l*.12,1./1.1,1.1,9.8,t); k.wide=l*.012; }
  k.shine=(1.-x*x)*(.7+.5*hash(floor(uTime*20.)+n))*(isFall?1.5:1.); k.ink=mix(uInk[s],uInk2[s],hash(n+.7)*.6); k.heat=(1.-x)*.7; return k; }

Spark burst(int s,int kind,float age,float lag){
  float size=uHow[s].x, own=uHow[s].w, share=aSpark.y, luck=aWay.w, id=share*991.+own*57., x=age/uHow[s].y, hold=2.5, pull=size*.16, tail=.26; Spark k; k.shine=0.;
  if(hash(id+.61)>uFull[s]) return k; k.ink=uInk[s]; k.wide=size*.014+.45;
  // No shell opens perfectly round, or throws every star as far.
  vec3 way=aWay.xyz*(.80+.20*luck)*(1.+.13*ball(own*17.)*sign(aWay.xyz)); bool heart=hash(own*5.3)>.45&&share<.22;
  if(kind<=1&&heart){ way*=.46; k.ink=uInk2[s]; } // some have a second flower in the middle
  if(kind==1){ hold=2.; tail=.70; }
  else if(kind==2){ hold=1.45; tail=1.25; pull=size*.26; way=aWay.xyz*(.55+.45*luck); }
  else if(kind==3){ float a=share*8.3775804; vec3 u=normalize(ball(own*9.1)+vec3(.001,.6,0.)), e=normalize(cross(u,vec3(.3,.1,.9))), f=cross(u,e); bool rim=share<.75; way=rim?(e*cos(a)+f*sin(a))*(.95+.05*luck):aWay.xyz*.42; if(!rim) k.ink=uInk2[s]; tail=.20; }
  else if(kind==4){ if(hash(id+.2)>52./uSparks) return k; float n=9.+floor(own*5.), arm=floor(share*n), y=1.-(arm+.5)/n*1.45, a=arm*2.39996+own*40.; way=(vec3(cos(a),0.,sin(a))*sqrt(max(0.,1.-y*y))+vec3(0.,y,0.)+ball(arm+own)*.16)*(.78+.22*hash(arm+own))+aWay.xyz*.05; hold=1.7; pull=size*.24; tail=1.05; }
  else if(kind==5){ tail=.20; }
  else if(kind==8){ vec3 v=normalize(uFrom[s].xyz); way=normalize(v+ball(id)*(.10+.22*hash(id+.3)))*(.35+.75*luck)*1.5; hold=1.35; pull=size*.34; tail=.42; }
  else if(kind==9){ way=aWay.xyz*(.4+.6*luck); hold=6.; pull=size*.2; tail=.05; k.ink=vec3(1.,.97,.92); }
  float t=max(0.,age-lag*tail); k.p=uAt[s].xyz+fly(way,size,hold,pull,t)+vec3(uWind.x,0.,uWind.y)*t*t*.35;
  k.shine=(1.-smoothstep(.35+.55*luck,.5+.5*luck,x))*mix(1.55,.9,smoothstep(0.,.5,x));
  if(kind==2||kind==4) k.ink=mix(k.ink,uInk2[s],smoothstep(.2,.9,x)); else if(kind!=3&&!heart) k.ink=mix(k.ink,uInk2[s],smoothstep(.42,.60,x+luck*.12)*step(.5,hash(own*3.7)));
  float blink=step(.62,hash(floor(uTime*24.+luck*7.)+id)); k.heat=exp(-age*7.);
  if(kind==1) k.shine*=mix(1.,blink*1.9,smoothstep(.55,.75,x));
  if(kind==2) k.shine*=mix(1.,.5+blink,smoothstep(.5,.8,x));
  if(kind==5){ float c=smoothstep(.36,.60,x+.1*luck); k.shine*=mix(1.,step(.80,hash(floor(uTime*26.+luck*9.)+id))*4.5,c); k.ink=mix(k.ink,vec3(1.,.96,.88),c); k.heat+=c; }
  if(kind==9){ k.shine*=1.8*(.3+blink); k.heat=1.; } return k; }

Spark spark(float lag){
  int s=int(aSpark.x+.5), kind=int(uHow[s].z+.5); float age=uAt[s].w; Spark k; k.shine=0.; k.p=vec3(0.);
  if(age<-uFrom[s].w||age>uHow[s].y+(kind==6||kind==7?2.6:0.)) return k;
  if(kind==6||kind==7) return pouring(s,age,lag,kind==7);
  if(age<0.) return climbing(s,age,lag);
  return burst(s,kind,age,lag); }
`;

/** The spark itself: a small hot light. */
export const sparkV = /* glsl */ `${SPARK}
out vec3 vInk; out float vHeat;
void main(){ Spark k=spark(0.); gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; vInk=vec3(0.); vHeat=0.; if(k.shine<=0.) return;
  gl_Position=projectionMatrix*viewMatrix*vec4(k.p,1.); float px=k.wide*1.5*uPixels/gl_Position.w; gl_PointSize=clamp(px,2.6,30.);
  vHeat=k.heat; vInk=k.ink*k.shine*uFade*uGain*min(1.,px/2.6); } // too small to draw is drawn fainter instead
`;

export const sparkF = /* glsl */ `
in vec3 vInk; in float vHeat; out vec4 o;
void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; float core=exp(-r*6.), glow=exp(-r*2.4)-.09;
  float l=max(vInk.r,max(vInk.g,vInk.b)); o=vec4(vInk*(glow*.9+core*.8)+l*core*(.35+.6*clamp(vHeat,0.,1.)),0.); }`;

/** The streak it leaves: a ribbon along where it has just been. */
export const trailV = /* glsl */ `${SPARK}
// position: the side of the ribbon, and how far along it
out vec3 vInk; out float vSide; out float vHeat; uniform float uAspect;
void main(){ float lag=position.y; Spark k=spark(lag); gl_Position=vec4(2.,2.,2.,1.); vInk=vec3(0.); vSide=position.x; vHeat=0.; if(k.shine<=0.) return;
  Spark n=spark(min(1.,lag+.06)), m=spark(max(0.,lag-.06)); mat4 V=projectionMatrix*viewMatrix; vec4 c=V*vec4(k.p,1.), e=V*vec4(m.p,1.), f=V*vec4(n.p,1.);
  vec2 d=(e.xy/e.w-f.xy/f.w)*vec2(uAspect,1.); float l=length(d); d=l>1e-6?d/l:vec2(0.,1.); float px=k.wide*uPixels/c.w*(1.-.6*lag), drawn=max(px,1.1);
  c.xy+=vec2(-d.y/uAspect,d.x)*position.x*drawn/uPixelsHigh*c.w; gl_Position=c; vHeat=k.heat*(1.-lag)*(1.-lag); vInk=k.ink*k.shine*uFade*uGain*pow(1.-lag,1.35)*min(1.,px/1.1); }`;

export const trailF = /* glsl */ `
in vec3 vInk; in float vSide; in float vHeat; out vec4 o;
void main(){ float a=1.-vSide*vSide; float l=max(vInk.r,max(vInk.g,vInk.b)); o=vec4((vInk*.95+l*a*(.10+.5*clamp(vHeat,0.,1.)))*a,0.); }`;

/** The streak a shell draws from the ground up. It hangs there a moment after the bang. */
export const riseV = /* glsl */ `${SHARED}
uniform float uAspect; in float aSlot; out float vSide; out float vGlow; out float vLong;
void main(){ int s=int(aSlot+.5); float age=uAt[s].w, climb=uFrom[s].w; gl_Position=vec4(2.,2.,2.,1.); vSide=position.x; vGlow=0.; vLong=0.; if(climb<=0.||age<-climb||age>1.1) return;
  float top=min(age,0.), low=max(-climb,age-1.7); if(low>=top) return; float t=mix(top,low,position.y), e=(top-low)*.05;
  mat4 V=projectionMatrix*viewMatrix; vec3 p=rise(s,t); float since=age-t; p.xz+=uWind*since*.4; vec4 c=V*vec4(p,1.), a=V*vec4(rise(s,t+e),1.), b=V*vec4(rise(s,t-e),1.);
  vec2 d=(a.xy/a.w-b.xy/b.w)*vec2(uAspect,1.); float l=length(d); d=l>1e-6?d/l:vec2(0.,1.);
  float px=(uHow[s].x*.011+.55)*uPixels/c.w*(1.+since*.5), drawn=max(px,1.5); c.xy+=vec2(-d.y/uAspect,d.x)*position.x*drawn/uPixelsHigh*c.w; gl_Position=c;
  vLong=p.y; vGlow=glowUp(s)*exp(-since*2.3)*(1.-smoothstep(.2,1.1,age))*uFade*uGain*max(.45,min(1.,px/1.5)); }`;

export const riseF = /* glsl */ `
uniform float uTime; in float vSide; in float vGlow; in float vLong; out vec4 o;
void main(){ float a=1.-vSide*vSide, n=fract(sin(floor(vLong*1.7)*12.98+floor(uTime*16.)*4.1)*43758.5453); o=vec4(mix(vec3(1.,.42,.14),vec3(1.,.86,.62),vGlow)*vGlow*a*(.75+.5*n),0.); }`;

/** The flash of a shell opening: a glow in the air round it. */
export const haloV = /* glsl */ `${SHARED}
uniform float uAspect; in float aSlot; out vec3 vInk; out vec2 vQ;
void main(){ int s=int(aSlot+.5); float age=uAt[s].w; int kind=int(uHow[s].z+.5); gl_Position=vec4(2.,2.,2.,1.); vInk=vec3(0.); vQ=position.xy; if(kind==6||kind==7||age>uHow[s].y) return;
  if(age<0.){ float up=age+uFrom[s].w; if(up<0.||up>.4) return; vInk=vec3(1.,.62,.30)*(1.-up/.4)*.55*uFade*uGain; vec4 g=projectionMatrix*viewMatrix*vec4(uFrom[s].xyz+vec3(0.,2.,0.),1.); g.xy+=position.xy*(uHow[s].x*.30+3.)*vec2(projectionMatrix[0][0],projectionMatrix[1][1]); gl_Position=g; return; }
  float x=age/uHow[s].y, power=kind==9?.8:kind==8?.35:1., k=(exp(-age*10.)*.42+.05*(1.-x)*(1.-x))*power; vInk=mix(uInk[s],vec3(1.,.88,.72),.35+.4*exp(-age*9.))*k*uFade*uGain;
  vec4 c=projectionMatrix*viewMatrix*vec4(uAt[s].xyz,1.); c.xy+=position.xy*uHow[s].x*(kind==9?2.1:1.7)*vec2(projectionMatrix[0][0],projectionMatrix[1][1]); gl_Position=c; }`;

export const haloF = /* glsl */ `
in vec3 vInk; in vec2 vQ; out vec4 o;
void main(){ float r=dot(vQ,vQ); if(r>1.) discard; float a=1.-r; o=vec4(vInk*a*a*a,0.); }`;

/** The smoke a shell leaves. It hangs, spreads, drifts off, and is only seen by the light of the others. */
export const smokeV = /* glsl */ `
uniform vec4 uPuff[${PUFFS}]; uniform vec2 uPuffHow[${PUFFS}]; uniform vec2 uWind; uniform float uFade; uniform float uGain; uniform vec4 uGlint[${GLINTS}]; uniform vec3 uGlintInk[${GLINTS}]; uniform float uReach;
in float aSlot; out vec2 vQ; out vec4 vLit; flat out float vOwn; out float vAge;
void main(){ int s=int(aSlot+.5); float age=uPuff[s].w, size=uPuffHow[s].x; gl_Position=vec4(2.,2.,2.,1.); vQ=position.xy; vLit=vec4(0.); vOwn=uPuffHow[s].y; vAge=age; if(age<0.||age>14.) return;
  vec3 p=uPuff[s].xyz+vec3(uWind.x,.4,uWind.y)*age-vec3(0.,size*.12*(1.-exp(-age)),0.); vec4 c=projectionMatrix*viewMatrix*vec4(p,1.); float wide=size*(.75+.9*(1.-exp(-age*.35)));
  vec3 l=vec3(.012,.013,.017); for(int i=0;i<${GLINTS};i++){ vec3 d=uGlint[i].xyz-p; l+=uGlintInk[i]*uGlint[i].w*.42/(1.+dot(d,d)/(uReach*uReach*.35)); }
  l*=1.5*uGain/(1.+2.4*max(l.r,max(l.g,l.b))); // however much light, smoke is only smoke
  vLit=vec4(l,smoothstep(0.,.5,age)*exp(-age*.22)*.55*uFade*min(1.,max(l.r,max(l.g,l.b))*4.)); c.xy+=position.xy*wide*vec2(projectionMatrix[0][0],projectionMatrix[1][1]); gl_Position=c; }`;

export const smokeF = /* glsl */ `
in vec2 vQ; in vec4 vLit; flat in float vOwn; in float vAge; out vec4 o;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y); }
void main(){ float r=dot(vQ,vQ); if(r>1.) discard; vec2 p=vQ*2.1+vOwn*71.; float d=n(p+vAge*.05)*.55+n(p*2.3-vAge*.07)*.29+n(p*5.1)*.16; float a=vLit.a*(1.-r)*(1.-r)*smoothstep(.30,.80,d+.22*(1.-r)); o=vec4(vLit.rgb*a,a); }`;

/** Their glitter on the water: the slopes that would mirror a burst light up. */
export const glintV = /* glsl */ `
out vec3 vP; void main(){ vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`;

export const glintF = /* glsl */ `
uniform vec3 uEye; uniform vec4 uGlint[${GLINTS}]; uniform vec3 uGlintInk[${GLINTS}]; uniform float uTime; in vec3 vP; out vec4 o;
void main(){ if(uGlint[0].w<=0.) discard; vec3 v=uEye-vP; float far=length(v); v/=far;
  vec2 p=vP.xz, w=vec2(sin(p.x*.31+p.y*.17+uTime*1.3)+sin(p.x*.83-p.y*.61+uTime*2.1)+.7*sin(p.x*1.9+p.y*1.3-uTime*3.),cos(p.y*.29-p.x*.21+uTime*1.1)+sin(p.y*.91+p.x*.47-uTime*1.9)+.7*sin(p.y*2.1-p.x*1.1+uTime*2.7))*.030;
  float fine=1.-smoothstep(150.,900.,far); w*=fine; float spread=mix(.0105,.0042,fine); vec3 c=vec3(0.);
  for(int i=0;i<${GLINTS};i++){ if(uGlint[i].w<=0.) continue; vec3 h=normalize(normalize(uGlint[i].xyz-vP)+v); vec2 s=h.xz/h.y-w; float f=.03+.97*pow(1.-max(dot(v,h),0.),5.); c+=uGlintInk[i]*uGlint[i].w*exp(-dot(s,s)/spread)*f; }
  o=vec4(c*1.5*exp(-far*.00022),0.); }`;
