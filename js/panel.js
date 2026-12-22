// Panel flotante dentro de la realidad virtual: se usa apuntando con el control
// (o con la mano, pellizcando). El botón lateral (grip) lo muestra / oculta.
import * as THREE from 'three';

const W = 1024, H = 800;
const POR_PAGINA = 7;   // renglones por página en la lista de música

function rr(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function texto(g, t, x, y, size, { peso = '600', color = '#fff', alinear = 'center', max = 0 } = {}) {
  g.font = `${peso} ${size}px system-ui, "Segoe UI", Roboto, sans-serif`;
  g.fillStyle = color; g.textAlign = alinear; g.textBaseline = 'middle';
  let s = String(t);
  if (max) { while (s.length > 1 && g.measureText(s).width > max) s = s.slice(0, -2) + '…'; }
  g.fillText(s, x, y);
}
const icono = {
  menos(g, x, y) { g.fillStyle = '#fff'; g.fillRect(x - 14, y - 3, 28, 6); },
  mas(g, x, y) { g.fillStyle = '#fff'; g.fillRect(x - 14, y - 3, 28, 6); g.fillRect(x - 3, y - 14, 6, 28); },
  play(g, x, y) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x - 12, y - 18); g.lineTo(x + 18, y); g.lineTo(x - 12, y + 18); g.fill(); },
  pausa(g, x, y) { g.fillStyle = '#fff'; g.fillRect(x - 14, y - 18, 10, 36); g.fillRect(x + 4, y - 18, 10, 36); },
  sig(g, x, y) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x - 16, y - 16); g.lineTo(x + 8, y); g.lineTo(x - 16, y + 16); g.fill(); g.fillRect(x + 9, y - 16, 6, 32); },
  ant(g, x, y) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x + 16, y - 16); g.lineTo(x - 8, y); g.lineTo(x + 16, y + 16); g.fill(); g.fillRect(x - 15, y - 16, 6, 32); },
};

export class Panel {
  constructor(app) {
    this.app = app;
    this.canvas = document.createElement('canvas');
    this.canvas.width = W; this.canvas.height = H;
    this.g = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    const ancho = 0.72;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(ancho, ancho * H / W),
      new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthTest: false, fog: false, side: THREE.DoubleSide }));
    this.mesh.renderOrder = 10;
    this.orbe = new THREE.Mesh(new THREE.SphereGeometry(0.035, 20, 14),
      new THREE.MeshBasicMaterial({ color: 0x9fe0ff, transparent: true, opacity: 0.85, depthTest: false, fog: false }));
    this.orbe.renderOrder = 10;
    this.orbe.position.set(0, -0.2, 0);
    this.orbe.visible = false;
    // contador de FPS en su propia etiqueta pequeña: así no hay que redibujar todo el panel cada segundo
    this.fpsCanvas = document.createElement('canvas');
    this.fpsCanvas.width = 256; this.fpsCanvas.height = 48;
    this.fpsTex = new THREE.CanvasTexture(this.fpsCanvas);
    this.fpsTex.colorSpace = THREE.SRGBColorSpace;
    this.fpsMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.18 * 48 / 256),
      new THREE.MeshBasicMaterial({ map: this.fpsTex, transparent: true, depthTest: false, fog: false }));
    this.fpsMesh.renderOrder = 11;
    this.fpsMesh.position.set(0, ancho * H / W / 2 - 0.037, 0.001);
    this.fpsMesh.visible = false;
    this._fpsTxt = '';
    // barra para agarrar y mover el panel (con el gatillo o pellizcando)
    this.asa = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.022, 0.012),
      new THREE.MeshBasicMaterial({ color: 0xdde8f5, transparent: true, opacity: 0.55, depthTest: false, fog: false }));
    this.asa.renderOrder = 11;
    this.asa.position.set(0, -ancho * H / W / 2 - 0.035, 0);
    this.grupo = new THREE.Group();
    this.grupo.add(this.mesh, this.orbe, this.fpsMesh, this.asa);
    // agarraderas en las 4 esquinas: de cualquiera puedes tomar el panel y girarlo como quieras
    this.esquinas = [];
    const mx = ancho / 2, my = ancho * H / W / 2;
    for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.022, 14, 10),
        new THREE.MeshBasicMaterial({ color: 0xdde8f5, transparent: true, opacity: 0.5, depthTest: false, fog: false }));
      e.renderOrder = 11; e.position.set(sx * mx, sy * my, 0.005); this.grupo.add(e); this.esquinas.push(e);
    }
    this.agarradoPor = null;
    this.recienSoltado = false;
    this.botones = [];
    this.hover = new Map();
    this.abierto = true;
    this.vista = 'inicio';   // 'inicio' o 'musica' (playlists y sus canciones)
    this.grupoVisto = null; this.pagGrupos = 0; this.pagCanciones = 0;
    this.pendienteColocar = false;
    this.ray = new THREE.Raycaster();
    this.dibujar();
  }

  boton(id, x, y, w, h, dibujo, { activo = false, deshab = false } = {}) {
    this.botones.push({ id, x, y, w, h, deshab });
    const g = this.g;
    const hov = [...this.hover.values()].includes(id) && !deshab;
    g.fillStyle = activo ? 'rgba(120,200,255,0.35)' : hov ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.08)';
    rr(g, x, y, w, h, 18); g.fill();
    if (activo || hov) { g.strokeStyle = activo ? 'rgba(150,220,255,0.95)' : 'rgba(255,255,255,0.6)'; g.lineWidth = 3; g.stroke(); }
    g.save(); g.globalAlpha = deshab ? 0.35 : 1; dibujo(g, x + w / 2, y + h / 2); g.restore();
  }

  barra(x, y, w, v) {
    const g = this.g;
    g.fillStyle = 'rgba(255,255,255,0.15)'; rr(g, x, y - 7, w, 14, 7); g.fill();
    g.fillStyle = '#8fd6ff'; rr(g, x, y - 7, Math.max(14, w * v), 14, 7); g.fill();
  }

  // Solo actualiza la etiqueta chiquita de FPS (y solo si cambió el número).
  ponerFPS(fps, objetivo) {
    const txt = fps ? `${fps} FPS${objetivo ? ' / ' + objetivo + ' Hz' : ''}` : '';
    this.fpsMesh.visible = !!txt && this.abierto;
    if (txt === this._fpsTxt) return;
    this._fpsTxt = txt;
    const g = this.fpsCanvas.getContext('2d');
    g.clearRect(0, 0, 256, 48);
    if (txt) {
      const ok = !objetivo || fps >= objetivo * 0.88;
      texto(g, txt, 128, 24, 26, { color: ok ? '#8be3a6' : '#ffd48a' });
    }
    this.fpsTex.needsUpdate = true;
  }

  // Redibuja el panel solo si algo de lo que muestra cambió (subir la imagen a la GPU es lo que da tirones).
  dibujar(forzar = false) {
    const g = this.g, a = this.app, e = a.musica.estado;
    const firma = [a.opciones?.map(o => o.id + o.valor()).join(), a.escenaId, a.volAmb, a.calidad, a.balanceo, a.modoAR, a.cortina, a.pintando, this.vista, this.grupoVisto, this.pagGrupos, this.pagCanciones, a.musica.mias.length, e.conCanciones, e.cancion?.uri, e.uri, e.nombre, e.reproduciendo, e.listo, e.error, JSON.stringify(a.clima), ...[...this.hover.values()].map(v => v === '__panel' ? '' : v)].join('|');
    if (!forzar && firma === this._firma) return;
    this._firma = firma;
    this.botones = [];
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(14,20,32,0.88)'; rr(g, 0, 0, W, H, 36); g.fill();
    if (this.vista === 'opciones' && !a.opciones) this.vista = 'inicio';
    if (this.vista === 'opciones') { this._dibujarOpciones(g, a.opciones); this.tex.needsUpdate = true; return; }
    if (this.vista === 'musica') { this._dibujarMusica(g, a.musica); this.tex.needsUpdate = true; return; }

    texto(g, 'Refugio', 40, 52, 42, { peso: '700', alinear: 'left' });
    const actual = a.escenas.find(s => s.id === a.escenaId);
    texto(g, actual ? `${actual.icono}  ${actual.nombre}` : '', W - 40, 52, 30, { alinear: 'right', color: '#bfe6ff' });

    // escenarios
    const gap = 10, porFila = Math.ceil(a.escenas.length / 2), bw = (W - 80 - gap * (porFila - 1)) / porFila;
    a.escenas.forEach((s, i) => {
      const x = 40 + (i % porFila) * (bw + gap), y = 92 + Math.floor(i / porFila) * 76;
      this.boton('escena:' + s.id, x, y, bw, 66, (g, cx, cy) => {
        texto(g, s.icono, x + 34, cy, 36, { peso: '400' });
        texto(g, s.nombre, x + 62, cy, 24, { alinear: 'left', max: bw - 70 });
      }, { activo: s.id === a.escenaId });
    });

    // volumen del ambiente
    const fila = 295;
    texto(g, 'Sonido ambiente', 40, fila, 26, { alinear: 'left', color: '#cfe3f5' });
    this.boton('amb-', 260, fila - 32, 64, 64, icono.menos);
    this.barra(336, fila, 520, a.volAmb);
    this.boton('amb+', 868, fila - 32, 64, 64, icono.mas);

    // música (Spotify)
    g.fillStyle = 'rgba(30,215,96,0.10)'; rr(g, 40, 360, W - 80, 220, 22); g.fill();
    texto(g, '♪ Spotify', 70, 395, 26, { alinear: 'left', color: '#1ed760', peso: '700' });
    texto(g, e.reproduciendo ? 'Sonando' : 'En pausa', W - 70, 395, 22, { alinear: 'right', color: '#9fb3c8' });
    const suelta = !e.cancion || e.cancion.titulo === e.nombre;
    texto(g, suelta ? e.nombre : e.cancion.titulo, 70, 440, 34, { alinear: 'left', peso: '700', max: 540 });
    texto(g, e.error || (suelta ? '' : [e.cancion.artista, e.nombre].filter(Boolean).join(' · ')), 70, 480, 22, { alinear: 'left', color: e.error ? '#ffb4a0' : '#b8c9da', max: 540 });
    this.boton('verMusica', 70, 506, 540, 60, (g, cx, cy) => texto(g, 'Elegir canción o playlist', cx, cy, 24));
    const by = 440, bw2 = 96;
    this.boton('ant', 650, by, bw2, 80, icono.ant);
    this.boton('play', 650 + bw2 + 12, by, bw2, 80, e.reproduciendo ? icono.pausa : icono.play);
    this.boton('sig', 650 + 2 * (bw2 + 12), by, bw2, 80, icono.sig);

    // clima
    const c = a.clima;
    if (c) {
      const pc = v => Math.round(v * 100) + '%';
      const fc = [['hora', 'Hora: ' + a.HORAS[c.hora]], ['nubes', 'Nubes: ' + pc(c.nubes)], ['lluvia', a.precipitacion + ': ' + pc(c.lluvia)],
        ['truenos', 'Truenos: ' + (c.truenos ? 'Sí' : 'No')], ['estrellas', 'Estrellas: ' + (c.estrellas ? 'Sí' : 'No')]];
      const cw = (W - 80 - 12 * (fc.length - 1)) / fc.length;
      fc.forEach(([id, t], i) => this.boton(id, 40 + i * (cw + 12), 600, cw, 76, (g, cx, cy) => texto(g, t, cx, cy, 20, { max: cw - 14 })));
    }

    else if (a.opciones) this.boton('verOpciones', 40, 600, W - 80, 76, (g, cx, cy) => texto(g, 'Opciones de este lugar', cx, cy, 26));

    // fila inferior
    const abajo = [['ocultar', 'Ocultar'], ['recentrar', 'Traer panel'], ['calidad', 'Calidad: ' + a.calidad]];
    if (a.escenaId === 'altamar') abajo.push(['balanceo', 'Balanceo: ' + a.balanceo]);
    if (a.modoAR) abajo.splice(2, 1, ['cortina-', 'Cortina ▲'], ['cortina+', 'Cortina ▼ ' + Math.round(a.cortina * 100) + '%']);
    if (c && a.opciones && !a.modoAR) abajo.splice(2, 0, ['verOpciones', 'Opciones']);
    abajo.push(['salir', 'Salir']);
    if (a.modoAR) { abajo.splice(1, 0, ['pintar', a.pintando ? 'Pintando ✓' : 'Pintar ventana'], ['borrarVentanas', 'Borrar ventanas']); abajo.splice(abajo.findIndex(x => x[0] === 'ocultar'), 1); }
    const fw = (W - 80 - 12 * (abajo.length - 1)) / abajo.length;
    abajo.forEach(([id, t], i) => this.boton(id, 40 + i * (fw + 12), 700, fw, 76, (g, cx, cy) => texto(g, t, cx, cy, abajo.length > 5 ? 16 : abajo.length > 4 ? 19 : 22, { max: fw - 16 })));

    this.tex.needsUpdate = true;
  }

  // Lo que se puede cambiar en cada mundo: ‹ valor ›
  _dibujarOpciones(g, ops) {
    this.boton('volver', 40, 24, 150, 60, (g, cx, cy) => texto(g, '‹ Volver', cx, cy, 24));
    texto(g, 'Opciones de este lugar', W - 40, 54, 30, { alinear: 'right', peso: '700', max: 420 });
    const cw = (W - 80 - 24) / 2;
    ops.forEach((o, i) => {
      const x = 40 + (i % 2) * (cw + 24), y = 104 + Math.floor(i / 2) * 97;
      g.fillStyle = 'rgba(255,255,255,0.05)'; rr(g, x, y, cw, 87, 18); g.fill();
      this.boton('op-:' + o.id, x + 8, y + 10, 72, 67, (g, cx, cy) => texto(g, '‹', cx, cy - 3, 46));
      this.boton('op+:' + o.id, x + cw - 80, y + 10, 72, 67, (g, cx, cy) => texto(g, '›', cx, cy - 3, 46));
      texto(g, o.nombre, x + cw / 2, y + 26, 19, { peso: '500', color: '#b8c9da', max: cw - 180 });
      texto(g, o.valor(), x + cw / 2, y + 58, 26, { peso: '700', max: cw - 180 });
    });
  }

  // Playlists a la izquierda, canciones de la playlist elegida a la derecha.
  _dibujarMusica(g, m) {
    const e = m.estado, grupos = m.grupos;
    const grupo = grupos.find(p => p.uri === this.grupoVisto) || grupos.find(p => p.uri === m.grupoActual) || grupos[0];
    this.grupoVisto = grupo.uri;
    const canciones = m.canciones(grupo.uri), sonando = e.cancion?.uri || e.uri;
    this._totales = { pagGrupos: grupos.length, pagCanciones: canciones.length };
    for (const k in this._totales) this[k] = Math.max(0, Math.min(this[k], Math.ceil(this._totales[k] / POR_PAGINA) - 1));

    this.boton('volver', 40, 24, 150, 60, (g, cx, cy) => texto(g, '‹ Volver', cx, cy, 24));
    texto(g, grupo.nombre, W - 40, 54, 30, { alinear: 'right', peso: '700', max: 330, color: '#1ed760' });

    const y0 = 104, alto = 66, paso = 74, xi = 40, wi = 300, xd = 360, wd = W - 40 - xd;
    const renglon = (id, x, y, w, t, sub, activo) => this.boton(id, x, y, w, alto, (g, cx, cy) => {
      texto(g, t, x + 20, sub ? cy - 12 : cy, 24, { alinear: 'left', max: w - 40 });
      if (sub) texto(g, sub, x + 20, cy + 17, 18, { alinear: 'left', peso: '400', color: '#b8c9da', max: w - 40 });
    }, { activo });
    const paginas = (clave, id, x, w) => {
      const n = Math.ceil(this._totales[clave] / POR_PAGINA); if (n < 2) return;
      const y = y0 + POR_PAGINA * paso, p = this[clave];
      this.boton(id + '-', x, y, 90, 56, (g, cx, cy) => texto(g, '▲', cx, cy, 24), { deshab: p === 0 });
      texto(g, `${p + 1} / ${n}`, x + w / 2, y + 28, 22, { color: '#b8c9da' });
      this.boton(id + '+', x + w - 90, y, 90, 56, (g, cx, cy) => texto(g, '▼', cx, cy, 24), { deshab: p >= n - 1 });
    };
    const deLaPagina = (l, p) => l.slice(p * POR_PAGINA, (p + 1) * POR_PAGINA);
    deLaPagina(grupos, this.pagGrupos).forEach((p, i) => renglon('grupo:' + p.uri, xi, y0 + i * paso, wi, p.nombre, '', p.uri === grupo.uri));
    paginas('pagGrupos', 'grupos', xi, wi);
    deLaPagina(canciones, this.pagCanciones).forEach((c, i) => renglon('cancion:' + c.uri, xd, y0 + i * paso, wd, c.titulo, c.artista, c.uri === sonando));
    paginas('pagCanciones', 'canciones', xd, wd);
    if (!canciones.length) {
      const lineas = e.conCanciones
        ? ['Esta lista suena completa, pero Spotify', 'no nos deja ver sus canciones.', 'Para elegir una, agrega el link de la canción', 'en la ventana de música de la página.']
        : ['Cargando canciones…'];
      lineas.forEach((t, i) => texto(g, t, xd + wd / 2, 300 + i * 38, 24, { color: '#b8c9da', peso: '400' }));
    }

    // lo que está sonando
    g.fillStyle = 'rgba(30,215,96,0.10)'; rr(g, 40, 690, W - 80, 90, 22); g.fill();
    const suelta = !e.cancion || e.cancion.titulo === e.nombre;
    texto(g, suelta ? e.nombre : e.cancion.titulo, 66, 720, 26, { alinear: 'left', peso: '700', max: 560 });
    texto(g, e.error || (e.reproduciendo ? 'Sonando' : 'En pausa') + (suelta ? '' : ' · ' + e.nombre), 66, 754, 20, { alinear: 'left', color: e.error ? '#ffb4a0' : '#b8c9da', max: 560 });
    this.boton('ant', 660, 700, 96, 70, icono.ant);
    this.boton('play', 766, 700, 96, 70, e.reproduciendo ? icono.pausa : icono.play);
    this.boton('sig', 872, 700, 96, 70, icono.sig);
  }

  // Abre la lista en la playlist y la página de lo que está sonando.
  verMusica(si) {
    this.vista = si ? 'musica' : 'inicio';
    if (si) {
      const m = this.app.musica, e = m.estado, sonando = e.cancion?.uri || e.uri;
      const pag = (l, uri) => Math.max(0, Math.floor(l.findIndex(x => x.uri === uri) / POR_PAGINA));
      this.grupoVisto = m.grupoActual;
      this.pagGrupos = pag(m.grupos, this.grupoVisto);
      this.pagCanciones = pag(m.canciones(), sonando);
    }
    this.dibujar();
  }
  verGrupo(uri) { this.grupoVisto = uri; this.pagCanciones = 0; this.dibujar(); }
  pagina(clave, paso) { this[clave] += paso; this.dibujar(); }

  mostrar() { this.abierto = true; this.asa.visible = true; for (const e of this.esquinas || []) e.visible = true; this.mesh.visible = true; this.orbe.visible = false; this.fpsMesh.visible = !!this._fpsTxt; this.dibujar(); }
  ocultar() { if (this.agarradoPor) return; this.abierto = false; this.asa.visible = false; for (const e of this.esquinas) e.visible = false; this.mesh.visible = false; this.orbe.visible = true; this.fpsMesh.visible = false; }
  alternar() { this.abierto ? this.ocultar() : this.mostrar(); }

  colocar(cam, giro = 0) {   // giro: hacia tu izquierda, para no tapar la mesa
    const pos = new THREE.Vector3(), dir = new THREE.Vector3();
    cam.getWorldPosition(pos); cam.getWorldDirection(dir);
    dir.y = 0;
    if (dir.lengthSq() < 1e-4) dir.set(0, 0, -1);
    dir.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), giro);
    const destino = pos.clone().addScaledVector(dir, 0.7);
    destino.y = pos.y - 0.28;
    if (this.grupo.parent) { this.grupo.parent.updateMatrixWorld(true); this.grupo.parent.worldToLocal(destino); }
    this.grupo.position.copy(destino);
    this.grupo.updateMatrixWorld(true);
    this.grupo.lookAt(pos);
  }

  // Lo engancha al control/mano conservando dónde está; al soltar se queda ahí, mirando hacia ti.
  agarrar(c) {
    if (this.agarradoPor) return;
    this.agarradoPor = c; this.padre = this.grupo.parent;
    c.attach(this.grupo); this.asa.material.opacity = 0.95; this.asa.material.color.set(0x8fd6ff);
  }
  soltar(cam) {
    const c = this.agarradoPor; if (!c) return;
    this.agarradoPor = null; this.recienSoltado = true;
    (this.padre || c.parent).attach(this.grupo);
    // se queda exactamente como lo dejaste (girado, inclinado o volteado)
    this.asa.material.opacity = 0.55; this.asa.material.color.set(0xdde8f5);
  }

  update(controladores, t) {
    this.orbe.scale.setScalar(1 + Math.sin(t * 3) * 0.08);
    const o = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Quaternion();
    let cambio = false;
    for (const c of controladores) {
      const rayo = c.getObjectByName('rayo'), punto = c.getObjectByName('punto');
      let id = null, dist = 2;
      if (c.visible && this.grupo.visible) {
        c.getWorldPosition(o); c.getWorldQuaternion(q);
        d.set(0, 0, -1).applyQuaternion(q);
        this.ray.set(o, d);
        const objs = this.abierto ? [this.mesh, this.asa, ...this.esquinas] : [this.orbe];
        const hit = this.agarradoPor === c ? null : this.ray.intersectObjects(objs, false)[0];
        if (hit) {
          dist = hit.distance;
          id = (hit.object === this.asa || this.esquinas.includes(hit.object)) ? 'asa' : this.abierto ? this._probar(hit.uv) : 'orbe';
        }
        punto.visible = !!hit;
        punto.position.set(0, 0, -dist);
      }
      rayo.scale.z = dist;
      if (this.hover.get(c) !== id) { this.hover.set(c, id); cambio = true; }
    }
    if (!this.agarradoPor) { const sobreAsa = [...this.hover.values()].includes('asa'); this.asa.material.opacity = sobreAsa ? 0.9 : 0.55; this.asa.scale.y = sobreAsa ? 1.4 : 1; for (const e of this.esquinas) { e.material.opacity = sobreAsa ? 0.95 : 0.5; e.scale.setScalar(sobreAsa ? 1.35 : 1); } }
    if (cambio && this.abierto) this.dibujar();
  }

  _probar(uv) {
    const x = uv.x * W, y = (1 - uv.y) * H;
    const b = this.botones.find(b => !b.deshab && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    return b ? b.id : '__panel';
  }

  click(c) {
    const id = this.hover.get(c);
    if (!id || id === '__panel' || id === 'asa') return;
    if (id === 'orbe') { this.mostrar(); return; }
    this.app.accion(id);
  }
}
