// Mundo "Café": tu mesa junto al ventanal, la lluvia, la calle con gente y carros, y quien tú quieras a tu lado.
import * as THREE from 'three';

import { G, particulas } from './escenas.js';
import { Obra, mate, luminoso, lienzo, plano, manchas, Letrero, memoria, recordar, sombrear, azar } from './obra.js';
import { Persona, Peaton, publico, PIELES, PELOS, COLORES_PELO, ROPAS, COLORES_ROPA, GORROS } from './personajes.js';
import { Bebida, BEBIDAS } from './interaccion.js';

const VENTANA = -1.55;   // dónde está el vidrio
const TINTES = { original: [0xb3bdd8, 0.9], amanecer: [0xd9b7a6, 0.6], dia: [0xd3dae2, 0.15], atardecer: [0xd9a582, 0.6], noche: [0x7482ae, 1] };   // [color de la calle, luces encendidas]

export function fachada(seed, w, h, tiendas) {   // edificio pintado: color y, aparte, sus ventanas encendidas
  const W = 512, H = Math.round(512 * h / w), r = azar(seed), pisos = Math.max(2, Math.round(h / 3.2)), cols = Math.max(3, Math.round(w / 2.1)), base = ['#8d6a58', '#a08c74', '#6f7a86', '#94574a', '#b09f86', '#5f6b62'][Math.floor(r() * 6)];
  const ventanas = []; for (let p = tiendas ? 1 : 0; p < pisos; p++) for (let c = 0; c < cols; c++) ventanas.push([c, p, r() < 0.5, ['#ffd48a', '#ffe6b8', '#ffc06a', '#cfe4ff'][Math.floor(r() * 4)]]);
  const cw = W / cols, ph = H / pisos, tienda = ['PANADERÍA', 'LIBROS', 'FLORES', 'CINE', 'MÚSICA', 'TACOS'][seed % 6], tono = ['#c2463c', '#2f6f73', '#c98a2b', '#5a4a8a'][seed % 4];
  const dia = lienzo(W, H, g => {
    g.fillStyle = base; g.fillRect(0, 0, W, H); for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},0.05)`; g.fillRect(r() * W, r() * H, 9, 3); }
    g.fillStyle = 'rgba(0,0,0,0.25)'; for (let p = 1; p < pisos; p++) g.fillRect(0, H - p * ph, W, 4); g.fillStyle = 'rgba(255,255,255,0.2)'; g.fillRect(0, 0, W, 10);
    for (const [c, p] of ventanas) { const x = c * cw + cw * 0.24, y = H - (p + 1) * ph + ph * 0.2, a = cw * 0.52, b = ph * 0.58; g.fillStyle = '#e4ddcf'; g.fillRect(x - 5, y - 5, a + 10, b + 12); g.fillStyle = '#2f3a49'; g.fillRect(x, y, a, b); g.fillStyle = 'rgba(190,210,230,0.25)'; g.fillRect(x, y, a, b * 0.4); g.fillStyle = '#e4ddcf'; g.fillRect(x + a / 2 - 2, y, 4, b); }
    if (tiendas) { const y = H - ph; g.fillStyle = '#2a2624'; g.fillRect(0, y, W, ph); g.fillStyle = '#c8b28a'; g.fillRect(W * 0.06, y + ph * 0.36, W * 0.56, ph * 0.52); g.fillRect(W * 0.72, y + ph * 0.36, W * 0.2, ph * 0.64); for (let i = 0; i < 14; i++) { g.fillStyle = i % 2 ? '#f2ece0' : tono; g.fillRect(W * 0.04 + i * W * 0.066, y + ph * 0.16, W * 0.066, ph * 0.2); } g.fillStyle = '#fff'; g.font = `800 ${ph * 0.14}px system-ui`; g.fillText(tienda, W * 0.08, y + ph * 0.12); }
  });
  const luz = lienzo(W, H, g => {
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    for (const [c, p, on, col] of ventanas) if (on) { g.fillStyle = col; g.fillRect(c * cw + cw * 0.24, H - (p + 1) * ph + ph * 0.2, cw * 0.52, ph * 0.58); g.fillStyle = '#000'; g.fillRect(c * cw + cw * 0.5 - 2, H - (p + 1) * ph + ph * 0.2, 4, ph * 0.58); }
    if (tiendas) { const y = H - ph; g.fillStyle = '#ffcf8a'; g.fillRect(W * 0.06, y + ph * 0.38, W * 0.56, ph * 0.5); g.fillStyle = '#ffbd6a'; g.fillRect(W * 0.72, y + ph * 0.38, W * 0.2, ph * 0.6); g.fillStyle = '#6a4a2a'; for (let i = 0; i < 7; i++) g.fillRect(W * (0.09 + i * 0.075), y + ph * (0.66 + (i % 3) * 0.04), W * 0.04, ph * 0.2); g.fillStyle = '#ffe9d0'; g.font = `800 ${ph * 0.14}px system-ui`; g.fillText(tienda, W * 0.08, y + ph * 0.12); }
  });
  return { dia, luz };
}

function carro(color, tipo) {
  const o = new Obra(), l = new Obra(), largo = tipo === 2 ? 7.5 : 4.2, alto = tipo === 2 ? 2.5 : 0.62;
  if (tipo === 2) { o.suave(largo, 2.35, 2.2, 0.16, color, 0, 1.65, 0); o.caja(largo - 0.5, 0.85, 2.24, 0x27303c, 0.1, 2.05, 0); for (let i = 0; i < 6; i++) o.caja(0.09, 0.87, 2.26, color, -2.8 + i * 1.12, 2.05, 0); l.caja(largo - 0.7, 0.5, 2.245, 0xffe3ae, 0.1, 2.0, 0); for (let i = 0; i < 6; i++) l.caja(0.14, 0.55, 2.26, 0x3a3428, -2.8 + i * 1.12, 2.0, 0); }
  else { o.suave(largo, alto, 1.8, 0.18, color, 0, 0.62, 0); o.suave(2.2, 0.62, 1.55, 0.22, 0x27303c, -0.2, 1.13, 0); o.suave(1.75, 0.1, 1.45, 0.05, color, -0.2, 1.43, 0); for (const x of [-0.95, 0, 0.7]) o.caja(0.07, 0.5, 1.58, color, -0.12 + x, 1.15, 0, 0, 0, x * 0.35); if (tipo === 1) { o.caja(0.5, 0.17, 0.25, 0xf3d24a, -0.2, 1.56, 0); l.caja(0.5, 0.15, 0.26, 0xffe08a, -0.2, 1.56, 0); } }
  const ex = largo / 2 - 0.85; for (const x of [-ex, ex]) for (const z of [-0.85, 0.85]) { o.cil(0.33, 0.33, 0.22, 0x17181b, x, 0.33, z, Math.PI / 2); o.cil(0.17, 0.17, 0.24, 0xa9adb5, x, 0.33, z, Math.PI / 2); }
  for (const z of [-0.62, 0.62]) { l.suave(0.08, 0.16, 0.34, 0.03, 0xfff3d0, largo / 2 - 0.02, 0.68, z); l.suave(0.08, 0.14, 0.34, 0.03, 0xff3a2a, -largo / 2 + 0.02, 0.7, z); }
  return { cuerpo: sombrear(o.geo()), luces: l.geo(), largo };
}

const cristalFrag = /* glsl */`precision highp float; varying vec2 vUv; uniform float uTime, uLluvia, uCal;
float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
vec2 capa(vec2 uv, float esc, float vel, float s){                 // gotas que resbalan dejando su rastro
  vec2 g = uv * vec2(esc, esc * 0.42); float c = floor(g.x), f = h(vec2(c, s)); g.y += uTime * vel * (0.35 + f) + f * 13.0;
  vec2 id = vec2(c, floor(g.y)), q = fract(g); float a = h(id + s); if (a > uLluvia * 0.75) return vec2(0.0);
  float cx = 0.5 + (h(id + 3.1) - 0.5) * 0.55 + sin(q.y * 9.0 + a * 20.0) * 0.05, y = 0.22 + 0.1 * a;
  vec2 d = vec2((q.x - cx), (q.y - y) * 2.3); float r = 0.13 + 0.09 * a, m = smoothstep(r, r * 0.55, length(d));
  float rastro = smoothstep(0.045, 0.0, abs(q.x - cx)) * smoothstep(y, y + 0.1, q.y) * smoothstep(1.0, 0.3, q.y);
  return vec2(max(m, rastro * 0.35), m * smoothstep(r * 0.75, 0.0, length(d - vec2(-0.045, 0.07)))); }
vec2 fijas(vec2 uv){ vec2 g = uv * 46.0, id = floor(g), q = fract(g) - 0.5; float a = h(id + 7.0); if (a > uLluvia * 0.5) return vec2(0.0);
  vec2 o = (vec2(h(id + 1.0), h(id + 2.0)) - 0.5) * 0.5; float r = 0.1 + 0.14 * h(id + 5.0), m = smoothstep(r, r * 0.6, length(q - o)); return vec2(m * 0.8, m * smoothstep(r * 0.6, 0.0, length(q - o - vec2(-0.04, 0.06)))); }
void main(){ vec2 uv = vUv * vec2(7.2, 2.5); vec2 g = fijas(uv) + capa(uv, 7.0, 0.55, 1.0); if (uCal > 0.5) g += capa(uv + 3.7, 12.0, 0.33, 5.0) * 0.8;
  float vaho = (smoothstep(0.35, 0.0, vUv.y) + smoothstep(0.8, 1.0, vUv.y) * 0.5) * 0.16 * uLluvia; g = min(g, 1.0);
  vec3 c = mix(vec3(0.62, 0.7, 0.8), vec3(1.0), g.y); float a = max(vaho, g.x * 0.2 + g.y * 0.6); if (a < 0.004) discard; gl_FragColor = vec4(c, a); }`;

export function cristalLluvia(w, h) {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ uniforms: { uTime: G.uTime, uLluvia: { value: 0.7 }, uCal: G.uCal }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: cristalFrag, transparent: true, depthWrite: false }));
}
export function lluviaFija(n, caja, centro) {   // lluvia que cae solo afuera
  const p = particulas({ n, caja, vel: [1.2, -9.5, 0.3], color: 0xb4c0d4, opacidad: 0.34, lineas: true, largo: 0.4, seed: 8 });
  p.material.uniforms.uCam = { value: new THREE.Vector3(...centro) }; p.userData.n = n; return p;
}
export const ponerLluvia = (p, v) => { p.visible = v > 0.02; p.geometry.setDrawRange(0, Math.ceil(p.userData.n * v) * 2); };

export function construirCafe({ audio }) {
  const mundo = new THREE.Group(), efectos = new THREE.Group(), interactivos = [], r = azar(77);
  const op = memoria('cafe', { bebida: 0, gente: 1, calle: 1, compania: 1, mujer: 1, piel: 1, pelo: 1, colorPelo: 1, estilo: 1, ropa: 5, lentes: 0, gorro: 0 });
  const madera = 0x80624a, oscura = 0x3b2517, crema = 0xe8dcc6, verde = 0x2f4f45;

  // ---------- local ----------
  const X0 = -5.5, X1 = 5.5, Z1 = 6.5, H = 3.3;
  const piso = lienzo(512, 512, g => { for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) { const k = r() * 14; g.fillStyle = `rgb(${116 + k},${78 + k * 0.8},${50 + k * 0.6})`; const y = (j * 256 + (i % 2) * 128) % 512; g.fillRect(i * 64, y, 64, 256); if (y > 256) g.fillRect(i * 64, y - 512, 64, 256); } g.strokeStyle = 'rgba(30,15,8,0.55)'; g.lineWidth = 2; for (let i = 0; i < 8; i++) { g.strokeRect(i * 64, (i % 2) * 128 - 256, 64, 256); g.strokeRect(i * 64, (i % 2) * 128, 64, 256); g.strokeRect(i * 64, (i % 2) * 128 + 256, 64, 256); } for (let i = 0; i < 900; i++) { g.fillStyle = 'rgba(40,20,10,0.09)'; g.fillRect(r() * 512, r() * 512, 1.5, 30 + r() * 60); } }, { repetir: [6, 4.5] });
  mundo.add(plano(X1 - X0, Z1 - VENTANA, new THREE.MeshStandardMaterial({ map: piso, roughness: 0.6, fog: false }), 0, 0, (Z1 + VENTANA) / 2, -Math.PI / 2));
  const s = new Obra(), luz = new Obra();
  s.caja(X1 - X0, 0.1, Z1 - VENTANA, 0x4a3a2e, 0, H + 0.05, (Z1 + VENTANA) / 2); for (let i = 0; i < 5; i++) s.caja(X1 - X0, 0.16, 0.14, oscura, 0, H - 0.08, VENTANA + 0.8 + i * 1.7);
  for (const x of [X0, X1]) { s.caja(0.1, H, Z1 - VENTANA, crema, x, H / 2, (Z1 + VENTANA) / 2); s.caja(0.16, 1.1, Z1 - VENTANA, verde, x, 0.55, (Z1 + VENTANA) / 2); s.caja(0.2, 0.05, Z1 - VENTANA, madera, x, 1.12, (Z1 + VENTANA) / 2); }
  s.caja(X1 - X0, H, 0.1, 0xa35a3f, 0, H / 2, Z1); for (let y = 0; y < 22; y++) s.caja(X1 - X0, 0.008, 0.012, 0xc9a48c, 0, 0.15 * y, Z1 - 0.055);
  // ventanal
  s.caja(X1 - X0, 0.42, 0.2, verde, 0, 0.21, VENTANA); s.caja(X1 - X0, 0.05, 0.42, madera, 0, 0.44, VENTANA + 0.1); s.caja(X1 - X0, 0.36, 0.2, verde, 0, H - 0.18, VENTANA);
  for (const x of [-5.45, -3.5, -1.75, 1.75, 3.5, 5.45]) s.caja(0.075, H, 0.1, oscura, x, H / 2, VENTANA); s.caja(X1 - X0, 0.05, 0.08, oscura, 0, 2.45, VENTANA);
  const vidrio = cristalLluvia(X1 - X0, H - 0.8); vidrio.position.set(0, 0.45 + (H - 0.8) / 2, VENTANA + 0.01); vidrio.renderOrder = 2; mundo.add(vidrio);
  const rotulo = lienzo(1024, 200, g => { g.font = 'italic 700 120px Georgia, serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(255,240,214,0.9)'; g.translate(1024, 0); g.scale(-1, 1); g.fillText('Café Refugio', 512, 130); });
  mundo.add(plano(2.3, 0.45, new THREE.MeshBasicMaterial({ map: rotulo, transparent: true, fog: false, depthWrite: false }), 0, 2.72, VENTANA + 0.03));
  // barra, cafetera y repisas
  s.suave(5.2, 1.05, 0.65, 0.04, verde, 1.6, 0.53, 4.4); s.suave(5.4, 0.07, 0.85, 0.03, madera, 1.6, 1.09, 4.4); for (let i = 0; i < 9; i++) s.caja(0.03, 0.8, 0.02, 0x3f665a, -0.7 + i * 0.58, 0.52, 4.065);
  s.suave(0.85, 0.5, 0.45, 0.05, 0xc7ccd2, 2.9, 1.38, 4.5); s.cil(0.06, 0.06, 0.08, 0x222222, 2.7, 1.24, 4.24); s.cil(0.06, 0.06, 0.08, 0x222222, 3.1, 1.24, 4.24); s.caja(0.75, 0.06, 0.4, 0x23262b, 2.9, 1.15, 4.42);
  s.suave(0.95, 0.42, 0.5, 0.03, 0x5a3b26, 0.3, 1.33, 4.4); luz.caja(0.85, 0.26, 0.01, 0xffd9a0, 0.3, 1.34, 4.146); for (let i = 0; i < 5; i++) { s.suave(0.12, 0.08, 0.1, 0.035, [0xc98a4a, 0x8a4a24, 0xe7b8a0][i % 3], -0.02 + i * 0.16, 1.27, 4.12); }
  for (const y of [1.65, 2.15]) { s.caja(4.6, 0.045, 0.28, madera, 1.6, y, Z1 - 0.2); for (let i = 0; i < 19; i++) { const x = -0.55 + i * 0.235; if (r() < 0.55) s.cil(0.045, 0.036, 0.09, [0xf3eee4, 0xc9705a, 0x2f6f73, 0xd6a748][Math.floor(r() * 4)], x, y + 0.07, Z1 - 0.2, 0, 0, 0, 14); else s.cil(0.055, 0.055, 0.17, [0x4a2a18, 0x8a5a34, 0xd9c6a0][Math.floor(r() * 3)], x, y + 0.108, Z1 - 0.2, 0, 0, 0, 14); } }
  const pizarra = lienzo(512, 384, g => { g.fillStyle = '#20282a'; g.fillRect(0, 0, 512, 384); g.strokeStyle = '#8a5a34'; g.lineWidth = 18; g.strokeRect(0, 0, 512, 384); g.fillStyle = '#f4efe2'; g.font = 'italic 700 46px Georgia'; g.fillText('Hoy tenemos', 120, 72); g.font = '30px Georgia'; BEBIDAS.slice(0, 6).forEach((b, i) => g.fillText('• ' + b.nombre, 60 + (i % 2) * 220, 140 + Math.floor(i / 2) * 62)); g.fillStyle = '#f0b96a'; g.fillText('y pan recién horneado', 110, 335); });
  mundo.add(plano(1.5, 1.12, new THREE.MeshStandardMaterial({ map: pizarra, roughness: 0.9, fog: false }), -2.4, 1.95, Z1 - 0.07, 0, Math.PI));
  // cuadros y librero
  for (const [z, c] of [[0.6, 0xc9705a], [2.0, 0x4d7f8a], [3.4, 0xd6a748]]) { s.caja(0.05, 0.75, 0.58, oscura, X0 + 0.09, 1.95, z); s.caja(0.06, 0.62, 0.45, 0xf0e6d2, X0 + 0.09, 1.95, z); s.cil(0.13, 0.13, 0.065, c, X0 + 0.09, 2.0, z, 0, 0, Math.PI / 2, 24); }
  for (let y = 0; y < 4; y++) { s.caja(0.32, 0.04, 1.8, madera, X1 - 0.22, 0.35 + y * 0.5, 1.6); let z = 0.75; while (z < 2.4) { const w = 0.03 + r() * 0.035, h = 0.24 + r() * 0.14; s.caja(0.2, h, w * 0.92, [0x9a3b34, 0x2f5a6e, 0xd0a24a, 0x3f6b4f, 0x6b4a78, 0xd9cfbc][Math.floor(r() * 6)], X1 - 0.22, 0.37 + y * 0.5 + h / 2, z); z += w; } }
  for (const z of [0.68, 2.52]) s.caja(0.34, 2.1, 0.05, madera, X1 - 0.22, 1.05, z);
  // plantas
  const planta = (x, z, k = 1) => { s.cil(0.16 * k, 0.12 * k, 0.28 * k, 0xb8653f, x, 0.14 * k, z); for (let i = 0; i < 13; i++) { const a = i * 2.4, t = 0.35 + (i % 4) * 0.14; s.pon(new THREE.SphereGeometry(0.12 * k, 8, 6), i % 2 ? 0x3f7a4c : 0x2f6340, x + Math.cos(a) * 0.17 * k, (0.35 + t * 0.9) * k, z + Math.sin(a) * 0.17 * k, Math.cos(a) * 0.7, a, 0.6, 0.45, 1.7, 0.18); } };
  planta(-5.05, -1.05, 1.25); planta(5.05, 0.05, 1.05); planta(-5.0, 5.9, 1.3);

  // ---------- mesas ----------
  const mesa = (x, z, r2 = 0.42) => { s.cil(r2, r2, 0.035, madera, x, 0.735, z, 0, 0, 0, 36); s.cil(r2 + 0.006, r2 + 0.006, 0.014, oscura, x, 0.717, z, 0, 0, 0, 36); s.cil(0.032, 0.032, 0.7, 0x22252a, x, 0.36, z); s.cil(0.22, 0.25, 0.025, 0x22252a, x, 0.015, z); };
  const silla = (x, z, ry) => { const o = new Obra(); o.suave(0.42, 0.05, 0.42, 0.02, 0xb07a3f, 0, 0.44, 0); o.suave(0.4, 0.34, 0.04, 0.02, madera, 0, 0.78, -0.2, -0.1); for (const a of [-1, 1]) { o.cil(0.014, 0.014, 0.5, 0x22252a, a * 0.17, 0.68, -0.195, -0.07); for (const b of [-1, 1]) o.cil(0.014, 0.011, 0.44, 0x22252a, a * 0.18, 0.22, b * 0.18, b * 0.06, 0, -a * 0.06); } const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z); for (const g of o.piezas) s.piezas.push(g.applyMatrix4(m)); };
  mesa(0, -0.62, 0.46); silla(0, 0.2, Math.PI); silla(0.98, -0.5, -Math.PI / 2 - 0.15);
  const gente = [], sombras = [[0, -0.62, 1.5, 1.5], [0, 0.2, 0.9, 0.9], [0.98, -0.5, 0.9, 0.9]];
  [[-2.6, -0.5], [3.2, -0.5], [-3.6, 2.1], [-0.9, 2.3], [2.4, 1.9]].forEach(([x, z], i) => {
    mesa(x, z); sombras.push([x, z, 2.3, 1.6]); const a = [0.2, -0.3, 0.7, 0, 0.4][i];
    for (const k of [0, 1]) { const g = a + k * Math.PI, px = x + Math.cos(g) * 0.74, pz = z + Math.sin(g) * 0.74, ry = Math.atan2(x - px, z - pz); silla(px, pz, ry); if (!(i === 3 && k) && !(i === 1 && k)) gente.push([px, pz, ry, 'sentado', 0.49]); s.cil(0.038, 0.028, 0.08, [0xf3eee4, 0xc9705a][k], x + Math.cos(g) * 0.2, 0.793, z + Math.sin(g) * 0.2); }
  });
  // cosas en tu mesa: platito, pan dulce, florero
  s.cil(0.075, 0.06, 0.012, 0xf3eee4, 0.15, 0.759, -0.42, 0, 0, 0, 28); s.cil(0.1, 0.08, 0.014, 0xe7ded0, -0.21, 0.76, -0.5, 0, 0, 0, 28); s.pon(new THREE.TorusGeometry(0.045, 0.022, 10, 20, Math.PI * 1.45), 0xc98a3f, -0.21, 0.785, -0.5, -Math.PI / 2, 0, 0.5); for (const a of [0.5, 0.5 + Math.PI * 1.45]) s.bola(0.0215, 0xc98a3f, -0.21 + Math.cos(a) * 0.045, 0.785, -0.5 - Math.sin(a) * 0.045); for (let i = 0; i < 5; i++) s.pon(new THREE.TorusGeometry(0.0225, 0.003, 6, 12), 0xa3682a, -0.21 + Math.cos(i * 0.9 + 0.6) * 0.045, 0.785, -0.5 - Math.sin(i * 0.9 + 0.6) * 0.045, 0, i * 0.9 + 0.6, 0);
  s.cil(0.02, 0.032, 0.11, 0x6fa3a8, -0.02, 0.808, -0.86, 0, 0, 0, 18); for (const [a, c] of [[-0.3, 0xf2c14e], [0.25, 0xe07a8a], [0.02, 0xf6f0e4]]) { s.cil(0.0025, 0.0025, 0.13, 0x3f7a4c, -0.02 + a * 0.1, 0.9, -0.86, 0, 0, -a); for (let i = 0; i < 6; i++) s.bola(0.011, c, -0.02 + a * 0.22 + Math.cos(i * 1.047) * 0.015, 0.97, -0.86 + Math.sin(i * 1.047) * 0.015, 1, 0.5, 1); s.bola(0.009, 0xd08a2b, -0.02 + a * 0.22, 0.974, -0.86); }
  // lámparas colgantes
  for (const [x, z] of [[0, -0.75], [-2.6, -0.5], [3.2, -0.5], [-3.6, 2.1], [-0.9, 2.3], [2.4, 1.9], [0.4, 4.3], [2.8, 4.3]]) { s.cil(0.006, 0.006, 1.0, 0x1a1a1a, x, H - 0.5, z, 0, 0, 0, 6); s.pon(new THREE.CylinderGeometry(0.05, 0.19, 0.17, 24, 1, true), 0xc98a2b, x, 2.28, z); s.pon(new THREE.CylinderGeometry(0.048, 0.186, 0.168, 24, 1, true).scale(-1, 1, 1), 0xfff0cc, x, 2.278, z); luz.bola(0.048, 0xffe2a8, x, 2.23, z); }
  const mat = mate(); mundo.add(s.malla(mate({ side: THREE.DoubleSide })), luz.malla(luminoso({ toneMapped: false })), manchas(sombras, 0.5));
  const clientes = publico([...gente, [-1.75, 3.5, 2.6, 'pie']], mat, 31); mundo.add(clientes);
  const barista = new Persona({ mujer: true, piel: 0xb0764a, pelo: 3, colorPelo: 0x17130f, estilo: 0, ropa: 0xe9e6df, pantalon: 0x2f4f45, lentes: true }, mat); barista.grupo.position.set(2.2, 0.9, 5.15); barista.grupo.rotation.y = Math.PI; mundo.add(barista.grupo);
  for (const [c, i, x, y, z] of [[0xffc684, 5.5, 0.1, 2.1, -0.55], [0xffb873, 11, -2.8, 2.4, 2.3], [0xffb873, 11, 2.4, 2.4, 3.2]]) { const l = new THREE.PointLight(c, i, 11, 1.7); l.position.set(x, y, z); mundo.add(l); }

  // ---------- la calle ----------
  const calle = new THREE.Group(); mundo.add(calle);
  const matCalle = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), matFaro = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), c = new Obra(), faros = new Obra();
  c.caja(110, 0.1, 3.2, 0x8f8c86, 0, -0.1, VENTANA - 1.7); c.caja(110, 0.14, 0.2, 0xb5b2aa, 0, -0.1, VENTANA - 3.4); c.caja(110, 0.1, 9, 0x3a3e46, 0, -0.24, VENTANA - 8); c.caja(110, 0.14, 0.2, 0xb5b2aa, 0, -0.1, VENTANA - 12.6); c.caja(110, 0.1, 3.4, 0x8f8c86, 0, -0.1, VENTANA - 14.3);
  for (let i = 0; i < 80; i++) c.caja(0.02, 0.012, 3, 0x6f6c66, -40 + i, -0.05, VENTANA - 1.7); for (let i = 0; i < 22; i++) c.caja(2, 0.01, 0.13, 0xe7dfb8, -44 + i * 4, -0.186, VENTANA - 8);
  for (let i = 0; i < 9; i++) c.caja(0.5, 0.01, 7.6, 0xd9d9d4, 7.4 + i * 0.95, -0.185, VENTANA - 8);
  for (let i = -4; i <= 4; i++) for (const z of [VENTANA - 3.1, VENTANA - 13]) { const x = i * 9 + (z < -10 ? 3 : -2.8); c.cil(0.05, 0.08, 4.4, 0x24282e, x, 2.1, z, 0, 0, 0, 10); c.caja(0.07, 0.07, 0.8, 0x24282e, x, 4.28, z + (z < -10 ? 0.35 : -0.35)); c.cil(0.1, 0.24, 0.2, 0x24282e, x, 4.2, z + (z < -10 ? 0.75 : -0.75)); faros.bola(0.15, 0xffdc9a, x, 4.1, z + (z < -10 ? 0.75 : -0.75), 1, 0.7, 1); }
  for (const x of [-16, -7.5, 5.8, 14.5]) { c.cil(0.11, 0.15, 2.4, 0x4a382c, x, 1.1, VENTANA - 13.3); for (let i = 0; i < 9; i++) c.pon(new THREE.IcosahedronGeometry(0.75, 1), i % 2 ? 0x3f6a45 : 0x31573b, x + Math.cos(i * 2.2) * 0.65, 2.9 + (i % 3) * 0.5, VENTANA - 13.3 + Math.sin(i * 2.2) * 0.55); }
  c.suave(1.6, 0.06, 0.42, 0.02, 0x7a4f30, 3.6, 0.38, VENTANA - 2.6); c.suave(0.5, 0.95, 0.42, 0.05, 0xb3322f, -4.6, 0.42, VENTANA - 2.7);
  calle.add(new THREE.Mesh(sombrear(c.geo()), matCalle), faros.malla(matFaro));
  const matsF = []; let xf = -44; for (let i = 0; xf < 44; i++) { const w = 8 + r() * 6, h = 10 + r() * 9, f = fachada(i + 3, w, h, true), m1 = new THREE.MeshBasicMaterial({ map: f.dia }), m2 = new THREE.MeshBasicMaterial({ map: f.luz, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }); calle.add(plano(w, h, m1, xf + w / 2, h / 2 - 0.06, VENTANA - 16)); calle.add(plano(w, h, m2, xf + w / 2, h / 2 - 0.06, VENTANA - 15.97)); matsF.push([m1, m2]); xf += w; }
  // reflejos en el pavimento mojado
  const tr = lienzo(1024, 256, g => { g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 256); for (let i = 0; i < 70; i++) { const x = r() * 1024, w = 5 + r() * 26, d = g.createLinearGradient(0, 0, 0, 256); d.addColorStop(0, ['#ffc070', '#ffdf9f', '#ff8a5a', '#9fc4ff'][Math.floor(r() * 4)]); d.addColorStop(1, '#000'); g.globalAlpha = 0.12 + r() * 0.3; g.fillStyle = d; g.fillRect(x, 0, w, 256); } g.globalAlpha = 1; });
  const matReflejo = new THREE.MeshBasicMaterial({ map: tr, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }); calle.add(plano(88, 9, matReflejo, 0, -0.17, VENTANA - 8, -Math.PI / 2));
  const lluvia = lluviaFija(2600, [34, 9, 15], [0, 3.6, VENTANA - 7.9]); efectos.add(lluvia);
  const charcos = particulas({ n: 320, caja: [30, 0.05, 11], vel: [0, 0, 0], tam: 0.05, color: 0xcfdcec, opacidad: 0.6, parpadeo: true, seed: 5 }); charcos.material.uniforms.uCam = { value: new THREE.Vector3(0, -0.12, VENTANA - 6) }; efectos.add(charcos);
  // carros y peatones
  const carros = [[0xb3322f, 0], [0xe9e6df, 0], [0xf0b429, 1], [0x2f5a9e, 0], [0x2f7a5a, 2], [0x24282e, 0], [0x8a8f98, 0]].map(([col, tipo], i) => {
    const g = carro(col, tipo), grupo = new THREE.Group(), dir = i % 2 ? 1 : -1; grupo.add(new THREE.Mesh(g.cuerpo, matCalle), new THREE.Mesh(g.luces, matFaro));
    const haz = plano(5, 2.4, new THREE.MeshBasicMaterial({ map: HAZ(), color: 0xffe2b0, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }), g.largo / 2 + 2.4, 0.03, 0, -Math.PI / 2); grupo.add(haz);
    grupo.rotation.y = dir > 0 ? 0 : Math.PI; grupo.position.set(-45 + i * 13, -0.19, VENTANA - (dir > 0 ? 5.9 : 10.1)); calle.add(grupo); return { grupo, dir, vel: 5.5 + r() * 2.5, haz, sono: false };
  });
  const peatones = [0, 1, 2, 3, 4, 5, 6].map(i => { const p = new Peaton(matCalle, r), dir = i % 2 ? 1 : -1; p.dir = dir; p.base = 0.85; p.grupo.position.set(-14 + i * 4.4, 0.85, i < 5 ? VENTANA - 1.1 - (i % 3) * 0.65 : VENTANA - 13.9); p.grupo.rotation.y = dir * Math.PI / 2; calle.add(p.grupo); return p; });

  // ---------- acompañante y bebidas ----------
  const taza = new Bebida(mundo, 0.15, 0.81, -0.42, op.bebida), suya = new Bebida(mundo, 0.3, 0.8, -0.62, 1);
  const globo = new Letrero(0.62, 0.13); globo.mesh.visible = false; mundo.add(globo.mesh);
  const FRASES = ['Qué rico está el café', 'Me encanta cómo suena la lluvia', '¿Viste ese carro?', 'Gracias por invitarme', 'Qué bonito lugar, ¿no?', 'Podría quedarme aquí toda la tarde', 'Salud', 'Me gusta platicar contigo'];
  let amigo = null, frase = 0, tFrase = 0, tSorbo = 6;
  const toque = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.85, 8), new THREE.MeshBasicMaterial({ visible: false })); toque.position.set(0.98, 0.9, -0.5); mundo.add(toque); interactivos.push(toque);
  const hablar = tx => { globo.poner(tx, { fondo: 'rgba(250,248,240,0.95)', color: '#2a211a', tam: 0.42 }); tFrase = 4.5; audio.efecto('hola', new THREE.Vector3(0.95, 1.2, -0.5)); };
  toque.userData.accion = () => { hablar(FRASES[frase++ % FRASES.length]); amigo?.manos(null, [-0.3, 0.62, 0.22]); setTimeout(() => amigo?.manos(null, REP[1]), 1500); };
  const REP = [[0.15, 0.285, 0.37], [-0.14, 0.285, 0.38]];
  function crearAmigo() {
    if (amigo) { mundo.remove(amigo.grupo); amigo.liberar(); amigo = null; }
    toque.visible = suya.grupo.visible = !!op.compania; if (!op.compania) { globo.mesh.visible = false; tFrase = 0; return; }
    amigo = new Persona({ mujer: !!op.mujer, piel: PIELES[op.piel][1], pelo: op.pelo, colorPelo: COLORES_PELO[op.colorPelo][1], estilo: op.estilo, ropa: COLORES_ROPA[op.ropa][1], lentes: !!op.lentes, gorro: op.gorro }, mat);
    amigo.grupo.position.set(0.96, 0.5, -0.5); amigo.grupo.rotation.y = -Math.PI / 2 - 0.12; amigo.sentar(REP); mundo.add(amigo.grupo);
  }
  crearAmigo();
  const aplicar = () => { clientes.visible = barista.grupo.visible = !!op.gente; for (const p of peatones) p.grupo.visible = !!op.calle; for (const x of carros) x.grupo.visible = !!op.calle; audio.ajustarGente?.(op.gente ? 1 : 0); };
  aplicar();

  const lista = (id, nombre, L, rehacer = crearAmigo, si) => ({ id, nombre, si, valor: () => Array.isArray(L[op[id]]) ? L[op[id]][0] : L[op[id]], cambiar(p) { op[id] = (op[id] + p + L.length) % L.length; recordar('cafe', op); rehacer(); } });
  const con = () => !!op.compania;
  return {
    mundo, efectos, primeraPersona: true, interactivos, bebidas: [taza], asiento: { x: 0, z: 0.16, altura: 1.2, mira: 0.1 },
    ayuda: 'En VR acerca la mano a la taza, aprieta para agarrarla y llévala a tu boca. En la compu, haz clic en la taza. Toca a tu acompañante para que te platique.',
    opciones: [
      lista('bebida', 'Qué tomas', BEBIDAS.map(b => b.nombre), () => { if (taza.estado === 'mesa') audio.efecto('servir', taza.casa); taza.poner(op.bebida); }),
      lista('compania', 'Compañía', ['Solo', 'Acompañado']), lista('gente', 'Gente en el café', ['Vacío', 'Con gente'], aplicar), lista('calle', 'Calle', ['Tranquila', 'Con gente y carros'], aplicar),
      lista('mujer', 'Tu acompañante es', ['Hombre', 'Mujer'], crearAmigo, con), lista('piel', 'Piel', PIELES, crearAmigo, con), lista('pelo', 'Peinado', PELOS, crearAmigo, con), lista('colorPelo', 'Color de pelo', COLORES_PELO, crearAmigo, con),
      lista('estilo', 'Ropa', ROPAS, crearAmigo, con), lista('ropa', 'Color de ropa', COLORES_ROPA, crearAmigo, con), lista('lentes', 'Lentes', ['Sin lentes', 'Con lentes'], crearAmigo, con), lista('gorro', 'Gorro', GORROS, crearAmigo, con),
    ],
    alEntrar: aplicar,
    alClima(res, clima) {
      const [t, l] = TINTES[clima.hora] || TINTES.original, k = 1 - 0.3 * res.k; matCalle.color.set(t).multiplyScalar(k);
      for (const [a, b] of matsF) { a.color.set(t).multiplyScalar(k); b.color.setScalar(l * 0.95); }
      matReflejo.color.setScalar(l * (0.25 + 0.75 * Math.min(1, clima.lluvia * 1.6))); matFaro.color.setScalar(0.45 + 0.55 * l); for (const x of carros) x.haz.material.opacity = l * 0.55;
      ponerLluvia(lluvia, clima.lluvia); charcos.visible = clima.lluvia > 0.05; vidrio.material.uniforms.uLluvia.value = clima.lluvia; vidrio.visible = clima.lluvia > 0.03;
    },
    update(t, dt, ctx) {
      for (const x of carros) { const g = x.grupo; if (!g.visible) break; g.position.x += x.dir * x.vel * dt; if (Math.abs(g.position.x) > 48) { g.position.x = -x.dir * 48; x.sono = false; } if (!x.sono && Math.abs(g.position.x) < 13) { x.sono = true; audio.efecto('carro', g.position, x.dir); } }
      for (const p of peatones) { if (!p.grupo.visible) break; p.grupo.position.x += p.dir * p.vel * dt; if (Math.abs(p.grupo.position.x) > 17) p.grupo.position.x = -p.dir * 17; p.andar(dt); }
      if (op.gente) { barista.manos([0.16 + Math.sin(t * 1.7) * 0.06, 0.24, 0.33], [-0.16, 0.24 + Math.sin(t * 2.3) * 0.03, 0.33]); barista.vivir(t, dt); clientes.position.y = Math.sin(t * 1.4) * 0.0018; }
      if (amigo) {
        amigo.vivir(t, dt, Math.sin(t * 0.23) > -0.55 ? ctx.camPos : null); tSorbo -= dt;
        const g = suya.grupo; if (tSorbo < 2.6 && tSorbo > 0) { amigo.manos(null, tSorbo > 0.9 && tSorbo < 2.1 ? [-0.03, 0.6, 0.2] : [-0.12, 0.26, 0.4]); if (tSorbo < 2.1) { amigo.ante.d.updateWorldMatrix(true, false); amigo.ante.d.localToWorld(g.position.set(0.045, -0.31, 0.01)); mundo.worldToLocal(g.position); } }
        else if (tSorbo <= 0) { tSorbo = 9 + Math.random() * 12; amigo.manos(null, REP[1]); }
        if (tSorbo > 2.6) g.position.lerp(suya.casa, 1 - Math.exp(-dt * 8));
        g.getWorldPosition(suya.vaporCentro); suya.vaporCentro.y += 0.11;
      }
      suya.vapor.visible = !!amigo;
      tFrase -= dt; globo.mesh.visible = tFrase > 0 && !!amigo; if (globo.mesh.visible) { globo.mesh.position.set(0.92, 1.52, -0.52); globo.mesh.lookAt(ctx.camPos); }
    },
    _prueba: { taza, op },
    cerrar() { for (const [a] of matsF) a.map.dispose(); },
  };
}
function HAZ() { return lienzo(128, 64, g => { const d = g.createLinearGradient(0, 0, 128, 0); d.addColorStop(0, 'rgba(255,255,255,0.75)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.beginPath(); g.moveTo(0, 14); g.lineTo(128, 0); g.lineTo(128, 64); g.lineTo(0, 50); g.fill(); }); }
