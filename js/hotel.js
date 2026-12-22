// Mundo "Hotel": una habitación en un piso alto por la que puedes caminar, con balcón al mar y a la ciudad.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { crearAgua } from './escenas.js';
import { Obra, mate, luminoso, lienzo, plano, manchas, memoria, recordar, mover, pintar, sombrear, azar } from './obra.js';
import { Bebida, BEBIDAS } from './interaccion.js';
import { lluviaFija, ponerLluvia } from './cafe.js';

const TINTES = { original: [0xd3b2a8, 0.7], amanecer: [0xe0b6a2, 0.45], dia: [0xe6ebf0, 0.0], atardecer: [0xdcb8a2, 0.55], noche: [0x3a4668, 1] };
const PISO = -42;   // qué tan abajo queda la calle
const OLAS = [[0.25, 1, 0.035, 27], [-0.35, 1, 0.032, 18], [0.6, 0.9, 0.03, 12], [-0.7, 0.8, 0.026, 8.5]];   // desde un piso alto el mar se ve casi liso

export function construirHotel({ audio, alSentar }) {
  const mundo = new THREE.Group(), efectos = new THREE.Group(), interactivos = [], r = azar(41);
  const op = memoria('hotel', { luces: 1, tele: 0, bebida: 5 });
  // habitación x∈[-3.4, 3.4], z∈[-2.4, 3.6]; balcón z∈[-4.8, -2.4]; la puerta corrediza está abierta en el centro
  const X = 3.4, ZF = -2.4, ZA = 3.6, ZB = -4.8, H = 2.85, P = 1.25;
  const crema = 0xe9dfcf, madera = 0x8a5f3f, oscura = 0x4a3020, latón = 0xc6a05a, blanco = 0xf4f1ea, azul = 0x35506b;
  const s = new Obra(), luz = new Obra();
  const duela = lienzo(512, 512, g => { for (let i = 0; i < 8; i++) for (let j = -1; j < 2; j++) { const k = r() * 16, y = j * 256 + (i % 2) * 128; g.fillStyle = `rgb(${158 + k},${118 + k * 0.9},${82 + k * 0.7})`; g.fillRect(i * 64, y, 64, 256); g.strokeStyle = 'rgba(70,40,20,0.5)'; g.lineWidth = 2; g.strokeRect(i * 64, y, 64, 256); } for (let i = 0; i < 700; i++) { g.fillStyle = 'rgba(80,45,20,0.08)'; g.fillRect(r() * 512, r() * 512, 1.5, 40 + r() * 60); } }, { repetir: [4, 3.6] });
  mundo.add(plano(X * 2, ZA - ZF, new THREE.MeshStandardMaterial({ map: duela, roughness: 0.45, fog: false }), 0, 0, (ZA + ZF) / 2, -Math.PI / 2));
  s.caja(X * 2 + 0.2, 0.12, ZA - ZF + 0.1, 0xf1ece2, 0, H + 0.06, (ZA + ZF) / 2);
  s.caja(0.12, H, ZA - ZF, crema, -X - 0.06, H / 2, (ZA + ZF) / 2); s.caja(0.12, H, ZA - ZF, crema, X + 0.06, H / 2, (ZA + ZF) / 2); s.caja(X * 2, H, 0.12, crema, 0, H / 2, ZA + 0.06);
  for (const x of [-X + 0.012, X - 0.012]) s.caja(0.03, 0.12, ZA - ZF, blanco, x, 0.06, (ZA + ZF) / 2); s.caja(X * 2, 0.12, 0.03, blanco, 0, 0.06, ZA - 0.012);
  // muro del balcón: vidrios fijos a los lados y paso libre en medio
  s.caja(X * 2, 0.32, 0.14, crema, 0, H - 0.16, ZF); for (const x of [-X, -P, P, X]) s.caja(0.06, H - 0.3, 0.1, 0x33363b, x, (H - 0.3) / 2, ZF); for (const k of [-1, 1]) { s.caja(X - P, 0.05, 0.08, 0x33363b, k * (X + P) / 2, 0.025, ZF); s.caja(X - P, 0.05, 0.08, 0x33363b, k * (X + P) / 2, H - 0.34, ZF); }
  s.caja(P * 2, 0.015, 0.12, 0x8b8f95, 0, 0.008, ZF);
  const vidrio = new THREE.MeshStandardMaterial({ color: 0xbfd6e4, transparent: true, opacity: 0.13, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide, fog: false });
  for (const k of [-1, 1]) mundo.add(plano(X - P, H - 0.35, vidrio, k * (X + P) / 2, (H - 0.3) / 2, ZF)); mundo.add(plano(P * 1.9, H - 0.35, vidrio, P + 1.05, (H - 0.3) / 2, ZF + 0.07));
  // cortinas onduladas
  const cortina = (x, w, color) => { const g = new THREE.PlaneGeometry(w, H - 0.36, 40, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / w + 0.5) * 42) * 0.045); g.computeVertexNormals(); s.piezas.push(mover(pintar(g, color), x, (H - 0.3) / 2, ZF + 0.26)); };
  cortina(-X + 0.42, 0.75, 0x7f95a8); cortina(X - 0.42, 0.75, 0x7f95a8); s.cil(0.014, 0.014, X * 2, latón, 0, H - 0.34, ZF + 0.26, 0, 0, Math.PI / 2);
  // cama
  const cx = -2.15, cz = 1.1;   // pegada al muro izquierdo
  s.suave(2.15, 0.3, 1.95, 0.04, oscura, cx, 0.2, cz); s.suave(2.05, 0.26, 1.85, 0.1, blanco, cx + 0.02, 0.44, cz); s.suave(1.35, 0.13, 1.98, 0.06, azul, cx + 0.4, 0.55, cz); s.suave(0.32, 0.135, 1.99, 0.06, 0xd9cdb8, cx - 0.32, 0.555, cz);
  s.suave(0.1, 1.15, 2.2, 0.04, 0x6d7f8d, -X + 0.07, 0.75, cz); for (let i = 0; i < 5; i++) s.suave(0.05, 1.0, 0.4, 0.024, 0x7a8c9a, -X + 0.135, 0.78, cz - 0.86 + i * 0.43);
  for (const k of [-0.46, 0.46]) { s.suave(0.4, 0.17, 0.72, 0.08, 0xffffff, cx - 0.78, 0.68, cz + k, 0, 0, 0.35); s.suave(0.28, 0.14, 0.46, 0.065, 0xc98b6b, cx - 0.56, 0.69, cz + k, 0, 0, 0.6); }
  // burós con lámpara
  for (const z of [cz - 1.32, cz + 1.32]) { s.suave(0.42, 0.45, 0.42, 0.02, madera, -X + 0.25, 0.3, z); s.caja(0.012, 0.17, 0.36, oscura, -X + 0.462, 0.36, z); s.bola(0.012, latón, -X + 0.475, 0.36, z); s.cil(0.06, 0.07, 0.02, latón, -X + 0.25, 0.535, z); s.cil(0.01, 0.01, 0.22, latón, -X + 0.25, 0.64, z); }
  // sofá, mesita y tapete
  s.suave(0.85, 0.24, 1.7, 0.06, 0x9a6a52, 2.85, 0.28, 0.9); s.suave(0.24, 0.62, 1.7, 0.08, 0x9a6a52, 3.2, 0.55, 0.9); for (const k of [-1, 1]) { s.suave(0.85, 0.36, 0.2, 0.07, 0x8c5e48, 2.85, 0.45, 0.9 + k * 0.86); s.suave(0.62, 0.16, 0.74, 0.06, 0xa97760, 2.78, 0.44, 0.9 + k * 0.385); s.suave(0.14, 0.36, 0.38, 0.06, k > 0 ? azul : 0xd9cdb8, 3.0, 0.66, 0.9 + k * 0.5, 0, 0, -0.3); }
  s.cil(0.4, 0.4, 0.035, madera, 1.75, 0.4, 0.9, 0, 0, 0, 32); for (let i = 0; i < 3; i++) s.cil(0.014, 0.018, 0.4, latón, 1.75 + Math.cos(i * 2.09) * 0.26, 0.2, 0.9 + Math.sin(i * 2.09) * 0.26); s.caja(0.25, 0.025, 0.18, 0xb3322f, 1.68, 0.43, 0.83, 0, 0.4); s.caja(0.23, 0.02, 0.17, 0xe9e2d2, 1.68, 0.453, 0.83, 0, 0.6); s.cil(0.05, 0.07, 0.1, 0x6fa3a8, 1.9, 0.47, 1.03); for (let i = 0; i < 8; i++) s.bola(0.03, i % 2 ? 0xe07a8a : 0xf6e9df, 1.9 + Math.cos(i * 0.9) * 0.05, 0.56 + (i % 3) * 0.02, 1.03 + Math.sin(i * 0.9) * 0.05);
  s.suave(2.2, 0.018, 2.5, 0.008, 0xcdbfa8, 1.75, 0.01, 0.9); s.suave(1.95, 0.02, 2.25, 0.008, 0x8fa0ab, 1.75, 0.011, 0.9); s.suave(1.8, 0.022, 2.1, 0.008, 0xddd2bf, 1.75, 0.012, 0.9);
  // mueble con televisión y escritorio, en el muro de atrás
  s.suave(2.0, 0.5, 0.45, 0.02, madera, 0.55, 0.32, ZA - 0.26); for (const x of [-0.1, 0.55, 1.2]) { s.caja(0.6, 0.4, 0.012, 0x9a6d49, x, 0.32, ZA - 0.49); s.caja(0.12, 0.012, 0.02, latón, x, 0.44, ZA - 0.5); }
  s.suave(1.5, 0.87, 0.05, 0.015, 0x15171b, 0.55, 1.35, ZA - 0.05);
  s.suave(0.75, 2.1, 0.06, 0.01, oscura, -2.0, 1.05, ZA - 0.02); s.caja(0.6, 0.85, 0.02, 0x5d3e2a, -2.0, 1.5, ZA - 0.06); s.caja(0.6, 0.75, 0.02, 0x5d3e2a, -2.0, 0.55, ZA - 0.06); s.cil(0.012, 0.012, 0.13, latón, -1.72, 1.02, ZA - 0.09, 0, 0, Math.PI / 2);
  // cuadros
  const cuadro = lienzo(384, 256, g => { const d = g.createLinearGradient(0, 0, 0, 256); d.addColorStop(0, '#2f4a68'); d.addColorStop(0.55, '#e7a77f'); d.addColorStop(0.56, '#38607a'); d.addColorStop(1, '#17303f'); g.fillStyle = d; g.fillRect(0, 0, 384, 256); g.fillStyle = '#ffe2b0'; g.beginPath(); g.arc(250, 126, 27, Math.PI, 0); g.fill(); for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(255,220,170,0.4)'; g.fillRect(250 - 30 + r() * 60 - i, 146 + i * 4, 10 + r() * 40, 2); } });
  s.caja(0.04, 0.86, 1.26, oscura, -X + 0.02, 1.95, cz); mundo.add(plano(1.18, 0.78, new THREE.MeshStandardMaterial({ map: cuadro, roughness: 0.8, fog: false }), -X + 0.046, 1.95, cz, 0, Math.PI / 2));
  // plantas
  const planta = (x, z, k, y = 0) => { s.cil(0.17 * k, 0.12 * k, 0.32 * k, 0xd8d0c2, x, y + 0.16 * k, z); for (let i = 0; i < 15; i++) { const a = i * 2.4; s.pon(new THREE.SphereGeometry(0.13 * k, 8, 6), i % 2 ? 0x3f7a4c : 0x2c5c3b, x + Math.cos(a) * 0.17 * k, y + (0.6 + (i % 5) * 0.14) * k, z + Math.sin(a) * 0.17 * k, Math.cos(a) * 0.7, a, 0.7, 0.42, 1.9, 0.16); } };
  planta(3.0, ZF + 0.62, 1.15); planta(-3.05, ZB + 0.5, 1.1); planta(3.05, ZB + 0.5, 0.95);

  // ---------- balcón ----------
  s.caja(X * 2 + 0.3, 0.2, ZF - ZB + 0.1, 0xb9b0a2, 0, -0.1, (ZF + ZB) / 2 - 0.05); for (let i = 0; i < 23; i++) s.caja(0.27, 0.02, ZF - ZB - 0.1, i % 2 ? 0x9a7150 : 0x8d6647, -3.3 + i * 0.3, 0.004, (ZF + ZB) / 2);
  s.caja(X * 2 + 0.3, 0.14, ZF - ZB + 0.1, 0xded5c6, 0, H + 0.25, (ZF + ZB) / 2 - 0.05); for (const x of [-X - 0.1, X + 0.1]) s.caja(0.14, H + 0.3, ZF - ZB, 0xded5c6, x, H / 2, (ZF + ZB) / 2);
  s.suave(X * 2 + 0.1, 0.05, 0.09, 0.015, 0x33363b, 0, 1.08, ZB); for (let i = 0; i <= 5; i++) s.caja(0.035, 1.08, 0.035, 0x33363b, -X + i * X * 0.4, 0.54, ZB); s.caja(X * 2, 0.03, 0.04, 0x33363b, 0, 0.1, ZB); mundo.add(plano(X * 2, 0.92, vidrio, 0, 0.59, ZB));
  const sillon = (x, z, ry) => { const o = new Obra(); o.suave(0.66, 0.12, 0.64, 0.04, 0xb08d62, 0, 0.3, 0); o.suave(0.58, 0.13, 0.56, 0.055, blanco, 0, 0.4, 0.01); o.suave(0.66, 0.6, 0.1, 0.045, 0xb08d62, 0, 0.62, -0.3, -0.18); o.suave(0.5, 0.36, 0.13, 0.055, azul, 0, 0.62, -0.21, -0.2); for (const k of [-1, 1]) { o.suave(0.08, 0.06, 0.6, 0.025, 0xb08d62, k * 0.33, 0.56, 0); for (const j of [-1, 1]) o.cil(0.018, 0.014, j > 0 ? 0.56 : 0.3, 0x6d5233, k * 0.32, j > 0 ? 0.28 : 0.15, j * 0.27); } const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z); for (const g of o.piezas) s.piezas.push(g.applyMatrix4(m)); };
  sillon(-1.35, -3.35, Math.PI - 0.12); sillon(1.35, -3.35, Math.PI + 0.12);
  s.cil(0.3, 0.3, 0.03, blanco, -0.55, 0.55, -3.55, 0, 0, 0, 30); s.cil(0.022, 0.022, 0.54, 0x33363b, -0.55, 0.27, -3.55); s.cil(0.17, 0.19, 0.02, 0x33363b, -0.55, 0.02, -3.55); s.cil(0.07, 0.07, 0.008, 0xc98b6b, -0.62, 0.569, -3.5, 0, 0, 0, 24); s.cil(0.05, 0.065, 0.07, 0x7a4f30, -0.42, 0.6, -3.65, 0, 0, 0, 20); for (let i = 0; i < 4; i++) s.bola(0.022, [0xc9705a, 0xe0b23c][i % 2], -0.42 + Math.cos(i * 1.57) * 0.024, 0.645, -3.65 + Math.sin(i * 1.57) * 0.024);

  mundo.add(s.malla(mate({ side: THREE.DoubleSide, roughness: 0.65 })), manchas([[cx, cz, 3, 2.9], [2.85, 0.9, 1.6, 2.5], [1.75, 0.9, 1.1, 1.1], [0.55, ZA - 0.2, 2.6, 1.1], [-1.35, -3.35, 1.1, 1.1, 0.02], [1.35, -3.35, 1.1, 1.1, 0.02], [-0.55, -3.55, 0.8, 0.8, 0.02]], 0.42));
  // luces
  for (const z of [cz - 1.32, cz + 1.32]) luz.pon(new THREE.CylinderGeometry(0.085, 0.13, 0.19, 20), 0xffdca0, -X + 0.25, 0.8, z); luz.cil(0.24, 0.24, 0.05, 0xffe6bd, 1.2, H - 0.03, 0.9, 0, 0, 0, 30); for (const x of [-2.6, 0, 2.6]) luz.cil(0.07, 0.07, 0.02, 0xffdca8, x, H + 0.17, -3.6, 0, 0, 0, 18);
  const matLuz = luminoso({ toneMapped: false }), lamparas = luz.malla(matLuz), focos = [[0xffc890, 5, -2.7, 1.25, 1.1, 7], [0xffd9ac, 8, 1.2, 2.45, 0.9, 9], [0xffc890, 2.6, 0, 2.5, -3.6, 6]].map(([c, i, x, y, z, d]) => { const l = new THREE.PointLight(c, i, d, 1.8); l.userData.i = i; l.position.set(x, y, z); mundo.add(l); return l; }); mundo.add(lamparas);
  const tocaLuz = (x, y, z, w, h, d, f) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false })); m.position.set(x, y, z); m.userData.accion = f; mundo.add(m); interactivos.push(m); };
  // televisión
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 144; const gt = cv.getContext('2d'), texTv = new THREE.CanvasTexture(cv); texTv.colorSpace = THREE.SRGBColorSpace;
  const tele = plano(1.42, 0.8, new THREE.MeshBasicMaterial({ map: texTv, fog: false, toneMapped: false }), 0.55, 1.35, ZA - 0.08, 0, Math.PI); mundo.add(tele); let tTv = 0;
  function pintarTv(t) { const d = gt.createLinearGradient(0, 0, 0, 144); d.addColorStop(0, '#12355c'); d.addColorStop(1, '#0a6a86'); gt.fillStyle = d; gt.fillRect(0, 0, 256, 144); gt.fillStyle = 'rgba(255,255,255,0.06)'; for (let i = 0; i < 5; i++) { gt.beginPath(); gt.moveTo(30 + i * 50, 0); gt.lineTo(50 + i * 50, 0); gt.lineTo(10 + i * 50 + Math.sin(t + i) * 14, 144); gt.lineTo(-30 + i * 50, 144); gt.fill(); } for (let i = 0; i < 9; i++) { const v = 9 + i * 2.3, dir = i % 2 ? 1 : -1, x = ((t * v * dir + i * 47) % 300 + 300) % 300 - 22, y = 18 + (i * 37) % 100 + Math.sin(t * 1.5 + i) * 4; gt.fillStyle = ['#ffb14a', '#ff6f61', '#ffe27a', '#8fd6ff'][i % 4]; gt.beginPath(); gt.ellipse(x, y, 10, 5.5, 0, 0, 7); gt.fill(); gt.beginPath(); gt.moveTo(x - dir * 8, y); gt.lineTo(x - dir * 17, y - 6); gt.lineTo(x - dir * 17, y + 6); gt.fill(); gt.fillStyle = '#10222e'; gt.fillRect(x + dir * 5, y - 2, 2, 2); } gt.fillStyle = '#d9b77c'; gt.fillRect(0, 134, 256, 10); gt.fillStyle = '#2f8f5a'; for (let i = 0; i < 9; i++) { gt.beginPath(); gt.moveTo(12 + i * 30, 136); gt.quadraticCurveTo(8 + i * 30 + Math.sin(t * 1.3 + i) * 7, 118, 14 + i * 30 + Math.sin(t * 1.3 + i) * 10, 104 + (i % 3) * 8); gt.lineTo(18 + i * 30, 136); gt.fill(); } texTv.needsUpdate = true; }

  // ---------- la vista ----------
  const agua = crearAgua({ y: PISO + 0.4, olas: OLAS, profundo: 0x05202f, dispersion: 0x1c7f86, niebla: 0xe0a489, nieblaCerca: 160, nieblaLejos: 900, espuma: 0.25, detalle: 0.8 }); mundo.add(agua.mesh);
  const tierra = new Obra(), costa = (x, w, z, d) => tierra.suave(w, 3, d, 1.2, 0xcdbf9f, x, PISO, z);
  tierra.caja(700, 3, 260, 0x6f7466, 0, PISO, 104); costa(-150, 220, -20, 130); costa(150, 220, -20, 130); costa(-250, 260, -110, 180); costa(262, 260, -110, 180);
  tierra.suave(26, 0.6, 13, 0.25, 0xd9d2c4, 0, PISO + 1.6, -17); tierra.suave(20, 0.3, 8.5, 0.12, 0x45c2d6, 0, PISO + 1.9, -17); for (let i = 0; i < 8; i++) { tierra.pon(new THREE.ConeGeometry(1.5, 0.8, 10), i % 2 ? 0xe9e2d2 : 0xd0674f, -11.5 + i * 3.3, PISO + 4, -10.6 + (i % 2) * 0.6); }
  for (let i = 0; i < 46; i++) { const x = (r() < 0.5 ? -1 : 1) * (16 + r() * 60), z = -22 + r() * 30; tierra.cil(0.14, 0.26, 6, 0x8a6a4a, x, PISO + 4.2, z, 0, 0, (r() - 0.5) * 0.2, 6); for (let k = 0; k < 7; k++) tierra.pon(new THREE.SphereGeometry(1, 6, 4), k % 2 ? 0x3f7a4c : 0x35683f, x + Math.cos(k * 0.9) * 1.2, PISO + 7, z + Math.sin(k * 0.9) * 1.2, 0, -k * 0.9, -0.35, 1.7, 0.1, 0.35); }
  const matVista = new THREE.MeshBasicMaterial({ vertexColors: true }); mundo.add(new THREE.Mesh(sombrear(tierra.geo()), matVista));
  const tex = (enc) => { const q = azar(9); return lienzo(256, 256, g => { g.fillStyle = enc ? '#000' : '#cfc8bc'; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const on = q() < 0.42, c = ['#ffd48a', '#ffe8c0', '#ffbf70', '#cfe2ff'][Math.floor(q() * 4)]; if (enc) { if (!on) continue; g.fillStyle = c; } else g.fillStyle = '#5b6b7b'; g.fillRect(x * 32 + 6, y * 32 + 7, 20, 17); } }, { repetir: [1, 1] }); };
  const edificios = []; const edif = (x, z, w, h, d) => { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), uv = g.attributes.uv, n = g.attributes.normal; for (let i = 0; i < uv.count; i++) { const ax = Math.abs(n.getX(i)) > 0.5 ? d : w; if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, 0.01, 0.01); else uv.setXY(i, uv.getX(i) * Math.round(ax / 3.4) / 8, uv.getY(i) * Math.round(h / 3.4) / 8 + Math.floor(Math.abs(x)) % 8 / 8); } pintar(g, [0xffffff, 0xe8d6c2, 0xc9d3dc, 0xd9b8a4][Math.floor(r() * 4)]); edificios.push(mover(g, x, PISO + h / 2 + 1, z, 0, (r() - 0.5) * 0.4)); };
  for (let i = 0; i < 120; i++) { const l = i % 2 ? 1 : -1, z = 60 - r() * 250, borde = z > -75 ? 62 : 145; edif(l * (borde + r() * 150), z, 10 + r() * 14, 14 + Math.pow(r(), 2) * 78, 10 + r() * 14); }
  const gE = sombrear(mergeGeometries(edificios)), matE = new THREE.MeshBasicMaterial({ map: tex(false), vertexColors: true }), matN = new THREE.MeshBasicMaterial({ map: tex(true), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); mundo.add(new THREE.Mesh(gE, matE), new THREE.Mesh(gE, matN));
  // barquitos con luz
  const barcos = [[-70, -260, 1.6], [90, -340, -1.2], [15, -190, 0.9]].map(([x, z, v]) => { const o = new Obra(), l = new Obra(); o.suave(13, 2.2, 3.6, 0.9, 0xf0ece2, 0, 1, 0); o.suave(5.5, 2.4, 2.8, 0.5, 0xd9e0e6, -1, 3, 0); l.caja(4.6, 0.7, 2.9, 0xffd9a0, -1, 3.2, 0); l.bola(0.45, 0xffe9c8, -1, 5.4, 0); const g = new THREE.Group(); g.add(new THREE.Mesh(sombrear(o.geo()), matVista), l.malla(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }))); g.position.set(x, PISO, z); g.rotation.y = v > 0 ? 0 : Math.PI; mundo.add(g); return { g, v }; });
  const lluvia = lluviaFija(2200, [30, 14, 13], [0, 2, ZB - 6.7]); efectos.add(lluvia);

  const vaso = new Bebida(mundo, -0.62, 0.65, -3.5, op.bebida);
  const aplicar = () => { matLuz.color.setScalar(op.luces ? 1 : 0.16); for (const l of focos) l.intensity = op.luces ? l.userData.i : 0.0001; tele.visible = !!op.tele; };
  const cambia = (id, sonido = true) => { op[id] = op[id] ? 0 : 1; recordar('hotel', op); aplicar(); if (sonido) audio.efecto('clic', new THREE.Vector3(0, 1, 0)); };
  aplicar();
  for (const z of [cz - 1.32, cz + 1.32]) tocaLuz(-X + 0.25, 0.75, z, 0.3, 0.5, 0.3, () => cambia('luces')); tocaLuz(0.55, 1.35, ZA - 0.05, 1.5, 0.87, 0.08, () => cambia('tele'));

  // ---------- lugares para sentarte y por dónde se puede caminar ----------
  const LUGARES = [['De pie en el cuarto', { x: 0.2, z: 0.6 }], ['Balcón, en el sillón', { x: -1.33, z: -3.42, altura: 1.12 }], ['Balcón, en el barandal', { x: 0.3, z: -4.35 }], ['Sofá', { x: 2.72, z: 0.55, altura: 1.12, giro: Math.PI / 2 - 0.9 }], ['Cama', { x: -1.45, z: 0.9, altura: 1.18, giro: -0.35 }]];
  let lugar = 0; const muebles = [[-3.4, 0, -1.0, 2.75], [2.35, -0.15, 3.4, 1.95], [1.4, 0.55, 2.1, 1.25], [-0.55, 3.05, 1.65, 3.6], [-1.75, -3.75, -0.95, -2.95], [0.95, -3.75, 1.75, -2.95], [-0.9, -3.85, -0.25, -3.25]];
  const permitido = (x, z) => {
    const m = 0.22, dentro = Math.abs(x) < X - m && z > ZF + m && z < ZA - m, puerta = Math.abs(x) < P - m && z >= ZF - m && z <= ZF + m, fuera = Math.abs(x) < X - m && z < ZF - m && z > ZB + m;
    return (dentro || puerta || fuera) && !muebles.some(([a, b, c, d]) => x > a - 0.1 && x < c + 0.1 && z > b - 0.1 && z < d + 0.1);
  };
  const obj = {
    mundo, efectos, agua, primeraPersona: true, interactivos, bebidas: [vaso], asiento: LUGARES[0][1], permitido,
    ayuda: 'Camina con la palanca izquierda y gira con la derecha. En la compu usa W A S D o las flechas y arrastra para mirar. Toca las lámparas o la tele para prenderlas.',
    opciones: [
      { id: 'lugar', nombre: 'Dónde estás', valor: () => LUGARES[lugar][0], cambiar(p) { lugar = (lugar + p + LUGARES.length) % LUGARES.length; obj.asiento = LUGARES[lugar][1]; alSentar(); } },
      { id: 'bebida', nombre: 'Qué tomas', valor: () => BEBIDAS[op.bebida].nombre, cambiar(p) { op.bebida = (op.bebida + p + BEBIDAS.length) % BEBIDAS.length; recordar('hotel', op); vaso.poner(op.bebida); audio.efecto('servir', vaso.casa); } },
      { id: 'luces', nombre: 'Luces', valor: () => op.luces ? 'Prendidas' : 'Apagadas', cambiar: () => cambia('luces') },
      { id: 'tele', nombre: 'Televisión', valor: () => op.tele ? 'Prendida' : 'Apagada', cambiar: () => cambia('tele') },
    ],
    // Si estabas sentado y caminas, te pone de pie en un lugar libre junto al asiento
    alCaminar() { const a = obj.asiento; if (!a.altura) return; const [x, z] = { 1: [-0.55, -2.75], 3: [2.0, -0.35], 4: [-0.7, 0.3] }[lugar] || [0.2, 0.6]; obj.asiento = { x, z, giro: a.giro }; lugar = 0; alSentar(true); },
    alClima(res, clima) {
      const [t, l] = TINTES[clima.hora] || TINTES.original, k = 1 - 0.35 * res.k; matVista.color.set(t).multiplyScalar(k); matE.color.set(t).multiplyScalar(k); matN.color.setScalar(l); matN.visible = l > 0.02; ponerLluvia(lluvia, clima.lluvia);
    },
    update(t, dt, ctx) {
      agua.mesh.position.x = 0; agua.mesh.position.z = 0;
      for (const b of barcos) { b.g.position.x += b.v * dt; if (Math.abs(b.g.position.x) > 170) b.g.position.x = -Math.sign(b.v) * 170; b.g.position.y = PISO + Math.sin(t * 0.7 + b.v) * 0.25; b.g.rotation.z = Math.sin(t * 0.6 + b.v) * 0.02; }
      if (op.tele && (tTv -= dt) < 0) { tTv = 0.1; pintarTv(t); }
    },
    _prueba: { vaso, op, permitido, LUGARES },
  };
  return obj;
}
