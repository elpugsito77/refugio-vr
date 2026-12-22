// Ayudantes para construir los mundos en primera persona (casino, café y hotel):
// juntar muchas piezas en una sola malla (así los lentes dibujan poco), texturas pintadas y letreros.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const _c = new THREE.Color();
export function pintar(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count, a = new Float32Array(n * 3);
  _c.set(color);
  for (let i = 0; i < n; i++) a.set([_c.r, _c.g, _c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
export function mover(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return g.applyMatrix4(_m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)));
}
// Sombra pintada en los colores (para lo que está en la calle, que no usa luces)
export function sombrear(g) {
  const n = g.attributes.normal, c = g.attributes.color;
  for (let i = 0; i < n.count; i++) { const k = 0.62 + 0.26 * n.getY(i) + 0.12 * n.getZ(i); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); }
  return g;
}

// Junta piezas de colores y al final las vuelve una sola malla.
export class Obra {
  constructor() { this.piezas = []; }
  pon(geo, color, x, y, z, rx, ry, rz, sx, sy, sz) { this.piezas.push(mover(pintar(geo, color), x, y, z, rx, ry, rz, sx, sy, sz)); return this; }
  caja(w, h, d, color, x, y, z, rx, ry, rz) { return this.pon(new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz); }
  suave(w, h, d, r, color, x, y, z, rx, ry, rz) { return this.pon(new RoundedBoxGeometry(w, h, d, 2, r), color, x, y, z, rx, ry, rz); }
  cil(r1, r2, h, color, x, y, z, rx, ry, rz, seg = 16) { return this.pon(new THREE.CylinderGeometry(r1, r2, h, seg), color, x, y, z, rx, ry, rz); }
  bola(r, color, x, y, z, sx = 1, sy = 1, sz = 1) { return this.pon(new THREE.SphereGeometry(r, 16, 12), color, x, y, z, 0, 0, 0, sx, sy, sz); }
  geo() { return this.piezas.length ? mergeGeometries(this.piezas) : new THREE.BufferGeometry(); }
  malla(material) { return new THREE.Mesh(this.geo(), material); }
}

export const mate = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, fog: false, ...o });
export const luminoso = (o = {}) => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, ...o });

export function lienzo(w, h, dibujar, { repetir } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  dibujar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repetir) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repetir); }
  return t;
}
export function redondo(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }

export function plano(w, h, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return m;
}
// Mancha oscura y suave debajo de los muebles y las personas
export function manchas(lista, opacidad = 0.45) {   // [[x, z, ancho, fondo, y?]]
  const t = lienzo(64, 64, g => { const d = g.createRadialGradient(32, 32, 4, 32, 32, 32); d.addColorStop(0, 'rgba(0,0,0,1)'); d.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = d; g.fillRect(0, 0, 64, 64); });
  const gs = lista.map(([x, z, w, d, y = 0.012]) => mover(new THREE.PlaneGeometry(w, d), x, y, z, -Math.PI / 2));
  const m = new THREE.Mesh(mergeGeometries(gs), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: opacidad, depthWrite: false, fog: false }));
  m.renderOrder = 1; return m;
}

// Letrero que se puede cambiar (solo se vuelve a pintar si el texto cambió)
export class Letrero {
  constructor(w, h, { px = 512, luz = true } = {}) {
    this.c = document.createElement('canvas'); this.c.width = px; this.c.height = Math.round(px * h / w);
    this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 4;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.t, transparent: true, fog: false, toneMapped: !luz }));
    this.mesh.renderOrder = 4;
  }
  poner(lineas, { fondo = 'rgba(12,16,24,0.82)', color = '#fff', tam = 0.5, borde = null } = {}) {
    const firma = JSON.stringify([lineas, fondo, color, tam, borde]); if (firma === this._f) return; this._f = firma;
    const g = this.c.getContext('2d'), W = this.c.width, H = this.c.height; lineas = [].concat(lineas);
    g.clearRect(0, 0, W, H);
    if (fondo) { g.fillStyle = fondo; redondo(g, 3, 3, W - 6, H - 6, Math.min(W, H) * 0.22); g.fill(); if (borde) { g.strokeStyle = borde; g.lineWidth = 5; g.stroke(); } }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color;
    const alto = H / lineas.length;
    lineas.forEach((l, i) => {
      let s = alto * tam; g.font = `700 ${s}px system-ui, "Segoe UI", sans-serif`;
      const w = g.measureText(l).width; if (w > W * 0.9) { s *= W * 0.9 / w; g.font = `700 ${s}px system-ui, "Segoe UI", sans-serif`; }
      g.fillText(l, W / 2, alto * (i + 0.5));
    });
    this.t.needsUpdate = true;
  }
}
// Botón que se aprieta apuntando
export function boton(texto, w, h, color, accion) {
  const l = new Letrero(w, h, { px: 320 }); l.poner(texto, { fondo: color, tam: 0.46, borde: 'rgba(255,255,255,0.55)' });
  l.mesh.userData.accion = accion; l.mesh.userData.crece = 1.09;
  l.activar = si => { l.mesh.visible = si; };
  return l;
}
export function azar(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// Lista de opciones con memoria: cada mundo guarda lo que elegiste
export function memoria(clave, base) {
  let v = {}; try { v = JSON.parse(localStorage.getItem('refugio_' + clave) || '{}'); } catch { }
  return { ...base, ...v };
}
export function recordar(clave, v) { localStorage.setItem('refugio_' + clave, JSON.stringify(v)); }
