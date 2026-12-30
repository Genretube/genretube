/* The scene at the top. The genretube logo is a piece of glass over a wall of grey slop, and through it the same wall
   is good videos in colour. Each row has its own set, so the same one never sits next to itself. On a laptop the glass leans towards the mouse. Plain WebGL2, no libraries. Nothing here follows
   the scroll. */
(() => {
'use strict';
const root = document.documentElement, still = matchMedia('(prefers-reduced-motion:reduce)').matches, C = document.getElementById('scene'); if (!C) return;
const gl = C.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
if (!gl) { root.classList.add('nogl'); return; }

const V = '#version 300 es\nprecision highp float;\n', COL = 'const vec3 LC[4]=vec3[4](vec3(.243,.651,1.),vec3(.169,.702,.651),vec3(.91,.69,.29),vec3(.91,.412,.29));';
const SHAPE = `float tri(vec2 p){const vec2 a=vec2(-.5,-.96),b=vec2(-.5,.96),c=vec2(.96,0.);vec2 e0=b-a,e1=c-b,e2=a-c,v0=p-a,v1=p-b,v2=p-c;
 vec2 q0=v0-e0*clamp(dot(v0,e0)/dot(e0,e0),0.,1.),q1=v1-e1*clamp(dot(v1,e1)/dot(e1,e1),0.,1.),q2=v2-e2*clamp(dot(v2,e2)/dot(e2,e2),0.,1.);
 float s=sign(e0.x*e2.y-e0.y*e2.x);vec2 d=min(min(vec2(dot(q0,q0),s*(v0.x*e0.y-v0.y*e0.x)),vec2(dot(q1,q1),s*(v1.x*e1.y-v1.y*e1.x))),vec2(dot(q2,q2),s*(v2.x*e2.y-v2.y*e2.x)));return -sqrt(d.x)*sign(d.y);}
float sm(float a,float b,float k){float h=clamp(.5+.5*(a-b)/k,0.,1.);return mix(b,a,h)+k*h*(1.-h);}
float sd(vec3 p){return sm(tri(p.xy)-.20,abs(p.z)-.36,.125);}
vec3 nr(vec3 p){vec2 e=vec2(.012,-.012);return normalize(e.xyy*sd(p+e.xyy)+e.yyx*sd(p+e.yyx)+e.yxy*sd(p+e.yxy)+e.xxx*sd(p+e.xxx));}`;
const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, V + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const k = gl.getActiveUniform(p, i).name; u[k] = gl.getUniformLocation(p, k); } return { p, u }; };

const FULL_V = 'uniform float A;out vec2 w;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;w=p*vec2(A,1.);gl_Position=vec4(p,0.,1.);}';
/* one wall, two contents. Slop outside the glass, good videos inside it, card for card in the same place */
const WALL = `uniform sampler2D T;uniform float t;uniform vec2 cs;
vec3 wall(vec2 p,vec2 gx,vec2 gy,float good){const mat2 Q=mat2(.9744,.2250,-.2250,.9744);p=Q*p;gx=Q*gx;gy=Q*gy;vec2 g=cs+.024-.012*good;float j=floor(p.y/g.y),dir=mod(j,2.)<.5?1.:-1.,x=p.x-t*.034*dir+j*g.x*.37,i=floor(x/g.x);
 vec2 l=vec2(x-(i+.5)*g.x,p.y-(j+.5)*g.y),e=abs(l)-cs*.5+cs.x*.055;float d=length(max(e,0.))+min(max(e.x,e.y),0.)-cs.x*.055,aa=length(gx)*.8,cov=1.-smoothstep(-aa,aa,d);
 const float V[16]=float[16](0.,8.,13.,6.,2.,17.,1.,12.,15.,9.,3.,14.,4.,10.,18.,7.);float h=floor(j*.5),id=good>.5?V[int(mod(j,4.)*4.+mod(i,4.))]:dir>0.?21.+mod(i+h*2.,4.):25.+mod(i+h,3.);vec2 uv=l/cs+.5;uv.y=1.-uv.y;vec2 k=vec2(480.,270.)/2048.,cell=vec2(mod(id,4.),floor(id/4.));
 return textureGrad(T,(cell+clamp(uv,vec2(.006,.01),vec2(.994,.99)))*k,gx/cs*k,gy/cs*k).rgb*cov;}`;
const WALL_F = `in vec2 w;out vec4 o;${WALL}
void main(){vec3 c=wall(w,dFdx(w),dFdy(w),0.);float L=dot(c,vec3(.3,.59,.11));o=vec4(vec3(L)*vec3(.42,.425,.445),1.);}`;
const GLASS_V = 'uniform float A,R;uniform vec2 P;out vec2 q;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;q=p*2.+vec2(.23,0.);gl_Position=vec4((P.x+q.x*R)/A,P.y+q.y*R,0.,1.);}';
const GLASS_F = `in vec2 q;out vec4 o;uniform mat3 M;uniform vec2 P;uniform float px,R;${COL}${WALL}
${SHAPE}
vec3 env(vec3 d){vec3 c=vec3(.03);c+=vec3(1.)*smoothstep(.70,.97,dot(d,normalize(vec3(-.45,.78,.44))));c+=vec3(.6,.66,.76)*smoothstep(.30,.0,abs(d.x-.62))*smoothstep(-.3,.6,d.y)*.8;
 float s=d.y;for(int k=0;k<4;k++)c+=LC[k]*exp(-pow((s-(1.5-float(k))*.42)/.24,2.))*smoothstep(.0,.85,d.x)*.9;return c;}
void main(){float far=tri(q)-.2,sh=1.-smoothstep(-.05,.62,far);sh*=sh*.8;if(far>.27){o=vec4(0.,0.,0.,sh);return;}
 vec3 ro=transpose(M)*vec3(q,3.),rd=transpose(M)*vec3(0.,0.,-1.);float s=2.2,d=1.,m=9.,cl=s;for(int i=0;i<40;i++){d=sd(ro+rd*s);if(d<m){m=d;cl=s;}if(d<.002||s>4.)break;s+=d*.94;}s=cl;
 float a=1.-smoothstep(0.,px*1.8,m-.002);if(a<=0.){o=vec4(0.,0.,0.,sh);return;}
 vec3 p=ro+rd*s,n=nr(p),r=reflect(rd,n);float g=1.-max(dot(-rd,n),0.),side=smoothstep(.45,.95,1.-abs(n.z)),lit=mix(1.,.16+.84*pow(.5+.5*sin(p.x*2.1+p.y*1.7+1.2),2.),side),fr=(.035+.80*pow(g,4.6))*lit;
 vec3 i=refract(rd,n,1./1.42);float k=.04;vec3 pi=p-n*.03;for(int j=0;j<20;j++){float e=-sd(pi+i*k);if(e<.004)break;k+=max(e,.02);}
 vec3 x=pi+i*k,n2=-nr(x),X=M*x,c=vec3(0.);float ior[3]=float[3](1.385,1.42,1.455);vec2 gx=vec2(px*R,0.),gy=vec2(0.,px*R);
 for(int j=0;j<3;j++){vec3 e=refract(i,n2,ior[j]);if(dot(e,e)<.01){c[j]=env(M*reflect(i,n2))[j]*.7*lit;continue;}e=M*e;if(e.z>-.12){c[j]=env(e)[j]*.7*lit;continue;}vec2 h=X.xy+e.xy*min((-.50-X.z)/e.z,1.1);float b=1.+3.*length(e.xy);c[j]=wall(P+h*R,gx*b,gy*b,1.)[j]*1.04+.035;}
 c=c*(1.-fr)*(1.-.25*pow(g,1.5))+env(M*r)*fr*1.2+vec3(.9,.95,1.)*pow(g,2.6)*.22*lit;
 o=vec4(mix(vec3(0.),c,a),a+(1.-a)*sh);}`;

let wallP, glass; try { wallP = prog(FULL_V, WALL_F); glass = prog(GLASS_V, GLASS_F); } catch (e) { root.classList.add('nogl'); return; }
gl.bindVertexArray(gl.createVertexArray());

/* img/wall.webp: 21 genres, then the 7 made-up slop thumbnails, four to a row */
const tex = gl.createTexture(), at = document.createElement('canvas'); at.width = at.height = 2048; const ax = at.getContext('2d');

/* the glass takes the room the words leave: under them on a phone, beside them on a laptop */
let W = 0, H = 0, A = 1, q = 1, G = null; const wide = matchMedia('(min-width:900px)');
function size() {
  const b = C.getBoundingClientRect(); if (!b.width) return; const dpr = Math.max(1.5, Math.min(devicePixelRatio || 1, b.width < 700 ? 1.8 : 1.5)) * q; W = Math.round(b.width * dpr); H = Math.round(b.height * dpr); if (C.width !== W || C.height !== H) { C.width = W; C.height = H; } A = W / H;
  const e = C.parentElement, u = 2 / b.height, box = k => e.querySelector(k).getBoundingClientRect();
  if (wide.matches) { const x0 = box('.h1').right - b.left + b.width * .026, x1 = b.width - Math.min(60, b.width * .024), R = Math.min((x1 - x0) * u / 1.86, 2 * .82 / 2.32); G = { tall: 0, R, P: [(x0 + x1) / 2 * u - A - .23 * R, -.03], cs: [.62, .34875] }; }
  else { const a = box('.tx').bottom - b.top, z = box('.go').top - b.top, R = Math.min((z - a) * u * .92 / 2.32, A * .80); G = { tall: 1, R, P: [-.23 * R, 1 - (a + z) / 2 * u - .012], cs: [A * .86, A * .48375] }; }
}
let mx = 0, my = 0, gx = 0, gy = 0;   // where the mouse is from the glass, -1 to 1, and the glass easing after it
if (!still && matchMedia('(hover:hover)').matches) { const e = C.parentElement; e.addEventListener('pointermove', v => { if (v.pointerType !== 'mouse' || !G || G.tall) return; const b = C.getBoundingClientRect(), u = 2 / b.height; mx = Math.max(-1, Math.min(1, ((v.clientX - b.left) * u - A - G.P[0] - .23 * G.R) / .9)); my = Math.max(-1, Math.min(1, (1 - (v.clientY - b.top) * u - G.P[1]) / .8)); }, { passive: true }); e.addEventListener('pointerleave', () => { mx = my = 0; }); }
function rot(t) { const f = Math.sin(t * .34) * .17 - gy * .20, g = Math.sin(t * .23) * .15 - .02 + gx * .26, cf = Math.cos(f), sf = Math.sin(f), cg = Math.cos(g), sg = Math.sin(g); return [cg, sg * sf, -sg * cf, 0, cf, sf, sg, -cg * sf, cg * cf]; }
function frame(t) {
  if (!G) return; gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.bindTexture(gl.TEXTURE_2D, tex); gx += (mx - gx) * .045; gy += (my - gy) * .045; const P = G.tall ? G.P : [G.P[0] + gx * .035 + Math.sin(t * .21) * .012, G.P[1] + gy * .05 + Math.sin(t * .29) * .015];
  let u = wallP.u; gl.useProgram(wallP.p); gl.uniform1f(u.A, A); gl.uniform1i(u.T, 0); gl.uniform1f(u.t, t); gl.uniform2fv(u.cs, G.cs); gl.drawArrays(gl.TRIANGLES, 0, 3);
  u = glass.u; gl.useProgram(glass.p); gl.uniform1f(u.A, A); gl.uniform1f(u.R, G.R); gl.uniform2fv(u.P, P); gl.uniform1i(u.T, 0); gl.uniform1f(u.t, t); gl.uniform2fv(u.cs, G.cs); gl.uniform1f(u.px, 2 / (H * G.R)); gl.uniformMatrix3fv(u.M, false, rot(t)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}

/* start, and rest when out of sight */
let T = 46, last = 0, on = false, seen = true, raf = 0, slow = 0, cnt = 0;
function loop(now) { raf = 0; if (!seen || !on) return; const d = last ? now - last : 16; last = now; T += Math.min(d, 60) / 1000; frame(T); if (d < 200) { slow += d; if (++cnt === 60) { if (slow / 60 > 25 && q > .55) { q *= .8; size(); } slow = cnt = 0; } } raf = requestAnimationFrame(loop); }   // a slow phone draws fewer pixels, not fewer frames
const go = () => { if (still) { size(); frame(T); return; } if (!raf && on && seen) { last = 0; raf = requestAnimationFrame(loop); } };
new IntersectionObserver(e => { seen = e[0].isIntersecting; go(); }).observe(C);
new ResizeObserver(() => { size(); if (on && (still || !seen)) frame(T); }).observe(C);
C.addEventListener('webglcontextlost', e => { e.preventDefault(); on = false; root.classList.add('nogl'); });
const im = new Image(); im.onload = () => { ax.drawImage(im, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, at); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  size(); on = true; frame(T); C.classList.add('on'); go(); }; im.onerror = () => root.classList.add('nogl'); im.src = 'img/wall.webp';
window.GTscene = t => { T = t; frame(t); };
})();
