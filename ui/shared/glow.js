// The light around the screen edge. Drawn at reduced size and stretched, because it is soft anyway.
const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FRAG = `precision highp float;
uniform vec2 res; uniform float time, spin, surge, thick, spread, bright, level, radius, share, two;
uniform vec3 c0, c1, c2; uniform vec2 beat[4];
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
// Distance to the nearest edge, blended so that the corners have no crease.
float inside(vec2 p, vec2 h, float r){ vec2 q=max(h-abs(p),0.); return max(-log(exp(-q.x/r)+exp(-q.y/r))*r,0.); }
void main(){
  vec2 p = gl_FragCoord.xy - res*.5;
  float unit = min(res.x,res.y);
  float d = max(inside(p, res*.5, radius*unit), 0.)/unit;
  float a = atan(p.x/res.x, -p.y/res.y);          // 0 at the bottom centre, +-pi at the top
  float side = abs(a)/3.14159;
  float drift = .5+.5*sin(a*2.+time*.6)*sin(a*3.-time*.43+1.3);
  float swell = 0.;
  for(int i=0;i<4;i++){                            // each beat runs up both sides from the bottom
    float age=beat[i].x; if(age<0.||age>1.4) continue;
    float x=(side-age*1.15)/(.10+age*.16);
    swell += beat[i].y*exp(-x*x)*(1.-age/1.4);
    swell += beat[i].y*.35*exp(-age*7.);
  }
  float w = mix(.004,.05,thick)*(.75+.5*drift+.35*level+1.1*swell);
  float soft = w*mix(1.3,4.2,spread);
  float comet = surge*pow(.5+.5*cos(a-spin*2.4),6.);
  float core = exp(-pow(d/w,1.35));
  float halo = exp(-d/soft)*smoothstep(mix(.12,.36,spread),0.,d);
  float i = core*(.85+.5*comet) + halo*mix(.18,.5,spread)*(.7+.5*drift+.9*swell+1.6*comet);
  float m1 = .5+.5*sin(a+time*.31+spin*2.4), m2 = .5+.5*sin(a*2.-time*.23+2.1+spin*4.8);
  vec3 col = mix(mix(c0,c1,smoothstep(share-.35,share+.35,m1)), c2, smoothstep(.45,1.,m2)*.8*(1.-two));
  col = mix(col, vec3(1.), core*(.12+.4*min(swell,1.)));
  i = clamp(i*bright,0.,1.);
  i *= smoothstep(.0,.02,i);
  i += (hash(gl_FragCoord.xy+fract(time))-.5)/160.*step(.004,i);   // hides colour banding
  i = clamp(i,0.,1.);
  gl_FragColor = vec4(col*i, i);
}`;
// The other light styles. Each is its own small program, made the first time it is used.
const HEAD = `precision highp float;
uniform vec2 res; uniform float time, thick, spread, bright, level, pulse; uniform vec3 c0, c1, c2; uniform float bands[16];
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y); }
float cloud(vec2 p){ return noise(p)*.55+noise(p*2.1+7.)*.3+noise(p*4.3+3.)*.15; }
vec3 pal(float x){ x=fract(x)*3.; return x<1.?mix(c0,c1,smoothstep(0.,1.,x)):x<2.?mix(c1,c2,smoothstep(0.,1.,x-1.)):mix(c2,c0,smoothstep(0.,1.,x-2.)); }
float band(float x){ float v=0.; for(int j=0;j<16;j++) v+=max(0.,1.-abs(x*15.-float(j)))*bands[j]; return v; }
// Way round the frame, from the bottom centre: 0 to 1.
float way(vec2 p, vec2 h){ vec2 q=h-abs(p); float L=4.*(h.x+h.y), s; if(q.y<q.x) s=p.y<0.?p.x:h.x*2.+h.y*2.-p.x; else s=p.x>0.?h.x+h.y+p.y:h.x*3.+h.y*3.-p.y; return fract(s/L); }
void main(){ vec2 p=gl_FragCoord.xy-res*.5, h=res*.5, uv=gl_FragCoord.xy/res; float unit=min(res.x,res.y), L=4.*(h.x+h.y)/unit; vec2 e=(h-abs(p))/unit; float d=max(min(e.x,e.y),0.), s=way(p,h), side=1.-abs(s-.5)*2., size=mix(.55,1.6,thick), reach=mix(.5,1.7,spread), i=0.; vec3 col=c0;
`, FOOT = `
  i=clamp(i*bright,0.,1.); i*=smoothstep(0.,.015,i); i=clamp(i+(hash(gl_FragCoord.xy+fract(time))-.5)/170.*step(.004,i),0.,1.); gl_FragColor=vec4(min(col,1.)*i,i); }`;
const MORE = {
  // Bars that grow inwards. Low notes at the bottom centre, high notes at the top.
  spectrum: `float n=floor(L*.5*31.), x=side*n, c=(floor(x)+.5)/n, f=fract(x)-.5, v=band(c); v=pow(v,1.35)*(.72+.5*hash(vec2(floor(x),7.))); float tall=(.005+.165*v)*size, cell=L*.5/n, r=cell*.27; vec2 q=vec2(f*cell,max(d-max(tall-r,0.),0.)); float o=length(q)-r, clear=smoothstep(.035,.085,max(e.x,e.y)); float bar=(1.-smoothstep(-.0012,.0012,o))*clear;
    col=pal(c*.66+time*.02); i=bar*(.62+.30*smoothstep(0.,tall,d)+.25*pulse)+exp(-max(o,0.)/(.010*reach))*.16*clear+exp(-d/(.018*reach))*(.10+.35*v); col=mix(col,vec3(1.),bar*.42*smoothstep(tall*.2,tall,d));`,
  // One long ribbon that covers about half the frame and fades out at both ends.
  ribbon: `float b=fract(s+time*.30+.02*sin(s*18.85+time*1.3)), env=smoothstep(0.,.20,b)*smoothstep(.60,.34,b), w=(.0045+.0065*(.5+.5*sin(b*25.-time*2.1)))*size*(1.+.9*pulse); float x=exp(-pow(d/w,1.5)), g=exp(-d/(w*3.2*reach)); col=mix(c0,c1,smoothstep(.08,.5,b)); col=mix(col,c2,.35*(.5+.5*sin(b*9.+time*.7))); i=env*(x*1.05+g*(.42+.35*level)); col=mix(col,vec3(1.),env*x*(.22+.35*pulse));`,
  // Three comets with long tails.
  chase: `for(int k=0;k<3;k++){ float b=fract(time*.115+float(k)/3.-s), a=b>.6?(1.-b)*L:0., tail=b>.6?1.:exp(-b*9.), w=(.004+.017*(b>.6?1.:exp(-b*13.)))*size, z=length(vec2(d,a)); float x=tail*(exp(-pow(z/w,1.4))+.50*exp(-z/(w*2.8*reach))); vec3 c=mix(pal(float(k)/3.+.02),vec3(1.),.7*(b>.6?1.:exp(-b*60.))*exp(-z/w)); col=mix(col,c,x/(i+x+.001)); i+=x*(1.+.5*pulse); } i+=.12*exp(-d/(.005*size));`,
  breathe: `float b=.5-.5*cos(time*1.05); b=b*b*(3.-2.*b); vec2 z=max(h-abs(p),0.)/unit/.05; d=max(-log(exp(-z.x)+exp(-z.y))*.05,0.); float w=mix(.008,.027,b)*size; col=pal(time*.035+side*.33); i=(exp(-pow(d/w,1.3))*.9+exp(-d/(w*2.3*reach))*.42)*mix(.16,1.,b);`,
  // Strands of light that weave over each other.
  neon: `for(int k=0;k<3;k++){ float j=float(k), n=9.+j*4., a=sin(6.28318*s*n+time*(1.1+j*.45)*(j==1.?-1.:1.)+j*2.1); float c=(.026+.017*a*(.55+.9*band(.1+j*.3)))*size, w=.0024; float g=abs(d-c), x=exp(-g*g/(w*w))+exp(-g/(.012*reach))*.5; vec3 t=pal(j/3.+side*.12); col=mix(col,mix(t,vec3(1.),.6*exp(-g*g/(w*w*.6))),x/(i+x+.001)); i+=x*(.85+.35*pulse); }`,
  // Curtains hanging from the top, and a thin line round the rest.
  aurora: `float y=1.-uv.y, x=uv.x*res.x/res.y; for(int k=0;k<2;k++){ float j=float(k), fold=cloud(vec2(x*1.7+time*.10*(1.-2.*j)+j*9.,time*.09+j*4.)), low=.03+.30*max(fold-.22,0.)*reach*(.75+.7*level+.25*pulse); float ray=.35+.65*noise(vec2(x*26.+fold*18.+j*5.,time*.6)), t=y/low; float c=smoothstep(1.,.72,t)*(.30+.70*t*t)*ray*(.55+.6*fold); vec3 g=mix(pal(.62+j*.2),pal(.05+j*.33+fold*.25),smoothstep(.1,1.,t)); col=mix(col,g,c/(i+c+.001)); i+=c*mix(.75,1.15,thick); } i+=.32*exp(-d/(.007*size));`,
  // Flames along the bottom, licking up the sides.
  fire: `float x=uv.x*res.x/res.y, y=uv.y, rim=exp(-e.x/.05)*.10; float n=cloud(vec2(x*5.5,y*5.-time*1.35)), m=cloud(vec2(x*13.+3.,y*9.-time*2.4)); float tall=(.070+.10*level+.09*band(abs(uv.x-.5)*1.6)+.05*pulse+rim)*reach*mix(.8,1.25,thick); float f=clamp(1.7*(n*.62+m*.55)-.05-y/tall*.95,0.,1.); i=smoothstep(.02,.55,f); vec3 hot=mix(c0,vec3(1.,.96,.86),.72); col=mix(mix(c1,c0,smoothstep(.10,.45,f)),hot,smoothstep(.42,.95,f)); float ed=exp(-e.x/(.010*size))*(1.-smoothstep(.1,.85,y))*.55; i=max(i,ed);`,
  // Lamps along the top, sweeping.
  stage: `float asp=res.x/res.y, y=1.-uv.y; for(int k=0;k<6;k++){ float j=float(k), v=band((j+.5)/6.*.8), a=sin(time*(.42+.07*j)+j*1.9)*.55; vec2 r=vec2((uv.x-(j+.5)/6.)*asp,y+.02); float along=r.x*sin(a)+r.y*cos(a), across=r.x*cos(a)-r.y*sin(a), w=.010+along*.095*size; float x=exp(-across*across/(w*w))*exp(-along/(.34*reach))*step(0.,along)*(.20+.55*v+.18*pulse)+exp(-dot(r,r)/.0007)*(.5+.5*v); vec3 t=mix(pal(j/6.+.02),vec3(1.),.22); col=mix(col,t,x/(i+x+.001)); i+=x*.85; } i=min(i,.85)+.35*exp(-d/(.006*size));`,
  sparkle: `for(int k=0;k<3;k++){ float j=float(k), n=floor(L*(11.+j*6.)), x=s*n, c=floor(x), r=hash(vec2(c,j+3.)), r2=hash(vec2(c+17.,j)); float tw=pow(max(0.,sin(time*(.8+1.8*r)+r2*6.28318)),9.)*(.6+.9*band(r2)+.6*pulse); vec2 q=vec2((fract(x)-.3-.4*r)*L/n,d-r2*r2*.075*reach-.004); float z=dot(q,q), w=(.0030+.0034*r*r)*size; float g=tw*(exp(-z/(w*w))+.45*exp(-sqrt(z)/(w*3.4))+.5*exp(-abs(q.x)/(w*5.))*exp(-abs(q.y)/(w*.35))+.5*exp(-abs(q.y)/(w*5.))*exp(-abs(q.x)/(w*.35))); g*=smoothstep(0.,.14,fract(x))*smoothstep(1.,.86,fract(x)); vec3 t=mix(pal(r+j*.3),vec3(1.),.4); col=mix(col,t,g/(i+g+.001)); i+=g; } float b=.34*exp(-d/(.011*size*reach)); col=mix(col,pal(side*.5+time*.02),b/(i+b+.001)); i+=b;`,
  runway: `float n=floor(L*12.), x=s*n, f=abs(fract(x)-.5)*L/n, c=(floor(x)+.5)/n, w=.0085*size; float g=pow(.5+.5*cos(6.28318*(c*6.-time*.42)),4.), lit=.12+g*(.9+.4*pulse); vec2 q=vec2(max(f-L/n*.25,0.),max(abs(d-.009-w)-w*.25,0.)); float o=length(q); i=lit*((1.-smoothstep(w*.35,w*.6,o))+.55*exp(-o/(.017*reach))); col=mix(pal(c+time*.03),vec3(1.),.4*g*(1.-smoothstep(0.,w,o)));`,
};
export const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

export function program(gl, vert, frag) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader failed');
    gl.attachShader(p, s);
  }
  gl.linkProgram(p); gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const cache = {};
  const u = (n) => (cache[n] ??= gl.getUniformLocation(p, n)); u.id = p; return u;
}

const FINE = new Set(['spectrum', 'neon', 'sparkle', 'runway', 'ribbon']);   // thin shapes, drawn at a higher size
export class Glow {
  constructor(canvas, scale = 0.5, fixed = null) {
    this.canvas = canvas; this.scale = scale; this.fixed = fixed; this.pulse = 0; this.bands = new Float32Array(16);
    this.colors = [[1, 1, 1], [1, 1, 1], [1, 1, 1]]; this.level = 0; this.phase = 0; this.shown = 0;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.gl = null; });
    canvas.addEventListener('webglcontextrestored', () => this.start());
    this.start();
  }
  start() {
    this.gl = this.canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
    this.made = {}; if (this.gl) this.pick('');
  }
  /** Switch to the program for one style. The four soft ones share the first program. */
  pick(id) { const had = !!this.made[id]; this.u = this.made[id] ??= program(this.gl, VERT, id ? HEAD + MORE[id] + FOOT : FRAG); if (had && this.now !== id) this.gl.useProgram(this.u.id); this.now = id; }
  /** o: {on, colors[3] hex, motion, thickness, spread, brightness, level, beats:[{age,strength}]} */
  render(dt, o) {
    const gl = this.gl; if (!gl || gl.isContextLost()) return; const id = MORE[o.motion] ? o.motion : '', motion = o.rest && !id ? 'still' : o.motion;
    if (this.last !== o.motion) { if (this.last && !o.card) this.fade = 0; this.last = o.motion; } this.fade = o.card ? 1 : Math.min(1, (this.fade ?? 1) + dt * 2.6); if (this.now !== id) this.pick(id);
    this.shown += ((o.on ? 1 : 0) - this.shown) * (1 - Math.exp(-dt * 3));
    if (!o.on && this.shown < 0.004) { if (!this.blank) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); this.blank = true; } return; }
    this.blank = false;
    const scale = this.scale * (FINE.has(id) ? 1.6 : 1), w = this.fixed ? this.fixed[0] : Math.max(2, Math.round(this.canvas.clientWidth * scale)), h = this.fixed ? this.fixed[1] : Math.max(2, Math.round(this.canvas.clientHeight * scale));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    const ease = this.ready ? 1 - Math.exp(-dt * 1.8) : 1; this.ready = true;
    o.colors.map(rgb).forEach((c, i) => c.forEach((v, k) => { this.colors[i][k] += (v - this.colors[i][k]) * ease; }));
    const beat = motion === 'beat';
    const rush = motion === 'rush' ? 3.2 * Math.exp(-(o.since ?? 9) / 1.4) : 0;           // fast at the start of a song, then calm
    this.spin = (this.spin || 0) + (motion === 'rush' ? dt * (0.12 + rush) : motion === 'beat' ? dt * 0.1 * (o.level || 0) : 0);
    if (motion !== 'still') this.phase += dt * (id ? (o.rest ? 0.2 : 1 + (o.level || 0) * 0.5) : beat ? 0.7 + (o.level || 0) * 1.4 : 0.7);
    this.level += (((beat || id) && !o.rest ? o.level || 0 : 0) - this.level) * (1 - Math.exp(-dt * 10));
    gl.viewport(0, 0, w, h);
    gl.uniform2f(this.u('res'), w, h); gl.uniform1f(this.u('time'), this.phase); gl.uniform1f(this.u('spin'), this.spin || 0); gl.uniform1f(this.u('surge'), Math.min(1, rush / 3.2)); gl.uniform1f(this.u('thick'), o.thickness);
    gl.uniform1f(this.u('spread'), o.spread); gl.uniform1f(this.u('bright'), o.brightness * this.shown * this.fade); gl.uniform1f(this.u('level'), this.level);
    gl.uniform1f(this.u('radius'), 0.03); gl.uniform1f(this.u('share'), o.two ? o.share : 0.5); gl.uniform1f(this.u('two'), o.two ? 1 : 0);
    this.colors.forEach((c, i) => gl.uniform3fv(this.u('c' + i), c));
    if (id) {
      let hit = 0; if (!o.rest) for (const x of o.beats || []) if (x.age >= 0) hit = Math.max(hit, x.strength * Math.exp(-x.age * 6)); this.pulse = hit;
      for (let i = 0; i < 16; i++) { const v = o.rest ? 0 : Math.max(o.bands?.[i * 2] || 0, o.bands?.[i * 2 + 1] || 0); this.bands[i] += (v - this.bands[i]) * (o.card ? 1 : 1 - Math.exp(-dt * (v > this.bands[i] ? 26 : 8))); }
      gl.uniform1f(this.u('pulse'), this.pulse); gl.uniform1fv(this.u('bands[0]'), this.bands); gl.drawArrays(gl.TRIANGLES, 0, 3); return;
    }
    const b = new Float32Array(8).fill(-1);
    if (beat) (o.beats || []).slice(-4).forEach((x, i) => { b[i * 2] = x.age; b[i * 2 + 1] = x.strength; });
    gl.uniform2fv(this.u('beat[0]'), b);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
