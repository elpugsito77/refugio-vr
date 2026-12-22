// Manos de muñeco, agarrar y beber, apuntar a cosas del mundo, sentarse y caminar.
// Solo se usa en los mundos en primera persona (casino, café y hotel).
import * as THREE from 'three';
import { Obra, mate } from './obra.js';
import { particulas } from './escenas.js';

export const COLORES_MANOS = [['Guante blanco', 0xf4f2ec], ['Clara', 0xf6d3b8], ['Durazno', 0xeab68f], ['Morena', 0xb0764a], ['Oscura', 0x6b4128], ['Azul', 0x4a8fe0], ['Verde', 0x59b36a]];
export const BEBIDAS = [
  { nombre: 'Café', color: 0x2c1509, vaso: 'taza', caliente: true },
  { nombre: 'Capuchino', color: 0xc99a6b, vaso: 'taza', caliente: true, espuma: true },
  { nombre: 'Chocolate', color: 0x4a2413, vaso: 'taza', caliente: true, bombones: true },
  { nombre: 'Té verde', color: 0x9aa544, vaso: 'taza', caliente: true },
  { nombre: 'Malteada', color: 0xf0a3b5, vaso: 'alto', crema: true },
  { nombre: 'Limonada', color: 0xe9e08a, vaso: 'alto', limon: true },
  { nombre: 'Agua', color: 0xa9d5e6, vaso: 'alto' },
];

// ---------- manos ----------
// Se dibujan en el "puño" del control: -Y hacia los dedos, -Z hacia el pulgar, +X el dorso (mano derecha).
class Mano {
  constructor(mat) {
    this.grupo = new THREE.Group(); const m = (o, padre = this.grupo) => { const x = o.malla(mat); padre.add(x); return x; };
    const C = 0xffffff, palma = new Obra();
    palma.suave(0.034, 0.088, 0.088, 0.016, C, 0.026, 0.012, 0.0);
    palma.bola(0.026, C, 0.016, 0.03, -0.03, 0.9, 1.2, 1);
    palma.pon(new THREE.TorusGeometry(0.033, 0.0125, 10, 22), C, 0.024, 0.072, 0, Math.PI / 2, 0, 0);   // puño del guante
    palma.cil(0.032, 0.038, 0.07, 0x31456b, 0.024, 0.11, 0);
    for (let i = -1; i <= 1; i++) palma.caja(0.002, 0.034, 0.0035, 0x8a8780, 0.0435, 0.012, i * 0.021);   // costuras de guante de caricatura
    m(palma);
    this.dedos = [];
    const dedo = zs => {   // grupo de dedos con dos partes que se doblan
      const base = new THREE.Group(); base.position.set(0.026, -0.03, 0); this.grupo.add(base);
      const a = new Obra(), b = new Obra();
      for (const [z, l] of zs) { a.pon(new THREE.CapsuleGeometry(0.0115, 0.03 * l, 4, 10), C, 0, -0.017 * l, z); b.pon(new THREE.CapsuleGeometry(0.0108, 0.026 * l, 4, 10), C, 0, -0.016 * l, z); }
      m(a, base); const punta = new THREE.Group(); punta.position.y = -0.036; base.add(punta); m(b, punta);
      return { base, punta, v: 0.2, meta: 0.2 };
    };
    this.indice = dedo([[-0.032, 1]]); this.resto = dedo([[-0.0095, 1.08], [0.0125, 1], [0.033, 0.82]]);
    const p = new Obra(); p.pon(new THREE.CapsuleGeometry(0.0125, 0.036, 4, 10), C, 0, -0.022, 0);
    this.pulgar = new THREE.Group(); this.pulgar.position.set(0.014, 0.024, -0.042); this.grupo.add(this.pulgar); m(p, this.pulgar);
    this.cerrar(0.2, 0.2);
  }
  cerrar(i, r) { this.indice.meta = i; this.resto.meta = r; }
  update(dt) {
    const k = 1 - Math.exp(-dt * 18);
    for (const d of [this.indice, this.resto]) { d.v += (d.meta - d.v) * k; d.base.rotation.z = -d.v * 1.45; d.punta.rotation.z = -d.v * 1.6; }
    this.pulgar.rotation.set(0.75 - this.resto.v * 0.5, 0, -0.25 - this.resto.v * 0.75);
  }
}

// ---------- bebidas ----------
export class Bebida {
  // El origen queda en el centro del vaso, a la altura donde se agarra.
  constructor(mundo, x, y, z, tipo = 0) {
    this.mundo = mundo; this.casa = new THREE.Vector3(x, y, z);
    this.grupo = new THREE.Group(); this.grupo.position.copy(this.casa); mundo.add(this.grupo);
    this.toque = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.17, 8), new THREE.MeshBasicMaterial({ visible: false }));
    this.grupo.add(this.toque); this.toque.userData.bebida = this;
    this.estado = 'mesa'; this.nivel = 1; this.espera = 0; this.sorbo = 0;
    this.vaporCentro = new THREE.Vector3();
    this.vapor = particulas({ n: 16, caja: [0.07, 0.2, 0.07], vel: [0.004, 0.055, 0], balanceo: 0.008, tam: 0.034, color: 0xffffff, opacidad: 0.1, seed: 3 });
    this.vapor.material.uniforms.uCam = { value: this.vaporCentro }; mundo.add(this.vapor);
    this.poner(tipo);
  }
  poner(tipo) {
    this.tipo = tipo; const d = BEBIDAS[tipo];
    if (this.visual) { this.visual.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); this.grupo.remove(this.visual); }
    this.visual = new THREE.Group(); this.grupo.add(this.visual);
    const alto = d.vaso === 'alto', o = new Obra(); this.alto = alto ? 0.15 : 0.085; const h = this.alto;
    this.fondoY = -h / 2 + 0.008; this.bordeY = h / 2 - 0.012; this.radio = alto ? 0.033 : 0.036;
    if (alto) {
      const vidrio = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.03, h, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0xe8f4ff, transparent: true, opacity: 0.26, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false, fog: false }));
      vidrio.renderOrder = 3; this.visual.add(vidrio);
      o.cil(0.03, 0.03, 0.008, 0xdfeaf0, 0, -h / 2 + 0.004, 0); o.pon(new THREE.TorusGeometry(0.038, 0.0015, 6, 28), 0xffffff, 0, h / 2, 0, Math.PI / 2);
      o.cil(0.0035, 0.0035, 0.2, d.crema ? 0xd23c4a : 0x3f8f5a, 0.012, 0.045, 0.006, 0.1, 0, -0.16);
      if (d.limon) { o.cil(0.022, 0.022, 0.005, 0xf3d83c, -0.036, h / 2 - 0.002, 0, Math.PI / 2, 0.4, 0); }
    } else {
      const p = [[0.001, -h / 2], [0.026, -h / 2], [0.034, -h / 2 + 0.018], [0.041, h / 2 - 0.02], [0.042, h / 2], [0.039, h / 2], [0.037, h / 2 - 0.02], [0.03, -h / 2 + 0.02], [0.001, -h / 2 + 0.008]].map(q => new THREE.Vector2(...q));
      o.pon(new THREE.LatheGeometry(p, 30), 0xf3eee4, 0, 0, 0); o.pon(new THREE.TorusGeometry(0.0425, 0.0016, 6, 30), 0x2f6f73, 0, h / 2 - 0.012, 0, Math.PI / 2);
      o.pon(new THREE.TorusGeometry(0.02, 0.0055, 8, 18, Math.PI * 1.25), 0xf3eee4, 0.041, 0.0, 0, 0, 0, -Math.PI * 0.62);
    }
    this.visual.add(o.malla(mate({ roughness: 0.28 })));
    const l = new Obra(); l.cil(1, alto ? 0.9 : 0.86, 1, d.color, 0, -0.5, 0, 0, 0, 0, 24);
    if (d.espuma) { l.bola(0.42, 0xf5e3c8, 0, 0.0, 0, 1.6, 0.004 / 0.42 * 6, 1.6); }
    this.liquido = l.malla(mate({ roughness: 0.18, transparent: alto, opacity: alto ? 0.9 : 1 })); this.visual.add(this.liquido);
    const e = new Obra(); let hay = false;
    if (d.bombones) { hay = true; for (const [a, r] of [[0, 0.014], [1.7, 0.02], [3.3, 0.016], [4.8, 0.021]]) e.suave(0.013, 0.01, 0.013, 0.003, 0xfff6ee, Math.cos(a) * r, 0.003, Math.sin(a) * r, 0, a, 0.2); }
    if (d.crema) { hay = true; e.bola(0.032, 0xfff8f0, 0, 0.006, 0, 1, 0.6, 1); e.bola(0.021, 0xfff8f0, 0, 0.025, 0, 1, 0.8, 1); e.bola(0.009, 0xc81e30, 0, 0.044, 0); }
    if (d.limon || d.nombre === 'Agua') { hay = true; for (const a of [0.5, 2.7, 4.6]) e.suave(0.017, 0.017, 0.017, 0.003, 0xf4fbff, Math.cos(a) * 0.014, -0.004, Math.sin(a) * 0.014, a, a, 0); }
    this.encima = hay ? e.malla(mate({ roughness: 0.5 })) : null; if (hay) this.visual.add(this.encima);
    this.nivel = 1; this._nivel();
  }
  _nivel() {
    const n = Math.max(0.001, this.nivel), y = this.fondoY + (this.bordeY - this.fondoY) * n, r = this.radio * (0.84 + 0.16 * n) * (BEBIDAS[this.tipo].vaso === 'alto' ? 1 : 0.97);
    this.liquido.position.y = y; this.liquido.scale.set(r, y - this.fondoY + 0.001, r); this.liquido.visible = this.nivel > 0.02;
    if (this.encima) { this.encima.position.y = y; this.encima.visible = this.nivel > 0.06; }
  }
  beber(dt, efecto) {
    if (this.nivel <= 0) return;
    this.nivel = Math.max(0, this.nivel - dt * 0.13); this._nivel();
    this.sorbo -= dt; if (this.sorbo <= 0) { this.sorbo = 1.5; efecto('sorbo', this.grupo.getWorldPosition(_v)); }
  }
}

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler();
const RECTO = new THREE.Quaternion(), EN_MANO = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));

export class Interaccion {
  constructor({ renderer, dolly, camera, audio, controladores, panel }) {
    Object.assign(this, { renderer, dolly, camera, controladores, panel });
    this.efecto = (tipo, p) => audio.efecto(tipo, p);
    this.matMano = mate({ roughness: 0.62 });
    this.colorManos = +(localStorage.getItem('refugio_manos') || 0) % COLORES_MANOS.length;
    this.matMano.color.set(COLORES_MANOS[this.colorManos][1]);
    this.punos = controladores.map((c, i) => {
      const g = renderer.xr.getControllerGrip(i), mano = new Mano(this.matMano);
      mano.grupo.visible = false; g.add(mano.grupo); dolly.add(g);
      c.addEventListener('connected', ev => { mano.lado = ev.data.handedness; mano.grupo.scale.x = ev.data.handedness === 'left' ? -1 : 1; });
      return { g, mano, bebida: null };
    });
    this.ray = new THREE.Raycaster(); this.sobre = new Map(); this.teclas = {}; this.giroListo = true; this.sentarPendiente = false;
    addEventListener('keydown', e => { if (!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) this.teclas[e.code] = true; });
    addEventListener('keyup', e => { this.teclas[e.code] = false; });
    addEventListener('blur', () => { this.teclas = {}; });
  }
  get activo() { return !!this.obj?.primeraPersona && !this.modoAR; }

  ponerMundo(obj) { this.soltarTodo(); this.obj = obj; this.sobre.clear(); this.sentarPendiente = true; }
  soltarTodo() { for (const p of this.punos) if (p.bebida) { p.bebida.mundo.attach(p.bebida.grupo); p.bebida.estado = 'regresa'; p.bebida = null; } }
  cambiarManos(paso) { const n = COLORES_MANOS.length; this.colorManos = (this.colorManos + paso + n) % n; this.matMano.color.set(COLORES_MANOS[this.colorManos][1]); localStorage.setItem('refugio_manos', this.colorManos); }

  // Te coloca en tu asiento mirando al frente, aunque en tu cuarto estés de pie o volteado.
  sentar(vr) {
    const a = this.obj?.asiento; if (!a) return;
    const giro = a.giro || 0;
    if (!vr) { this.dolly.position.set(a.x, a.y || 0, a.z); this.dolly.rotation.set(0, giro, 0); this.camera.position.set(0, a.altura || 1.6, 0); this.sentarPendiente = false; return true; }
    const c = this.camera;   // en VR, three copia aquí la posición de tu cabeza dentro del cuarto
    if (this.cuadrosVR < 6 || c.position.y < 0.2) return;   // espera a que los lentes digan dónde está tu cabeza
    _e.setFromQuaternion(c.quaternion, 'YXZ'); const g = giro - _e.y;
    this.dolly.rotation.set(0, g, 0);
    _v.set(c.position.x, 0, c.position.z).applyAxisAngle(_w.set(0, 1, 0), g);
    this.dolly.position.set(a.x - _v.x, (a.y || 0) + (a.altura ? a.altura - c.position.y : 0), a.z - _v.z);
    this.dolly.updateMatrixWorld(true); this.sentarPendiente = false; return true;
  }

  _objetos() {
    const l = [];
    for (const o of this.obj.interactivos || []) { let v = !o.userData.apagado; for (let p = o; v && p; p = p.parent) v = p.visible; if (v) l.push(o); }
    for (const b of this.obj.bebidas || []) if (b.estado === 'mesa' && b.grupo.visible) l.push(b.toque);
    return l;
  }
  _marcar(clave, o) {
    const antes = this.sobre.get(clave); if (antes === o) return;
    this.sobre.set(clave, o);
    for (const x of [antes, o]) if (x?.userData.crece) x.scale.setScalar([...this.sobre.values()].includes(x) ? x.userData.crece : 1);
  }

  // ---------- gatillo y botón lateral ----------
  _tomar(p, b) {
    if (p.bebida || b.estado !== 'mesa') return false;
    p.bebida = b; b.estado = 'mano'; p.g.attach(b.grupo); this.efecto('taza', b.grupo.getWorldPosition(_v)); return true;
  }
  _cerca(i) {
    const p = this.punos[i]; p.g.getWorldPosition(_v);
    return (this.obj.bebidas || []).find(b => b.estado === 'mesa' && b.grupo.visible && b.grupo.getWorldPosition(_w).distanceTo(_v) < 0.17);
  }
  apretar(i, boton) {   // devuelve true si aquí se usó el botón
    if (!this.activo) return false;
    const p = this.punos[i]; if (p.bebida) return true;
    const cerca = this._cerca(i), o = this.sobre.get(i);
    if (cerca) { p.boton = boton; return this._tomar(p, cerca); }
    if (o?.userData.bebida) { p.boton = boton; return this._tomar(p, o.userData.bebida); }
    if (boton === 'gatillo' && o?.userData.accion) { o.userData.accion(); return true; }
    return boton === 'gatillo';
  }
  soltar(i, boton) {
    const p = this.punos[i]; if (!p.bebida || p.boton !== boton) return false;
    const b = p.bebida; p.bebida = null; b.mundo.attach(b.grupo); b.estado = 'regresa'; return true;
  }
  // Compu y celular: clic sobre las cosas
  clic(x, y) {
    if (!this.activo) return;
    const o = this._apuntarPantalla(x, y); if (!o) return;
    if (o.userData.bebida) { const b = o.userData.bebida; b.estado = 'boca'; b.tiempo = 0; this.efecto('taza', b.grupo.getWorldPosition(_v)); } else o.userData.accion?.();
  }
  _apuntarPantalla(x, y) {
    this.ray.setFromCamera({ x: x / innerWidth * 2 - 1, y: 1 - y / innerHeight * 2 }, this.camera);
    return this.ray.intersectObjects(this._objetos(), false)[0]?.object || null;
  }
  encima(x, y) { if (!this.activo) return false; const o = this._apuntarPantalla(x, y); this._marcar('raton', o); return !!o; }

  // ---------- cada cuadro ----------
  update(dt, t, vr, modoAR, cam) {
    this.modoAR = modoAR; this.cuadrosVR = vr ? (this.cuadrosVR || 0) + 1 : 0;
    if (this.sentarPendiente && this.obj?.primeraPersona) this.sentar(vr);
    const act = this.activo;
    this.controladores.forEach((c, i) => {
      const p = this.punos[i], f = c.userData.fuente;
      p.mano.grupo.visible = act && vr && c.visible;
      if (!act || !vr) { this._marcar(i, null); return; }
      const b = f?.gamepad?.buttons, g = b?.[0]?.value || 0, l = b?.[1]?.value || 0;
      if (p.bebida) p.mano.cerrar(0.62, 0.62); else p.mano.cerrar(0.12 + g * 0.85, 0.15 + Math.max(l, f?.hand ? g : 0) * 0.85);
      p.mano.update(dt);
      let o = null;
      if (c.visible && !p.bebida && !this.panel.hover.get(c) && this.panel.agarradoPor !== c) {
        c.getWorldPosition(_v); c.getWorldQuaternion(_q); _w.set(0, 0, -1).applyQuaternion(_q); this.ray.set(_v, _w);
        const h = this.ray.intersectObjects(this._objetos(), false)[0];
        if (h) { o = h.object; const r = c.getObjectByName('rayo'), q = c.getObjectByName('punto'); r.scale.z = h.distance; q.visible = true; q.position.set(0, 0, -h.distance); }
      }
      c.getObjectByName('rayo').visible = !p.bebida;
      this._marcar(i, o);
    });
    if (!this.obj?.primeraPersona) { for (const c of this.controladores) c.getObjectByName('rayo').visible = true; return; }
    this._bebidas(dt, t, vr, cam);
    if (act && this.obj.permitido) this._caminar(dt, vr);
  }

  _bebidas(dt, t, vr, cam) {
    cam.getWorldPosition(_cab); cam.getWorldQuaternion(_q2);
    for (const b of this.obj.bebidas || []) {
      const g = b.grupo;
      if (b.estado === 'mano') {
        const k = 1 - Math.exp(-dt * 16);
        const izq = this.punos.find(p => p.bebida === b)?.mano.lado === 'left';
        g.position.lerp(_v.set(izq ? 0.022 : -0.022, -0.028, -0.004), k); g.quaternion.slerp(EN_MANO, k); g.scale.setScalar(1);
        const boca = _v.set(0, -0.09, -0.07).applyQuaternion(_q2).add(_cab);
        if (g.getWorldPosition(_w).distanceTo(boca) < 0.15) b.beber(dt, this.efecto);
      } else if (b.estado === 'boca') {
        b.tiempo += dt; const f = b.tiempo, cerca = f < 2.6;
        const meta = cerca ? _v.set(0.03, -0.125, -0.27).applyQuaternion(_q2).add(_cab) : _v.copy(b.casa);
        b.mundo.worldToLocal(meta); g.position.lerp(meta, 1 - Math.exp(-dt * 7));
        _q.setFromEuler(_e.set(cerca && f > 0.8 ? 0.75 : 0, 0, 0)); if (cerca) _q.premultiply(_q3.setFromAxisAngle(_w.set(0, 1, 0), _e.setFromQuaternion(_q2, 'YXZ').y));
        g.quaternion.slerp(_q, 1 - Math.exp(-dt * 6));
        if (f > 0.9 && cerca) b.beber(dt * 1.3, this.efecto);
        if (f > 3.5) b.estado = 'regresa';
      } else if (b.estado === 'regresa') {
        g.position.lerp(b.casa, 1 - Math.exp(-dt * 9)); g.quaternion.slerp(RECTO, 1 - Math.exp(-dt * 9));
        if (g.position.distanceTo(b.casa) < 0.004) { g.position.copy(b.casa); g.quaternion.identity(); g.scale.setScalar(1); b.estado = 'mesa'; this.efecto('taza', g.getWorldPosition(_v)); }
      } else if (b.nivel < 0.12) { b.espera += dt; if (b.espera > 4) { b.espera = 0; b.nivel = 1; b._nivel(); this.efecto('servir', g.getWorldPosition(_v)); } }   // te la vuelven a llenar
      b.vapor.visible = !!(g.visible && BEBIDAS[b.tipo].caliente && b.nivel > 0.1);
      g.getWorldPosition(b.vaporCentro); b.vaporCentro.y += b.alto / 2 + 0.07;
    }
  }

  _caminar(dt, vr) {
    let x = 0, z = 0, giro = 0; const T = this.teclas;
    if (vr) {
      if (this.panel.agarradoPor) return;
      for (const c of this.controladores) {
        const f = c.userData.fuente, a = f?.gamepad?.axes; if (!a || a.length < 4) continue;
        if (f.handedness === 'right') giro = a[2]; else { x = a[2]; z = a[3]; }
      }
      if (Math.abs(giro) < 0.4) this.giroListo = true;
      else if (this.giroListo && Math.abs(giro) > 0.7) {   // giros de 30° para no marear
        this.giroListo = false; const g = -Math.sign(giro) * Math.PI / 6;
        this.camera.getWorldPosition(_v); _w.subVectors(this.dolly.position, _v).setY(0).applyAxisAngle(_eje, g);
        this.dolly.position.x = _v.x + _w.x; this.dolly.position.z = _v.z + _w.z; this.dolly.rotation.y += g; this.dolly.updateMatrixWorld(true);
      }
    } else {
      x = (T.KeyD || T.ArrowRight ? 1 : 0) - (T.KeyA || T.ArrowLeft ? 1 : 0); z = (T.KeyS || T.ArrowDown ? 1 : 0) - (T.KeyW || T.ArrowUp ? 1 : 0);
    }
    if (Math.hypot(x, z) < 0.15) return;
    this.obj.alCaminar?.();   // si estabas sentado, te levantas
    this.camera.getWorldPosition(_v); this.camera.getWorldQuaternion(_q); const y = _e.setFromQuaternion(_q, 'YXZ').y;
    const L = Math.max(1, Math.hypot(x, z)), vel = 1.5 * dt / L, dx = (x * Math.cos(y) + z * Math.sin(y)) * vel, dz = (z * Math.cos(y) - x * Math.sin(y)) * vel;
    const ok = this.obj.permitido, fuera = !ok(_v.x, _v.z);   // si te saliste caminando en tu cuarto, deja volver
    if (fuera || ok(_v.x + dx, _v.z)) this.dolly.position.x += dx;
    if (fuera || ok(_v.x, _v.z + dz)) this.dolly.position.z += dz;
  }
}
const _cab = new THREE.Vector3(), _q3 = new THREE.Quaternion(), _eje = new THREE.Vector3(0, 1, 0);
