// Six ways of drawing the album cover in the player.
import { program } from './glow.js';
const VERT = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
const FRAG = `precision highp float; varying vec2 v;
uniform sampler2D art, glyphs; uniform float mode, time, pulse, px, count;
float hash(vec2 p){ p=fract(p*vec2(233.34,851.73)); p+=dot(p,p+23.45); return fract(p.x*p.y); }
vec3 at(vec2 u){ return texture2D(art, clamp(u,0.002,.998)).rgb; }
vec3 area(vec2 u, float r){ return (at(u)*2.+at(u+vec2(r,0.))+at(u-vec2(r,0.))+at(u+vec2(0.,r))+at(u-vec2(0.,r)))/6.; }
float lum(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
void main(){
  vec3 o;
  if(mode<.5){ o=at((v-.5)*(1.-.012*pulse)+.5); }
  else if(mode<1.5){
    float n=46.; float s=.342,c=.94; mat2 R=mat2(c,-s,s,c);
    vec2 g=R*(v-.5)*n, id=floor(g)+.5; vec2 mid=(id*R)/n+.5;   // v*M is the inverse rotation
    vec3 k=area(mid,.4/n); float l=pow(lum(k),.75);
    float wave=.5+.5*sin(time*1.6+(mid.x+mid.y)*7.);
    float r=(.1+.46*l)*(1.+.10*wave+.22*pulse);
    float e=n/px*1.2; float m=1.-smoothstep(r-e,r+e,length(g-id));
    o=mix(k*.10,min(k*1.25+.03,1.),m);
  } else if(mode<2.5){
    vec2 n=vec2(44.,30.); vec2 id=floor(v*n), f=fract(v*n); vec2 mid=(id+.5)/n;
    vec3 k=area(mid,.35/44.); float l=clamp(pow(lum(k),.8)*1.12+.10*pulse*hash(id),0.,.999);
    float tick=floor(time*3.+hash(id)*20.); if(hash(id+tick)>.965) l=hash(id+tick*1.7);
    float g=floor(l*count); float m=texture2D(glyphs, vec2((g+f.x)/count,f.y)).r;
    o=k*.13+min(k*1.35+.06,1.)*m;
  } else if(mode>4.5){                                    // crossed threads
    float n=24.; vec2 g=v*n, id=floor(g), f=fract(g)-.5; vec3 k=area((id+.5)/n,.4/n); float l=pow(lum(k),.6), e=n/px*1.3;
    float w=.085+.05*l+.03*pulse, a=abs(f.x-f.y)*.7071, b=abs(f.x+f.y)*.7071, ln=max(abs(f.x),abs(f.y)), cut=1.-smoothstep(.40-e,.40+e,ln);
    float t1=(1.-smoothstep(w-e,w+e,a))*cut, t2=(1.-smoothstep(w-e,w+e,b))*cut; float tw=.86+.14*sin((f.x+f.y)*34.), tw2=.86+.14*sin((f.x-f.y)*34.);
    float glint=.8+.35*sin(time*1.4+hash(id)*20.)*step(.6,hash(id+4.)); vec3 c=k*1.35+.03;
    o=k*.10; o=mix(o,c*tw*.72*glint,t1); o=mix(o,o*.45,(1.-smoothstep(w,w+.09,b))*cut); o=mix(o,c*tw2*glint,t2);
  } else if(mode>3.5){                                    // rows of small lamps
    float n=20.; vec2 g=v*n, id=floor(g), f=abs(fract(g)-.5); vec3 k=area((id+.5)/n,.4/n); float d=length(max(f-.16,0.))-.10, e=n/px;
    float wave=.5+.5*sin(time*2.+id.x*.5-id.y*.35), on=.72+.3*wave+.5*pulse*step(.35,hash(id)); float lamp=1.-smoothstep(-e,e,d), halo=exp(-max(d,0.)*9.);
    o=k*.06+k*on*(halo*.55)+min(k*1.3+.02,1.)*on*lamp*.8;
  } else {
    vec2 q=v*8.; vec2 id=floor(q); float big=step(.55,hash(id*1.3+2.)); float n=8.;
    if(big<.5){ n=16.; q=v*16.; id=floor(q); if(hash(id+7.)<.4){ n=32.; q=v*32.; id=floor(q);} }
    vec2 f=fract(q); vec3 k=area((id+.5)/n,.3/n);
    float seed=hash(id+n); float lift=.5+.5*sin(time*(.6+seed)+seed*30.);
    float gap=.045*n/8.; float e=n/px; vec2 b=smoothstep(vec2(gap-e),vec2(gap+e),f)*smoothstep(vec2(gap-e),vec2(gap+e),1.-f);
    o=mix(vec3(.02),k*(.82+.26*lift+.45*pulse*step(.6,seed)),b.x*b.y);
  }
  gl_FragColor=vec4(o,1.);
}`;
const RAMP = " .:-;+=o*x%#&@";
const MODES = { original: 0, halftone: 1, letters: 2, mosaic: 3, lamps: 4, stitches: 5 };
export class Cover {
  constructor(canvas) {
    this.canvas = canvas; this.pulse = 0; this.mode = 'original'; this.time = 0;
    const gl = (this.gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power', preserveDrawingBuffer: false }));
    if (!gl) return;
    this.u = program(gl, VERT, FRAG);
    this.tex = this.texture(0, new ImageData(new Uint8ClampedArray([28, 27, 34, 255]), 1, 1));
    const cw = 32, ch = 48, c = new OffscreenCanvas(cw * RAMP.length, ch), x = c.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, c.width, ch); x.fillStyle = '#fff'; x.font = "700 42px 'JetBrains LL', Consolas, monospace"; x.textAlign = 'center'; x.textBaseline = 'middle';
    [...RAMP].forEach((g, i) => x.fillText(g, i * cw + cw / 2, ch / 2 + 2));
    this.texture(1, x.getImageData(0, 0, c.width, ch));
    gl.uniform1i(this.u('art'), 0); gl.uniform1i(this.u('glyphs'), 1); gl.uniform1f(this.u('count'), RAMP.length);
  }
  texture(unit, src) {
    const gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }
  async set(url) {
    if (!this.gl) return;
    const want = (this.want = url || '');
    let src = new ImageData(new Uint8ClampedArray([28, 27, 34, 255]), 1, 1);
    if (url) { const im = new Image(); im.src = url; try { await im.decode(); src = im; } catch { /* unreadable cover: keep the plain tile */ } }
    if (want !== this.want) return;
    this.gl.deleteTexture(this.tex); this.tex = this.texture(0, src);
  }
  beat(s) { this.pulse = Math.max(this.pulse, s); }
  render(dt, moving) {
    const gl = this.gl; if (!gl) return;
    const s = Math.round(this.canvas.clientWidth * Math.min(2, devicePixelRatio || 1)); if (!s) return;
    if (this.canvas.width !== s || this.canvas.height !== s) { this.canvas.width = this.canvas.height = s; }
    if (moving) this.time += dt; this.pulse *= Math.exp(-dt * 5);
    gl.viewport(0, 0, s, s); gl.uniform1f(this.u('mode'), MODES[this.mode] ?? 0); gl.uniform1f(this.u('time'), this.time); gl.uniform1f(this.u('pulse'), this.pulse); gl.uniform1f(this.u('px'), s);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
