// A black hole. Every point of the picture follows a ray of light through space that is bent the way a real black hole bends it,
// so the disc behind it shows above and below the dark middle by itself. The disc is made of thousands of fine threads of gas.
// Drawn into its own bright picture first, whose blurred copies then make the glow.
const HALF = 'varying vec2 u; void main(){ u=position.xy; gl_Position=vec4(position.xy,0.,1.); }';
const TRACE = `precision highp float; varying vec2 u; uniform vec3 eye, a, b, c; uniform mat3 view; uniform vec2 aim, size; uniform float edge, zoom, time, spin, pulse, level, arms, turns, fine, gas, under, stars; uniform float bands[32];
float hash(vec2 p){ p=fract(p*vec2(.1031,.1130)+.217); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*7.13+p.y); }
float hash1(float n){ return fract(sin(n*91.3458)*47453.5453); }
float slide(float x,float seed){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(hash1(i+seed),hash1(i+1.+seed),f); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y); }
// One set of threads. They wind inwards; N says how many lie side by side. Far away they melt into an even sheet.
float threads(float r,float an,float N,float foot,float seed){
  float K=floor(N*6.28318/turns+.5),x=N*log(r)+K*an/6.28318,id=floor(x),f=x-id-.5,j=mod(id,K),h=hash1(j*1.7+seed),wide=N*foot/r;
  float go=.50*pow(r,1.5)-spin*(.34+.22*h),n=slide(go+h*311.,j*3.1+seed); n=smoothstep(.22,.95,n); n*=n;
  float line=exp(-f*f*mix(9.,26.,h)); float up=h*h*h; return mix(n*line*(.16+3.4*up)*1.9,.36,smoothstep(.5,1.9,wide)); }
void disc(vec3 q,vec3 v,float far,float pass,inout vec3 col,inout float T){
  float r=length(q.xz); if(r<2.55||r>edge) return; float an=atan(q.z,q.x),steep=max(abs(v.y)/length(v),.07),foot=far*zoom/size.y/mix(steep,1.,.35);
  float w=an+turns*log(r)*.92-spin*.05+.9*noise(q.xz/r*1.3+vec2(log(r)*2.2,3.)); float arm=.5+.5*cos(w*arms); arm=mix(.16,1.,smoothstep(.12,.92,arm)); arm=mix(arm,1.,smoothstep(5.6,2.9,r));
  float t; if(pass>.5) t=.34; else { float wave=.05*noise(q.xz/r*2.2+vec2(spin*.03,log(r)*3.)); float R2=r*(1.+wave); t=threads(R2,an,46.*fine,foot,1.)*.30+threads(R2,an,118.*fine,foot,57.)*.36+threads(R2,an,265.*fine,foot,131.)*.40; } float body=.045+.10*noise(q.xz/r*1.6+vec2(log(r)*9.,spin*.05));
  int k=int(clamp((r-2.8)*2.1,0.,31.)); float beat=.82+.75*bands[k]+.35*pulse; float inner=smoothstep(2.6,3.25,r),outer=smoothstep(edge,edge*.42,r); float heat=pow(3.1/r,1.15);
  float dens=(t*1.5+body*heat)*arm*inner*outer; vec3 along=normalize(cross(vec3(0.,1.,0.),q)); float g=1.+.34*dot(along,-normalize(v)); g=g*g*g;
  vec3 hue=mix(a,b,smoothstep(5.,15.,r)*.75); hue=mix(hue,c,under*step(.5,pass)); vec3 e=mix(hue,mix(hue,vec3(1.),.80),clamp(pow(3.15/r,4.2)*.85+.16*max(t-.6,0.),0.,1.))*(.30+3.3*heat*heat+1.0*heat)*dens*beat*g; col+=T*e; T*=1.-clamp(dens*.95*(.45+.55*heat),0.,.93); }
vec3 sky(vec3 d){ vec3 o=vec3(0.); for(int i=0;i<2;i++){ float n=70.+90.*float(i); vec2 s=vec2(atan(d.z,d.x)*n/3.14159*max(.2,sqrt(1.-d.y*d.y)),asin(clamp(d.y,-1.,1.))*n/1.5708),id=floor(s); float h=hash(id+float(i)*17.); if(h>.955){ vec2 f=fract(s)-.5-(vec2(hash(id+3.1),hash(id+7.7))-.5)*.6; o+=mix(vec3(1.),mix(a,vec3(1.),.5),hash(id+9.))*exp(-dot(f,f)*(120.-40.*float(i)))*pow((h-.955)/.045,3.)*(1.2+.4*sin(time*1.7+h*900.)); } } float m=noise(d.xy*3.+d.z*2.)*noise(d.yz*5.+4.); return o*stars+mix(a,b,.6)*m*m*.05*stars; }
void main(){
  vec2 p=u*vec2(size.x/size.y,1.)*.5-aim; vec3 x=eye,v=normalize(view*vec3(p*zoom,-1.)); vec3 col=vec3(0.); float T=1.,far=0.,pass=0.; bool gone=false;
  float B=dot(x,v),R=22.,q=B*B-dot(x,x)+R*R; if(dot(x,x)>R*R){ if(q<0.){ gl_FragColor=vec4(sky(v),1.); return; } far=-B-sqrt(q); x+=v*far; }
  vec3 H=cross(x,v); float h2=dot(H,H); float near=99.;
  for(int i=0;i<STEPS;i++){
    float r2=dot(x,x),r=sqrt(r2); near=min(near,r); if(r<1.02){ gone=true; break; } if(r>R+.6&&dot(x,v)>0.) break; if(T<.03) break;
    float dt=clamp(r*.13-.02,.045,2.2); vec3 y=x+v*dt*.5; float l=dot(y,y); v+=-1.5*h2*y/(l*l*sqrt(l))*dt; y=x+v*dt; far+=dt;
    // Thin gas above and below the disc gives it a soft body.
    float rr=length(y.xz); float th=.10+.045*rr; col+=T*gas*mix(a,vec3(1.),clamp(.9/rr,0.,.35))*exp(-abs(y.y)/th*1.3)*smoothstep(2.4,3.6,rr)*smoothstep(edge*.9,3.5,rr)*dt*.020*(1.+.8*pulse);
    if(x.y*y.y<0.){ if(pass<1.5) disc(mix(x,y,x.y/(x.y-y.y)),v,far,pass,col,T); pass+=1.; } x=y; }
  if(!gone) col+=T*sky(normalize(v)); 
  // The thin bright ring of light that has gone round the hole.
  if(!gone) col+=T*mix(a,vec3(1.),.45)*exp(-abs(near-1.53)*17.)*.8*(1.+.9*pulse);
  gl_FragColor=vec4(min(col,vec3(24.)),1.);
}`;
/** Ways to look at it: distance, height over the disc in degrees, lean, how wide the view is, and where the hole sits. */
export const SHOTS = [
  { d: 24, up: 6.5, lean: -9, zoom: 0.92, x: 0, y: 0.01 },
  { d: 17, up: 24, lean: 14, zoom: 1.05, x: 0.12, y: 0.03 },
  { d: 11.5, up: 3.2, lean: -5, zoom: 1.25, x: -0.05, y: -0.02 },
  { d: 15, up: 47, lean: -18, zoom: 1.0, x: 0.16, y: -0.10 },
  { d: 20, up: 12, lean: 20, zoom: 0.8, x: -0.10, y: 0.03 },
];
export function makeHole(T, k, { steps = 96, tall = 900, more = {} } = {}) {
  const target = new T.WebGLRenderTarget(16, 16, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, depthBuffer: false }), scene = new T.Scene(), camera = new T.PerspectiveCamera(), eye = new T.Vector3(), view = new T.Matrix3(), m4 = new T.Matrix4();
  const uniforms = { edge: { value: 19 }, eye: { value: eye }, view: { value: view }, aim: { value: new T.Vector2() }, size: { value: new T.Vector2(16, 16) }, zoom: { value: 1 }, a: { value: new T.Color() }, b: { value: new T.Color() }, c: { value: new T.Color() }, time: k.time, spin: { value: 40 }, pulse: k.pulse, level: { value: 0 }, bands: { value: k.bands }, arms: { value: 2 }, turns: { value: 5 }, fine: { value: 1 }, gas: { value: 1 }, under: { value: 0 }, stars: { value: 1 }, ...more };
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms, vertexShader: HALF, fragmentShader: TRACE.replace('STEPS', steps) })); mesh.frustumCulled = false; scene.add(mesh);
  const zero = new T.Vector3(), up = new T.Vector3(0, 1, 0), RAD = Math.PI / 180;
  let sharp = 1, slow = 0, seen = 0, last = 0;
  return { target, uniforms, look({ d, up: h, lean, zoom, x, y }, turn) {
    eye.set(Math.cos(turn) * Math.cos(h * RAD) * d, Math.sin(h * RAD) * d, Math.sin(turn) * Math.cos(h * RAD) * d); m4.lookAt(eye, zero, up); const s = Math.sin(lean * RAD), c = Math.cos(lean * RAD), e = m4.elements; view.set(e[0] * c + e[4] * s, -e[0] * s + e[4] * c, e[8], e[1] * c + e[5] * s, -e[1] * s + e[5] * c, e[9], e[2] * c + e[6] * s, -e[2] * s + e[6] * c, e[10]); uniforms.zoom.value = zoom; uniforms.aim.value.set(x, y);
  }, draw(r, w, h) {
    // If the graphics card can't keep up, the picture gets a little coarser instead of stuttering.
    const now = performance.now(), dt = Math.min(200, now - last); last = now; if (dt < 190 && ++seen > 40) { slow = slow * 0.95 + dt * 0.05; if (slow > 42 && sharp > 0.45) { sharp *= 0.8; slow = 20; seen = 0; } }
    const q = Math.min(1, (tall * sharp) / h), W = Math.max(2, Math.round(w * q)), H = Math.max(2, Math.round(h * q)); if (target.width !== W || target.height !== H) { target.setSize(W, H); uniforms.size.value.set(W, H); } r.setRenderTarget(target); r.render(scene, camera); r.setRenderTarget(null); } };
}
/** Reads the picture of the hole together with its glow. */
export const GLOW = `vec3 soft(sampler2D t,vec2 q,float l){ vec2 e=exp2(l)/vec2(textureSize(t,0))*.75; return (textureLod(t,q,l).rgb*2.+textureLod(t,q+vec2(e.x,0.),l).rgb+textureLod(t,q-vec2(e.x,0.),l).rgb+textureLod(t,q+vec2(0.,e.y),l).rgb+textureLod(t,q-vec2(0.,e.y),l).rgb)/6.; }
vec3 bright(sampler2D t,vec2 q,float g){ return texture2D(t,q).rgb+g*(soft(t,q,2.)*.13+soft(t,q,3.4)*.085+soft(t,q,4.8)*.045+soft(t,q,6.2)*.028); }
vec3 film(vec3 x){ x*=1.15; float l=max(x.r,max(x.g,x.b)),m=dot(x,vec3(.3,.5,.2)); x=max(mix(vec3(m),x,1.18),0.); float k=(1.-exp(-l*1.2))/max(l,.0001); vec3 y=mix(x*k,1.-exp(-x*1.2),.45); return mix(y,vec3(1.),smoothstep(3.2,14.,l)*.7); }`;
