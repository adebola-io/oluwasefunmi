/** How many shells can be in the air at the same time. */
export const SHELLS = 128;
/** How many clouds of smoke hang about, and how many bursts light them. */
export const PUFFS = 14;
export const GLINTS = 4;

/*
 * Everything is drawn in two goes: one for whatever leaves a streak, one for
 * whatever is a soft round glow. Both write colours that only add light, by
 * leaving their alpha at 0; smoke is the one thing that also covers.
 */

const SHARED = /* glsl */ `
// Too many shells for uniforms on some phones, so each is a row of a picture.
uniform highp sampler2D uShells;
#define FROM texelFetch(uShells,ivec2(0,s),0)     // where it goes up, seconds of climbing
#define AT texelFetch(uShells,ivec2(1,s),0)       // where it opens, seconds since it did
#define HOW texelFetch(uShells,ivec2(2,s),0)      // size, life, kind, a number of its own
#define INK texelFetch(uShells,ivec2(3,s),0).rgb
#define INK2 texelFetch(uShells,ivec2(4,s),0).rgb
uniform vec2 uWind; uniform float uTime; uniform float uFade; uniform float uGain;
`;

/**
 * Where every spark is, from the time alone. `lag` goes back along its trail,
 * from the spark itself (0) to the end of the trail (1).
 */
const SPARK = /* glsl */ `${SHARED}
in vec3 aSpark; // its shell, its share of the shell's sparks, and its number

struct Spark { vec3 p; vec3 ink; float shine; float wide; float heat; };

float hash(float n){ return fract(sin(n*127.1)*43758.5453); }
vec3 ball(float n){ float z=hash(n)*2.-1., a=hash(n+.37)*6.2831853, r=sqrt(1.-z*z); return vec3(cos(a)*r,z,sin(a)*r); }
// Some go up brightly and some hardly glow, but none are out of sight.
float glowUp(int s){ return mix(.42,1.,fract(sin(HOW.w*3937.)*43758.5453)); }
// How thick a spark is at the least, in metres. Small shells have small ones.
float least(int s){ return clamp(HOW.x/60.,.2,1.); }
// Thrown up fast and slowing down, but still on its way when it opens.
vec3 rise(int s,float t){ float q=clamp(1.+t/FROM.w,0.,1.); return mix(FROM.xyz,AT.xyz,q*(1.65-.65*q)); }
// Thrown out fast, held back by the air, and pulled down once it has slowed.
vec3 fly(vec3 way,float size,float hold,float pull,float t){ float s=1.-exp(-hold*t); return way*size*s-vec3(0.,pull*(t-s/hold)/hold,0.); }

Spark climbing(int s,float age,float lag){ // embers dropping off behind the shell, which is the first of them
  float climb=FROM.w, size=HOW.x, ember=aSpark.y*1.7-.02; Spark k; k.shine=0.; if(ember>1.) return k; bool head=ember<.03;
  float back=head?lag*.05:ember*ember*.8+lag*.03, t=age-back; if(t<=-climb) return k; k.p=rise(s,t); if(!head) k.p+=ball(aSpark.z)*size*.10*ember-vec3(0.,size*.06*ember,0.);
  k.ink=vec3(1.,.70,.36); k.heat=1.-max(ember,0.); k.wide=size*(head?.020:.009)+(head?.7:.2)*least(s); k.shine=glowUp(s)*(head?1.1:.5*(1.-ember)*(1.-ember)); return k; }

// Pours from a line for as long as it lasts, each spark over and over.
Spark pouring(int s,float age,float lag){
  float drop=HOW.x, per=2.6, turned=age-hash(aSpark.z+.17)*per, born=age-mod(turned,per), n=aSpark.z*2.3+float(s)*57.+floor(turned/per)*3.7; Spark k; k.shine=0.; if(born<0.||born>HOW.y) return k;
  float x=(age-born)/per, t=max(0.,age-born-lag*1.15), y=t/per; vec3 j=ball(n); k.p=mix(AT.xyz,FROM.xyz,hash(n+.9))+vec3(j.x*1.6*t,-drop*(.55*y+.45*y*y)*(.75+.25*hash(n+.2)),j.z*1.6*t);
  k.wide=1.9; k.shine=(1.-x*x)*1.5*(.7+.5*hash(floor(uTime*20.)+n)); k.ink=mix(INK,INK2,hash(n+.7)*.6); k.heat=(1.-x)*.7; return k; }

Spark burst(int s,int kind,float age,float lag){
  float size=HOW.x, own=HOW.w, share=aSpark.y, id=aSpark.z+own*57., luck=hash(id+.83), x=age/HOW.y, hold=2.5, pull=size*.16, tail=.26; Spark k; k.ink=INK; k.wide=size*.014+.45*least(s);
  // Evenly round a ball, and then a little off, as they really fly.
  float up=1.-2.*share, turn=aSpark.z*2.3999632+own*40.; vec3 star=vec3(vec2(cos(turn),sin(turn))*sqrt(max(0.,1.-up*up)),up).xzy+ball(id)*.13;
  // No shell opens perfectly round, or throws every star as far.
  vec3 way=star*(.80+.20*luck)*(1.+.13*ball(own*17.)*sign(star)); bool heart=hash(own*5.3)>.45&&hash(id+.4)<.22;
  if(kind<=1&&heart){ way*=.46; k.ink=INK2; } // some have a second flower in the middle
  if(kind==1){ hold=2.; tail=.70; }
  else if(kind==2){ hold=1.45; tail=1.25; pull=size*.26; way=star*(.55+.45*luck); }
  else if(kind==3){ float a=share*8.3775804; vec3 u=normalize(ball(own*9.1)+vec3(.001,.6,0.)), e=normalize(cross(u,vec3(.3,.1,.9))), f=cross(u,e); bool rim=share<.75; way=rim?(e*cos(a)+f*sin(a))*(.95+.05*luck):ball(id)*.42; if(!rim) k.ink=INK2; tail=.20; }
  else if(kind==4){ float n=9.+floor(own*5.), arm=floor(share*n), y=1.-(arm+.5)/n*1.45, a=arm*2.39996+own*40.; way=(vec3(cos(a),0.,sin(a))*sqrt(max(0.,1.-y*y))+vec3(0.,y,0.)+ball(arm+own)*.16)*(.78+.22*hash(arm+own))+ball(id)*.05; hold=1.7; pull=size*.24; tail=1.05; }
  else if(kind==5){ tail=.20; }
  else if(kind==7){ vec3 v=normalize(FROM.xyz); way=normalize(v+ball(id)*(.10+.22*hash(id+.3)))*(.35+.75*luck)*1.5; hold=1.35; pull=size*.34; tail=.42; }
  else if(kind==8){ way=star*(.4+.6*luck); hold=6.; pull=size*.2; tail=.05; k.ink=vec3(1.,.97,.92); }
  float t=max(0.,age-lag*tail); k.p=AT.xyz+fly(way,size,hold,pull,t)+vec3(uWind.x,0.,uWind.y)*t*t*.35;
  k.shine=(1.-smoothstep(.35+.55*luck,.5+.5*luck,x))*mix(1.55,.9,smoothstep(0.,.5,x));
  if(kind==2||kind==4) k.ink=mix(k.ink,INK2,smoothstep(.2,.9,x)); else if(kind!=3&&!heart) k.ink=mix(k.ink,INK2,smoothstep(.42,.60,x+luck*.12)*step(.5,hash(own*3.7)));
  float blink=step(.62,hash(floor(uTime*24.+luck*7.)+id)); k.heat=exp(-age*7.);
  if(kind==1) k.shine*=mix(1.,blink*1.9,smoothstep(.55,.75,x));
  if(kind==2) k.shine*=mix(1.,.5+blink,smoothstep(.5,.8,x));
  if(kind==5){ float c=smoothstep(.36,.60,x+.1*luck); k.shine*=mix(1.,step(.80,hash(floor(uTime*26.+luck*9.)+id))*4.5,c); k.ink=mix(k.ink,vec3(1.,.96,.88),c); k.heat+=c; }
  if(kind==8){ k.shine*=1.8*(.3+blink); k.heat=1.; } return k; }

// The way a shell came, from the ground up. It hangs there a moment after the bang.
Spark trace(int s,float age,float lag){
  Spark k; k.shine=0.; float climb=FROM.w, top=min(age,0.), low=max(-climb,age-2.6); if(climb<=0.||age<-climb||age>1.1||low>=top) return k;
  float t=mix(top,low,lag), since=age-t; k.p=rise(s,t); k.p.xz+=uWind*since*.4; k.shine=glowUp(s)*exp(-since*1.35)*(1.-smoothstep(.2,1.1,age)); k.ink=mix(vec3(1.,.42,.14),vec3(1.,.86,.62),k.shine)*(.85+.3*hash(floor(uTime*16.)+lag*9.)); k.wide=HOW.x*.011+.55*least(s); k.heat=0.; return k; }

Spark spark(float lag){
  int s=int(aSpark.x+.5), kind=int(HOW.z+.5); float age=AT.w; if(aSpark.z<0.) return trace(s,age,lag);
  Spark k; k.shine=0.; k.p=vec3(0.); if(age<-FROM.w||age>HOW.y+(kind==6?2.6:0.)) return k;
  if(kind==6) return pouring(s,age,lag);
  if(age<0.) return climbing(s,age,lag);
  return burst(s,kind,age,lag); }
`;

/**
 * A spark and the streak it leaves, as one ribbon along where it has just been.
 * position.x is the side of the ribbon. position.y is how far along it: the
 * spark itself lies between -1 and 0, and its trail from 0 to 1.
 */
export const streakV = /* glsl */ `${SPARK}
uniform float uPixels; uniform float uPixelsHigh; uniform float uAspect;
out vec3 vInk; out vec2 vQ; out float vTail; out float vHeat; flat out float vHead;
void main(){ float along=position.y, lag=max(along,0.); bool isTrace=aSpark.z<0.; Spark k=spark(lag); gl_Position=vec4(2.,2.,2.,1.); vInk=vec3(0.); vQ=vec2(position.x,-9.); vTail=0.; vHeat=0.; vHead=0.; if(k.shine<=.004) return;
  bool back=lag<.5; Spark n=spark(back?lag+.07:lag-.07); mat4 V=projectionMatrix*viewMatrix; vec4 c=V*vec4(k.p,1.), e=V*vec4(n.p,1.); vec2 d=(back?1.:-1.)*(c.xy/c.w-e.xy/e.w)*vec2(uAspect,1.); float l=length(d); d=l>1e-6?d/l:vec2(0.,1.);
  // In pixels. What is too small to draw is drawn fainter instead.
  float px=k.wide*uPixels/c.w, dot_=max(px*.75,1.3), half_=isTrace?.5*max(px*(1.+lag),1.5):max(.5*max(px*(1.-.6*lag),1.1),dot_*(1.-smoothstep(0.,.3,lag)));
  if(!isTrace&&along<=0.){ half_=dot_; vQ.y=along<0.?1.:-1.; c.xy+=d*vec2(1./uAspect,1.)*vQ.y*dot_*2./uPixelsHigh*c.w; }
  c.xy+=vec2(-d.y/uAspect,d.x)*position.x*half_*2./uPixelsHigh*c.w; gl_Position=c;
  vHeat=k.heat; vHead=min(1.,px/1.73); vTail=isTrace?max(.45,min(1.,px/1.5)):along<0.?0.:pow(1.-lag,1.35)*min(1.,px/1.1); vInk=k.ink*k.shine*uFade*uGain; }`;

export const streakF = /* glsl */ `
in vec3 vInk; in vec2 vQ; in float vTail; in float vHeat; flat in float vHead; out vec4 o;
void main(){ float l=max(vInk.r,max(vInk.g,vInk.b)), a=1.-vQ.x*vQ.x, r=dot(vQ,vQ); vec3 c=(vInk*.95+l*a*(.10+.5*vHeat*vTail*vTail))*a*vTail;
  if(r<1.){ float core=exp(-r*6.), glow=exp(-r*2.4)-.09; c+=(vInk*(glow*.9+core*.8)+l*core*(.35+.6*min(vHeat,1.)))*vHead; } o=vec4(c,0.); }`;

/**
 * Soft round things, in this order: the smoke a shell leaves, which hangs,
 * spreads and is only seen by the light of the others, and the glow in the air
 * where one is launched or opens. None is drawn that nobody could see, and those
 * that are drawn end where they fade from sight.
 */
export const glowV = /* glsl */ `${SHARED}
uniform vec4 uPuff[${PUFFS}]; uniform vec2 uPuffHow[${PUFFS}]; uniform vec4 uGlint[${GLINTS}]; uniform vec3 uGlintInk[${GLINTS}]; uniform float uReach;
in float aSlot; out vec2 vQ; out vec4 vLit; flat out float vOwn; out float vAge;
// Its front counts for what is before and behind it, or the ground would cut it off in a line.
void place(vec3 p,float wide,float left){ float cut=sqrt(max(0.,1.-left)); vQ=position.xy*cut; mat4 V=projectionMatrix*viewMatrix; vec4 c=V*vec4(p,1.), f=V*vec4(p+normalize(cameraPosition-p)*wide,1.); c.xy+=vQ*wide*vec2(projectionMatrix[0][0],projectionMatrix[1][1]); c.z=f.w>0.?f.z/f.w*c.w:c.z; gl_Position=c; }
void smoke(int s){ float age=uPuff[s].w, size=uPuffHow[s].x; if(age<0.||age>14.) return; vec3 p=uPuff[s].xyz+vec3(uWind.x,.4,uWind.y)*age-vec3(0.,size*.12*(1.-exp(-age)),0.), l=vec3(.012,.013,.017);
  for(int i=0;i<${GLINTS};i++){ vec3 d=uGlint[i].xyz-p; l+=uGlintInk[i]*uGlint[i].w*.42/(1.+dot(d,d)/(uReach*uReach*.35)); } l*=1.5*uGain/(1.+2.4*max(l.r,max(l.g,l.b))); // however much light, smoke is only smoke
  float bright=max(l.r,max(l.g,l.b)), a=smoothstep(0.,.5,age)*exp(-age*.22)*.55*uFade*min(1.,bright*4.); if(a*bright<.0035) return; vLit=vec4(l,a); vOwn=uPuffHow[s].y; vAge=age; place(p,size*(.75+.9*(1.-exp(-age*.35))),sqrt(.0022/(a*bright))); }
void glow(int s){ float age=AT.w, own=uFade*uGain; int kind=int(HOW.z+.5); if(kind==6||age>HOW.y) return;
  if(age<0.){ float up=age+FROM.w; if(up<0.||up>.4) return; vLit=vec4(vec3(1.,.62,.30)*(1.-up/.4)*.55*own,0.); place(FROM.xyz+vec3(0.,2.,0.),HOW.x*.30+3.,0.); return; }
  float x=age/HOW.y, power=kind==8?.8:kind==7?.35:1., k=(exp(-age*10.)*.42+.05*(1.-x)*(1.-x))*power*own; if(k<.009) return; vLit=vec4(mix(INK,vec3(1.,.88,.72),.35+.4*exp(-age*9.))*k,0.); place(AT.xyz,HOW.x*(kind==8?2.1:1.7),pow(.0022/k,.3333)); }
void main(){ int s=int(aSlot+.5); gl_Position=vec4(2.,2.,2.,1.); vQ=vec2(0.); vLit=vec4(0.); vOwn=-1.; vAge=0.; if(s<${PUFFS}) smoke(s); else glow(s-${PUFFS}); }`;

export const glowF = /* glsl */ `
in vec2 vQ; in vec4 vLit; flat in float vOwn; in float vAge; out vec4 o;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y); }
void main(){ float r=dot(vQ,vQ); if(r>1.) discard; float e=1.-r; if(vOwn<0.){ o=vec4(vLit.rgb*e*e*e,0.); return; }
  vec2 p=vQ*2.1+vOwn*71.; float d=n(p+vAge*.05)*.60+n(p*2.7-vAge*.07)*.40, a=vLit.a*e*e*smoothstep(.30,.80,d+.22*e); o=vec4(vLit.rgb*a,a); }`;

/** Their glitter on the water: the slopes that would mirror a burst light up. */
export const glintV = /* glsl */ `
out vec3 vP; void main(){ vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`;

export const glintF = /* glsl */ `
uniform vec3 uEye; uniform vec4 uGlint[${GLINTS}]; uniform vec3 uGlintInk[${GLINTS}]; uniform float uTime; in vec3 vP; out vec4 o;
void main(){ vec3 v=uEye-vP; float far=length(v); v/=far; float fine=1.-smoothstep(150.,900.,far), spread=mix(.0105,.0042,fine); vec2 p=vP.xz, w=vec2(0.); vec3 c=vec3(0.);
  if(fine>0.) w=vec2(sin(p.x*.31+p.y*.17+uTime*1.3)+sin(p.x*.83-p.y*.61+uTime*2.1)+.7*sin(p.x*1.9+p.y*1.3-uTime*3.),cos(p.y*.29-p.x*.21+uTime*1.1)+sin(p.y*.91+p.x*.47-uTime*1.9)+.7*sin(p.y*2.1-p.x*1.1+uTime*2.7))*.030*fine;
  for(int i=0;i<${GLINTS};i++){ if(uGlint[i].w<=0.) break; vec3 a=normalize(uGlint[i].xyz-vP)+v; vec2 s=a.xz/a.y-w; float g=dot(s,s)/spread; if(g>7.) continue; float f=.03+.97*pow(1.-max(dot(v,normalize(a)),0.),5.); c+=uGlintInk[i]*uGlint[i].w*exp(-g)*f; }
  o=vec4(c*1.5*exp(-far*.00022),0.); }`;
