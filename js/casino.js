// Mundo "Casino": una mesa de blackjack con croupier. Las fichas son de juego, no valen dinero.
import * as THREE from 'three';
import { Obra, mate, luminoso, lienzo, plano, manchas, Letrero, boton, memoria, recordar, redondo, azar } from './obra.js';
import { Persona, publico } from './personajes.js';
import { Blackjack, VALORES, FICHAS_INICIALES, total } from './blackjack.js';

const COLOR_FICHA = { 10: 0x2f6fc4, 50: 0xc23b3b, 100: 0x26282e, 500: 0x7b3fb0 };
const CW = 0.112, CH = 0.156, MESA = 0.8;

function atlasCartas() {   // las 52 cartas y el reverso en una sola imagen
  const w = 126, h = 176, P = ['♠', '♥', '♦', '♣'];
  return lienzo(w * 13, h * 5, g => {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let p = 0; p < 4; p++) for (let n = 1; n <= 13; n++) {
      const x = (n - 1) * w, y = p * h, t = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' }[n] || String(n), rojo = p === 1 || p === 2;
      g.fillStyle = '#fbfaf5'; g.fillRect(x, y, w, h); g.strokeStyle = '#c9c4b5'; g.lineWidth = 3; g.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
      g.fillStyle = rojo ? '#c4161f' : '#16181d';
      for (const g2 of [0, 1]) { g.save(); g.translate(x + w / 2, y + h / 2); if (g2) g.rotate(Math.PI); g.font = '800 40px Georgia, serif'; g.fillText(t, -w / 2 + 25, -h / 2 + 28); g.font = '30px serif'; g.fillText(P[p] + '\uFE0E', -w / 2 + 25, -h / 2 + 60); g.restore(); }
      g.font = n > 10 ? '800 74px Georgia, serif' : '78px serif'; g.fillText(n > 10 ? t : P[p] + '\uFE0E', x + w / 2 + 6, y + h / 2 + 4);
    }
    g.fillStyle = '#7d1722'; g.fillRect(0, 4 * h, w, h); g.strokeStyle = '#e9c878'; g.lineWidth = 4; g.strokeRect(9, 4 * h + 9, w - 18, h - 18); g.lineWidth = 1.5;
    for (let i = -h; i < w + h; i += 14) { g.save(); g.beginPath(); g.rect(13, 4 * h + 13, w - 26, h - 26); g.clip(); g.beginPath(); g.moveTo(i, 4 * h); g.lineTo(i + h, 5 * h); g.moveTo(i + h, 4 * h); g.lineTo(i, 5 * h); g.stroke(); g.restore(); }
  });
}
function geoCara(col, fila) {
  const g = new THREE.PlaneGeometry(CW, CH), uv = g.attributes.uv;
  for (let i = 0; i < 4; i++) uv.setXY(i, (col + uv.getX(i)) / 13, 1 - (fila + 1 - uv.getY(i)) / 5);
  return g;
}

export function construirCasino({ audio }) {
  const mundo = new THREE.Group(), efectos = new THREE.Group(), interactivos = [];
  const op = memoria('casino', { gente: 1 });

  // ---------- salón ----------
  const X = 8, Z0 = -7.5, Z1 = 7, H = 4.4;
  const alfombra = lienzo(256, 256, g => {
    g.fillStyle = '#4a0f1c'; g.fillRect(0, 0, 256, 256);
    for (const [x, y] of [[0, 0], [256, 0], [0, 256], [256, 256], [128, 128]]) { for (const [r, c] of [[88, '#6d1a2a'], [66, '#b98a3a'], [60, '#5a1322'], [34, '#b98a3a'], [28, '#23304f']]) { g.fillStyle = c; g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x + r * 0.35, y - r * 0.35, x + r, y); g.quadraticCurveTo(x + r * 0.35, y + r * 0.35, x, y + r); g.quadraticCurveTo(x - r * 0.35, y + r * 0.35, x - r, y); g.quadraticCurveTo(x - r * 0.35, y - r * 0.35, x, y - r); g.fill(); } }
  }, { repetir: [9, 8] });
  mundo.add(plano(X * 2, Z1 - Z0, new THREE.MeshStandardMaterial({ map: alfombra, roughness: 0.95, fog: false }), 0, 0, (Z0 + Z1) / 2, -Math.PI / 2));
  const s = new Obra(), brillo = new Obra();
  s.caja(X * 2, 0.1, Z1 - Z0, 0x1f1518, 0, H, (Z0 + Z1) / 2);
  const pared = 0x5b1f2b, madera = 0x3a2016, oro = 0xc99b47;
  for (const [w, d, x, z] of [[X * 2, 0.1, 0, Z0], [X * 2, 0.1, 0, Z1], [0.1, Z1 - Z0, -X, (Z0 + Z1) / 2], [0.1, Z1 - Z0, X, (Z0 + Z1) / 2]]) {
    s.caja(w, H, d, pared, x, H / 2, z); s.caja(w + (w > d ? 0 : 0.06), 1.0, d + (d > w ? 0 : 0.06), madera, x, 0.5, z);
    s.caja(w + (w > d ? 0 : 0.1), 0.05, d + (d > w ? 0 : 0.1), oro, x, 1.02, z); s.caja(w + (w > d ? 0 : 0.12), 0.09, d + (d > w ? 0 : 0.12), oro, x, H - 0.15, z);
  }
  for (const x of [-X + 0.1, -4, 4, X - 0.1]) { s.cil(0.2, 0.2, H, 0x7a5a3a, x, H / 2, Z0 + 0.25, 0, 0, 0, 20); s.cil(0.27, 0.24, 0.16, oro, x, H - 0.3, Z0 + 0.25); s.cil(0.25, 0.28, 0.16, oro, x, 0.08, Z0 + 0.25); }
  // plafones del techo
  for (const x of [-5, 0, 5]) for (const z of [-5, -1, 3.5]) { s.cil(0.62, 0.62, 0.06, oro, x, H - 0.08, z, 0, 0, 0, 28); brillo.cil(0.54, 0.54, 0.05, 0xffdf9c, x, H - 0.1, z, 0, 0, 0, 28); }
  // candelabro de cristal sobre la sala
  for (const [r, y] of [[0.85, 3.45], [0.55, 3.25], [0.28, 3.08]]) { s.pon(new THREE.TorusGeometry(r, 0.018, 6, 40), oro, 0, y, -4.1, Math.PI / 2); const n = Math.round(r * 26); for (let i = 0; i < n; i++) { const a = i / n * 6.283; brillo.pon(new THREE.OctahedronGeometry(0.035), i % 2 ? 0xfff0c8 : 0xffd98a, Math.cos(a) * r, y - 0.09, -4.1 + Math.sin(a) * r, 0, a, 0, 0.8, 1.7, 0.8); } }
  s.cil(0.012, 0.012, 1.2, oro, 0, 3.8, -4.1);

  // ---------- tragamonedas ----------
  const pantallas = new Obra(), rodillos = lienzo(256, 128, g => { g.fillStyle = '#0c0f1e'; g.fillRect(0, 0, 256, 128); g.font = '62px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; ['🍒', '⭐', '🔔', '🍋'].forEach((e, i) => { g.fillStyle = '#fdf7e6'; redondo(g, i * 64 + 4, 14, 56, 100, 8); g.fill(); g.fillText(e, i * 64 + 32, 68, 50); }); }, { repetir: [1, 1] });
  const maquinas = []; for (let i = 0; i < 6; i++) { maquinas.push([-X + 0.55, -4.9 + i * 1.15, Math.PI / 2]); maquinas.push([X - 0.55, -4.9 + i * 1.15, -Math.PI / 2]); }
  const TONOS = [0xb3322f, 0x2f5a9e, 0x7b3fb0, 0x2d7a58];
  const luces = new Obra(), giro = new THREE.Matrix4();
  maquinas.forEach(([x, z, ry], i) => {
    const a = new Obra(), b = new Obra(), c = TONOS[i % 4], q = new Obra();
    a.suave(0.72, 0.95, 0.6, 0.04, 0x24262e, 0, 0.475, 0); a.suave(0.72, 0.85, 0.42, 0.04, c, 0, 1.37, -0.08); a.caja(0.72, 0.05, 0.28, oro, 0, 0.96, 0.18, 0.3); a.cil(0.018, 0.018, 0.42, 0xc8ccd2, 0.4, 1.2, 0, 0.2); a.bola(0.045, 0xd62a2a, 0.4, 1.42, 0.05);
    b.caja(0.66, 0.2, 0.02, 0xffd56b, 0, 1.68, 0.135); for (const s2 of [-1, 1]) b.caja(0.02, 0.62, 0.02, 0xff8fb0, s2 * 0.335, 1.32, 0.14); b.cil(0.05, 0.05, 0.09, 0xff5a4a, 0, 1.84, -0.05);
    for (let k = 0; k < 4; k++) b.cil(0.022, 0.022, 0.015, [0xff5a4a, 0x6bdc8c, 0x5ab0ff, 0xffd56b][k], -0.2 + k * 0.13, 0.985, 0.2, 0.3);
    q.caja(0.58, 0.32, 0.01, 0xffffff, 0, 1.36, 0.14);
    giro.makeRotationY(ry).setPosition(x, 0, z);
    for (const [de, a2] of [[a, s], [b, luces], [q, pantallas]]) for (const g of de.piezas) a2.piezas.push(g.applyMatrix4(giro));
    s.cil(0.17, 0.19, 0.07, 0x7a2430, x + Math.sign(-x) * 0.85, 0.52, z); s.cil(0.025, 0.025, 0.5, 0xa9adb5, x + Math.sign(-x) * 0.85, 0.25, z);
  });
  const matPantallas = luminoso({ map: rodillos }); mundo.add(pantallas.malla(matPantallas));
  const matLuces = luminoso(); mundo.add(luces.malla(matLuces));

  // ---------- anuncio de neón y barra del fondo ----------
  const neon = lienzo(1024, 256, g => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'italic 700 118px Georgia, serif'; for (const [b, c] of [[44, '#ff5d8a'], [18, '#ff9ab8']]) { g.shadowColor = c; g.shadowBlur = b; g.strokeStyle = c; g.lineWidth = 7; g.strokeText('Refugio Casino', 512, 128); } g.shadowBlur = 0; g.strokeStyle = '#fff3f6'; g.lineWidth = 3; g.strokeText('Refugio Casino', 512, 128); });
  const letreroNeon = plano(4.6, 1.15, new THREE.MeshBasicMaterial({ map: neon, transparent: true, fog: false, toneMapped: false }), 0, 3.35, Z0 + 0.12); mundo.add(letreroNeon);
  s.suave(6.2, 1.05, 0.55, 0.05, madera, 0, 0.55, Z0 + 1.7); s.suave(6.4, 0.07, 0.75, 0.03, 0x6a4526, 0, 1.1, Z0 + 1.7); s.caja(6.2, 0.04, 0.02, oro, 0, 0.22, Z0 + 1.99);
  const rb = azar(5); for (const y of [1.35, 1.8, 2.25]) { s.caja(5.6, 0.04, 0.26, 0x6a4526, 0, y, Z0 + 0.22); for (let i = 0; i < 26; i++) { const c = [0x2f6b43, 0x8a4a1c, 0xb98f35, 0x7a2430, 0x9fc3cf][Math.floor(rb() * 5)], x = -2.65 + i * 0.212, h = 0.2 + rb() * 0.08; s.cil(0.035, 0.037, h, c, x, y + 0.02 + h / 2, Z0 + 0.22, 0, 0, 0, 8); s.cil(0.013, 0.02, 0.09, c, x, y + h + 0.06, Z0 + 0.22, 0, 0, 0, 6); } }
  brillo.caja(5.6, 0.02, 0.03, 0xffc27a, 0, 2.62, Z0 + 0.3);

  // ---------- otras mesas ----------
  const mesas = [[-4.0, -2.4], [4.0, -2.4], [-4.0, 2.8], [4.0, 2.8]], gente = [[-1.9, Z0 + 2.45, Math.PI + 0.2, 'pie'], [1.5, Z0 + 2.45, Math.PI - 0.4, 'pie'], [2.2, Z0 + 2.5, -2.4, 'pie']], sombras = [];
  mesas.forEach(([x, z], i) => {
    s.cil(1.05, 1.05, 0.07, madera, x, 0.76, z, 0, 0, 0, 40); s.cil(0.97, 0.97, 0.02, i % 2 ? 0x1d4f86 : 0x1c6b45, x, 0.8, z, 0, 0, 0, 40); s.cil(0.14, 0.35, 0.72, 0x2a1810, x, 0.36, z);
    sombras.push([x, z, 3, 3]); const r = azar(i + 20);
    for (let k = 0; k < 14; k++) s.cil(0.022, 0.022, 0.012 + Math.floor(r() * 6) * 0.006, [0x2f6fc4, 0xc23b3b, 0xe9e6df, 0x26282e][k % 4], x + (r() - 0.5) * 1.1, 0.825, z + (r() - 0.5) * 1.1, 0, 0, 0, 12);
    for (let k = 0; k < 6; k++) s.caja(0.06, 0.003, 0.085, 0xfbfaf5, x + (r() - 0.5) * 1, 0.813, z + (r() - 0.5) * 1, 0, r() * 3, 0);
    for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283 + i * 0.5, px = x + Math.cos(a) * 1.38, pz = z + Math.sin(a) * 1.38; if (Math.hypot(px, pz - 0.3) < 1.7) continue; s.cil(0.2, 0.2, 0.07, 0x7a2430, px, 0.47, pz); s.cil(0.03, 0.03, 0.44, 0xa9adb5, px, 0.22, pz); if (k !== i) gente.push([px, pz, Math.atan2(x - px, z - pz), 'sentado', 0.56]); }
  });
  for (const i of [1, 4, 7, 10]) { const [x, z] = maquinas[i]; gente.push([x + Math.sign(-x) * 0.85, z, x < 0 ? -Math.PI / 2 : Math.PI / 2, 'sentado', 0.6]); }

  // ---------- tu mesa ----------
  const media = (r, extra = 0) => { const f = new THREE.Shape(); f.moveTo(-r * 1.28, -extra); f.lineTo(r * 1.28, -extra); f.absellipse(0, 0, r * 1.28, r, 0, Math.PI, false); return f; };
  const tz = -1.38;   // orilla recta, del lado del croupier; la curva llega hacia ti
  const cuerpo = new Obra();
  cuerpo.pon(new THREE.ExtrudeGeometry(media(1.12, 0.06), { depth: 0.09, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3, curveSegments: 40 }), 0x43241a, 0, MESA - 0.05, tz, Math.PI / 2);
  cuerpo.cil(0.18, 0.4, 0.68, 0x2a1810, 0, 0.34, tz + 0.45); cuerpo.suave(1.0, 0.05, 0.6, 0.02, 0x2a1810, 0, 0.03, tz + 0.45);
  // charola de fichas de la casa y zapato de cartas
  cuerpo.suave(0.62, 0.035, 0.15, 0.012, 0x1b1c20, 0, MESA + 0.012, tz + 0.08);
  for (let k = 0; k < 9; k++) cuerpo.cil(0.0215, 0.0215, 0.1, [0x7b3fb0, 0x26282e, 0xc23b3b, 0x2f6fc4][k % 4], -0.26 + k * 0.065, MESA + 0.032, tz + 0.08, Math.PI / 2, 0, 0, 14);
  cuerpo.suave(0.14, 0.1, 0.24, 0.02, 0x1b1c20, 0.72, MESA + 0.05, tz + 0.2, 0.12, -0.5, 0); cuerpo.caja(0.1, 0.006, 0.14, 0xfbfaf5, 0.685, MESA + 0.045, tz + 0.31, 0.5, -0.5, 0);
  // tu banco
  cuerpo.cil(0.21, 0.2, 0.08, 0x7a2430, 0, 0.55, 0.3); cuerpo.cil(0.03, 0.03, 0.52, 0xa9adb5, 0, 0.27, 0.3); cuerpo.cil(0.22, 0.24, 0.03, 0xa9adb5, 0, 0.015, 0.3);
  const fieltro = lienzo(1024, 512, (g, W, h) => {
    g.fillStyle = '#15603f'; g.fillRect(0, 0, W, h); const r = azar(3); for (let i = 0; i < 9000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)'; g.fillRect(r() * W, r() * h, 2, 2); }
    const arco = (t, radio, tam, c) => { g.font = `700 ${tam}px Georgia, serif`; g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle'; const paso = tam * 0.66 / radio; [...t].forEach((l, i) => { const a = (i - (t.length - 1) / 2) * paso; g.save(); g.translate(W / 2 + Math.sin(a) * radio * 1.05, -260 + Math.cos(a) * radio); g.rotate(-a); g.fillText(l, 0, 0); g.restore(); }); };
    arco('BLACKJACK PAGA 3 A 2', 505, 34, '#e9c878'); arco('El croupier se planta en 17', 545, 21, '#cfe5d6');
    g.strokeStyle = '#e9c878'; g.lineWidth = 4; g.beginPath(); g.ellipse(W / 2, 422, 58, 36, 0, 0, 7); g.stroke(); redondo(g, W / 2 - 150, 78, 300, 78, 14); g.strokeStyle = 'rgba(255,255,255,0.28)'; g.stroke();
  });
  const gf = new THREE.ShapeGeometry(media(1.04), 48), pf = gf.attributes.position, uf = gf.attributes.uv; for (let i = 0; i < pf.count; i++) uf.setXY(i, pf.getX(i) / 2.66 + 0.5, 1 - pf.getY(i) / 1.04);
  const paño = new THREE.Mesh(gf, new THREE.MeshStandardMaterial({ map: fieltro, roughness: 0.95, side: THREE.DoubleSide, fog: false })); paño.rotation.x = Math.PI / 2; paño.position.set(0, MESA - 0.015, tz); mundo.add(paño);
  const Y = MESA - 0.01; sombras.push([0, tz + 0.4, 3.6, 2.8], [0, 0.3, 0.8, 0.8]);

  const mat = mate(); mundo.add(s.malla(mat), cuerpo.malla(mate({ roughness: 0.45 })), brillo.malla(luminoso({ toneMapped: false })), manchas(sombras, 0.55));
  const clientes = publico(gente, mat, 11); mundo.add(clientes);
  for (const [c, i, x, y, z] of [[0xffd6a0, 9, 0, 2.7, -0.9], [0xff9a70, 14, -4.5, 3.2, 0], [0xffb070, 14, 4.5, 3.2, -1]]) { const l = new THREE.PointLight(c, i, 14, 1.8); l.position.set(x, y, z); mundo.add(l); }
  // lámpara verde sobre tu mesa
  const lamp = new Obra(); lamp.cil(0.1, 0.42, 0.2, 0x1c5b3e, 0, 2.62, -0.95, 0, 0, 0, 28); lamp.cil(0.008, 0.008, 1.7, oro, 0, 3.5, -0.95); mundo.add(lamp.malla(mate({ side: THREE.DoubleSide, roughness: 0.3 })));
  mundo.add(new Obra().bola(0.09, 0xffedc4, 0, 2.56, -0.95).malla(luminoso({ toneMapped: false })));

  // ---------- croupier ----------
  const croupier = new Persona({ mujer: false, piel: 0xd59b6c, pelo: 0, colorPelo: 0x17130f, estilo: 0, mangaCorta: false, manga: 0xf2f0ea, ropa: 0x1f2126, pantalon: 0x1b1c20, chaleco: true }, mat);
  croupier.grupo.position.set(0, 0.93, tz - 0.3); mundo.add(croupier.grupo);
  const REPOSO = [[0.2, -0.05, 0.32], [-0.2, -0.05, 0.32]]; croupier.manos(...REPOSO, true);
  const globo = new Letrero(0.86, 0.17); globo.mesh.position.set(0.72, 1.5, tz - 0.2); mundo.add(globo.mesh);

  // ---------- fichas ----------
  const geoFicha = (v => { const o = new Obra(); o.cil(0.036, 0.036, 0.0096, 0xffffff, 0, 0, 0, 0, 0, 0, 24); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; o.caja(0.009, 0.0099, 0.0135, 0xfff8e0, Math.cos(a) * 0.0333, 0, Math.sin(a) * 0.0333, 0, -a, 0); } o.cil(0.022, 0.022, 0.0101, 0xdddddd, 0, 0, 0, 0, 0, 0, 20); return o.geo(); })();
  const MAX = 90, inst = {}, mFicha = new THREE.Matrix4();
  for (const v of VALORES) { const im = new THREE.InstancedMesh(geoFicha, mate({ color: COLOR_FICHA[v], roughness: 0.42 }), MAX); im.count = 0; im.frustumCulled = false; mundo.add(im); inst[v] = im; }
  const px = v => 0.34 + VALORES.indexOf(v) * 0.105, pzF = tz + 0.66;   // tus pilas, a tu derecha
  function desglosar(n, max = 24) { const r = {}; for (const v of [...VALORES].reverse()) { r[v] = 0; } for (const v of VALORES) { const tope = v === 10 ? 10 : v === 50 ? 4 : v === 100 ? 5 : 0; while (r[v] < tope && n >= v) { r[v]++; n -= v; } } for (const v of [...VALORES].reverse()) while (n >= v) { r[v]++; n -= v; } for (const v in r) r[v] = Math.min(r[v], max); return r; }
  const juego = new Blackjack(Math.max(0, +(localStorage.getItem('refugio_fichas') ?? FICHAS_INICIALES)) || 0);
  let enMesa = 0, apostado = 0;   // lo que la casa te acaba de pagar y sigue sobre la mesa
  const final = () => cola.find(e => e.tipo === 'fin');   // resultado que todavía no se anima
  const cobrado = () => juego.saldo - (final()?.pago || 0);
  function pintarFichas() {
    const n = {}; for (const v of VALORES) n[v] = 0;
    const pila = (v, cuantas, x, z, y0 = 0) => { for (let i = 0; i < cuantas && n[v] < MAX; i++) { mFicha.makeRotationY(i * 1.7 + v).setPosition(x + Math.sin(i * 5.1) * 0.0012, Y + 0.007 + (y0 + i) * 0.0104, z + Math.cos(i * 3.3) * 0.0012); inst[v].setMatrixAt(n[v]++, mFicha); } };
    const d = desglosar(cobrado() - enMesa), apuesta = final()?.apostado ?? (enMesa ? Math.min(enMesa, apostado) : juego.apuesta), premio = Math.max(0, enMesa - apuesta); for (const v of VALORES) pila(v, d[v], px(v), pzF);
    const monton = (cant, x, z) => { let y = 0, r = cant; for (const v of [...VALORES].reverse()) { const c = Math.floor(r / v); r -= c * v; pila(v, Math.min(c, 14), x, z, y); y += Math.min(c, 14); } };
    monton(apuesta, 0, tz + 0.86); if (premio) monton(premio, 0.085, tz + 0.86);
    for (const v of VALORES) { inst[v].count = n[v]; inst[v].instanceMatrix.needsUpdate = true; }
  }
  // ---------- letreros y botones ----------
  const acostado = (m, x, z, a = -1.0, y = 0.03) => { m.position.set(x, Y + y, z); m.rotation.x = a; mundo.add(m); };
  const letSaldo = new Letrero(0.36, 0.062); acostado(letSaldo.mesh, 0.47, tz + 0.81);
  const letApuesta = new Letrero(0.25, 0.056); acostado(letApuesta.mesh, -0.21, tz + 0.88);
  const letTu = new Letrero(0.17, 0.07), letEl = new Letrero(0.19, 0.07); acostado(letTu.mesh, -0.36, tz + 0.64, -0.8); acostado(letEl.mesh, -0.42, tz + 0.32, -0.6);
  const botones = {}, filaZ = tz + 1.02;
  const nuevo = (id, t, w, color, x, f, z = filaZ) => { const b = boton(t, w, 0.082, color, () => { if (!cola.length) f(); }); acostado(b.mesh, x, z, -0.85, 0.045); interactivos.push(b.mesh); botones[id] = b; };
  nuevo('repartir', 'Repartir', 0.25, '#1f8a4d', 0.03, () => jugar(juego.repartir()));
  nuevo('quitar', 'Quitar', 0.19, '#6b3440', -0.21, () => { juego.quitarApuesta(); fichaSonido(); refrescar(); });
  nuevo('pedir', 'Pedir', 0.2, '#1f8a4d', -0.24, () => jugar(juego.pedir()));
  nuevo('plantarse', 'Plantarse', 0.24, '#a33a2c', 0.0, () => jugar(juego.plantarse()));
  nuevo('doblar', 'Doblar', 0.2, '#2f5fa8', 0.24, () => jugar(juego.doblar()));
  nuevo('otra', 'Misma apuesta', 0.32, '#1f8a4d', 0.0, () => { const a = Math.min(ultima, juego.saldo); for (const v of [...VALORES].reverse()) while (a - juego.apuesta >= v) { if (!juego.apostar(v)) break; } limpiarCartas(); if (juego.apuesta) jugar(juego.repartir()); });
  nuevo('reinicio', 'Empezar con 1000', 0.38, '#7a5a1c', 0.0, () => { juego.reiniciar(); guardar(); limpiarCartas(); decir('¡Suerte! Aquí tienes 1000 fichas'); fichaSonido(); refrescar(); });
  // tocar una pila de fichas = apostar esa ficha
  const etiquetas = VALORES.map(v => {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.14, 8), new THREE.MeshBasicMaterial({ visible: false })); t.position.set(px(v), Y + 0.05, pzF); mundo.add(t); interactivos.push(t);
    t.userData.accion = () => { if (cola.length || juego.fase === 'jugador') return; if (juego.fase === 'fin') limpiarCartas(); if (juego.apostar(v)) { fichaSonido(); decir('Hagan sus apuestas'); } else decir('No te alcanza para esa ficha'); refrescar(); };
    const e = new Letrero(0.088, 0.042, { px: 160 }); e.poner(String(v), { fondo: '#' + COLOR_FICHA[v].toString(16).padStart(6, '0'), tam: 0.75, borde: '#fff' }); acostado(e.mesh, px(v), pzF + 0.066, -0.9, 0.018); return t;
  });

  // ---------- cartas y animación ----------
  const atlas = atlasCartas(), matCarta = new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.5, fog: false }), dorso = geoCara(0, 4).rotateY(Math.PI);
  const cartas = { jugador: [], croupier: [] }, zapato = new THREE.Vector3(0.69, Y + 0.06, tz + 0.3), cola = [], q1 = new THREE.Quaternion(), e1 = new THREE.Euler();
  let espera = 0, ultima = 0, mensajeHasta = 0, estirar = 0;
  const efecto = (n, p) => audio.efecto(n, p), fichaSonido = () => efecto('ficha', new THREE.Vector3(0.3, Y, pzF));
  const guardar = () => localStorage.setItem('refugio_fichas', juego.saldo + juego.apuesta);
  function decir(t) { globo.poner(t, { fondo: 'rgba(250,248,240,0.95)', color: '#1a1c22', tam: 0.42 }); globo.mesh.visible = true; mensajeHasta = 7; }
  const lugar = (para, i, n) => para === 'jugador' ? [(i - (n - 1) / 2) * Math.min(0.09, 0.4 / n), Y + 0.004 + i * 0.0016, tz + 0.63] : [(i - (n - 1) / 2) * Math.min(0.122, 0.5 / n), Y + 0.004 + i * 0.0016, tz + 0.31];
  function ponerCarta(ev) {
    const g = new THREE.Group(); g.add(new THREE.Mesh(geoCara(ev.carta.n - 1, ev.carta.p), matCarta), new THREE.Mesh(dorso, matCarta));
    g.position.copy(zapato); g.quaternion.setFromEuler(e1.set(Math.PI / 2, 0, 0.5)); mundo.add(g);
    cartas[ev.para].push({ g, carta: ev.carta, tapada: !!ev.oculta }); efecto('carta', zapato);
    croupier.manos(null, ev.para === 'jugador' ? [-0.02, -0.02, 0.5] : [-0.1, -0.02, 0.46]); croupier.manoMeta.i.set(0.34, -0.03, 0.4); estirar = 0.45;
  }
  function limpiarCartas() { for (const k in cartas) { for (const c of cartas[k]) { mundo.remove(c.g); c.g.children[0].geometry.dispose(); } cartas[k] = []; } enMesa = 0; }
  function jugar(ev) { if (!ev.length) return; if (ev[0].tipo === 'carta' && !ev[0].oculta && juego.jugador.length <= 2 && ev.length >= 4 && ev[3].oculta) { limpiarCartas(); ultima = cartasApuesta(ev); decir('¡Va! Reparto'); } cola.push(...ev); espera = 0.1; refrescar(); }
  const cartasApuesta = ev => ev.find(e => e.tipo === 'fin')?.apostado ?? juego.apuesta;
  const FRASES = { pasado: 'Te pasaste. Gana la casa', blackjack: '¡Blackjack! Felicidades', gana: '¡Ganaste! Bien jugado', empate: 'Empate, te regreso tu apuesta', pierde: 'Gana la casa. ¿Otra?' };
  function paso(ev) {
    if (ev.tipo === 'carta') { ponerCarta(ev); espera = 0.55; }
    if (ev.tipo === 'voltear') { if (cartas.croupier[1]?.tapada) { cartas.croupier[1].tapada = false; efecto('carta', zapato); } espera = 0.7; }
    if (ev.tipo === 'doblar') { fichaSonido(); espera = 0.3; }
    if (ev.tipo === 'fin') {
      decir(FRASES[ev.resultado]); efecto(ev.pago > ev.apostado ? 'gana' : ev.pago ? 'ficha' : 'pierde', new THREE.Vector3(0, 1.4, tz));
      enMesa = ev.pago; apostado = ev.apostado; guardar(); espera = 0.9;
      if (juego.sinFichas) cola.push({ tipo: 'quiebra' });
    }
    if (ev.tipo === 'quiebra') { decir('Te quedaste sin fichas'); espera = 0.2; }
    refrescar();
  }
  function refrescar() {
    const libre = !cola.length, f = juego.fase;
    pintarFichas();
    letSaldo.poner(`Tus fichas: ${cobrado()}`, { tam: 0.55 });
    const ap = final()?.apostado ?? juego.apuesta; letApuesta.poner(enMesa ? `Cobras: ${enMesa}` : ap ? `Apuesta: ${ap}` : 'Pon tu apuesta', { tam: 0.55, color: '#ffe2a0' });
    const ver = m => m.filter(c => !c.tapada).map(c => c.carta), tj = cartas.jugador.length ? total(ver(cartas.jugador)).puntos : 0, tc = cartas.croupier.length ? total(ver(cartas.croupier)).puntos : 0;
    letTu.mesh.visible = !!tj; letEl.mesh.visible = !!tc; if (tj) letTu.poner('Tú ' + tj, { tam: 0.55, color: tj > 21 ? '#ff9a8a' : '#fff' }); if (tc) letEl.poner('Casa ' + tc, { tam: 0.55 });
    const quiebra = libre && juego.sinFichas, si = { repartir: f === 'apuesta' && juego.apuesta > 0, quitar: f === 'apuesta' && juego.apuesta > 0, pedir: f === 'jugador', plantarse: f === 'jugador', doblar: juego.puedeDoblar, otra: f === 'fin' && !quiebra && ultima > 0, reinicio: quiebra };
    for (const k in botones) botones[k].activar(libre && !!si[k]);
    for (const e of etiquetas) e.userData.apagado = !libre || f === 'jugador' || quiebra;
  }

  const aplicar = () => { clientes.visible = op.gente === 1; audio.ajustarGente?.(op.gente ? 1 : 0.12); };
  aplicar(); refrescar(); decir(juego.sinFichas ? 'Te quedaste sin fichas' : 'Bienvenido. Toca tus fichas para apostar'); mensajeHasta = 20;

  const vMeta = new THREE.Vector3();
  return {
    mundo, efectos, primeraPersona: true, interactivos, bebidas: [], asiento: { x: 0, z: 0.12, altura: 1.42, mira: 0.42 },
    ayuda: 'Toca tus pilas de fichas para apostar y luego Repartir. Son fichas de juego: empiezas con 1000 y no valen dinero.',
    opciones: [{ id: 'gente', nombre: 'Gente en el casino', valor: () => op.gente ? 'Con gente' : 'Solo tú', cambiar() { op.gente = op.gente ? 0 : 1; recordar('casino', op); aplicar(); } }],
    alEntrar: aplicar, _prueba: { juego, cola, botones, etiquetas },
    update(t, dt, ctx) {
      espera -= dt; if (cola.length && espera <= 0) paso(cola.shift()); else if (!cola.length && espera <= 0 && espera + dt > 0) refrescar();
      for (const k in cartas) cartas[k].forEach((c, i) => {
        const a = 1 - Math.exp(-dt * 9); vMeta.set(...lugar(k, i, cartas[k].length));
        const lejos = Math.hypot(c.g.position.x - vMeta.x, c.g.position.z - vMeta.z); c.g.position.lerp(vMeta, a); c.g.position.y = Math.max(vMeta.y, c.g.position.y); if (lejos > 0.05) c.g.position.y = Math.max(c.g.position.y, vMeta.y + 0.03);
        q1.setFromEuler(e1.set(c.tapada ? Math.PI / 2 : -Math.PI / 2, 0, 0)); const falta = c.g.quaternion.angleTo(q1); c.g.quaternion.slerp(q1, a); if (falta > 0.25) c.g.position.y += Math.sin(Math.min(Math.PI, falta)) * 0.012;
      });
      estirar -= dt; if (estirar < 0) croupier.manos(...REPOSO);
      croupier.vivir(t, dt, ctx.camPos);
      mensajeHasta -= dt; if (mensajeHasta < 0) globo.mesh.visible = false;
      rodillos.offset.x = Math.floor(t * 1.6) * 0.25; matLuces.color.setScalar(0.78 + 0.22 * Math.sin(t * 5)); letreroNeon.material.opacity = Math.sin(t * 23) > 0.985 ? 0.6 : 1;
      clientes.position.y = Math.sin(t * 1.3) * 0.002;
    },
    cerrar() { atlas.dispose(); guardar(); },
  };
}
