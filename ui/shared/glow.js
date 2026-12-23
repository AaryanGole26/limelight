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
  return (n) => (cache[n] ??= gl.getUniformLocation(p, n));
}

export class Glow {
  constructor(canvas, scale = 0.5) {
    this.canvas = canvas; this.scale = scale;
    this.colors = [[1, 1, 1], [1, 1, 1], [1, 1, 1]]; this.level = 0; this.phase = 0; this.shown = 0;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.gl = null; });
    canvas.addEventListener('webglcontextrestored', () => this.start());
    this.start();
  }
  start() {
    this.gl = this.canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
    if (this.gl) this.u = program(this.gl, VERT, FRAG);
  }
  /** o: {on, colors[3] hex, motion, thickness, spread, brightness, level, beats:[{age,strength}]} */
  render(dt, o) {
    const gl = this.gl; if (!gl) return;
    this.shown += ((o.on ? 1 : 0) - this.shown) * (1 - Math.exp(-dt * 3));
    if (!o.on && this.shown < 0.004) { if (!this.blank) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); this.blank = true; } return; }
    this.blank = false;
    const w = Math.max(2, Math.round(this.canvas.clientWidth * this.scale)), h = Math.max(2, Math.round(this.canvas.clientHeight * this.scale));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    const ease = this.ready ? 1 - Math.exp(-dt * 1.8) : 1; this.ready = true;
    o.colors.map(rgb).forEach((c, i) => c.forEach((v, k) => { this.colors[i][k] += (v - this.colors[i][k]) * ease; }));
    const beat = o.motion === 'beat';
    const rush = o.motion === 'rush' ? 3.2 * Math.exp(-(o.since ?? 9) / 1.4) : 0;           // fast at the start of a song, then calm
    this.spin = (this.spin || 0) + (o.motion === 'rush' ? dt * (0.12 + rush) : o.motion === 'beat' ? dt * 0.1 * (o.level || 0) : 0);
    if (o.motion !== 'still') this.phase += dt * (beat ? 0.7 + (o.level || 0) * 1.4 : 0.7);
    this.level += ((beat ? o.level || 0 : 0) - this.level) * (1 - Math.exp(-dt * 10));
    gl.viewport(0, 0, w, h);
    gl.uniform2f(this.u('res'), w, h); gl.uniform1f(this.u('time'), this.phase); gl.uniform1f(this.u('spin'), this.spin || 0); gl.uniform1f(this.u('surge'), Math.min(1, rush / 3.2)); gl.uniform1f(this.u('thick'), o.thickness);
    gl.uniform1f(this.u('spread'), o.spread); gl.uniform1f(this.u('bright'), o.brightness * this.shown); gl.uniform1f(this.u('level'), this.level);
    gl.uniform1f(this.u('radius'), 0.03); gl.uniform1f(this.u('share'), o.two ? o.share : 0.5); gl.uniform1f(this.u('two'), o.two ? 1 : 0);
    this.colors.forEach((c, i) => gl.uniform3fv(this.u('c' + i), c));
    const b = new Float32Array(8).fill(-1);
    if (beat) (o.beats || []).slice(-4).forEach((x, i) => { b[i * 2] = x.age; b[i * 2 + 1] = x.strength; });
    gl.uniform2fv(this.u('beat[0]'), b);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
