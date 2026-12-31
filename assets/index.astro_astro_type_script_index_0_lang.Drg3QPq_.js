var e=Math.PI/4,t=e=>e*Math.PI/180,n=(e,t,n)=>[t*Math.cos(e),t*Math.sin(e),n];function r(e,t,n){let r=[t[0]-e[0],t[1]-e[1],t[2]-e[2]],i=[n[0]-e[0],n[1]-e[1],n[2]-e[2]],a=[r[1]*i[2]-r[2]*i[1],r[2]*i[0]-r[0]*i[2],r[0]*i[1]-r[1]*i[0]],o=a[0]*e[0]+a[1]*e[1]+a[2]*e[2],s=Math.sign(o)/Math.hypot(a[0],a[1],a[2]);return[a[0]*s,a[1]*s,a[2]*s,o*s]}function i(i=1.2,a=50){let o=.035,s=Math.tan(t(35)),c=(e,t)=>o+(1-e*Math.cos(t))*s,l=[[0,0,1,c(.56,0)]];for(let t=0;t<8;t++){let i=t*e,a=i+e,s=i+e/2,u=n(s,.79,c(.79,e/2));l.push(r(n(i,1,o),u,n(i-e/2,.79,c(.79,e/2))),r(n(i,.56,c(.56,0)),n(a,.56,c(.56,0)),u),r(u,n(i,1,o),n(s,1,o)),r(u,n(a,1,o),n(s,1,o)))}let u=.97,d=o;for(let{facets:e,offset:n,slope:r,innerEdge:i}of[{facets:16,offset:.5,slope:a+8,innerEdge:.74},{facets:16,offset:0,slope:a+2,innerEdge:.4},{facets:8,offset:.5,slope:a-2,innerEdge:0}]){let a=t(r),o=d+u*Math.tan(a);for(let t=0;t<e;t++){let r=(t+n)*2*Math.PI/e;l.push([Math.sin(a)*Math.cos(r),Math.sin(a)*Math.sin(r),-Math.cos(a),o*Math.cos(a)])}d=o-i*Math.tan(a),u=i}for(let e=0;e<32;e++){let t=(e+.5)*Math.PI/16;l.push([Math.cos(t),Math.sin(t),0,.975])}return l.map(([e,t,n,r])=>{let a=e/i,o=Math.hypot(a,t,n);return[a/o,t/o,n/o,r/o]})}function a(e,t,n){let r=e.createProgram();for(let[i,a]of[[e.VERTEX_SHADER,t],[e.FRAGMENT_SHADER,n]]){let t=e.createShader(i);e.shaderSource(t,a),e.compileShader(t),e.attachShader(r,t)}e.linkProgram(r);let i=e.getExtension(`KHR_parallel_shader_compile`);return{program:r,ready:()=>!i||e.getProgramParameter(r,i.COMPLETION_STATUS_KHR),check(){if(e.getProgramParameter(r,e.LINK_STATUS))return;let t=e.getAttachedShaders(r).map(t=>e.getShaderInfoLog(t));throw Error(`Could not build the drawing program: ${e.getProgramInfoLog(r)} ${t.join(` `)}`)}}}var o=1.77,s=e=>e.toFixed(4),c=e=>`
const int N = ${e};
const float IOR = ${s(o)};
uniform vec4 uPlanes[N];
// Always N. Passed in so that Windows does not unroll the loops, which takes it several seconds.
uniform int uFacets;
uniform mat3 uTurn;

float fresnel(float cosI, float eta) {
  float k = 1.0 - eta * eta * (1.0 - cosI * cosI);
  if (k <= 0.0) return 1.0;
  float cosT = sqrt(k);
  float a = (eta * cosI - cosT) / (eta * cosI + cosT);
  float b = (cosI - eta * cosT) / (cosI + eta * cosT);
  return 0.5 * (a * a + b * b);
}

// Where a ray enters and leaves the stone. Returns far - near: negative for a miss.
float cross_(vec3 o, vec3 d, out float near, out vec3 n) {
  near = -1e5;
  n = vec3(0.0);
  float far = 1e5;
  for (int i = 0; i < uFacets; i++) {
    vec4 p = uPlanes[i];
    float nd = dot(p.xyz, d);
    float t = (p.w - dot(p.xyz, o)) / nd;
    if (nd < 0.0) { if (t > near) { near = t; n = p.xyz; } }
    else if (t < far) far = t;
  }
  return far - near;
}

// From inside, travel to the next facet.
float reach(vec3 pos, vec3 d, out vec3 n) {
  float t = 1e5;
  n = vec3(0.0, 0.0, 1.0);
  for (int i = 0; i < uFacets; i++) {
    vec4 p = uPlanes[i];
    float nd = dot(p.xyz, d);
    if (nd > 1e-5) {
      float tt = (p.w - dot(p.xyz, pos)) / nd;
      if (tt < t) { t = tt; n = p.xyz; }
    }
  }
  return max(t, 0.0);
}`,l=e=>`#version 300 es
precision highp float;
precision highp int;
${c(e)}
uniform vec2 uRes;
uniform int uSamples;
uniform int uBounces;
// Where the stone sits: x, y and zoom.
uniform vec3 uView;
// How strongly the stone absorbs red, green and blue per unit of travel.
uniform vec3 uTint;
out vec4 color;

vec3 toSrgb(vec3 c) {
  c = max(c, 0.0);
  return mix(12.92 * c, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

// A black studio: long soft lights, so the facets carry gradients.
vec3 studio(vec3 d) {
  vec2 p = d.xy / (1.0 + abs(d.z));
  float back = d.z < 0.0 ? 0.45 : 1.0;
  vec3 c = vec3(0.10) + 0.75 * smoothstep(-0.5, 1.0, p.y);
  c += 9.0 * smoothstep(0.16, 0.0, abs(p.x * 0.8 + p.y * 0.6 - 0.42)) * smoothstep(0.9, 0.2, abs(p.y));
  c += 5.0 * smoothstep(0.10, 0.0, abs(p.x * 0.9 - p.y * 0.4 + 0.55)) * vec3(0.95, 0.98, 1.05);
  c += 3.0 * smoothstep(0.20, 0.0, length(p - vec2(0.2, -0.65))) * vec3(1.1, 0.95, 0.95);
  return c * back;
}

vec3 insideStone(vec3 pos, vec3 d) {
  vec3 light = vec3(0.0);
  vec3 left = vec3(1.0);
  for (int b = 0; b < uBounces; b++) {
    vec3 n;
    float t = reach(pos, d, n);
    pos += d * t;
    left *= exp(-uTint * t);
    float back = fresnel(dot(d, n), IOR);
    if (back < 1.0) {
      light += left * (1.0 - back) * studio(uTurn * refract(d, -n, IOR));
    }
    left *= back;
    if (max(left.r, max(left.g, left.b)) < 0.01) break;
    d = reflect(d, n);
  }
  return light;
}

// The eye is 5 away. A point at (x, y, z) is seen at xy / (1 - 0.15 z); dust.ts relies on this.
vec4 shade(vec2 at) {
  mat3 inv = transpose(uTurn);
  vec3 o = inv * vec3(at * 0.25, 5.0);
  vec3 d = inv * normalize(vec3(at * 0.75, -5.0));
  float near;
  vec3 n;
  if (cross_(o, d, near, n) <= 0.0) return vec4(0.0);
  float shine = fresnel(-dot(d, n), 1.0 / IOR);
  // Surface glare is held back so the colour inside carries.
  vec3 glare = studio(uTurn * reflect(d, n));
  vec3 c = shine * glare * smoothstep(1.0, 7.0, glare.g) * 0.8 + (1.0 - shine) * insideStone(o + d * near, refract(d, n, 1.0 / IOR));
  c *= 2.6;
  c = c * (1.0 + c * 0.10) / (1.0 + c * 0.55);
  return vec4(toSrgb(c), 1.0);
}

void main() {
  vec4 sum = vec4(0.0);
  for (int s = 0; s < uSamples; s++) {
    vec2 jitter = uSamples == 1 ? vec2(0.0)
      : vec2(fract(float(s) * 0.7549 + 0.12), fract(float(s) * 0.5698 + 0.37)) - 0.5;
    sum += shade((gl_FragCoord.xy + jitter - 0.5 * uRes) / min(uRes.x, uRes.y) * 3.0 / uView.z - uView.xy);
  }
  color = sum / float(uSamples);
}`;function u({spin:e,tilt:t}){let[n,r]=[Math.cos(e),Math.sin(e)],[i,a]=[Math.cos(t),Math.sin(t)],[o,s]=[Math.cos(.42),Math.sin(.42)];return new Float32Array([n*o,i*s+a*r*o,a*s-i*r*o,-n*s,i*o-a*r*s,a*o+i*r*s,r,-a*n,i*n])}async function d(e,t=i()){let n=e.getContext(`webgl2`,{alpha:!0,premultipliedAlpha:!0,antialias:!1});if(!n)return null;let r=a(n,`#version 300 es
void main() {
  gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0);
}`,l(t.length));for(;!r.ready();)await new Promise(e=>setTimeout(e,30));if(n.isContextLost())return null;r.check();let{program:o}=r,s=e=>n.getUniformLocation(o,e),[c,d,f,p,m]=[`uTurn`,`uRes`,`uView`,`uTint`,`uSamples`].map(s);return n.useProgram(o),n.uniform4fv(s(`uPlanes`),new Float32Array(t.flat())),n.uniform1i(s(`uFacets`),t.length),n.uniform1i(s(`uBounces`),8),{draw(t,r,i,a){n.viewport(0,0,e.width,e.height),n.uniformMatrix3fv(c,!1,u(t)),n.uniform2f(d,e.width,e.height),n.uniform3f(f,r.x,r.y,r.zoom),n.uniform3fv(p,i),n.uniform1i(m,a),n.drawArrays(n.TRIANGLES,0,3)},clear(){n.clearColor(0,0,0,0),n.clear(n.COLOR_BUFFER_BIT)}}}var f=(e,t,n)=>e+(t-e)*n,p=(e,t,n)=>{let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)};function m(e,t,n=[]){if(e<=t[0])return 0;for(let r=1;r<t.length;r++)if(e<t[r]){let i=t[r-1]+(n[r-1]??0);return r-1+Math.max(0,e-i)/(t[r]-i)}return t.length-1}var h=e=>Math.min(1.2,Math.max(.62,1.2-.95*(1.72-e))),g=(e,t)=>1-p(.22,.6,Math.abs(t-e)),_=(e,t,n=!0)=>1-(n?p(.12,.34,Math.abs(t-e)):p(.03,.17,Math.abs(t-e))),v=(e,t)=>e>800&&e>t,y=[{name:`Blue sapphire`,title:``,tint:[1.55,.86,.07],middle:[13,28,102],edge:[5,10,44],spark:[.3,.5,1]},{name:`Pink-red spinel`,title:`Spinel`,tint:[.02,1.7,.8],middle:[104,14,62],edge:[36,4,26],spark:[1,.3,.55]},{name:`Padparadscha sapphire`,title:`Padparadscha`,tint:[0,.52,.8],middle:[122,42,34],edge:[44,11,16],spark:[1,.55,.42]},{name:`Yellow sapphire`,title:`Yellow sapphire`,tint:[0,.2,1.9],middle:[104,68,8],edge:[36,21,4],spark:[1,.8,.25]},{name:`Green alexandrite`,title:`Alexandrite`,tint:[1.75,.3,.62],middle:[6,82,64],edge:[2,30,28],spark:[.25,.95,.6]},{name:``,title:``,tint:[1.75,.3,.62],middle:[10,36,98],edge:[4,12,44],spark:[.3,.55,1]}];function b(e){return new Worker(`/ceylon-stones/assets/dust.worker-Du4VbBio.js`,{name:e?.name})}var x=[[81.877,7.093],[81.885,6.979],[81.777,6.61],[81.651,6.431],[81.363,6.225],[81.204,6.162],[81.186,6.181],[81.175,6.15],[81.114,6.12],[80.808,6.036],[80.715,5.958],[80.657,5.958],[80.592,5.924],[80.538,5.944],[80.466,5.941],[80.445,5.971],[80.34,5.971],[80.203,6.025],[80.095,6.132],[80.031,6.267],[80.013,6.361],[79.966,6.466],[79.969,6.535],[79.861,6.807],[79.847,6.89],[79.861,7.012],[79.815,7.18],[79.822,7.206],[79.847,7.123],[79.861,7.167],[79.825,7.211],[79.779,7.603],[79.793,7.603],[79.804,7.66],[79.696,8.099],[79.696,8.219],[79.779,8.351],[79.746,8.281],[79.779,8.259],[79.746,8.205],[79.728,8.111],[79.728,8.08],[79.753,8.055],[79.732,8.013],[79.811,7.986],[79.833,8.003],[79.793,8.074],[79.825,8.136],[79.804,8.229],[79.825,8.266],[79.872,8.538],[79.919,8.58],[79.951,8.741],[79.926,8.801],[79.915,8.938],[80.049,9.026],[80.106,9.193],[80.117,9.306],[80.067,9.333],[80.052,9.391],[80.196,9.473],[80.16,9.521],[80.052,9.597],[80.25,9.524],[80.279,9.494],[80.265,9.467],[80.286,9.453],[80.427,9.5],[80.614,9.446],[80.466,9.529],[80.43,9.517],[80.369,9.531],[80.268,9.61],[80.185,9.649],[80.175,9.624],[80.2,9.598],[80.185,9.585],[80.117,9.636],[80.095,9.644],[80.135,9.603],[80.11,9.609],[79.959,9.686],[79.908,9.769],[79.969,9.815],[80.121,9.82],[80.131,9.777],[80.218,9.757],[80.34,9.629],[80.445,9.576],[80.319,9.673],[80.247,9.755],[80.139,9.799],[80.135,9.815],[80.157,9.823],[80.247,9.826],[80.409,9.617],[80.747,9.359],[80.797,9.294],[80.74,9.301],[80.794,9.251],[80.815,9.239],[80.801,9.264],[80.823,9.271],[80.884,9.146],[80.841,9.156],[80.833,9.143],[80.873,9.126],[80.877,9.104],[80.898,9.117],[80.916,9.061],[80.959,9.018],[80.945,9.001],[80.877,9.041],[80.923,8.992],[80.934,8.965],[80.916,8.943],[80.949,8.933],[80.977,8.98],[81.046,8.882],[81.093,8.852],[81.114,8.8],[81.15,8.778],[81.175,8.698],[81.197,8.705],[81.233,8.651],[81.204,8.611],[81.226,8.617],[81.251,8.546],[81.226,8.541],[81.211,8.573],[81.211,8.508],[81.157,8.535],[81.132,8.501],[81.172,8.521],[81.211,8.472],[81.28,8.467],[81.298,8.477],[81.287,8.501],[81.323,8.516],[81.366,8.482],[81.388,8.364],[81.352,8.405],[81.355,8.362],[81.399,8.339],[81.449,8.128],[81.431,8.102],[81.402,8.192],[81.395,8.136],[81.435,8.094],[81.463,8.116],[81.521,7.999],[81.535,8.013],[81.539,7.986],[81.561,7.999],[81.561,7.959],[81.597,7.917],[81.575,7.89],[81.586,7.856],[81.607,7.832],[81.636,7.836],[81.712,7.731],[81.712,7.712],[81.69,7.706],[81.643,7.755],[81.615,7.76],[81.597,7.726],[81.658,7.724],[81.712,7.65],[81.712,7.623],[81.715,7.643],[81.755,7.614],[81.773,7.569],[81.759,7.505],[81.78,7.473],[81.769,7.457],[81.795,7.466],[81.802,7.41],[81.82,7.476],[81.834,7.466],[81.881,7.327]],S=[{name:`Colombo`,lon:79.862,lat:6.927,left:!0},{name:`Ratnapura`,lon:80.4,lat:6.683,left:!1},{name:`Beruwala`,lon:79.985,lat:6.479,left:!0}],C=(e,t)=>[(e-80.78)*.72*.99,(t-7.88)*.72];x.map(([e,t])=>C(e,t));function w(e,t){let n=e/t;return v(e,t)?{x:n*.4,y:.05,size:Math.min(.6,n*.36)}:{x:.05,y:.39,size:Math.min(.3,n*.65)}}var T=`#version 300 es
precision highp float;
layout(location = 0) in vec3 aStone;
layout(location = 1) in vec3 aMap;
layout(location = 2) in float aRandom;
uniform mat3 uTurn;
uniform vec3 uView, uBox, uSpark;
uniform vec2 uRes, uPointer;
uniform float uFlight, uShow, uTime, uHere, uDot;
out vec3 vColor;

void main() {
  float r = aRandom;
  float go = smoothstep(0.0, 1.0, clamp(uFlight * 1.6 - r * 0.6, 0.0, 1.0));

  // On the stone, seen by the same eye that draws the stone itself.
  vec3 s = uTurn * aStone;
  vec2 onStone = (s.xy / (1.0 - 0.15 * s.z) + uView.xy) * uView.z * min(uRes.x, uRes.y) / 1.5 / uRes.y;

  // On the map, leaning back. Must agree with toScreen in island.ts.
  float cl = ${Math.cos(.5).toFixed(5)}, sl = ${Math.sin(.5).toFixed(5)};
  float high = max(aMap.z, 0.0), sea = max(-aMap.z, 0.0);
  vec3 m = vec3(aMap.x, aMap.y * cl + high * sl, high * cl - aMap.y * sl);
  vec2 onMap = m.xy * uBox.z * 4.6 / (4.2 - m.z) + uBox.xy;

  vec2 p = mix(onStone, onMap, go);
  float loose = 4.0 * go * (1.0 - go);
  p += loose * 0.42 * (0.3 + r) * vec2(sin(r * 91.0 + go * 3.0), cos(r * 57.0 + go * 2.0));

  // The island's lights part around the pointer.
  vec2 away = p - uPointer;
  p += normalize(away + 1e-4) * 0.09 * uHere * go * exp(-dot(away, away) * 40.0);

  gl_Position = vec4(p.x * uRes.y / uRes.x, p.y, 0.0, 1.0);
  gl_PointSize = uDot * (sea > 0.0 ? 1.0 + 0.25 * go : 1.0) * (1.7 + 5.0 * pow(r, 9.0) + loose * 1.5);
  float twinkle = 0.62 + 0.38 * sin(uTime * (1.0 + r * 2.5) + r * 80.0);
  vec3 gem = mix(uSpark, vec3(1.0), 0.7 * pow(r, 3.0));
  vec3 land = mix(vec3(0.15, 0.85, 0.80), vec3(1.0, 0.60, 0.45), smoothstep(0.04, 0.28, aMap.z));
  // Swells roll outwards from the shore.
  float swell = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(sea * 6.0 - uTime * 0.9), 2.0);
  if (sea > 0.0) land = mix(vec3(0.16, 0.42, 1.0), vec3(0.10, 0.62, 0.95), r) * swell * exp(-sea * 0.22) * 1.7;
  // Calm water behind the words: to the left on a wide screen, below on a narrow one.
  float aspect = uRes.x / uRes.y;
  float open = aspect > 1.0 ? smoothstep(-0.5 * aspect, -0.12 * aspect, p.x) : smoothstep(-0.62, -0.42, p.y - uBox.y);
  if (sea > 0.0) land *= mix(0.22, 1.0, open);
  vColor = mix(gem, land, go) * (0.6 + 0.75 * twinkle) * uShow;
}`;(async function(e){let t=t=>e.querySelector(t),n=t(`.stage`),r=t(`.stone`),i=t(`.glow`),o=t(`.dust`),s=t(`.veil`),c=t(`.names`),l=t(`.route path`),x=[...e.querySelectorAll(`.titles b`)],ee=t(`.titles`),E=[],D=[...e.querySelectorAll(`section`)],O=document.documentElement.classList,k=document.documentElement.style,te=await d(r);if(!te)return;let A=i.getContext(`2d`),j=matchMedia(`(prefers-reduced-motion: reduce)`),M=null,N=1,P=1,F=[0],I=[0],L=innerWidth<700?.6:.8,R=0,z=-1,B=0,V=1,H=performance.now(),U=0,W=0,G=!1,K={x:0,y:0,here:0},q={x:0,y:0,here:0},J={on:!1,x:0,y:0,spin:0,tilt:0,speed:0},Y=(e,t)=>{let n=Math.min(devicePixelRatio,2)*t,[r,i]=[Math.round(N*n),Math.round(P*n)];(e.width!==r||e.height!==i)&&([e.width,e.height]=[r,i])},X=()=>{N=n.clientWidth,P=n.clientHeight,F=D.map(e=>e.getBoundingClientRect().top+scrollY),I=D.map(e=>Math.max(0,e.offsetHeight-innerHeight)),Y(o,1),i.width=160,i.height=Math.max(1,Math.round(160*P/N));for(let e of x){e.style.fontSize=`100px`;let t=100*N*.92/e.offsetWidth;e.style.fontSize=`${Math.min(t,P*.3)}px`}let e=S.map(e=>function(e,t,n,r){let[i,a]=C(e,t),o=w(n,r),s=4.6/(4.2+a*Math.sin(.5)),c=i*o.size*s+o.x,l=a*Math.cos(.5)*o.size*s+o.y;return[n/2+c*r/2,r/2-l*r/2]}(e.lon,e.lat,N,P));[...c.querySelectorAll(`b`)].forEach((t,n)=>{t.style.transform=`translate(${e[n][0]}px, ${e[n][1]}px)`}),l.setAttribute(`d`,`M${[...e,e[0]].map(e=>e.map(e=>e.toFixed(1)).join(` `)).join(`L`)}`)},Z=()=>{!W&&!G&&(U=performance.now(),W=requestAnimationFrame(ne))},Q=()=>{H=performance.now(),Z()};function ne(e){W=0;let t=e-U,n=Math.min(Math.max(t,0),100);U=e;let a=j.matches,u=e=>1-Math.exp(-n/e),d=m(scrollY,F,I),b=a?Math.round(d):d;z=a||z<0?b:f(z,b,u(140)),Math.abs(z-b)<8e-4&&(z=b),(V=a?0:f(V,+(e-H<4500),u(700)))<.01&&(V=0),B+=n/1e3*V,q.x=f(q.x,a?0:K.x,u(200)),q.y=f(q.y,a?0:K.y,u(200)),q.here=f(q.here,a?0:K.here,u(200)),J.on||(J.spin+=J.speed*n,J.speed*=Math.exp(-n/420),Math.abs(J.speed)<2e-5&&(J.speed=0),J.tilt*=Math.exp(-n/900));let S=z===b&&V===0&&!J.on&&J.speed===0&&Math.abs(J.tilt)<.002&&(a||Math.abs(q.x-K.x)+Math.abs(q.y-K.y)+Math.abs(q.here-K.here)<.004);n>26&&t<400?R+=1:R=Math.max(0,R-.5),R>10&&L>.3&&(L*=.8,R=0);let C=function(e,t,n){let r=v(t,n),i=p(0,1,e),a=Math.exp(f(Math.log(4.2),Math.log(r?h(t/n):.98),i)),o=e<4?i*Math.cos(Math.max(0,e-1)*Math.PI):f(-1,0,p(4,5,e)),s=a*Math.min(t,n)/3;return{view:{x:r?o*t*.18/s:0,y:r?0:i*n*.2/s,zoom:a},out:i,spin:e*1.25,tilt:f(.12,.35,i),stone:1-p(4.12,4.42,e),dust:p(4.02,4.25,e),names:p(4.86,5,e),flight:Math.min(1,Math.max(0,(e-4.25)/.65)),veil:1-p(.2,.75,e)}}(z,N,P),w=function(e){let t=Math.min(y.length-2,Math.max(0,Math.floor(e))),n=p(.2,.85,e-t),r=(e,t)=>[f(e[0],t[0],n),f(e[1],t[1],n),f(e[2],t[2],n)],[i,a]=[y[t],y[t+1]];return{tint:r(i.tint,a.tint),middle:r(i.middle,a.middle),edge:r(i.edge,a.edge),spark:r(i.spark,a.spark)}}(z);k.setProperty(`--royal`,`rgb(${w.middle.map(Math.round)})`),k.setProperty(`--deep`,`rgb(${w.edge.map(Math.round)})`);let T=C.out,G=N/P,X={spin:B*.09*f(.25,1,T)+C.spin+J.spin+q.x/G*.25*f(.25,1,T),tilt:C.tilt+J.tilt+Math.sin(B*.3)*.06*f(.3,1,T)-q.y*.2*f(.3,1,T)};C.stone>0&&(Y(r,S?Math.min(1,L*1.3):L),te.draw(X,C.view,w.tint,S?4:1),A.globalCompositeOperation=`copy`,A.drawImage(r,0,0,i.width,i.height)),r.style.opacity=String(C.stone),i.style.opacity=String(C.stone*.55),s.style.opacity=String(C.veil);let Z=Math.max(0,scrollY-F[5]);M?.draw({turn:X,view:C.view,spark:w.spark,flight:C.flight,show:C.dust,time:B,pointer:q,past:Z});let Q=`translateY(${-function(e,t,n){let r=m(e,t,n),i=Math.floor(r);return i>=5?0:Math.min(n[i],Math.max(0,e-t[i]))*(1-p(0,.5,r-i))}(scrollY,F,I)}px)`;for(let e of[r,i,o,ee])e.style.transform!==Q&&(e.style.transform=Q);c.style.opacity=M?String(C.names):`0`,c.style.transform=`translateY(${-Z}px)`,l.style.strokeDashoffset=String(1-C.names),D.forEach((e,t)=>{let n=_(t,d,v(N,P));E[t]!==n&&(E[t]=n,e.style.opacity=String(n),e.style.setProperty(`--in`,String(a?1:n)))}),x.forEach((e,t)=>{let n=g(t+1,z);e.style.opacity=String(Math.max(.004,n)),n>0&&(e.style.transform=`translateX(calc(-50% + ${(t+1-z)*N*.45}px))`)}),O.add(`live`),S||(W=requestAnimationFrame(ne))}let re=e=>{e.preventDefault(),G=!0,cancelAnimationFrame(W),O.remove(`live`,`mapped`),k.removeProperty(`--royal`),k.removeProperty(`--deep`);for(let e of D)e.style.opacity=``,e.style.removeProperty(`--in`)};r.addEventListener(`webglcontextlost`,re),o.addEventListener(`webglcontextlost`,re),addEventListener(`scroll`,Q,{passive:!0}),new ResizeObserver(()=>{X(),Q()}).observe(e),addEventListener(`resize`,()=>{X(),Q()}),j.addEventListener(`change`,Q),addEventListener(`pointermove`,e=>{if(e.pointerType===`mouse`&&(K.x=(e.clientX*2-N)/P,K.y=1-e.clientY*2/P,K.here=1),J.on){let t=(e.clientX-J.x)*Math.PI/Math.min(N,900);J.spin+=t,J.speed=j.matches?0:f(J.speed,t/16,.4),J.tilt=Math.max(-.9,Math.min(.9,J.tilt+(e.clientY-J.y)*Math.PI/900)),[J.x,J.y]=[e.clientX,e.clientY]}Q()}),document.addEventListener(`pointerleave`,()=>{K.here=0,Q()}),e.addEventListener(`pointerdown`,e=>{e.button===0&&e.target.matches(`section, .home`)&&(Object.assign(J,{on:!0,x:e.clientX,y:e.clientY,speed:0}),O.add(`holding`))});for(let e of[`pointerup`,`pointercancel`,`blur`])addEventListener(e,()=>{J.on&&(J.on=!1,O.remove(`holding`),Q())});X(),Q(),document.fonts.ready.then(()=>{X(),Q()});let $=new b;$.onmessage=({data:e})=>{$.terminate(),G||((M=function(e,t){let n=e.getContext(`webgl2`,{alpha:!0,premultipliedAlpha:!0,antialias:!1});if(!n)return null;let r=a(n,T,`#version 300 es
precision mediump float;
in vec3 vColor;
out vec4 color;
void main() {
  float a = smoothstep(1.0, 0.1, length(gl_PointCoord - 0.5) * 2.0);
  color = vec4(vColor * a, a * 0.4 * min(1.0, max(vColor.r, max(vColor.g, vColor.b)) * 2.0));
}`);r.check();let{program:i}=r;n.useProgram(i),n.bindBuffer(n.ARRAY_BUFFER,n.createBuffer()),n.bufferData(n.ARRAY_BUFFER,t,n.STATIC_DRAW);for(let[e,t,r]of[[0,3,0],[1,3,3],[2,1,6]])n.enableVertexAttribArray(e),n.vertexAttribPointer(e,t,n.FLOAT,!1,28,r*4);n.enable(n.BLEND),n.blendFunc(n.ONE,n.ONE_MINUS_SRC_ALPHA),n.clearColor(0,0,0,0);let o=e=>n.getUniformLocation(i,e),s=Object.fromEntries([`uTurn`,`uView`,`uBox`,`uSpark`,`uRes`,`uPointer`,`uFlight`,`uShow`,`uTime`,`uHere`,`uDot`].map(e=>[e,o(e)]));return{draw({turn:r,view:i,spark:a,flight:o,show:c,time:l,pointer:d,past:f}){let{width:p,height:m,clientWidth:h,clientHeight:g}=e;if(n.viewport(0,0,p,m),n.clear(n.COLOR_BUFFER_BIT),c<=0)return;let _=w(h,g);n.uniformMatrix3fv(s.uTurn,!1,u(r)),n.uniform3f(s.uView,i.x,i.y,i.zoom),n.uniform3f(s.uBox,_.x,_.y+f*2/g,_.size),n.uniform3fv(s.uSpark,a),n.uniform2f(s.uRes,p,m),n.uniform2f(s.uPointer,d.x,d.y),n.uniform1f(s.uHere,d.here),n.uniform1f(s.uFlight,o),n.uniform1f(s.uShow,c),n.uniform1f(s.uTime,l),n.uniform1f(s.uDot,m/g),n.drawArrays(n.POINTS,0,t.length/7)}}}(o,e))&&O.add(`mapped`),Q())},$.postMessage(innerWidth<700?26e3:56e3)})(document.querySelector(`.home`));