// Escenarios 3D de Refugio: mar, bosque, tormenta, noche, nieve y altamar (barca en la tormenta).
// Todo es procedural (generado por código y shaders), pensado para correr fluido en Meta Quest.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Uniforms compartidos por todos los efectos
export const G = {
  uTime: { value: 0 },
  uCam: { value: new THREE.Vector3() },
  uScaleH: { value: 1000 },
  uCal: { value: 1 },   // 1 = detalle completo, 0 = máximo FPS
};

// ---------- utilidades de ruido (JS) ----------
function hash(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z, oct = 4) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < oct; i++) { s += a * vnoise(x * f, z * f); f *= 2.03; a *= 0.5; } return s; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- GLSL compartido ----------
const RUIDO_GLSL = /* glsl */`
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float h31(vec3 p){ p=fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),u.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x), u.y); }
float fbm4(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<4;i++){ s+=a*n2(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; } return s; }
float fbm2(vec2 p){ return 0.62*n2(p) + 0.38*n2(p*2.03+vec2(1.7,9.2)); }
`;
const CIELO_UNIFORMS_GLSL = /* glsl */`
uniform vec3 uTop, uHorizon, uBottom, uSunDir, uSunColor, uCloudColor, uFlashDir;
uniform float uSunInt, uStars, uClouds, uAurora, uTime, uAR, uFlash, uCloudSpeed, uCloudLow, uCal, uCortina;
uniform vec4 uVentanas[40];
`;
// El cielo "horneado": se pinta una sola vez por escenario en un cubo de 6 imágenes (como una foto 360)
// y luego solo se lee. Así podemos usar nubes mucho más detalladas sin que cueste nada mientras juegas.
const ENV_GLSL = /* glsl */`
uniform samplerCube uEnv;
uniform float uRot;
vec3 rotY(vec3 v, float a){ float c = cos(a), s = sin(a); return vec3(c * v.x - s * v.z, v.y, s * v.x + c * v.z); }
`;

// ---------- cielo ----------
// Pintura del cielo de alta calidad (solo corre al cambiar de escenario).
const cieloHornoFrag = /* glsl */`precision highp float; varying vec3 vDir;
${CIELO_UNIFORMS_GLSL} ${RUIDO_GLSL}
float fbm6(vec2 p){ float s = 0.0, a = 0.5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 6; i++) { s += a * n2(p); p = m * p + vec2(1.7, 9.2); a *= 0.5; } return s; }
void main(){
  vec3 d = normalize(vDir);
  float h = d.y, hh = max(h, 0.0);
  // degradado del cielo + bruma brillante en el horizonte
  vec3 col = mix(uHorizon, uTop, pow(hh, 0.5));
  col = mix(col, uHorizon * 1.08, exp(-hh * 14.0) * 0.6);
  if (h < 0.0) col = mix(uHorizon, uBottom, clamp(-h * 4.0, 0.0, 1.0));
  // vía láctea (noches)
  if (uStars > 0.0) {
    float vl = exp(-pow(dot(d, normalize(vec3(0.35, 0.45, 0.82))), 2.0) * 18.0);
    vec2 q = d.xz / (d.y + 0.6) * 4.0;
    float m = fbm6(q + fbm6(q * 1.7) * 0.8);
    float polvo = smoothstep(0.45, 0.7, fbm6(q * 2.3 + 4.0));   // franjas oscuras de polvo
    col += mix(vec3(0.42, 0.46, 0.62), vec3(0.62, 0.52, 0.48), m) * vl * m * m * (1.0 - polvo * 0.7) * 0.5 * uStars * smoothstep(0.0, 0.25, d.y);
  }
  // aurora boreal
  if (uAurora > 0.0 && d.y > 0.0) {
    vec2 q = d.xz / (d.y + 0.25); float a = 0.0;
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      float y = q.y + 0.6 * sin(q.x * 0.8 + fi * 2.0) + 0.3 * sin(q.x * 2.1 + fi) + (fbm6(q * 0.9 + fi) - 0.5) * 0.5;
      float band = exp(-pow(y + 1.1 + fi * 0.35, 2.0) * 5.0);
      a += band * (0.45 + 0.55 * pow(n2(vec2(q.x * 7.0 + fi * 3.0, 0.5)), 2.0) * 1.6);
    }
    vec3 ac = mix(vec3(0.1, 1.0, 0.5), vec3(0.6, 0.25, 1.0), clamp(d.y * 1.6, 0.0, 1.0));
    col += ac * a * uAurora * smoothstep(0.05, 0.35, d.y) * 0.16;
  }
  float alfa = 0.0;
  if (h > 0.0) {
    // cirros: nubes altas en hebras (más visibles en cielos despejados)
    vec2 uc = d.xz / (h + 0.35) * 0.9;
    float c = fbm6(vec2(uc.x * 0.5, uc.y * 3.5) + fbm6(uc * 1.3) * 1.2);
    float ci = smoothstep(0.55, 0.85, c) * 0.5 * (1.0 - uClouds * 0.8) * smoothstep(0.04, 0.3, h);
    col = mix(col, uCloudColor * 1.05 + uTop * 0.15, ci);
    alfa = ci * 0.4;
  }
  if (h > 0.0 && uClouds > 0.0) {
    // nubes: ruido deformado (domain warping) = formas esponjosas en vez de manchas
    vec2 uv = d.xz / (h + uCloudLow) * 1.2;
    vec2 w = vec2(fbm6(uv * 0.7 + 3.1), fbm6(uv * 0.7 + vec2(8.3, 2.8)));
    vec2 p = uv + (w - 0.5) * 1.5;
    float n = fbm6(p);
    float thr = mix(0.75, 0.3, uClouds);
    float cov = smoothstep(thr, thr + 0.2, n);
    float dens = smoothstep(thr, thr + 0.5, n);
    // luz: arriba de la nube más clara, la base y lo grueso más oscuro
    float nb = fbm6(p - normalize(uv + 1e-4) * 0.07);
    float luz = clamp(0.6 + (n - nb) * 5.0, 0.25, 1.35);
    vec3 cc = uCloudColor * (0.45 + 0.6 * luz) * mix(1.12, 0.55, dens);
    cc = mix(cc, col * 1.05, (1.0 - cov) * 0.35);   // orillas finas toman el color del cielo
    float a = cov * smoothstep(0.0, 0.1, h);
    col = mix(col, cc, a * 0.97);
    alfa = max(alfa, a);
  }
  gl_FragColor = vec4(col, alfa);   // alfa = cuánta nube hay (lo usan el sol, los rayos y las estrellas)
}`;

// Lo que se dibuja cada cuadro: lee el cielo horneado y le suma lo que se mueve (sol, estrellas, rayos).
const cieloFrag = /* glsl */`precision highp float; varying vec3 vDir;
${CIELO_UNIFORMS_GLSL} ${ENV_GLSL}
uniform vec3 uFogCol; uniform float uFogMix;
float h31(vec3 p){ p=fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
void main(){
  vec3 d = normalize(vDir), dr = rotY(d, uRot);
  vec4 e = texture(uEnv, dr);
  vec3 col = e.rgb; float cov = e.a;
  // sol / luna: halo, borde plateado en las nubes cercanas y disco
  vec3 sd = normalize(uSunDir); float s = max(dot(d, sd), 0.0);
  vec3 sol = uSunColor * uSunInt;
  col += sol * (pow(s, 6.0) * 0.2 + pow(s, 48.0) * 0.4) * (1.0 - cov * 0.75);
  col += sol * pow(s, 10.0) * cov * (1.0 - cov) * 2.5;
  col += sol * smoothstep(0.9993, 0.9997, s) * 6.0 * (1.0 - cov * 0.95);
  // estrellas que titilan (solo donde no hay nubes)
  if (uStars > 0.0) {
    vec3 p = dr * 260.0; vec3 cell = floor(p); float r = h31(cell); vec3 f = fract(p) - 0.5;
    float st = step(0.992, r) * smoothstep(0.18, 0.0, length(f));
    float tw = 0.6 + 0.4 * sin(uTime * (2.0 + r * 5.0) + r * 100.0);
    col += vec3(st * tw * uStars * smoothstep(0.0, 0.25, d.y) * 1.6 * (1.0 - cov)) * mix(vec3(1.0, 0.85, 0.7), vec3(0.75, 0.85, 1.0), r);
  }
  // relámpagos: iluminan las nubes desde dentro
  col += vec3(0.75, 0.8, 0.95) * uFlash * (0.35 + 2.2 * pow(max(dot(d, normalize(uFlashDir)), 0.0), 5.0)) * cov;
  col += vec3(0.22, 0.24, 0.3) * uFlash * (1.0 - cov * 0.5);
  // el horizonte se funde con la niebla del paisaje (ya no se ve el corte entre el suelo y el cielo)
  col = mix(col, uFogCol + vec3(0.2) * uFlash, (1.0 - smoothstep(-0.03, 0.1, d.y)) * uFogMix);
  // realidad mixta: la "cortina" baja el cielo virtual desde arriba; debajo de su orilla se ve tu cuarto
  float orilla = 1.0 - 2.1 * uCortina;
  float alpha = uAR > 0.5 ? smoothstep(orilla - 0.08, orilla + 0.08, d.y) : 1.0;
  // ventanas pintadas a mano: ahí el cielo virtual se vuelve transparente y ves tu cuarto
  if (uAR > 0.5) for (int i = 0; i < 40; i++) { vec4 v = uVentanas[i]; if (v.w > 0.0) alpha *= 1.0 - smoothstep(v.w - 0.012, v.w + 0.004, dot(d, v.xyz)); }
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const cieloVert = /* glsl */`varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;

function crearCielo() {
  // cubo donde se guarda el cielo: media precisión (HDR) si los lentes lo permiten
  const rt = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const uniforms = {
    uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uBottom: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunColor: { value: new THREE.Color() }, uCloudColor: { value: new THREE.Color() },
    uFlashDir: { value: new THREE.Vector3(0, 1, 0) },
    uVentanas: { value: Array.from({ length: 40 }, () => new THREE.Vector4(0, 0, 0, 0)) },
    uSunInt: { value: 1 }, uStars: { value: 0 }, uClouds: { value: 0 }, uAurora: { value: 0 },
    uTime: G.uTime, uAR: { value: 0 }, uCortina: { value: 0.35 }, uFlash: { value: 0 }, uCloudSpeed: { value: 0.012 }, uCloudLow: { value: 0.12 },
    uCal: G.uCal,
    uEnv: { value: rt.texture }, uRot: { value: 0 },
    uFogCol: { value: new THREE.Color() }, uFogMix: { value: 1 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, vertexShader: cieloVert, fragmentShader: cieloFrag,
    side: THREE.BackSide, depthWrite: false, transparent: true,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 24), mat);
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;

  const horno = new THREE.Scene();
  horno.add(new THREE.Mesh(new THREE.SphereGeometry(500, 64, 32),
    new THREE.ShaderMaterial({ uniforms, vertexShader: cieloVert, fragmentShader: cieloHornoFrag, side: THREE.BackSide, depthWrite: false })));
  const camCubo = new THREE.CubeCamera(1, 1000, rt);
  let revisado = false;
  function hornear(renderer) {
    if (!revisado) {
      revisado = true;
      const ext = renderer.extensions;
      if (!ext.has('EXT_color_buffer_float') && !ext.has('EXT_color_buffer_half_float')) rt.texture.type = THREE.UnsignedByteType;
    }
    camCubo.update(renderer, horno);
  }
  return { mesh, uniforms, hornear };
}
export const CIELO = crearCielo();

// ---------- océano ----------
// Oleaje Gerstner (12 trenes de olas) + ondas finas por píxel, Fresnel, reflejo del cielo,
// luz que atraviesa las crestas, espuma donde la ola rompe (jacobiano), espuma de orilla y luz de farol.
const NW = 12;
const aguaVert = /* glsl */`
#define NW ${NW}
uniform vec4 uWaves[NW];
uniform float uTime, uAmp, uLen;
uniform vec4 uShore;   // x: activo, y: pendiente arena, z: inicio, w: nivel del agua
uniform vec4 uCalm;    // xy: centro, z: fuerza 0..1, w: radio (calma cerca de la barca)
varying vec3 vWorld; varying vec3 vNormal; varying float vH; varying float vJ; varying float vDepth;
void main(){
  vec3 p0 = (modelMatrix * vec4(position, 1.0)).xyz;
  float atten = 1.0, depth = 100.0;
  if (uShore.x > 0.5) { float sand = (p0.z - uShore.z) * uShore.y; depth = uShore.w - sand; atten = smoothstep(0.0, 2.5, depth); }
  if (uCalm.z > 0.0) { float dc = length(p0.xz - uCalm.xy); atten *= 1.0 - uCalm.z * (1.0 - smoothstep(uCalm.w * 0.4, uCalm.w, dc)); }
  vec3 T = vec3(1,0,0), B = vec3(0,0,1), o = vec3(0);
  for (int i = 0; i < NW; i++) {
    vec4 w = uWaves[i];
    if (w.z <= 0.0) continue;
    float st = w.z * uAmp * atten; float L = w.w * uLen; float k = 6.2831853 / L; float c = sqrt(9.8 / k);
    vec2 d = normalize(w.xy); float f = k * (dot(d, p0.xz) - c * uTime); float a = st / k;
    float sf = sin(f), cf = cos(f);
    T += vec3(-d.x*d.x*st*sf, d.x*st*cf, -d.x*d.y*st*sf);
    B += vec3(-d.x*d.y*st*sf, d.y*st*cf, -d.y*d.y*st*sf);
    o += vec3(d.x*a*cf, a*sf, d.y*a*cf);
  }
  vec3 p = p0 + o;
  vWorld = p; vH = o.y; vNormal = normalize(cross(B, T)); vJ = T.x * B.z - T.z * B.x; vDepth = depth;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const aguaFrag = /* glsl */`
precision highp float;
${CIELO_UNIFORMS_GLSL}
${RUIDO_GLSL}
${ENV_GLSL}
uniform vec3 uDeep, uScatter, uFogColor, uLampPos, uLampColor;
uniform float uFogNear, uFogFar, uDetail, uFoam, uBoatOn, uAmp;
uniform mat4 uBoatInv;
uniform vec4 uShore;
varying vec3 vWorld; varying vec3 vNormal; varying float vH; varying float vJ; varying float vDepth;
vec2 rip(vec2 p, vec2 d, float k, float sp, float amp){ float f = dot(d, p) * k + uTime * sp; return d * cos(f) * amp * k; }
void main(){
  if (uBoatOn > 0.5) {
    vec3 lp = (uBoatInv * vec4(vWorld, 1.0)).xyz;
    if (pow(lp.x / 0.64, 2.0) + pow(lp.z / 1.84, 2.0) < 1.0 && lp.y < 0.72) discard;
  }
  vec3 v = normalize(cameraPosition - vWorld);
  float dist = length(vWorld - cameraPosition);
  // ondas finas (se desvanecen a lo lejos para que no titilen en VR)
  vec2 p = vWorld.xz;
  vec2 g = rip(p, vec2(0.958, 0.287), 1.9, 2.1, 0.045) + rip(p, vec2(-0.371, 0.928), 2.7, 2.6, 0.03)
         + rip(p, vec2(0.659, -0.753), 4.3, 3.3, 0.018);
  float br = 1.0;
  if (uCal > 0.5) {
    g += rip(p, vec2(-0.976, -0.217), 6.1, 4.0, 0.011) + rip(p, vec2(0.206, 0.978), 9.3, 5.1, 0.006) + rip(p, vec2(-0.768, 0.640), 13.0, 6.2, 0.004);
    br = 0.55 + 0.9 * n2(p * 0.23 + uTime * 0.03);
  }
  float fade = 1.0 - smoothstep(8.0, 140.0, dist);
  vec3 n = normalize(normalize(vNormal) + vec3(-g.x, 0.0, -g.y) * uDetail * br * fade);
  float ndv = dot(n, v);
  if (ndv < 0.02) { n = normalize(n + v * (0.02 - ndv)); ndv = 0.02; }
  float F = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
  vec3 r = reflect(-v, n); r.y = abs(r.y);
  vec3 sd = normalize(uSunDir);
  // reflejo del cielo horneado (más borroso a lo lejos, como el agua real) + halo del sol
  float rs = max(dot(r, sd), 0.0);
  vec3 refl = textureLod(uEnv, rotY(r, uRot), mix(0.5, 3.5, smoothstep(10.0, 220.0, dist))).rgb
    + uSunColor * uSunInt * (pow(rs, 6.0) * 0.2 + pow(rs, 48.0) * 0.4) + vec3(0.18, 0.2, 0.25) * uFlash;
  // cuerpo del agua: azul profundo + luz que atraviesa las crestas
  float sss = pow(max(dot(v, -sd), 0.0), 4.0) * max(vH, 0.0);
  // luz del momento: sol + brillo del cielo (de noche el agua y la espuma se oscurecen)
  vec3 amb = textureLod(uEnv, vec3(0.0, 1.0, 0.0), 6.0).rgb;
  float lit = clamp(uSunInt * 0.5 + dot(amb, vec3(0.333)) * 1.5, 0.06, 1.2);
  vec3 water = uDeep + uScatter * (clamp(vH * 0.45 / max(uAmp, 0.2) + 0.25, 0.0, 1.0) * 0.55 + sss * 1.6) * lit;
  if (uShore.x > 0.5) water = mix(vec3(0.33, 0.37, 0.3) * lit, water, smoothstep(0.0, 1.6, vDepth));
  // luz difusa del cielo (para que se lea la forma de las olas aun en la tormenta)
  water += uHorizon * 0.3 * clamp(n.y * 0.6 + 0.4, 0.0, 1.0) * (0.7 + 0.3 * clamp(vH, -1.0, 1.0));
  vec3 col = mix(water, refl, F);
  // brillo del sol / luna
  float rough = mix(900.0, 90.0, smoothstep(0.0, 180.0, dist));
  col += uSunColor * uSunInt * pow(max(dot(r, sd), 0.0), rough) * 5.0;
  // luz del farol (barca)
  vec3 L = uLampPos - vWorld; float ld = length(L); L /= ld;
  vec3 hv = normalize(L + v);
  col += uLampColor * (pow(max(dot(n, hv), 0.0), 160.0) * 7.0 + max(dot(n, L), 0.0) * 0.12) / (1.0 + ld * ld * 0.3);
  // espuma: donde la ola se pliega (crestas que rompen) + orilla
  float fn = n2(vWorld.xz * 1.3 + uTime * 0.2) * 0.6 + (uCal > 0.5 ? n2(vWorld.xz * 4.1 - uTime * 0.3) * 0.4 : 0.2);
  float foam = clamp(smoothstep(uFoam, uFoam - 0.35, vJ) * 1.5 - (1.0 - fn) * 0.75, 0.0, 1.0) * (1.0 - smoothstep(50.0, 160.0, dist));
  if (uShore.x > 0.5) {
    float sf = smoothstep(0.7, 0.0, vDepth) * (0.55 + 0.45 * sin(vDepth * 11.0 - uTime * 1.7 + fn * 3.0));
    foam = max(foam, sf * smoothstep(0.25, 0.65, fn + 0.25));
  }
  vec3 foamCol = (amb * 0.45 + vec3(0.55) * lit) + vec3(0.5) * uFlash + uLampColor * 0.25 / (1.0 + ld * ld * 0.3);
  col = mix(col, foamCol, foam * 0.92);
  col = mix(col, uFogColor + vec3(0.2) * uFlash, smoothstep(uFogNear, uFogFar, dist));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// malla radial: muy densa cerca de ti, ligera a lo lejos (rinde bien en los Quest)
function mallaRadial(angulos = 180, anillos = 96) {
  const pos = [], idx = [];
  const a = 0.35, b = 0.083;
  pos.push(0, 0, 0);
  for (let i = 1; i <= anillos; i++) {
    const r = a * (Math.exp(b * i) - 1);
    for (let j = 0; j < angulos; j++) { const t = (j / angulos) * Math.PI * 2; pos.push(Math.cos(t) * r, 0, Math.sin(t) * r); }
  }
  for (let j = 0; j < angulos; j++) idx.push(0, 1 + ((j + 1) % angulos), 1 + j);
  for (let i = 1; i < anillos; i++) {
    const o0 = 1 + (i - 1) * angulos, o1 = 1 + i * angulos;
    for (let j = 0; j < angulos; j++) {
      const j1 = (j + 1) % angulos;
      idx.push(o0 + j, o0 + j1, o1 + j, o0 + j1, o1 + j1, o1 + j);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

export function crearAgua(o) {
  const olas = o.olas.concat(Array(NW).fill([1, 0, 0, 1])).slice(0, NW);
  const uniforms = {
    ...CIELO.uniforms,
    uWaves: { value: olas.map(w => new THREE.Vector4(...w)) },
    uAmp: { value: o.amp ?? 1 }, uLen: { value: o.len ?? 1 },
    uShore: { value: new THREE.Vector4(...(o.orilla ?? [0, 0, 0, 0])) },
    uCalm: { value: new THREE.Vector4(0, 0, 0, 25) },
    uDeep: { value: new THREE.Color(o.profundo) }, uScatter: { value: new THREE.Color(o.dispersion) },
    uFogColor: { value: new THREE.Color(o.niebla ?? 0x000000) },
    uFogNear: { value: o.nieblaCerca ?? 60 }, uFogFar: { value: o.nieblaLejos ?? 380 },
    uDetail: { value: o.detalle ?? 1 }, uFoam: { value: o.espuma ?? 0.55 },
    uBoatOn: { value: 0 }, uBoatInv: { value: new THREE.Matrix4() },
    uLampPos: { value: new THREE.Vector3(0, -100, 0) }, uLampColor: { value: new THREE.Color(0, 0, 0) },
  };
  const mesh = new THREE.Mesh(mallaRadial(), new THREE.ShaderMaterial({ uniforms, vertexShader: aguaVert, fragmentShader: aguaFrag }));
  mesh.position.y = o.y;
  mesh.frustumCulled = false;
  mesh.userData.sigueCamara = true;

  // Misma fórmula en JS para que la barca flote exactamente sobre las olas
  const dirs = olas.map(w => { const l = Math.hypot(w[0], w[1]) || 1; return [w[0] / l, w[1] / l]; });
  function evaluar(x, z, t, atten) {
    let ox = 0, oy = 0, oz = 0, Tx = 1, Ty = 0, Tz = 0, Bx = 0, By = 0, Bz = 1;
    const amp = uniforms.uAmp.value, len = uniforms.uLen.value;
    for (let i = 0; i < NW; i++) {
      const w = olas[i]; if (w[2] <= 0) continue;
      const st = w[2] * amp * atten, L = w[3] * len, k = 2 * Math.PI / L, c = Math.sqrt(9.8 / k);
      const [dx, dz] = dirs[i]; const f = k * (dx * x + dz * z - c * t), a = st / k;
      const sf = Math.sin(f), cf = Math.cos(f);
      Tx += -dx * dx * st * sf; Ty += dx * st * cf; Tz += -dx * dz * st * sf;
      Bx += -dx * dz * st * sf; By += dz * st * cf; Bz += -dz * dz * st * sf;
      ox += dx * a * cf; oy += a * sf; oz += dz * a * cf;
    }
    // normal = B x T
    const nx = By * Tz - Bz * Ty, ny = Bz * Tx - Bx * Tz, nz = Bx * Ty - By * Tx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    return { ox, oy, oz, nx: nx / nl, ny: ny / nl, nz: nz / nl };
  }
  function muestra(x, z, t) {
    const cz = uniforms.uCalm.value;
    const atten = 1 - cz.z * (1 - smooth(cz.w * 0.4, cz.w, Math.hypot(x - cz.x, z - cz.y)));
    let px = x, pz = z;
    for (let it = 0; it < 3; it++) { const e = evaluar(px, pz, t, atten); px = x - e.ox; pz = z - e.oz; }
    const e = evaluar(px, pz, t, atten);
    return { y: mesh.position.y + e.oy, nx: e.nx, ny: e.ny, nz: e.nz };
  }
  return { mesh, uniforms, muestra };
}

// ---------- materiales con detalle ----------
const N2_GLSL = /* glsl */`
float dh21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float dn2(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
  return mix(mix(dh21(i),dh21(i+vec2(1,0)),u.x), mix(dh21(i+vec2(0,1)),dh21(i+vec2(1,1)),u.x), u.y); }`;

// textura procedural en el suelo (variación fina de color, como tierra/pasto/arena real)
function detalleSuelo(mat, { escala = 1, fuerza = 0.25, brillo = 0 } = {}) {
  const k = `suelo${escala}_${fuerza}_${brillo}`;
  mat.customProgramCacheKey = () => k;
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = G.uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWp;\nuniform float uTime;\n${N2_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float dn = dn2(vWp.xz * ${(1.7 * escala).toFixed(3)}) * 0.5 + dn2(vWp.xz * ${(6.3 * escala).toFixed(3)}) * 0.3 + dn2(vWp.xz * ${(23.0 * escala).toFixed(3)}) * 0.2;
        diffuseColor.rgb *= ${(1 - fuerza).toFixed(3)} + ${(2 * fuerza).toFixed(3)} * dn;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${brillo > 0 ? `float gl = step(0.985, dh21(floor(vWp.xz * 60.0))) * pow(max(0.0, sin(dot(floor(vWp.xz * 60.0), vec2(1.3, 2.1)) + dot(normalize(cameraPosition - vWp), vec3(9.0, 3.0, 7.0)))), 8.0);
        totalEmissiveRadiance += vec3(gl * ${brillo.toFixed(2)});` : ''}`);
  };
  return mat;
}

// movimiento con el viento (árboles, pasto)
function conViento(mat, fuerza) {
  const k = 'viento' + fuerza;
  mat.customProgramCacheKey = () => k;
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = G.uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ip = instanceMatrix[3].xyz;
      #else
        vec3 ip = vec3(0.0);
      #endif
      float hg = max(transformed.y, 0.0);
      float sw = sin(uTime * 1.1 + ip.x * 0.21 + ip.z * 0.17) + 0.5 * sin(uTime * 2.7 + ip.x * 0.5 + ip.z * 0.3);
      transformed.x += sw * ${fuerza.toFixed(4)} * hg * hg;
      transformed.z += cos(uTime * 0.9 + ip.z * 0.3) * ${(fuerza * 0.6).toFixed(4)} * hg * hg;
      vLp = position + ip * 0.37;`).replace('#include <common>', '#include <common>\nvarying vec3 vLp;');
    // textura de hojas/agujas: manchas de luz y sombra para que no se vea un verde plano
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vLp;\n${N2_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float hz = dn2(vLp.xz * 7.0 + vLp.y * 4.0) * 0.55 + dn2(vec2(vLp.x + vLp.z, vLp.y) * 19.0) * 0.45;
        diffuseColor.rgb *= 0.72 + 0.56 * hz;`);
  };
  return mat;
}

// ---------- terreno ----------
function terreno({ tam = 300, seg = 150, altura, color, detalle = {} }) {
  const g = new THREE.PlaneGeometry(tam, tam, seg, seg);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  const cols = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = altura(x, z);
    p.setY(i, y); color(c, x, y, z);
    cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  g.computeVertexNormals();
  return new THREE.Mesh(g, detalleSuelo(new THREE.MeshLambertMaterial({ vertexColors: true }), detalle));
}

// ---------- vegetación ----------
function colorear(geo, fn) {
  const p = geo.attributes.position, cols = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const v = fn(p.getX(i), p.getY(i), p.getZ(i)); cols[i * 3] = v[0]; cols[i * 3 + 1] = v[1]; cols[i * 3 + 2] = v[2]; }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return geo;
}

const geoPino = (() => {
  const partes = [];
  for (let i = 0; i < 6; i++) {
    const rad = 1.45 - 0.22 * i, h = 1.2 - 0.06 * i;
    const c = new THREE.ConeGeometry(rad, h, 9, 1);   // menos triángulos: con la niebla se ve igual
    const p = c.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k), r = Math.hypot(x, z);
      if (y < -h / 2 + 0.01 && r > 0.05) {
        const hh = hash(Math.round(x * 100), Math.round(z * 100) + i * 13);
        const f = 1 + (hh - 0.5) * 0.45;
        p.setXYZ(k, x * f, y - 0.1 - hh * 0.22, z * f);
      }
    }
    c.translate(0, 0.9 + i * 0.55 + h / 2, 0);
    colorear(c, (x, y, z) => { const r = Math.hypot(x, z) / rad; const v = 0.55 + 0.5 * r + (hash(x * 7, z * 7) - 0.5) * 0.15; return [v, v, v * 0.95]; });
    partes.push(c);
  }
  const g = mergeGeometries(partes.map(c => c.toNonIndexed()));
  // normales "redondas": la luz resbala suave por el árbol en vez de verse en caras planas
  const p = g.attributes.position, nn = new Float32Array(p.count * 3), v = new THREE.Vector3();
  for (let k = 0; k < p.count; k++) {
    const x = p.getX(k), z = p.getZ(k);
    v.set(x, Math.hypot(x, z) * 0.55 + 0.3, z).normalize();
    nn[k * 3] = v.x; nn[k * 3 + 1] = v.y; nn[k * 3 + 2] = v.z;
  }
  g.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
  return g;
})();
const geoTronco = (() => {
  const g = new THREE.CylinderGeometry(0.09, 0.2, 1.6, 7); g.translate(0, 0.8, 0);
  return colorear(g, (x, y) => { const v = 0.7 + y * 0.15; return [v, v, v]; });
})();
const geoCopa = (() => {
  const partes = [];
  const centros = [[0, 2.4, 0, 1.25], [0.7, 2.1, 0.3, 0.9], [-0.6, 2.2, -0.4, 0.95], [0.1, 3.1, 0.2, 0.85], [-0.3, 1.9, 0.6, 0.8]];
  for (const [cx, cy, cz, r] of centros) {
    const s = new THREE.IcosahedronGeometry(r, 1);   // detalle 1 = 4 veces menos triángulos que antes
    const p = s.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
      const f = 1 + (vnoise(x * 2.5 + cx * 3, z * 2.5 + y * 2) - 0.5) * 0.35;
      p.setXYZ(k, x * f, y * f, z * f);
    }
    const nn = new Float32Array(p.count * 3), v = new THREE.Vector3();
    for (let k = 0; k < p.count; k++) { v.set(p.getX(k), p.getY(k) + r * 0.25, p.getZ(k)).normalize(); nn.set([v.x, v.y, v.z], k * 3); }
    s.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
    s.translate(cx, cy, cz);
    partes.push(s);
  }
  const g = mergeGeometries(partes);
  return colorear(g, (x, y, z) => { const v = 0.45 + clamp((y - 1.2) / 2.4, 0, 1) * 0.6 + (hash(x * 9, z * 9 + y) - 0.5) * 0.12; return [v, v, v * 0.9]; });
})();
const geoMata = (() => {
  const partes = [], r = rng(99);
  for (let i = 0; i < 6; i++) {
    const g = new THREE.BufferGeometry(), w = 0.035;
    g.setAttribute('position', new THREE.Float32BufferAttribute([-w, 0, 0, w, 0, 0, -w * 0.6, 0.5, 0.03, w * 0.6, 0.5, 0.03, 0, 1, 0.09], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute([0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.72, 0.72, 0.72, 0.72, 0.72, 0.72, 1, 1, 1], 3));
    g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
    g.scale(1, 0.7 + r() * 0.6, 1);
    g.rotateZ((r() - 0.5) * 0.5);
    g.rotateY(r() * Math.PI * 2);
    g.translate((r() - 0.5) * 0.14, 0, (r() - 0.5) * 0.14);
    partes.push(g);
  }
  return mergeGeometries(partes);
})();
const geoRoca = (() => {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const p = g.attributes.position;
  for (let k = 0; k < p.count; k++) {
    const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
    const f = 1 + (vnoise(x * 1.7 + 3, z * 1.7 + y * 1.3) - 0.5) * 0.5;
    p.setXYZ(k, x * f, y * f, z * f);
  }
  g.computeVertexNormals();
  return colorear(g, (x, y) => { const v = 0.7 + y * 0.2; return [v, v, v]; });
})();

function colocar({ n, rMin, rMax, altura, seed, filtro, escala }) {
  const r = rng(seed), lista = [];
  let intentos = 0;
  while (lista.length < n && intentos < n * 8) {
    intentos++;
    const ang = r() * Math.PI * 2, rad = rMin + Math.sqrt(r()) * (rMax - rMin);
    const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad, y = altura(x, z);
    if (filtro && !filtro(x, z, y)) continue;
    lista.push({ x, y, z, s: escala[0] + r() * (escala[1] - escala[0]), rot: r() * Math.PI * 2, v: r() });
  }
  return lista;
}

function instanciar(geo, lista, color, variacion, ajuste, { viento = 0, lado = THREE.FrontSide, suelo = false } = {}) {
  let mat = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: !!geo.attributes.color, side: lado });
  if (viento) conViento(mat, viento);
  else if (suelo) detalleSuelo(mat, { escala: 2, fuerza: 0.2 });
  const mesh = new THREE.InstancedMesh(geo, mat, lista.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const base = new THREE.Color(color), c = new THREE.Color();
  lista.forEach((e, i) => {
    pos.set(e.x, e.y - 0.08, e.z);
    q.setFromAxisAngle(up, e.rot);
    sc.set(e.s, e.s, e.s);
    if (ajuste) ajuste(e, sc);
    m.compose(pos, q, sc);
    mesh.setMatrixAt(i, m);
    c.copy(base).offsetHSL((e.v - 0.5) * 0.04, 0, 0).multiplyScalar(1 + (e.v - 0.5) * variacion * 4);
    mesh.setColorAt(i, c);
  });
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

// sombra suave bajo cada árbol/roca: los "asienta" en el suelo (sin calcular sombras reales, que son caras)
let texSombra = null;
function sombras(grupo, lista, radio, opacidad = 0.42) {
  if (!lista.length) return;
  if (!texSombra) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, '#fff'); gr.addColorStop(0.45, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    texSombra = new THREE.CanvasTexture(cv);
  }
  const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: texSombra, transparent: true, opacity: opacidad, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const mesh = new THREE.InstancedMesh(geo, mat, lista.length);
  const m = new THREE.Matrix4();
  lista.forEach((e, i) => { const r = e.s * radio; m.makeScale(r, 1, r); m.setPosition(e.x, e.y + 0.04, e.z); mesh.setMatrixAt(i, m); });
  mesh.renderOrder = -0.5;
  grupo.add(mesh);
}

function bosque(grupo, o) {
  const vt = o.viento ?? 0.004;
  const pinos = colocar({ n: o.pinos, rMin: o.rMin, rMax: o.rMax, altura: o.altura, seed: o.seed, filtro: o.filtro, escala: o.escala ?? [1.6, 3.4] });
  grupo.add(instanciar(geoPino, pinos, o.hoja, 0.12, (e, s) => s.set(e.s * (0.85 + e.v * 0.3), e.s, e.s * (0.85 + e.v * 0.3)), { viento: vt }));
  grupo.add(instanciar(geoTronco, pinos, o.tronco, 0.06, (e, s) => s.set(e.s * 0.9, e.s * 0.75, e.s * 0.9)));
  sombras(grupo, pinos, 3.6, 0.5);
  if (o.redondos) {
    const red = colocar({ n: o.redondos, rMin: o.rMin, rMax: o.rMax * 0.8, altura: o.altura, seed: o.seed + 7, filtro: o.filtro, escala: [1.3, 2.6] });
    grupo.add(instanciar(geoCopa, red, o.hojaRedonda ?? o.hoja, 0.16, (e, s) => s.set(e.s * 1.1, e.s, e.s * 1.1), { viento: vt * 0.8 }));
    grupo.add(instanciar(geoTronco, red, o.tronco, 0.06, (e, s) => s.set(e.s, e.s * 1.3, e.s)));
    sombras(grupo, red, 3.8, 0.5);
  }
  if (o.pasto) {
    const mt = colocar({ n: o.pasto, rMin: 1.2, rMax: o.radioPasto ?? 24, altura: o.altura, seed: o.seed + 21, filtro: o.filtroPasto ?? o.filtro, escala: [0.22, 0.55] });
    grupo.add(instanciar(geoMata, mt, o.colorPasto ?? 0x5d7a2e, 0.18, null, { viento: o.vientoPasto ?? 0.1, lado: THREE.DoubleSide }));
  }
  if (o.arbustos) {
    const ar = colocar({ n: o.arbustos, rMin: 2.5, rMax: 60, altura: o.altura, seed: o.seed + 13, filtro: o.filtro, escala: [0.25, 0.6] });
    grupo.add(instanciar(geoCopa, ar, o.arbusto ?? o.hoja, 0.15, (e, s) => s.set(e.s * 1.4, e.s * 0.6, e.s * 1.2), { viento: vt }));
  }
}

function rocas(grupo, { n, rMin, rMax, altura, seed, filtro, color = 0x7a7a78, escala = [0.3, 1.6] }) {
  const lista = colocar({ n, rMin, rMax, altura, seed, filtro, escala });
  grupo.add(instanciar(geoRoca, lista, color, 0.18, (e, s) => s.set(e.s * (0.8 + e.v), e.s * 0.55, e.s * (1.2 - e.v * 0.4)), { suelo: true }));
  sombras(grupo, lista, 2.4, 0.35);
}

function montanas(grupo, { n = 14, seed = 5 }) {
  const g = new THREE.ConeGeometry(1, 1, 24, 12);
  const p = g.attributes.position, r = rng(seed);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (y < 0.49) {
      const k = 1 + (fbm(x * 3 + 7, z * 3 + y * 4, 4) - 0.5) * 0.7;
      p.setXYZ(i, x * k, y + (vnoise(x * 6, z * 6) - 0.5) * 0.06, z * k);
    }
  }
  g.computeVertexNormals();
  const n0 = g.attributes.normal;
  colorear(g, (x, y, z) => 0 ? 0 : [1, 1, 1]);
  const cols = g.attributes.color;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), ny = n0.getY(i);
    const nieve = smooth(-0.25, 0.05, y) * smooth(0.25, 0.55, ny + y * 0.3);
    const c = new THREE.Color(0x5f6874).lerp(new THREE.Color(0xf3f6fa), nieve);
    cols.setXYZ(i, c.r, c.g, c.b);
  }
  const mesh = new THREE.InstancedMesh(g, detalleSuelo(new THREE.MeshLambertMaterial({ vertexColors: true }), { escala: 0.05, fuerza: 0.15 }), n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2 + r() * 0.3, d = 260 + r() * 140;
    const alto = 90 + r() * 130, ancho = 80 + r() * 90;
    pos.set(Math.cos(ang) * d, alto / 2 - 15, Math.sin(ang) * d);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6.28);
    sc.set(ancho, alto, ancho * (0.7 + r() * 0.5));
    m.compose(pos, q, sc); mesh.setMatrixAt(i, m);
  }
  grupo.add(mesh);
}

// ---------- partículas en la GPU (lluvia, nieve, luciérnagas, polen) ----------
const partVert = /* glsl */`
attribute float aPhase; attribute float aTail;
uniform float uTime, uSize, uSway, uLen, uScaleH, uBlink;
uniform vec3 uCam, uBox, uVel;
varying float vA;
void main(){
  vec3 p = position + uVel*uTime + vec3(sin(uTime*0.7+aPhase*6.28), sin(uTime*0.5+aPhase*12.0), cos(uTime*0.6+aPhase*9.0))*uSway;
  p = mod(p - uCam + uBox*0.5, uBox) - uBox*0.5 + uCam;
  vec3 rel = abs(p - uCam) / (uBox*0.5);
  vA = 1.0 - smoothstep(0.75, 1.0, max(rel.x, max(rel.y, rel.z)));
  if (uBlink > 0.0) vA *= pow(0.5 + 0.5*sin(uTime*(1.3 + aPhase*2.0) + aPhase*40.0), 4.0);
  if (uLen > 0.0) p -= normalize(uVel) * aTail * uLen;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = max(1.0, uSize * projectionMatrix[1][1] * 0.5 * uScaleH / -mv.z);
}`;
const partFrag = /* glsl */`
precision highp float;
uniform vec3 uColor; uniform float uOpacity, uPoints;
varying float vA;
void main(){
  float a = uOpacity * vA;
  if (uPoints > 0.5) { float d = length(gl_PointCoord - 0.5); a *= smoothstep(0.5, 0.1, d); }
  if (a < 0.01) discard;
  gl_FragColor = vec4(uColor, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function particulas({ n, caja, vel = [0, 0, 0], balanceo = 0, tam = 0.02, color = 0xffffff, opacidad = 1, parpadeo = false, lineas = false, largo = 0, aditivo = false, seed = 1 }) {
  const r = rng(seed), k = lineas ? 2 : 1, verts = n * k;
  const pos = new Float32Array(verts * 3), fase = new Float32Array(verts), cola = new Float32Array(verts);
  for (let i = 0; i < n; i++) {
    const x = (r() - 0.5) * caja[0], y = (r() - 0.5) * caja[1] + 1.5, z = (r() - 0.5) * caja[2], f = r();
    for (let j = 0; j < k; j++) { const idx = i * k + j; pos.set([x, y, z], idx * 3); fase[idx] = f; cola[idx] = j; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aPhase', new THREE.BufferAttribute(fase, 1));
  g.setAttribute('aTail', new THREE.BufferAttribute(cola, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: G.uTime, uCam: G.uCam, uScaleH: G.uScaleH,
      uSize: { value: tam }, uSway: { value: balanceo }, uLen: { value: largo }, uBlink: { value: parpadeo ? 1 : 0 },
      uBox: { value: new THREE.Vector3(...caja) }, uVel: { value: new THREE.Vector3(...vel) },
      uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacidad }, uPoints: { value: lineas ? 0 : 1 },
    },
    vertexShader: partVert, fragmentShader: partFrag,
    transparent: true, depthWrite: false,
    blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const obj = lineas ? new THREE.LineSegments(g, mat) : new THREE.Points(g, mat);
  obj.frustumCulled = false;
  return obj;
}

// ---------- relámpagos ----------
export function relampagos(min, max, extra) {
  let proximo = 3 + Math.random() * 3, flashes = [];
  return (t, dt, ctx) => {
    proximo -= dt;
    if (proximo <= 0) {
      proximo = min + Math.random() * (max - min);
      const dist = 250 + Math.random() * 2500, k = Math.min(1, 900 / dist), a = Math.random() * Math.PI * 2;
      ctx.cielo.uniforms.uFlashDir.value.set(Math.cos(a), 0.25 + Math.random() * 0.4, Math.sin(a));
      flashes.push({ t, k }, { t: t + 0.08 + Math.random() * 0.1, k: k * 0.75 });
      if (Math.random() < 0.6) flashes.push({ t: t + 0.3 + Math.random() * 0.2, k: k * 0.5 });
      ctx.audio.trueno(dist);
    }
    let f = 0;
    flashes = flashes.filter(fl => t - fl.t < 1.2);
    for (const fl of flashes) if (t >= fl.t) f = Math.max(f, fl.k * Math.exp(-(t - fl.t) * 11));
    ctx.cielo.uniforms.uFlash.value = f;
    ctx.hemi.intensity = ctx.hemiBase + f * 5;
    if (extra) extra(f);
  };
}

// ---------- la barca ----------
function crearBarca() {
  const grupo = new THREE.Group();
  const L = 3.7, B = 1.32, nu = 48, nv = 18;
  const forma = u => {
    const fin = u < 0 ? 1 - Math.pow(-u, 2.2) : 1 - Math.pow(u, 3) * 0.55;
    return {
      w: B / 2 * Math.pow(Math.max(fin, 0), 0.55),
      sheer: 0.62 + 0.14 * u * u,
      fondo: 0.02 + 0.12 * u * u,
    };
  };
  const pos = [], col = [], idx = [], borde = [[], []];
  const madera = new THREE.Color(0x3a2a1c), oscura = new THREE.Color(0x150d07), c = new THREE.Color();
  for (let i = 0; i <= nu; i++) {
    const u = i / nu * 2 - 1, z = u * L / 2, f = forma(u);
    for (let j = 0; j <= nv; j++) {
      const th = (j / nv * 2 - 1) * Math.PI / 2;
      const x = f.w * Math.sin(th);
      const y = f.fondo + (f.sheer - f.fondo) * Math.pow(1 - Math.cos(th), 1.15);
      pos.push(x, y, z);
      const tabla = Math.abs(th) / (Math.PI / 2) * 7, fr = tabla - Math.floor(tabla);
      c.copy(madera).offsetHSL(0, 0, (hash(Math.floor(tabla), 3) - 0.5) * 0.06);
      if (fr < 0.08 || fr > 0.94) c.copy(oscura);
      col.push(c.r, c.g, c.b);
      if (j === 0) borde[0].push(new THREE.Vector3(x, y, z));
      if (j === nv) borde[1].push(new THREE.Vector3(x, y, z));
    }
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = i * (nv + 1) + j, b = a + nv + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const casco = new THREE.BufferGeometry();
  casco.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  casco.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  casco.setIndex(idx);
  casco.computeVertexNormals();
  const matMadera = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0, side: THREE.DoubleSide });
  matMadera.customProgramCacheKey = () => 'madera';
  matMadera.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLp = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vLp;\n${N2_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float veta = dn2(vec2(vLp.z * 1.3, (vLp.x + vLp.y) * 38.0)) * 0.6 + dn2(vec2(vLp.z * 6.0, (vLp.x + vLp.y) * 90.0)) * 0.4;
        diffuseColor.rgb *= 0.72 + 0.55 * veta;`);
  };
  grupo.add(new THREE.Mesh(casco, matMadera));

  // popa (tabla trasera)
  const fp = forma(1), forma2 = new THREE.Shape();
  for (let j = 0; j <= nv; j++) {
    const th = (j / nv * 2 - 1) * Math.PI / 2;
    const x = fp.w * Math.sin(th), y = fp.fondo + (fp.sheer - fp.fondo) * Math.pow(1 - Math.cos(th), 1.15);
    j === 0 ? forma2.moveTo(x, y) : forma2.lineTo(x, y);
  }
  const popa = new THREE.Mesh(new THREE.ShapeGeometry(forma2), new THREE.MeshStandardMaterial({ color: 0x3f2716, roughness: 0.45, side: THREE.DoubleSide }));
  popa.position.z = L / 2;
  grupo.add(popa);

  const matOscura = new THREE.MeshStandardMaterial({ color: 0x2a1a0e, roughness: 0.4 });
  const matTabla = new THREE.MeshStandardMaterial({ color: 0x5a3c24, roughness: 0.45 });
  // borda (canto superior)
  for (const lado of borde) grupo.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lado), 60, 0.035, 6), matOscura));
  // cuadernas (costillas internas)
  for (let k = -4; k <= 4; k++) {
    const u = k / 5, f = forma(u), pts = [];
    for (let j = 0; j <= 12; j++) {
      const th = (j / 12 * 2 - 1) * Math.PI / 2;
      pts.push(new THREE.Vector3(f.w * Math.sin(th) * 0.95, f.fondo + 0.02 + (f.sheer - f.fondo - 0.04) * Math.pow(1 - Math.cos(th), 1.15), u * L / 2));
    }
    grupo.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.022, 5), matOscura));
  }
  // bancos
  for (const z of [-1.0, 1.05]) {
    const f = forma(z / (L / 2));
    const banco = new THREE.Mesh(new THREE.BoxGeometry(f.w * 2 - 0.06, 0.045, 0.26), matTabla);
    banco.position.set(0, 0.4, z);
    grupo.add(banco);
  }
  // tablas del piso
  for (const x of [-0.24, -0.08, 0.08, 0.24]) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.025, 2.3), matTabla);
    t.position.set(x, 0.06 + Math.abs(x) * 0.12, 0.05);
    grupo.add(t);
  }
  // remos
  const matRemo = new THREE.MeshStandardMaterial({ color: 0x8a6440, roughness: 0.5 });
  for (const s of [-1, 1]) {
    const remo = new THREE.Group();
    const palo = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 2.3, 8), matRemo);
    palo.rotation.x = Math.PI / 2;
    const pala = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.015, 0.55), matRemo);
    pala.position.z = 1.35;
    remo.add(palo, pala);
    remo.position.set(s * 0.42, 0.5, 0.1);
    remo.rotation.set(0.12, s * 0.06, s * 0.1);
    grupo.add(remo);
  }
  // cuerda enrollada
  const cuerda = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.025, 8, 24), new THREE.MeshStandardMaterial({ color: 0x8b7a5a, roughness: 0.8 }));
  cuerda.rotation.x = Math.PI / 2; cuerda.position.set(0.18, 0.1, 1.45);
  grupo.add(cuerda);
  // farol
  const farol = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.5, metalness: 0.7 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.04, 12), metal);
  const vidrio = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 12),
    new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xff9a3c, emissiveIntensity: 3, transparent: true, opacity: 0.85 }));
  vidrio.position.y = 0.1;
  const tapa = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.07, 12), metal); tapa.position.y = 0.215;
  const asa = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.007, 6, 16, Math.PI), metal); asa.position.y = 0.25;
  const luz = new THREE.PointLight(0xffa457, 2.2, 8, 2);
  luz.position.y = 0.1;
  farol.add(base, vidrio, tapa, asa, luz);
  farol.position.set(-0.25, 0.425, -1.0);
  grupo.add(farol);
  return { grupo, luz, vidrio };
}

// ---------- olas de cada lugar ----------
const OLAS_PLAYA = [[0.25, 1, 0.16, 26], [-0.3, 1, 0.13, 15], [0.5, 0.9, 0.1, 9], [-0.6, 0.8, 0.08, 6], [0.1, 1, 0.07, 4.2], [0.8, 0.6, 0.05, 2.8], [-0.9, 0.4, 0.04, 2.0], [0.3, -1, 0.03, 1.6]];
const OLAS_LAGO = [[0.6, 0.8, 0.05, 3], [-0.5, 0.9, 0.04, 2], [0.9, -0.2, 0.035, 1.4], [0.2, 1, 0.03, 1.0], [-0.8, -0.5, 0.025, 0.7]];
const OLAS_TORMENTA = [[1, 0.2, 0.22, 62], [0.8, 0.6, 0.18, 39], [0.9, -0.4, 0.15, 25], [0.6, 0.8, 0.12, 16], [1, -0.1, 0.1, 10.5], [0.3, 1, 0.08, 7], [0.95, 0.3, 0.07, 4.6], [-0.2, 1, 0.05, 3.1], [0.7, -0.7, 0.04, 2.1], [0.5, 0.5, 0.03, 1.4]];

const alturaBosque = (x, z) => {
  const r = Math.hypot(x, z);
  return (fbm(x * 0.02, z * 0.02) - 0.45) * 10 * smooth(4, 40, r) + (fbm(x * 0.15, z * 0.15, 2) - 0.5) * 0.4 * smooth(1, 6, r);
};
function seguirCamara(agua, ctx) { agua.mesh.position.x = ctx.camPos.x; agua.mesh.position.z = ctx.camPos.z; }

// ---------- definición de escenarios ----------
export const ESCENAS = [
  {
    id: 'mar', nombre: 'Playa', icono: '🌊', exposicion: 0.85,
    clima: { nubes: 0.42, lluvia: 0, truenos: false, estrellas: true, aurora: false },
    cielo: { arriba: 0x24518f, horizonte: 0xe9b88c, abajo: 0x6a7f95, sol: [0.18, 0.1, -1], colorSol: 0xffc483, intSol: 1.5, nubes: 0.42, colorNubes: 0xffe6cf, estrellas: 0, aurora: 0, velNubes: 0.01, nubesBajas: 0.12 },
    luz: { cielo: 0xd6e2ff, suelo: 0xd8b98a, hemi: 1.5, sol: 0xffd0a0, solInt: 3.2 },
    niebla: [0xe6c3a0, 70, 420],
    construir() {
      const mundo = new THREE.Group(), efectos = new THREE.Group();
      const alt = (x, z) => {
        let y = z < -3 ? (z + 3) * 0.085 : 0;
        y += fbm(x * 0.03 + 5, z * 0.03) * 4 * clamp((z - 10) / 30, 0, 1);
        return y + (fbm(x * 0.6, z * 0.6, 2) - 0.5) * 0.05;
      };
      mundo.add(terreno({
        tam: 460, seg: 190, altura: alt, detalle: { escala: 3, fuerza: 0.12 },
        color: (c, x, y, z) => { c.set(0xe8d2a6).lerp(new THREE.Color(0x8f7a5c), smooth(-0.2, -0.7, y)); c.offsetHSL(0, 0, (fbm(x * 0.2, z * 0.2, 2) - 0.5) * 0.06); },
      }));
      const agua = crearAgua({ y: -0.6, olas: OLAS_PLAYA, profundo: 0x03192a, dispersion: 0x1a8a84, niebla: 0xe6c3a0, nieblaCerca: 80, nieblaLejos: 520, orilla: [1, 0.085, -3, -0.6], espuma: 0.6 });
      mundo.add(agua.mesh);
      rocas(mundo, { n: 30, rMin: 7, rMax: 45, altura: alt, seed: 3, filtro: (x, z) => z < -5 && z > -20, color: 0xa89c8a });
      bosque(mundo, { pinos: 0, pasto: 2500, radioPasto: 60, rMin: 0, rMax: 60, altura: alt, seed: 5, filtroPasto: (x, z) => z > 7, colorPasto: 0xb5a66a, vientoPasto: 0.14 });
      return { mundo, efectos, agua, update(t, dt, ctx) { seguirCamara(agua, ctx); } };
    },
  },
  {
    id: 'altamar', nombre: 'Altamar', icono: '🚣', exposicion: 1.5,
    clima: { nubes: 1, lluvia: 1, truenos: true, estrellas: true, aurora: false },
    cielo: { arriba: 0x0e1318, horizonte: 0x29323b, abajo: 0x1a2128, sol: [0.3, 0.4, -0.8], colorSol: 0x9fb0c8, intSol: 0.0, nubes: 1.0, colorNubes: 0x343c46, estrellas: 0, aurora: 0, velNubes: 0.035, nubesBajas: 0.06 },
    luz: { cielo: 0x6c7a8c, suelo: 0x0b0f12, hemi: 0.5, sol: 0x8090a8, solInt: 0.3 },
    niebla: [0x1d242b, 18, 200],
    construir() {
      const mundo = new THREE.Group(), efectos = new THREE.Group();
      const agua = crearAgua({ y: 0, olas: OLAS_TORMENTA, amp: 0.72, profundo: 0x010508, dispersion: 0x0a3a3a, niebla: 0x1d242b, nieblaCerca: 25, nieblaLejos: 230, espuma: 0.95, detalle: 1.4 });
      agua.uniforms.uBoatOn.value = 1;
      mundo.add(agua.mesh);
      const barca = crearBarca();
      efectos.add(particulas({ n: 500, caja: [30, 4, 30], vel: [7, 0.3, 2], balanceo: 1.2, tam: 0.05, color: 0xc8d2dc, opacidad: 0.25, seed: 13 })); // rocío del mar
      const up = new THREE.Vector3(0, 1, 0), nTmp = new THREE.Vector3(), qObj = new THREE.Quaternion(), lampW = new THREE.Vector3();
      let flick = 0;
      return {
        mundo, efectos, barca: barca.grupo, agua, olasClima: true,
        update(t, dt, ctx) {
          seguirCamara(agua, ctx);
          const modo = ctx.balanceo;
          const calma = modo === 'quieto' ? 1 : modo === 'suave' ? 0.55 : 0;
          const inclinacion = modo === 'real' ? 0.8 : modo === 'suave' ? 0.45 : 0;
          agua.uniforms.uCalm.value.set(ctx.dolly.position.x, ctx.dolly.position.z, calma, 28);
          const m = agua.muestra(ctx.dolly.position.x, ctx.dolly.position.z, t);
          const k = 1 - Math.exp(-dt * 5);
          ctx.dolly.position.y += (m.y - 0.24 - ctx.dolly.position.y) * k;
          nTmp.set(m.nx, m.ny, m.nz).lerp(up, 1 - inclinacion).normalize();
          qObj.setFromUnitVectors(up, nTmp);
          ctx.dolly.quaternion.slerp(qObj, 1 - Math.exp(-dt * 3));
          ctx.dolly.updateMatrixWorld(true);
          agua.uniforms.uBoatInv.value.copy(barca.grupo.matrixWorld).invert();
          flick += dt;
          const parpadeo = 1 + Math.sin(t * 17) * 0.06 + Math.sin(t * 7.3) * 0.08 + (Math.random() - 0.5) * 0.08;
          barca.luz.intensity = 2.2 * parpadeo;
          barca.vidrio.material.emissiveIntensity = 3 * parpadeo;
          barca.luz.getWorldPosition(lampW);
          agua.uniforms.uLampPos.value.copy(lampW);
          agua.uniforms.uLampColor.value.setRGB(1.0, 0.55, 0.22).multiplyScalar(0.9 * parpadeo);
        },
      };
    },
  },
  {
    id: 'bosque', nombre: 'Bosque', icono: '🌲', exposicion: 1.0,
    clima: { nubes: 0.45, lluvia: 0, truenos: false, estrellas: true, aurora: false },
    cielo: { arriba: 0x4f86c9, horizonte: 0xd2e3e6, abajo: 0x50603a, sol: [-0.5, 0.55, -0.4], colorSol: 0xfff0d0, intSol: 1, nubes: 0.45, colorNubes: 0xffffff, estrellas: 0, aurora: 0, velNubes: 0.012, nubesBajas: 0.12 },
    luz: { cielo: 0xdbeaff, suelo: 0x3b4a22, hemi: 1.6, sol: 0xfff0d0, solInt: 3.0 },
    niebla: [0xb9cfc9, 12, 170],
    construir() {
      const mundo = new THREE.Group(), efectos = new THREE.Group();
      mundo.add(terreno({
        tam: 320, seg: 160, altura: alturaBosque, detalle: { escala: 1.5, fuerza: 0.28 },
        color: (c, x, y, z) => {
          const r = Math.hypot(x, z);
          c.set(0x34501f).lerp(new THREE.Color(0x667a33), fbm(x * 0.05, z * 0.05));
          c.lerp(new THREE.Color(0x4a3b28), smooth(0.55, 0.75, fbm(x * 0.09 + 3, z * 0.09)) * 0.6);
          if (r < 3.5) c.lerp(new THREE.Color(0x54442e), 1 - r / 3.5);
        },
      }));
      bosque(mundo, { pinos: 420, redondos: 220, arbustos: 220, pasto: 9000, rMin: 6, rMax: 150, altura: alturaBosque, seed: 11, hoja: 0x2c5527, hojaRedonda: 0x4e7a2b, arbusto: 0x41682b, tronco: 0x4a3524, colorPasto: 0x6a8a32 });
      rocas(mundo, { n: 45, rMin: 3, rMax: 60, altura: alturaBosque, seed: 17, color: 0x77766e });
      efectos.add(particulas({ n: 450, caja: [20, 8, 20], vel: [0.1, 0.02, 0.05], balanceo: 0.6, tam: 0.012, color: 0xfff6d8, opacidad: 0.6, seed: 4 }));
      return { mundo, efectos, update() { } };
    },
  },
  {
    id: 'tormenta', nombre: 'Tormenta', icono: '⛈️', exposicion: 1.2,
    clima: { nubes: 0.95, lluvia: 1, truenos: true, estrellas: true, aurora: false },
    cielo: { arriba: 0x252b33, horizonte: 0x56606b, abajo: 0x2a2f2a, sol: [0, 0.6, -1], colorSol: 0xffffff, intSol: 0, nubes: 0.95, colorNubes: 0x3a4049, estrellas: 0, aurora: 0, velNubes: 0.025, nubesBajas: 0.08 },
    luz: { cielo: 0x8a96a8, suelo: 0x1e231c, hemi: 0.9, sol: 0xb0b8c8, solInt: 0.35 },
    niebla: [0x47505a, 4, 95],
    construir() {
      const mundo = new THREE.Group(), efectos = new THREE.Group();
      mundo.add(terreno({ tam: 320, seg: 160, altura: alturaBosque, detalle: { escala: 1.5, fuerza: 0.25 }, color: (c, x, y, z) => c.set(0x26361d).lerp(new THREE.Color(0x3b4628), fbm(x * 0.05, z * 0.05)) }));
      bosque(mundo, { pinos: 450, redondos: 160, arbustos: 180, pasto: 8000, rMin: 6, rMax: 150, altura: alturaBosque, seed: 23, hoja: 0x1d361f, hojaRedonda: 0x2c4624, tronco: 0x33261c, colorPasto: 0x3f5a26, viento: 0.009, vientoPasto: 0.3 });
      return { mundo, efectos, update() { } };
    },
  },
  {
    id: 'noche', nombre: 'Noche', icono: '🌌', exposicion: 1.5,
    clima: { nubes: 0.12, lluvia: 0, truenos: false, estrellas: true, aurora: true },
    cielo: { arriba: 0x040815, horizonte: 0x121e36, abajo: 0x05070c, sol: [0.4, 0.3, -0.85], colorSol: 0xc8d8ff, intSol: 0.8, nubes: 0.12, colorNubes: 0x1a2233, estrellas: 1, aurora: 1, velNubes: 0.006, nubesBajas: 0.12 },
    luz: { cielo: 0x334466, suelo: 0x0a0c10, hemi: 0.55, sol: 0x9fb4ff, solInt: 0.7 },
    niebla: [0x0d172d, 30, 300],
    construir() {
      const mundo = new THREE.Group(), efectos = new THREE.Group();
      const lago = (x, z) => 1 - smooth(0.8, 1.05, Math.hypot(x / 60, (z + 62) / 52));
      const alt = (x, z) => {
        const m = lago(x, z);
        const colinas = Math.max(0, (fbm(x * 0.015, z * 0.015) - 0.3) * 14) * smooth(10, 80, Math.hypot(x, z));
        return -2.2 * m + (1 - m) * colinas + (fbm(x * 0.2, z * 0.2, 2) - 0.5) * 0.15;
      };
      mundo.add(terreno({ tam: 420, seg: 170, altura: alt, detalle: { escala: 1.5, fuerza: 0.25 }, color: (c, x, y, z) => c.set(y < -0.3 ? 0x2a2a24 : 0x18261a).lerp(new THREE.Color(0x22301c), fbm(x * 0.05, z * 0.05)) }));
      const agua = crearAgua({ y: -0.5, olas: OLAS_LAGO, profundo: 0x010309, dispersion: 0x0a1a2c, niebla: 0x0d172d, nieblaCerca: 60, nieblaLejos: 320, espuma: 0.2, detalle: 0.5 });
      mundo.add(agua.mesh);
      bosque(mundo, { pinos: 500, pasto: 2500, rMin: 8, rMax: 190, altura: alt, seed: 31, filtro: (x, z, y) => y > -0.1, hoja: 0x101c14, tronco: 0x1a140f, colorPasto: 0x22331f });
      efectos.add(particulas({ n: 140, caja: [16, 3, 16], balanceo: 0.8, tam: 0.025, color: 0xd8ff6a, opacidad: 1, parpadeo: true, aditivo: true, seed: 6 }));
      return { mundo, efectos, agua, update(t, dt, ctx) { seguirCamara(agua, ctx); } };
    },
  },
  {
    id: 'nieve', nombre: 'Nieve', icono: '🏔️', exposicion: 0.85, precipitacion: 'Nevada',
    clima: { nubes: 0.55, lluvia: 0.7, truenos: false, estrellas: true, aurora: false },
    cielo: { arriba: 0x6f92c0, horizonte: 0xe3e9ef, abajo: 0xdde4ea, sol: [0.6, 0.3, -0.5], colorSol: 0xfff4e0, intSol: 0.9, nubes: 0.55, colorNubes: 0xf2f4f7, estrellas: 0, aurora: 0, velNubes: 0.015, nubesBajas: 0.1 },
    luz: { cielo: 0xeaf2ff, suelo: 0xc9d3de, hemi: 1.7, sol: 0xfff4e0, solInt: 2.4 },
    niebla: [0xdfe6ee, 20, 430],
    construir() {
      const mundo = new THREE.Group(), efectos = new THREE.Group();
      const alt = (x, z) => {
        const r = Math.hypot(x, z);
        return (fbm(x * 0.012, z * 0.012) - 0.4) * 18 * smooth(8, 90, r) + (fbm(x * 0.08, z * 0.08, 3) - 0.5) * 0.8 * smooth(2, 10, r);
      };
      mundo.add(terreno({ tam: 420, seg: 170, altura: alt, detalle: { escala: 2, fuerza: 0.06, brillo: 1.2 }, color: (c, x, y, z) => c.set(0xf4f7fb).lerp(new THREE.Color(0xc3d2e6), clamp(-y * 0.08 + fbm(x * 0.1, z * 0.1) * 0.3, 0, 1)) }));
      montanas(mundo, {});
      bosque(mundo, { pinos: 380, rMin: 7, rMax: 170, altura: alt, seed: 41, hoja: 0xa9bfb2, tronco: 0x4a3a2e, escala: [1.4, 3.2], viento: 0.003 });
      const nevada = particulas({ n: 3200, caja: [30, 16, 30], vel: [0.4, -0.9, 0.15], balanceo: 0.5, tam: 0.03, color: 0xffffff, opacidad: 0.9, seed: 9 });
      efectos.add(nevada);
      return { mundo, efectos, precip: nevada, update() { } };
    },
  },
];
