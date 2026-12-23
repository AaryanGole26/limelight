// Moving cover art. The still cover is given a rough depth map (bright, central parts come forward),
// then a slow camera drifts around it. The sides are filled with a mirrored copy that melts out of focus.
const VERT = '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FRAG = `#version 300 es
precision highp float; out vec4 outc;
uniform sampler2D art, glyphs; uniform vec2 res; uniform float time, veil, fit, shift, pulse, level, amount, mode, count, dim, haze; uniform vec4 ring[3];
float hash(vec2 p){ p=fract(p*vec2(233.34,851.73)); p+=dot(p,p+23.45); return fract(p.x*p.y); }
float lum(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
vec2 fold(vec2 u){ return 1.-abs(mod(u,2.)-1.); }
// l is a blur level for a 1024 cover; shift adapts it to the real size. Below that, plain high-quality scaling.
float sharpest=0.;
vec3 tap(vec2 u,float l){ u=clamp(fold(u),.002,.998); return textureLod(art,u,max(l+shift,sharpest)).rgb; }
vec3 soft(vec2 u,float l){ if(l<.6) return tap(u,l); float r=exp2(l)/1024.*1.1; return (tap(u,l)*2.+tap(u+vec2(r,r),l)+tap(u+vec2(-r,r),l)+tap(u+vec2(r,-r),l)+tap(u-vec2(r,r),l))/6.; }
float depth(vec2 u){ float a=lum(soft(u,6.)), b=lum(soft(u,4.5)); vec2 c=fold(u)-.5; return clamp(.25+.55*mix(a,b,.4)+.35*(1.-dot(c,c)*3.),0.,1.); }
// The finished picture at a point; q runs from -.5 to .5 up the screen.
vec3 full(vec2 q,float extra){
  vec2 cam=vec2(sin(time*.31)+.4*sin(time*.73+1.),cos(time*.27)*.8+.3*sin(time*.61))*amount;
  vec2 p=q/(1.+q.x*cam.x*.075+q.y*cam.y*.075); p*=1.-.045-.018*sin(time*.19)*amount-.012*pulse; p+=vec2(cam.x*.008,cam.y*.006);
  float a=sin(time*.17)*.010*amount; p=mat2(cos(a),-sin(a),sin(a),cos(a))*p;
  for(int i=0;i<3;i++){ float w=ring[i].x; if(w<0.) continue; vec2 d=q-ring[i].zw; float r=length(d), x=(r-w*.75)/.07; p-=d/max(r,.001)*exp(-x*x)*ring[i].y*.010*(1.-w/1.6); }
  vec2 u=vec2(p.x+.5,.5-p.y); float side=max(abs(p.x)-.5,0.);
  float d=depth(u); u+=(d-.5)*vec2(-cam.x,cam.y)*.034; u+=(d*d)*.0032*amount*vec2(sin(u.y*9.+time*.9),cos(u.x*8.-time*.7));
  float l=max(max(extra,haze*6.6),smoothstep(.02,.42,side)*6.2); vec3 c=soft(u,l);
  c*=1.-.42*smoothstep(0.,.5,side); c*=1.+.05*pulse+.03*level;
  float gleam=exp(-pow((q.x*.8+q.y*.5-(mod(time*.09,2.6)-1.3))/.16,2.)); c+=c*gleam*.10*amount;
  return c;
}
// A cover smaller than the screen isn't stretched: it sits at its own size on a blurred copy of itself.
vec3 framed(vec2 q,float f){
  vec2 cam=vec2(sin(time*.31),cos(time*.27))*amount*.010; vec2 v=vec2(q.x+.5,.5-q.y)*.94+.03; vec3 back=soft(v+cam*vec2(-1.,1.),5.6)*.5; vec2 p=q-cam*.6; vec2 d=abs(p)-f*.5+f*.035; float r=length(max(d,0.))+min(max(d.x,d.y),0.)-f*.035, e=1.2/res.y;
  back*=1.-.5*exp(-max(r,0.)/(f*.09)); float z=1.+.010*pulse; vec2 u=p/(f*z)+.5; u.y=1.-u.y; float keep=sharpest; sharpest=max(0.,log2(1024./(f*res.y))+shift); vec3 c=tap(u,0.); sharpest=keep; return mix(c*(1.+.03*level),back,smoothstep(-e,e,r));
}
vec3 scene(vec2 q,float extra){ sharpest=max(0.,log2(1024./res.y)+shift); float h=smoothstep(0.,.5,haze); if(fit>.999||extra>.5||h>.999) return full(q,extra); vec3 c=framed(q,fit); return h>.001?mix(c,full(q,extra),h):c; }
void main(){
  vec2 q=(gl_FragCoord.xy-res*.5)/res.y; vec3 o;
  if(mode<.5) o=scene(q,0.);
  else if(mode<1.5){ float n=min(92.,res.y/7.); mat2 R=mat2(.94,-.342,.342,.94); vec2 g=R*q*n, id=floor(g)+.5; vec2 m=id*R/n; vec3 k=scene(m,3.4); float l=pow(lum(k),.72), wv=.5+.5*sin(time*1.6+(m.x+m.y)*8.), r=(.10+.47*l)*(1.+.09*wv+.20*pulse), e=n/res.y*1.2; o=mix(k*.09,min(k*1.3+.02,1.),1.-smoothstep(r-e,r+e,length(g-id))); }
  else if(mode<2.5){ float n=min(58.,res.y/12.); vec2 c=vec2(n*1.55,n), g=(q+vec2(8.,.5))*c, id=floor(g), f=fract(g); vec2 m=(id+.5)/c-vec2(8.,.5); vec3 k=scene(m,4.); float l=clamp(pow(lum(k),.78)*1.15+.1*pulse*hash(id),0.,.999), tk=floor(time*3.+hash(id)*20.); if(hash(id+tk)>.975) l=hash(id+tk*1.7); float s=texture(glyphs,vec2((floor(l*count)+f.x)/count,1.-f.y)).r; o=k*.12+min(k*1.4+.05,1.)*s; }
  else if(mode<3.5){ float n=9.; vec2 g=(q+vec2(8.,.5))*n, id=floor(g); if(hash(id*1.3+2.)<.55){ n=18.; g=(q+vec2(8.,.5))*n; id=floor(g); if(hash(id+7.)<.4){ n=36.; g=(q+vec2(8.,.5))*n; id=floor(g);} } vec2 f=fract(g), m=(id+.5)/n-vec2(8.,.5); vec3 k=scene(m,4.5); float sd=hash(id+n), lf=.5+.5*sin(time*(.6+sd)+sd*30.), gp=.04*n/9., e=n/res.y; vec2 b=smoothstep(vec2(gp-e),vec2(gp+e),f)*smoothstep(vec2(gp-e),vec2(gp+e),1.-f); o=mix(vec3(.015),k*(.82+.26*lf+.45*pulse*step(.6,sd)),b.x*b.y); }
  else if(mode<4.5){ float n=min(40.,res.y/14.); vec2 g=(q+vec2(8.,.5))*n, id=floor(g), f=abs(fract(g)-.5); vec3 k=scene((id+.5)/n-vec2(8.,.5),4.); float d=length(max(f-.16,0.))-.10, e=n/res.y, wv=.5+.5*sin(time*2.+id.x*.5-id.y*.35), on=.72+.3*wv+.5*pulse*step(.35,hash(id)); o=k*.06+k*on*exp(-max(d,0.)*9.)*.55+min(k*1.3+.02,1.)*on*(1.-smoothstep(-e,e,d))*.8; }
  else { float n=min(48.,res.y/13.); vec2 g=(q+vec2(8.,.5))*n, id=floor(g), f=fract(g)-.5; vec3 k=scene((id+.5)/n-vec2(8.,.5),4.); float l=pow(lum(k),.6), e=n/res.y*1.3, w=.085+.05*l+.03*pulse, a=abs(f.x-f.y)*.7071, b=abs(f.x+f.y)*.7071, cut=1.-smoothstep(.40-e,.40+e,max(abs(f.x),abs(f.y))), t1=(1.-smoothstep(w-e,w+e,a))*cut, t2=(1.-smoothstep(w-e,w+e,b))*cut, gl=.8+.35*sin(time*1.4+hash(id)*20.)*step(.6,hash(id+4.)); vec3 c=k*1.35+.03; o=k*.10; o=mix(o,c*.72*(.86+.14*sin((f.x+f.y)*34.))*gl,t1); o=mix(o,o*.45,(1.-smoothstep(w,w+.09,b))*cut); o=mix(o,c*(.86+.14*sin((f.x-f.y)*34.))*gl,t2); }
  o*=dim; o+=(hash(gl_FragCoord.xy+fract(time))-.5)/110.;
  outc=vec4(clamp(o,0.,1.),veil);
}`;
const FADE = 450;                                                 // milliseconds from one cover to the next
const RAMP = ' .:-;+=o*x%#&@';
export const LOOKS = { original: 0, halftone: 1, letters: 2, mosaic: 3, lamps: 4, stitches: 5 };

export class MotionArt {
  constructor(canvas, scale = 1) {
    this.canvas = canvas; this.scale = scale; this.time = 0; this.pulse = 0; this.blend = 1; this.sizes = [2048, 2048]; this.lods = [0, 0]; this.rings = []; this.url = null; this.speed = 0;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.gl = null; }); canvas.addEventListener('webglcontextrestored', () => { this.start(); const u = this.url; this.url = null; this.set(u); }); this.start();
  }
  start() {
    const gl = (this.gl = this.canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' })); if (!gl) return;
    const p = gl.createProgram(); for (const [t, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); } gl.linkProgram(p); gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const at = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    const u = {}; this.u = (n) => (u[n] ??= gl.getUniformLocation(p, n));
    const blank = new OffscreenCanvas(4, 4), bx = blank.getContext('2d'); bx.fillStyle = '#0d0c12'; bx.fillRect(0, 0, 4, 4); this.a = this.texture(blank); this.b = this.texture(blank);
    const cw = 32, ch = 48, c = new OffscreenCanvas(cw * RAMP.length, ch), x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, ch); x.fillStyle = '#fff'; x.font = "700 42px 'JetBrains LL',Consolas,monospace"; x.textAlign = 'center'; x.textBaseline = 'middle'; [...RAMP].forEach((g, i) => x.fillText(g, i * cw + cw / 2, ch / 2 + 2)); this.g = this.texture(c, false);
    gl.uniform1i(this.u('art'), 0); gl.uniform1i(this.u('glyphs'), 1); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1f(this.u('count'), RAMP.length);
  }
  texture(src, mips = true) { const gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src); if (mips) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
  async set(url) {
    if (!this.gl || url === this.url || !url) return; this.url = url; const im = new Image(); im.src = url; try { await im.decode(); } catch { if (url === this.url) this.url = null; return; } if (url !== this.url || !this.gl) return;
    // Let a fade that is still running finish, so nothing jumps.
    const left = this.born ? FADE - (performance.now() - this.born) : 0; if (left > 0) { await new Promise((r) => setTimeout(r, left)); if (url !== this.url || !this.gl) return; }
    // Large covers keep every pixel. Small ones are enlarged smoothly, which only the blurred backdrop uses.
    const s = Math.min(im.naturalWidth, im.naturalHeight), n = Math.min(2048, Math.max(1024, s)), c = new OffscreenCanvas(n, n), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, 0, 0, n, n);
    this.gl.deleteTexture(this.a); this.a = this.b; this.b = this.texture(c); this.sizes = [this.sizes[1], s]; this.lods = [this.lods[1], Math.log2(n / 1024)]; this.blend = 0; this.born = performance.now();
  }
  beat(s) { this.pulse = Math.max(this.pulse, s); this.rings.push({ age: 0, s, x: (Math.random() - 0.5) * 0.7, y: (Math.random() - 0.5) * 0.5 }); if (this.rings.length > 3) this.rings.shift(); }
  /** Returns true while something still moves. */
  render(dt, { playing = true, look = 'original', amount = 1, level = 0, dim = 1, haze = 0 } = {}) {
    const gl = this.gl; if (!gl) return false; const k = this.scale * Math.min(1, 1440 / Math.max(1, this.canvas.clientHeight * devicePixelRatio)) * devicePixelRatio, w = Math.round(this.canvas.clientWidth * k), h = Math.round(this.canvas.clientHeight * k); if (w < 2 || h < 2) return false; if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.speed += ((playing ? 1 : 0) - this.speed) * (1 - Math.exp(-dt * 2)); this.time += dt * this.speed * (0.8 + 0.5 * level); this.pulse *= Math.exp(-dt * 4.5); this.blend = this.born ? Math.min(1, (performance.now() - this.born) / FADE) : 1; for (const r of this.rings) r.age += dt; this.rings = this.rings.filter((r) => r.age < 1.6);
    gl.viewport(0, 0, w, h); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.g); gl.activeTexture(gl.TEXTURE0);
    const f = (n, v) => gl.uniform1f(this.u(n), v), e = this.blend; f('time', this.time); f('pulse', this.pulse); f('level', level); f('amount', amount); f('mode', LOOKS[look] ?? 0); f('dim', dim); f('haze', haze); gl.uniform2f(this.u('res'), w, h);
    // Up to a tenth larger is not visible as blur, so such a cover may still fill the screen.
    
    const rg = new Float32Array(12).fill(-1); this.rings.forEach((r, i) => rg.set([r.age, r.s, r.x, r.y], i * 4)); gl.uniform4fv(this.u('ring[0]'), rg);
    const pass = (t, i, veil) => { gl.bindTexture(gl.TEXTURE_2D, t); f('fit', this.sizes[i] * 1.1 >= h ? 1 : this.sizes[i] / h); f('shift', this.lods[i]); f('veil', veil); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    if (e < 1) { pass(this.a, 0, 1); gl.enable(gl.BLEND); pass(this.b, 1, e * e * (3 - 2 * e)); gl.disable(gl.BLEND); } else pass(this.b, 1, 1); return playing || this.speed > 0.01 || this.blend < 1 || this.pulse > 0.01;
  }
}
