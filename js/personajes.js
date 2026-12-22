// Muñecos: croupier, acompañante, clientes y gente que pasa por la calle.
// Los brazos y piernas se doblan solos: se les dice dónde va la mano o el pie y el codo o la rodilla se acomoda.
import * as THREE from 'three';
import { Obra, pintar, mover, mate, sombrear, azar } from './obra.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const PIELES = [['Clara', 0xf6d3b8], ['Durazno', 0xeab68f], ['Apiñonada', 0xd59b6c], ['Morena', 0xb0764a], ['Oscura', 0x7d4d2f], ['Muy oscura', 0x523220]];
export const PELOS = ['Corto', 'Largo', 'Rizado', 'Chongo', 'Coleta', 'Copete', 'Sin pelo'];
export const COLORES_PELO = [['Negro', 0x17130f], ['Castaño', 0x4a2c18], ['Miel', 0x9a6230], ['Rubio', 0xd9b463], ['Rojizo', 0xa33f1b], ['Canas', 0xb9b9bd], ['Rosa', 0xe77fae], ['Azul', 0x3f6fd1]];
export const ROPAS = ['Playera', 'Sudadera', 'Saco', 'Vestido'];
export const COLORES_ROPA = [['Blanco', 0xe9e6df], ['Negro', 0x202226], ['Rojo', 0xb3322f], ['Azul', 0x2f5a9e], ['Verde', 0x3e7a53], ['Mostaza', 0xd09a2f], ['Lila', 0x9a7cc4], ['Rosa', 0xe08aa0]];
export const GORROS = ['Ninguno', 'Gorra', 'Sombrero', 'Boina'];

const HOMBRO = 0.455, ANCHO = 0.2, BRAZO = 0.27, ANTE = 0.25, MUSLO = 0.44, ESPINILLA = 0.44, CABEZA = 0.72;
const ABAJO = new THREE.Vector3(0, -1, 0);

function cabeza(o) {
  const b = new Obra(), pelo = o.colorPelo;
  b.bola(0.128, o.piel, 0, 0, 0, 0.92, 1.1, 0.98);
  b.bola(0.03, o.piel, -0.118, -0.005, 0, 0.5, 1, 0.8); b.bola(0.03, o.piel, 0.118, -0.005, 0, 0.5, 1, 0.8);
  b.bola(0.02, o.piel, 0, -0.018, 0.128, 0.85, 0.95, 1);
  for (const s of [-1, 1]) {
    b.bola(0.024, 0xffffff, s * 0.044, 0.018, 0.106, 0.95, 1.15, 0.6);
    b.bola(0.0135, o.ojos || 0x4a2e1a, s * 0.043, 0.017, 0.1165, 1, 1.1, 0.5);
    b.bola(0.007, 0x050505, s * 0.043, 0.017, 0.1225, 1, 1.1, 0.4);
    b.bola(0.0032, 0xffffff, s * 0.043 + 0.004, 0.023, 0.1255, 1, 1, 0.5);
    b.caja(0.042, 0.009, 0.012, o.pelo === 6 ? 0x4a2c18 : pelo, s * 0.045, 0.062, 0.113, 0, s * 0.3, -s * 0.12);
    if (o.mujer) b.caja(0.044, 0.006, 0.012, 0x1a1210, s * 0.045, 0.043, 0.115, 0, s * 0.3, -s * 0.1);
    b.bola(0.02, 0xe58a78, s * 0.07, -0.032, 0.092, 1, 0.6, 0.3);
  }
  b.pon(new THREE.TorusGeometry(0.03, 0.0055, 6, 14, Math.PI * 0.8), o.mujer ? 0xb8434a : 0x8f4a3c, 0, -0.045, 0.113, 0.15, 0, Math.PI * 1.1);
  if (o.barba) b.bola(0.1, pelo, 0, -0.075, 0.03, 0.92, 0.62, 0.86);
  // peinados
  const casco = (r, y = 0.022, z = -0.018, corte = 0.52) => b.pon(new THREE.SphereGeometry(r, 20, 12, 0, Math.PI * 2, 0, Math.PI * corte), pelo, 0, y, z, -0.32, 0, 0, 0.98, 1.1, 1.02);
  if (o.pelo === 0) casco(0.138);
  if (o.pelo === 1) { casco(0.141); b.suave(0.25, 0.32, 0.09, 0.044, pelo, 0, -0.1, -0.085); for (const s of [-1, 1]) b.suave(0.045, 0.27, 0.09, 0.02, pelo, s * 0.122, -0.085, -0.02); }
  if (o.pelo === 2) { casco(0.138); const r = azar(7); for (let i = 0; i < 42; i++) { const a = r() * 6.28, e = 0.15 + r() * 1.25; const x = Math.cos(a) * Math.cos(e), z = Math.sin(a) * Math.cos(e); if (z > 0.62) continue; b.pon(new THREE.IcosahedronGeometry(0.042, 1), pelo, x * 0.14, Math.sin(e) * 0.145 + 0.025, z * 0.14 - 0.01); } }
  if (o.pelo === 3) { casco(0.139); b.bola(0.06, pelo, 0, 0.165, -0.055); }
  if (o.pelo === 4) { casco(0.139); b.bola(0.035, pelo, 0, 0.07, -0.15); b.suave(0.06, 0.27, 0.055, 0.026, pelo, 0, -0.07, -0.175, 0.15); }
  if (o.pelo === 5) { casco(0.137); b.suave(0.17, 0.065, 0.1, 0.03, pelo, 0.01, 0.135, 0.055, -0.35, 0, 0.08); }
  // lentes y gorros
  if (o.lentes) { for (const s of [-1, 1]) { b.pon(new THREE.TorusGeometry(0.031, 0.0042, 6, 20), 0x15161a, s * 0.044, 0.016, 0.13); b.caja(0.004, 0.005, 0.12, 0x15161a, s * 0.112, 0.022, 0.07, 0, -s * 0.12); } b.caja(0.024, 0.005, 0.005, 0x15161a, 0, 0.02, 0.134); }
  if (o.gorro === 1) { b.pon(new THREE.SphereGeometry(0.15, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), o.ropa, 0, 0.045, -0.008, -0.12, 0, 0, 0.98, 0.95, 1.04); b.cil(0.09, 0.09, 0.012, o.ropa, 0, 0.055, 0.14, 0.1, 0, 0); }
  if (o.gorro === 2) { b.cil(0.24, 0.24, 0.012, 0xc9a56b, 0, 0.075, -0.01, -0.08); b.cil(0.11, 0.145, 0.12, 0xc9a56b, 0, 0.135, -0.015, -0.08); b.cil(0.143, 0.147, 0.03, 0x3a2416, 0, 0.092, -0.012, -0.08); }
  if (o.gorro === 3) { b.bola(0.16, 0x7a2430, 0.02, 0.115, -0.02, 1.05, 0.42, 1.05); b.cil(0.008, 0.008, 0.04, 0x7a2430, 0.02, 0.19, -0.02); }
  return b.geo();
}

function torso(o) {
  const b = new Obra(), k = o.mujer ? 0.92 : 1, R = o.ropa;
  const perfil = (o.mujer
    ? [[0.001, -0.06], [0.15, -0.05], [0.165, 0.02], [0.128, 0.18], [0.152, 0.32], [0.166, 0.425], [0.13, 0.49], [0.05, 0.53]]
    : [[0.001, -0.06], [0.145, -0.05], [0.155, 0.02], [0.152, 0.18], [0.178, 0.34], [0.186, 0.43], [0.15, 0.49], [0.055, 0.54]]).map(p => new THREE.Vector2(...p));
  b.pon(new THREE.LatheGeometry(perfil, 24), R, 0, 0, 0, 0, 0, 0, 1, 1, 0.68);
  b.cil(0.045, 0.052, 0.12, o.piel, 0, 0.575, 0.0);
  for (const s of [-1, 1]) b.bola(0.057, o.manga ?? R, s * (ANCHO * k - 0.004), HOMBRO - 0.004, 0, 1, 1.02, 1);
  if (o.estilo === 3) b.pon(new THREE.CylinderGeometry(0.14, 0.24, 0.34, 24, 1, true), R, 0, -0.13, 0.03, 0, 0, 0, 1, 1, 0.85);
  else b.cil(0.153, 0.15, 0.09, o.pantalon, 0, -0.03, 0, 0, 0, 0, 20);
  if (o.estilo === 1) { b.pon(new THREE.TorusGeometry(0.085, 0.034, 8, 18), R, 0, 0.525, -0.035, 1.25); b.suave(0.17, 0.09, 0.03, 0.012, R, 0, 0.1, 0.1); }
  if (o.estilo === 2 || o.chaleco) {   // saco o chaleco: camisa clara, solapas y corbata
    b.pon(new THREE.ConeGeometry(0.06, 0.24, 3), 0xf2f0ea, 0, 0.37, 0.092, Math.PI - 0.1, 0, 0, 1, 1, 0.32);
    if (o.chaleco) { for (const s of [-1, 1]) b.pon(new THREE.ConeGeometry(0.024, 0.05, 8), 0x8d1f26, s * 0.024, 0.487, 0.105, 0, 0, s * Math.PI / 2); b.bola(0.012, 0x8d1f26, 0, 0.487, 0.112); }
    else b.caja(0.026, 0.19, 0.008, 0x7a2430, 0, 0.38, 0.13, -0.12);
    for (let i = 0; i < 2; i++) b.bola(0.009, 0xd9b463, 0, 0.12 + i * 0.075, 0.108);
  }
  return b.geo();
}

const tubo = (r1, r2, largo) => new THREE.CylinderGeometry(r1, r2, largo, 12).translate(0, -largo / 2, 0);
function brazoSup(o) { const b = new Obra(); b.pon(tubo(0.052, 0.043, BRAZO), o.manga ?? o.ropa); b.bola(0.044, o.mangaCorta ? o.piel : (o.manga ?? o.ropa), 0, -BRAZO, 0); return b.geo(); }
function antebrazo(o, s) {
  const b = new Obra(), m = o.mangaCorta ? o.piel : (o.manga ?? o.ropa);
  b.pon(tubo(0.041, 0.032, ANTE - 0.02), m);
  b.bola(0.036, o.piel, 0, -ANTE - 0.02, 0, 0.72, 1.15, 1.05);
  for (let i = 0; i < 4; i++) b.pon(new THREE.CapsuleGeometry(0.0095, 0.042, 3, 8), o.piel, -s * 0.005, -ANTE - 0.07, -0.026 + i * 0.0175, 0, 0, -s * 0.25);
  b.pon(new THREE.CapsuleGeometry(0.011, 0.03, 3, 8), o.piel, -s * 0.02, -ANTE - 0.025, 0.036, -0.7, 0, 0);
  return b.geo();
}
function pierna(o, baja) {
  const b = new Obra(), c = o.estilo === 3 ? o.piel : o.pantalon;
  if (!baja) { b.pon(tubo(0.078, 0.056, MUSLO), c); b.bola(0.057, c, 0, -MUSLO, 0); }
  else { b.pon(tubo(0.054, 0.04, ESPINILLA - 0.04), c); b.suave(0.085, 0.07, 0.22, 0.03, o.zapato || 0x2a2320, 0, -ESPINILLA + 0.015, 0.045); }
  return b.geo();
}

const _a = new THREE.Vector3(), _d = new THREE.Vector3(), _codo = new THREE.Vector3(), _h = new THREE.Vector3(), _polo = new THREE.Vector3();
function doblar(sup, inf, origen, destino, l1, l2, polo) {   // dos huesos
  _d.subVectors(destino, origen); const L = Math.min(_d.length(), (l1 + l2) * 0.998); _d.normalize();
  const a = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  _polo.copy(polo).addScaledVector(_d, -polo.dot(_d)).normalize();
  _codo.copy(origen).addScaledVector(_d, a).addScaledVector(_polo, h);
  sup.position.copy(origen); sup.quaternion.setFromUnitVectors(ABAJO, _a.subVectors(_codo, origen).normalize());
  _h.copy(origen).addScaledVector(_d, L);
  inf.position.copy(_codo); inf.quaternion.setFromUnitVectors(ABAJO, _a.subVectors(_h, _codo).normalize());
}

export function vestir(o) {   // completa lo que falte
  const r = { mujer: false, piel: PIELES[1][1], pelo: 0, colorPelo: COLORES_PELO[1][1], estilo: 0, ropa: 0x2f5a9e, pantalon: 0x2b3140, lentes: false, gorro: 0, ...o };
  r.mangaCorta = r.mangaCorta ?? (r.estilo === 0 || r.estilo === 3);
  return r;
}

export class Persona {
  // El origen está en la cadera. Mira hacia +Z.
  constructor(o, material) {
    o = this.o = vestir(o); this.mat = material;
    this.grupo = new THREE.Group();
    const m = g => { const x = new THREE.Mesh(g, material); this.grupo.add(x); return x; };
    this.torso = m(torso(o));
    this.cabeza = m(cabeza(o)); this.cabeza.position.y = CABEZA;
    this.parpados = new THREE.Mesh(new Obra().bola(0.026, o.piel, -0.044, 0.018, 0.106, 1, 1.12, 0.72).bola(0.026, o.piel, 0.044, 0.018, 0.106, 1, 1.12, 0.72).geo(), material);
    this.parpados.visible = false; this.cabeza.add(this.parpados);
    this.sup = {}; this.ante = {}; this.muslo = {}; this.esp = {};
    for (const [k, s] of [['i', 1], ['d', -1]]) {   // i = su mano izquierda (+X, porque mira hacia +Z)
      this.sup[k] = m(brazoSup(o)); this.ante[k] = m(antebrazo(o, s)); this.muslo[k] = m(pierna(o, false)); this.esp[k] = m(pierna(o, true));
    }
    this.k = o.mujer ? 0.92 : 1;
    this.mano = { i: new THREE.Vector3(0.24, -0.05, 0.05), d: new THREE.Vector3(-0.24, -0.05, 0.05) };
    this.manoMeta = { i: this.mano.i.clone(), d: this.mano.d.clone() };
    this.pie = { i: new THREE.Vector3(0.09, -0.86, 0), d: new THREE.Vector3(-0.09, -0.86, 0) };
    this.fase = Math.random() * 10; this.sigParpadeo = 1 + Math.random() * 3; this.mirada = new THREE.Vector2();
    this.acomodar();
  }
  sentar(manos) { for (const [k, s] of [['i', 1], ['d', -1]]) this.pie[k].set(s * 0.1, -0.42, 0.4); if (manos) this.manos(manos[0], manos[1], true); this.sentado = true; this.acomodar(); return this; }
  manos(i, d, ya) { if (i) this.manoMeta.i.set(...i); if (d) this.manoMeta.d.set(...d); if (ya) { this.mano.i.copy(this.manoMeta.i); this.mano.d.copy(this.manoMeta.d); } }
  acomodar() {
    for (const [k, s] of [['i', 1], ['d', -1]]) {
      doblar(this.sup[k], this.ante[k], _hombro.set(s * ANCHO * this.k, HOMBRO, 0), this.mano[k], BRAZO, ANTE, _poloB.set(s * 0.6, -0.7, -0.5));
      doblar(this.muslo[k], this.esp[k], _hombro.set(s * 0.085, -0.04, 0), this.pie[k], MUSLO, ESPINILLA, _poloP.set(s * 0.1, 0.3, 1));
    }
  }
  // Vida: respira, parpadea y voltea a verte.
  vivir(t, dt, objetivo) {
    const f = t + this.fase, r = Math.sin(f * 1.6);
    this.torso.scale.set(1 + r * 0.006, 1, 1 + r * 0.014);
    let ry = Math.sin(f * 0.37) * 0.22, rx = Math.sin(f * 0.51) * 0.05;
    if (objetivo) {
      _a.copy(objetivo); this.grupo.worldToLocal(_a); _a.y -= CABEZA;
      const y = Math.atan2(_a.x, _a.z); if (Math.abs(y) < 1.9) { ry = THREE.MathUtils.clamp(y, -1.15, 1.15); rx = THREE.MathUtils.clamp(-Math.atan2(_a.y, Math.hypot(_a.x, _a.z)), -0.5, 0.5); }
    }
    const k = 1 - Math.exp(-dt * 4);
    this.mirada.x += (rx - this.mirada.x) * k; this.mirada.y += (ry - this.mirada.y) * k;
    this.cabeza.rotation.set(this.mirada.x + r * 0.01, this.mirada.y, Math.sin(f * 0.6) * 0.03);
    this.cabeza.position.y = CABEZA + r * 0.003;
    this.sigParpadeo -= dt; this.parpados.visible = this.sigParpadeo < 0.12; if (this.sigParpadeo < 0) this.sigParpadeo = 2 + Math.random() * 4;
    const kb = 1 - Math.exp(-dt * 7);
    this.mano.i.lerp(this.manoMeta.i, kb); this.mano.d.lerp(this.manoMeta.d, kb);
    this.acomodar();
  }
  // Toda la persona en una sola malla (para la gente del fondo)
  hornear() {
    const gs = [];
    for (const x of this.grupo.children) { x.updateMatrix(); gs.push(x.geometry.clone().applyMatrix4(x.matrix)); }
    const g = mergeGeometries(gs); this.liberar(); return g;
  }
  liberar() { this.grupo.traverse(x => x.geometry?.dispose()); }
}
const _hombro = new THREE.Vector3(), _poloB = new THREE.Vector3(), _poloP = new THREE.Vector3();

export function alAzar(r) {
  const p = a => a[Math.floor(r() * a.length)], mujer = r() < 0.5;
  return { mujer, piel: p(PIELES)[1], pelo: mujer ? p([1, 2, 3, 4]) : p([0, 0, 2, 5, 6]), colorPelo: p(COLORES_PELO.slice(0, 6))[1], estilo: mujer ? p([0, 1, 3]) : p([0, 1, 2]), ropa: p(COLORES_ROPA)[1], pantalon: p([0x2b3140, 0x3a3530, 0x1d1f25, 0x55606e]), lentes: r() < 0.22, barba: !mujer && r() < 0.3 };
}

// Gente sentada o de pie al fondo: [x, z, giro, 'sentado'|'pie', altura de cadera]. Todos en una sola malla.
export function publico(lista, material, seed = 1) {
  const r = azar(seed), gs = [];
  for (const [x, z, ry, modo, y] of lista) {
    const p = new Persona(alAzar(r), null);
    if (modo === 'sentado') p.sentar([[0.13 + r() * 0.08, 0.2, 0.34], [-0.13 - r() * 0.08, 0.2 + r() * 0.1, 0.32]]);
    else { p.manos([0.2, 0.12 + r() * 0.1, 0.22], [-0.25, -0.02, 0.06], true); p.acomodar(); }
    p.cabeza.rotation.y = (r() - 0.5) * 0.9;
    gs.push(mover(p.hornear(), x, y ?? (modo === 'sentado' ? 0.5 : 0.9), z, 0, ry, 0));
  }
  return new THREE.Mesh(mergeGeometries(gs), material);
}

// Peatón con paraguas: cuerpo + brazos + piernas que caminan.
export class Peaton {
  constructor(material, r) {
    const o = vestir({ ...alAzar(r), mangaCorta: false }), sombrilla = [0xc23b3b, 0x2d5fae, 0xe0b23c, 0x222429, 0x4c8b61, 0xd9d6cc][Math.floor(r() * 6)];
    this.grupo = new THREE.Group();
    const cuerpo = new Obra(); cuerpo.piezas.push(torso(o), mover(cabeza(o), 0, CABEZA, 0));
    cuerpo.cil(0.007, 0.007, 0.95, 0x222222, 0.14, 0.75, 0.2);
    cuerpo.pon(new THREE.ConeGeometry(0.56, 0.24, 10, 1, true), sombrilla, 0.12, 1.24, 0.1);
    cuerpo.pon(new THREE.ConeGeometry(0.555, 0.235, 10, 1, true), 0x33363c, 0.12, 1.235, 0.1, 0, 0, 0, 0.99, 1, 0.99);
    const p = new Persona(o, null); p.manos([0.14, 0.32, 0.2], null, true); p.acomodar();   // la mano que lleva el paraguas
    for (const x of [p.sup.i, p.ante.i]) { x.updateMatrix(); cuerpo.piezas.push(x.geometry.clone().applyMatrix4(x.matrix)); }
    p.liberar();
    const m = g => { const x = new THREE.Mesh(sombrear(g), material); this.grupo.add(x); return x; };
    m(cuerpo.geo());
    this.brazo = m(mergeGeometries([brazoSup(o), mover(antebrazo(o, -1), 0, -BRAZO, 0, -0.35)])); this.brazo.position.set(-ANCHO * 0.96, HOMBRO, 0);
    this.piernas = [1, -1].map(s => { const x = m(mergeGeometries([pierna(o, false), mover(pierna(o, true), 0, -MUSLO, 0)])); x.position.set(s * 0.085, -0.03, 0); return x; });
    this.vel = 0.9 + r() * 0.6; this.f = r() * 6;
  }
  andar(dt) {
    this.f += dt * this.vel * 4.6; const s = Math.sin(this.f);
    this.piernas[0].rotation.x = s * 0.48; this.piernas[1].rotation.x = -s * 0.48; this.brazo.rotation.x = s * 0.4;
    this.grupo.position.y = this.base + Math.abs(Math.cos(this.f)) * 0.03;
  }
}
