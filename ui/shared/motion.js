// Moving cover art. The still cover is given a rough depth map (bright, central parts come forward),
// then a slow camera drifts around it. The sides are filled with a mirrored copy that melts out of focus.
import { COMMON, LOOKS } from './looks.js';
import { knobValues } from './knobs.js';
const VERT = '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FRAG = `#version 300 es
precision highp float; out vec4 outc;
uniform sampler2D art, glyphs; uniform vec2 res; uniform float time, veil, fit, shift, pulse, level, amount, count, dim, haze, k[8]; uniform vec4 ring[3]; uniform vec3 tone[3];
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
// The bare cover, cheap enough to look at several times.
vec3 bare(vec2 q){ q*=.955; return tap(vec2(q.x+.5,.5-q.y),max(smoothstep(.02,.42,max(abs(q.x)-.5,0.))*6.2,haze*6.6)); }
/*LOOK*/
void main(){
  vec2 q=(gl_FragCoord.xy-res*.5)/res.y; vec3 o=look(q)*dim; o+=(hash(gl_FragCoord.xy+fract(time))-.5)/110.;
  outc=vec4(clamp(o,0.,1.),veil);
}`;
const FADE = 450;                                                 // milliseconds from one cover to the next
const RAMP = ' .:-;+=o*x%#&@';
export { LOOKS };
const hex = (c) => [1, 3, 5].map((i) => (parseInt(String(c || '#888888').slice(i, i + 2), 16) || 0) / 255);

export class MotionArt {
  constructor(canvas, scale = 1) {
    this.canvas = canvas; this.scale = scale; this.time = 0; this.pulse = 0; this.blend = 1; this.sizes = [2048, 2048]; this.lods = [0, 0]; this.rings = []; this.url = null; this.speed = 0;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.gl = null; }); canvas.addEventListener('webglcontextrestored', () => { this.start(); const u = this.url; this.url = null; this.set(u); }); this.start();
  }
  start() {
    const gl = (this.gl = this.canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' })); if (!gl) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); this.programs = {}; this.building = null;
    const blank = new OffscreenCanvas(4, 4), bx = blank.getContext('2d'); bx.fillStyle = '#0d0c12'; bx.fillRect(0, 0, 4, 4); this.a = this.texture(blank); this.b = this.texture(blank);
    const cw = 32, ch = 48, c = new OffscreenCanvas(cw * RAMP.length, ch), x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, ch); x.fillStyle = '#fff'; x.font = "700 42px 'JetBrains LL',Consolas,monospace"; x.textAlign = 'center'; x.textBaseline = 'middle'; [...RAMP].forEach((g, i) => x.fillText(g, i * cw + cw / 2, ch / 2 + 2)); this.g = this.texture(c, false);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); this.par = gl.getExtension('KHR_parallel_shader_compile'); this.use('original');
  }
  /** Switch to a look. A new one is built in the background, and the picture before it stays until it is ready. */
  use(look) {
    const gl = this.gl; if (!LOOKS[look]) look = 'original'; let p = this.programs[look];
    if (!p) { p = this.programs[look] = { id: gl.createProgram() }; p.parts = [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG.replace('/*LOOK*/', () => COMMON + LOOKS[look])]].map(([t, src]) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p.id, s); return s; }); gl.bindAttribLocation(p.id, 0, 'p'); gl.linkProgram(p.id); }
    if (!p.ok) {
      if (p.bad) return look === 'original' ? false : this.use('original'); if (this.par && this.now && !gl.getProgramParameter(p.id, this.par.COMPLETION_STATUS_KHR)) { this.pending = true; return true; }
      if (!gl.getProgramParameter(p.id, gl.LINK_STATUS)) { p.bad = true; console.error(`Cover look "${look}" unavailable: ` + (p.parts.map((s) => gl.getShaderInfoLog(s)).join(' ') || gl.getProgramInfoLog(p.id))); return look === 'original' ? false : this.use('original'); }
      p.ok = true; const at = {}; p.u = (n) => (at[n] === undefined ? (at[n] = gl.getUniformLocation(p.id, n)) : at[n]); gl.useProgram(p.id); gl.uniform1i(p.u('art'), 0); gl.uniform1i(p.u('glyphs'), 1); gl.uniform1f(p.u('count'), RAMP.length); this.now = null;
    }
    this.pending = false; if (this.now !== p) { this.now = p; this.name = look; gl.useProgram(p.id); this.u = p.u; } return true;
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
  render(dt, { playing = true, look = 'original', amount = 1, level = 0, dim = 1, haze = 0, knobs = null, colors = null } = {}) {
    const gl = this.gl; if (!gl) return false; const k = this.scale * Math.min(1, 1440 / Math.max(1, this.canvas.clientHeight * devicePixelRatio)) * devicePixelRatio, w = Math.round(this.canvas.clientWidth * k), h = Math.round(this.canvas.clientHeight * k); if (w < 2 || h < 2) return false; if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.speed += ((playing ? 1 : 0) - this.speed) * (1 - Math.exp(-dt * 2)); this.time += dt * this.speed * (0.8 + 0.5 * level); this.pulse *= Math.exp(-dt * 4.5); this.blend = this.born ? Math.min(1, (performance.now() - this.born) / FADE) : 1; for (const r of this.rings) r.age += dt; this.rings = this.rings.filter((r) => r.age < 1.6);
    if (!this.use(look)) return false; gl.viewport(0, 0, w, h); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.g); gl.activeTexture(gl.TEXTURE0);
    const f = (n, v) => gl.uniform1f(this.u(n), v), e = this.blend; f('time', this.time); f('pulse', this.pulse); f('level', level); f('amount', amount); const kv = new Float32Array(8); kv.set(knobValues(this.name, knobs)); gl.uniform1fv(this.u('k[0]'), kv); const tones = colors?.length ? [0, 1, 2].map((i) => hex(colors[i] || colors[0])) : [[1, 0.42, 0.4], [0.45, 0.35, 1], [0.2, 0.8, 0.6]]; gl.uniform3fv(this.u('tone[0]'), new Float32Array(tones.flat())); f('dim', dim); f('haze', haze); gl.uniform2f(this.u('res'), w, h);
    // Up to a tenth larger is not visible as blur, so such a cover may still fill the screen.
    
    const rg = new Float32Array(12).fill(-1); this.rings.forEach((r, i) => rg.set([r.age, r.s, r.x, r.y], i * 4)); gl.uniform4fv(this.u('ring[0]'), rg);
    const pass = (t, i, veil) => { gl.bindTexture(gl.TEXTURE_2D, t); f('fit', this.sizes[i] * 1.1 >= h ? 1 : this.sizes[i] / h); f('shift', this.lods[i]); f('veil', veil); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    if (e < 1) { pass(this.a, 0, 1); gl.enable(gl.BLEND); pass(this.b, 1, e * e * (3 - 2 * e)); gl.disable(gl.BLEND); } else pass(this.b, 1, 1); return playing || this.pending || this.speed > 0.01 || this.blend < 1 || this.pulse > 0.01;
  }
}
