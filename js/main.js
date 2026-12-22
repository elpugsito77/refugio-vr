import * as THREE from 'three';
import { ESCENAS as PAISAJES, CIELO, G, particulas, relampagos } from './escenas.js';
import { HORAS, cargarClima, guardarClima, resolverClima } from './clima.js';
import { Ambiente } from './audio.js';
import { Musica, PLAYLISTS } from './spotify.js';
import { Panel } from './panel.js';
import { MUNDOS } from './mundos.js';
import { Interaccion, COLORES_MANOS } from './interaccion.js';

const ESCENAS = [...PAISAJES, ...MUNDOS];   // los paisajes de siempre y después los mundos en primera persona

const $ = s => document.querySelector(s);

// ---------- motor 3D ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(innerWidth, innerHeight);
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
renderer.toneMapping = THREE.ACESFilmicToneMapping;   // tono de cine: luces y sombras más realistas
document.body.prepend(renderer.domElement);

// Si los lentes se quedan sin memoria de video, el navegador "pierde" el 3D. En vez de quedarse
// en negro o cerrarse, avisamos y recargamos la página sola para que puedas volver a entrar.
renderer.domElement.addEventListener('webglcontextlost', ev => {
  ev.preventDefault();
  try { renderer.xr.getSession()?.end(); } catch { }
  document.body.insertAdjacentHTML('beforeend',
    '<div id="recuperando" style="position:fixed;inset:0;display:grid;place-items:center;background:#0b1220;color:#fff;font:600 22px system-ui;z-index:99">Recuperando Refugio…</div>');
  setTimeout(() => location.reload(), 1500);
});

// Guarda la app en los lentes para que abra aunque el internet falle o el servidor tarde.
if ('serviceWorker' in navigator && window.isSecureContext) {   // también hace que se pueda instalar como app
  navigator.serviceWorker.register('sw.js').catch(() => { });
}

const scene = new THREE.Scene();
// "dolly": lo que se mueve contigo (tú, tus controles, el panel y la barca)
const dolly = new THREE.Group();
scene.add(dolly);
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 1200);
camera.position.set(0, 1.6, 0);
dolly.add(camera);
let balanceo = localStorage.getItem('refugio_balanceo') || 'suave';
const MODOS_BALANCEO = { suave: 'Suave', real: 'Real', quieto: 'Quieto' };
const CALIDADES = {
  alta: { nombre: 'Alta', escala: 1.0, fov: 0.5, detalle: 1 },
  equilibrada: { nombre: 'Equilibrada', escala: 0.85, fov: 0.8, detalle: 1 },
  rendimiento: { nombre: 'Máximo FPS', escala: 0.7, fov: 1.0, detalle: 0 },
};
let calidad = localStorage.getItem('refugio_calidad') || 'equilibrada';
if (!CALIDADES[calidad]) calidad = 'equilibrada';
let fpsObjetivo = 0, tasasDisponibles = [], fpsActual = 0, cuadros = 0, tMedicion = 0, malos = 0, buenos = 0;

const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1.5);
const sol = new THREE.DirectionalLight(0xffffff, 2);
scene.add(hemi, sol, sol.target);

const cielo = CIELO;
scene.add(cielo.mesh);

// lluvia y rayos del clima: los mismos para todos los escenarios
const LLUVIA_N = 4200;
const lluvia = particulas({ n: LLUVIA_N, caja: [24, 14, 24], vel: [2.2, -10.5, 0.7], color: 0xaab4c8, opacidad: 0.32, lineas: true, largo: 0.45, seed: 8 });
lluvia.visible = false;
scene.add(lluvia);
const rayos = relampagos(8, 24);
let clima = null, climaFinal = null;

const audio = new Ambiente();
const musica = new Musica();

const construidas = {};
let actual = null, modoAR = false, hemiBase = 1, nieblaActual = null;

const app = {
  escenas: ESCENAS,
  get escenaId() { return actual?.def.id; },
  get volAmb() { return audio.volumen; },
  get balanceo() { return MODOS_BALANCEO[balanceo]; },
  get calidad() { return CALIDADES[calidad].nombre; },
  get fps() { return fpsActual; },
  get fpsObjetivo() { return fpsObjetivo; },
  musica,
  accion,
  get clima() { return actual?.def.sinClima ? null : clima; },
  get opciones() { return opcionesMundo(); },
  get modoAR() { return modoAR; },
  get cortina() { return cortina; },
  get pintando() { return modoPintar; },
  get precipitacion() { return actual?.def.precipitacion || 'Lluvia'; },
  HORAS,
};
let cortina = parseFloat(localStorage.getItem('refugio_cortina') ?? '0.35');
if (!(cortina >= 0 && cortina <= 1)) cortina = 0.35;
function ponerCortina(v) {
  cortina = Math.max(0, Math.min(1, v));
  if (cielo) cielo.uniforms.uCortina.value = cortina;
  clearTimeout(ponerCortina.t); ponerCortina.t = setTimeout(() => localStorage.setItem('refugio_cortina', cortina.toFixed(2)), 400);
  panel.dibujar();
}
// ventanas "portal": en realidad mixta pintas con el control (o pellizcando) dónde quieres ver tu cuarto
let modoPintar = false, nVentana = 0, ultimaVentana = 0;
const _dirV = new THREE.Vector3(), _qV = new THREE.Quaternion();
function pintarVentana(c, ahoraMs) {
  if (ahoraMs - ultimaVentana < 60) return;
  c.getWorldQuaternion(_qV); _dirV.set(0, 0, -1).applyQuaternion(_qV).normalize();
  const arr = cielo.uniforms.uVentanas.value;
  for (const v of arr) if (v.w > 0 && v.x * _dirV.x + v.y * _dirV.y + v.z * _dirV.z > 0.997) return;   // ya está pintado ahí
  arr[nVentana % arr.length].set(_dirV.x, _dirV.y, _dirV.z, Math.cos(0.17)); nVentana++; ultimaVentana = ahoraMs;
}
function borrarVentanas() { for (const v of cielo.uniforms.uVentanas.value) v.set(0, 0, 0, 0); nVentana = 0; }
const panel = new Panel(app);
panel.grupo.visible = false;
dolly.add(panel.grupo);

// ---------- escenarios ----------
function ponerEscena(id) {
  const def = ESCENAS.find(e => e.id === id) || ESCENAS[0];
  if (actual && actual.def.id !== def.id) {
    // Se borra el escenario anterior de la memoria de los lentes (antes se quedaban todos guardados
    // y, al cambiar varias veces, el navegador de los Quest se quedaba sin memoria y cerraba la página).
    const o = actual.obj;
    interaccion.soltarTodo(); o.cerrar?.();
    scene.remove(o.mundo, o.efectos);
    if (o.barca) dolly.remove(o.barca);
    for (const parte of [o.mundo, o.efectos, o.barca]) if (parte) liberar(parte);
    delete construidas[actual.def.id];
  }
  if (!construidas[def.id]) {
    const obj = def.construir({ audio, alSentar });
    scene.add(obj.mundo, obj.efectos);
    construidas[def.id] = { def, obj };
  }
  actual = construidas[def.id];
  dolly.position.set(0, 0, 0); dolly.quaternion.identity();
  if (actual.obj.barca) dolly.add(actual.obj.barca);
  camera.position.y = actual.obj.barca ? 1.25 : 1.6;   // en la barca, vista sentado
  interaccion.ponerMundo(actual.obj);
  if (actual.obj.primeraPersona) { yaw = 0; pitch = actual.obj.asiento.mira || 0; }
  if (renderer.xr.isPresenting) panel.pendienteColocar = true;
  $('#clima').hidden = !!def.sinClima;
  $('#filaBalanceo').hidden = !actual.obj.barca;
  clima = cargarClima(def);
  aplicarClima();
  audio.escena(def.id);
  pintarOpciones();
  localStorage.setItem('refugio_escena', def.id);
  pintarEscenasMenu();
  panel.dibujar();
}

// Aplica el clima elegido al escenario actual (cielo, luces, niebla, lluvia, olas) y repinta el cielo.
function aplicarClima() {
  const def = actual.def, obj = actual.obj, r = resolverClima(def, clima);
  climaFinal = r;
  renderer.toneMappingExposure = r.exposicion;
  const k = r.cielo, u = cielo.uniforms;
  u.uTop.value.copy(k.arriba); u.uHorizon.value.copy(k.horizonte); u.uBottom.value.copy(k.abajo);
  u.uSunDir.value.set(...k.sol).normalize(); u.uSunColor.value.copy(k.colorSol); u.uSunInt.value = k.intSol;
  u.uClouds.value = k.nubes; u.uCloudColor.value.copy(k.colorNubes); u.uStars.value = k.estrellas; u.uAurora.value = k.aurora;
  u.uCloudSpeed.value = k.velNubes; u.uCloudLow.value = k.nubesBajas;
  u.uFlash.value = 0;
  u.uFogCol.value.copy(r.niebla[0]);
  cielo.hornear(renderer);   // pinta el cielo de alta calidad (solo al cambiar escenario o clima)
  sol.position.copy(u.uSunDir.value).multiplyScalar(100);
  hemi.color.set(r.luz.cielo); hemi.groundColor.set(r.luz.suelo);
  hemiBase = r.luz.hemi; hemi.intensity = hemiBase;
  sol.color.set(r.luz.sol); sol.intensity = r.luz.solInt;
  if (def.interior) {   // bajo techo: la luz es la del lugar, no la del sol
    const f = def.sinClima ? 1 : { dia: 1.3, amanecer: 1.1, noche: 0.72 }[clima.hora] || 1;
    hemi.color.set(def.luz.cielo); hemi.groundColor.set(def.luz.suelo); hemiBase = hemi.intensity = def.luz.hemi * f;
    sol.color.set(def.luz.sol); sol.intensity = def.luz.solInt * f; sol.position.set(...def.dirSol).multiplyScalar(100);
    renderer.toneMappingExposure = def.exposicion;
  }
  nieblaActual = new THREE.Fog(r.niebla[0], r.niebla[1], r.niebla[2]);
  if (obj.agua) {
    const au = obj.agua.uniforms;
    au.uFogColor.value.copy(r.niebla[0]);
    au.uFogNear.value = Math.max(15, r.niebla[1] * 2); au.uFogFar.value = r.niebla[2] * 1.2;
    if (obj.olasClima) { au.uAmp.value = 0.72 * (0.3 + 0.7 * r.k); au.uFoam.value = 0.55 + 0.4 * r.k; }
  }
  // lluvia (o nevada en el escenario de nieve)
  const cant = Math.max(0, Math.min(1, clima.lluvia));
  if (def.interior) {   // la lluvia cae afuera y se oye más suave
    lluvia.visible = false;
    audio.setLluvia(def.sinLluvia ? 0 : cant * 0.4);
  } else if (obj.precip) {
    obj.precip.visible = cant > 0.02;
    obj.precip.geometry.setDrawRange(0, Math.ceil(obj.precip.geometry.attributes.position.count * cant));
    lluvia.visible = false;
    audio.setLluvia(0);
  } else {
    lluvia.visible = cant > 0.02;
    lluvia.geometry.setDrawRange(0, Math.ceil(LLUVIA_N * cant) * 2);
    audio.setLluvia(cant);
  }
  if (!r.truenos) { u.uFlash.value = 0; hemi.intensity = hemiBase; }
  obj.alClima?.(r, clima);
  aplicarModo();
  pintarClimaMenu();
  panel.dibujar();
}

function cambiarClima(cambios) {
  Object.assign(clima, cambios);
  guardarClima(actual.def, clima);
  aplicarClima();
}

function liberar(raiz) {
  raiz.traverse(o => {
    o.geometry?.dispose();
    const m = o.material;
    if (m) for (const x of Array.isArray(m) ? m : [m]) { x.map?.dispose(); x.dispose(); }
    o.dispose?.();
  });
}

function aplicarModo() {
  if (!actual) return;
  actual.obj.mundo.visible = !modoAR;       // en realidad mixta se ve tu cuarto + el cielo arriba
  actual.obj.efectos.visible = !(modoAR && actual.def.interior);
  if (actual.obj.barca) actual.obj.barca.visible = !modoAR;
  cielo.uniforms.uAR.value = modoAR ? 1 : 0;
  cielo.uniforms.uCortina.value = cortina;
  cielo.uniforms.uFogMix.value = modoAR ? 0 : 1;
  scene.fog = modoAR ? null : nieblaActual;
  renderer.setClearColor(0x000000, modoAR ? 0 : 1);
}

// ---------- acciones (panel VR y menú) ----------
function accion(id) {
  if (id.startsWith('escena:')) return ponerEscena(id.slice(7));
  if (id.startsWith('op-:') || id.startsWith('op+:')) return cambiarOpcion(id.slice(4), id[2] === '-' ? -1 : 1);
  if (id.startsWith('grupo:')) {
    const uri = id.slice(6);
    panel.verGrupo(uri);
    if (!musica.canciones(uri).length) { const p = musica.todas.find(p => p.uri === uri); if (p) musica.elegir(p.uri, p.nombre); }
    return;
  }
  if (id.startsWith('cancion:')) { musica.elegirCancion(panel.grupoVisto, id.slice(8)); return; }
  switch (id) {
    case 'amb-': audio.setVolumen(audio.volumen - 0.1); break;
    case 'amb+': audio.setVolumen(audio.volumen + 0.1); break;
    case 'play': musica.alternar(); break;
    case 'hora': { const o = Object.keys(HORAS); cambiarClima({ hora: o[(o.indexOf(clima.hora) + 1) % o.length] }); break; }
    case 'nubes': cambiarClima({ nubes: siguientePaso(clima.nubes) }); break;
    case 'lluvia': cambiarClima({ lluvia: siguientePaso(clima.lluvia) }); break;
    case 'truenos': cambiarClima({ truenos: !clima.truenos }); break;
    case 'estrellas': cambiarClima({ estrellas: !clima.estrellas }); break;
    case 'sig': musica.saltar(1); break;
    case 'ant': musica.saltar(-1); break;
    case 'verMusica': panel.verMusica(true); break;
    case 'verOpciones': panel.vista = 'opciones'; break;
    case 'volver': panel.verMusica(false); break;
    case 'grupos-': panel.pagina('pagGrupos', -1); break;
    case 'grupos+': panel.pagina('pagGrupos', 1); break;
    case 'canciones-': panel.pagina('pagCanciones', -1); break;
    case 'canciones+': panel.pagina('pagCanciones', 1); break;
    case 'balanceo': {
      const orden = Object.keys(MODOS_BALANCEO);
      ponerBalanceo(orden[(orden.indexOf(balanceo) + 1) % orden.length]);
      break;
    }
    case 'calidad': {
      const orden = Object.keys(CALIDADES);
      ponerCalidad(orden[(orden.indexOf(calidad) + 1) % orden.length]);
      break;
    }
    case 'ocultar': panel.ocultar(); break;
    case 'pintar': modoPintar = !modoPintar; panel.dibujar(); break;
    case 'borrarVentanas': borrarVentanas(); break;
    case 'cortina-': ponerCortina(cortina - 0.1); break;
    case 'cortina+': ponerCortina(cortina + 0.1); break;
    case 'recentrar': panel.pendienteColocar = true; if (actual.obj.primeraPersona && !actual.obj.permitido) interaccion.sentarPendiente = true; break;
    case 'salir': renderer.xr.getSession()?.end(); break;
  }
  $('#volAmb').value = audio.volumen; rellenar($('#volAmb'));
  panel.dibujar();
}

const siguientePaso = v => { const pasos = [0, 0.25, 0.5, 0.75, 1]; const i = pasos.findIndex(p => p > v + 0.01); return i < 0 ? 0 : pasos[i]; };

function ponerBalanceo(m) {
  balanceo = m;
  localStorage.setItem('refugio_balanceo', m);
  marcarSegmento('#segBalanceo', m);
  panel.dibujar();
}

// ---------- controles VR (mandos o manos) ----------
const controladores = [0, 1].map(i => {
  const c = renderer.xr.getController(i);
  const linea = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]),
    new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, fog: false }));
  linea.name = 'rayo'; linea.scale.z = 2;
  const punto = new THREE.Mesh(new THREE.SphereGeometry(0.008, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }));
  punto.name = 'punto'; punto.visible = false;
  c.add(linea, punto);
  c.addEventListener('selectstart', () => { const h = panel.hover.get(c); if (h === 'asa') panel.agarrar(c); else if (!h && !interaccion.apretar(i, 'gatillo')) c.userData.pinta = true; });
  c.addEventListener('selectend', () => { interaccion.soltar(i, 'gatillo'); c.userData.pinta = false; if (panel.agarradoPor === c) panel.soltar(renderer.xr.getCamera()); });
  c.addEventListener('select', () => { if (!panel.recienSoltado) panel.click(c); panel.recienSoltado = false; });
  c.addEventListener('squeezestart', () => { const h = panel.hover.get(c); if (h && panel.abierto) panel.agarrar(c); else if (!interaccion.apretar(i, 'lateral')) c.userData.alternar = true; });
  c.addEventListener('squeezeend', () => { if (interaccion.soltar(i, 'lateral')) return; if (panel.agarradoPor === c) { panel.soltar(renderer.xr.getCamera()); panel.recienSoltado = false; } else if (c.userData.alternar) panel.alternar(); c.userData.alternar = false; });
  c.addEventListener('connected', ev => { c.userData.fuente = ev.data; });
  c.addEventListener('disconnected', () => { c.userData.fuente = null; });
  dolly.add(c);
  return c;
});

const interaccion = new Interaccion({ renderer, dolly, camera, audio, controladores, panel });
function alSentar(levantarse) { interaccion.sentarPendiente = true; if (!levantarse && !renderer.xr.isPresenting) yaw = pitch = 0; }

// ---------- opciones de cada mundo (acompañante, bebida, luces...) ----------
function opcionesMundo() {
  const o = actual?.obj; if (!o?.primeraPersona) return null;
  return [...o.opciones.filter(x => !x.si || x.si()), { id: 'manos', nombre: 'Tus manos en VR', valor: () => COLORES_MANOS[interaccion.colorManos][0], cambiar: p => interaccion.cambiarManos(p) }];
}
function cambiarOpcion(id, paso) {
  opcionesMundo()?.find(o => o.id === id)?.cambiar(paso);
  pintarOpciones(); panel.dibujar();
}
function pintarOpciones() {
  const l = opcionesMundo(); $('#opciones').hidden = !l; if (!l) return;
  $('#opcionesAyuda').textContent = actual.obj.ayuda;
  $('#opcionesLista').innerHTML = l.map(o => `<div class="opcion"><span>${esc(o.nombre)}</span><div><button data-op="${o.id}" data-paso="-1" aria-label="Anterior: ${esc(o.nombre)}">‹</button><b>${esc(o.valor())}</b><button data-op="${o.id}" data-paso="1" aria-label="Siguiente: ${esc(o.nombre)}">›</button></div></div>`).join('');
}
$('#opcionesLista').addEventListener('click', ev => {
  const b = ev.target.closest('[data-op]'); if (!b) return;
  const { op, paso } = b.dataset; cambiarOpcion(op, +paso);
  $(`#opcionesLista [data-op="${op}"][data-paso="${paso}"]`)?.focus();
});

// ---------- FPS y calidad ----------
function ponerCalidad(c) {
  calidad = c;
  localStorage.setItem('refugio_calidad', c);
  G.uCal.value = CALIDADES[c].detalle;
  marcarSegmento('#segCalidad', c);
  try { renderer.xr.setFoveation(CALIDADES[c].fov); } catch { }
  aplicarResolucion();
  panel.dibujar();
}

// ---------- resolución en la compu/celular (resolución dinámica) ----------
// En pantalla completa de una compu se dibujaban hasta ~4,6 millones de píxeles por cuadro, por eso
// se trababa aunque en la ventanita de prueba fuera fluido. Ahora hay un tope de píxeles y, si los
// FPS caen, la resolución baja sola (y sube despacito cuando sobra potencia).
let escalaDin = 1;
const MAX_PIXELES = 1.4e6;   // ~1600×900: se ve nítido y casi cualquier tarjeta lo mueve a 60
function aplicarResolucion() {
  if (renderer.xr.isPresenting) return;
  const px = innerWidth * innerHeight;
  const base = Math.min(devicePixelRatio, 1.25, Math.sqrt(MAX_PIXELES / px));
  renderer.setPixelRatio(Math.max(0.3, base * CALIDADES[calidad].escala * escalaDin));
  renderer.setSize(innerWidth, innerHeight);
}
let lentoPC = 0, rapidoPC = 0;
// medidor en el menú: qué tarjeta de video usa el navegador, FPS y resolución real
const TARJETA = (() => {
  try {
    const gl = renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info');
    const t = e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    return t.replace(/^ANGLE \(/, '').replace(/\s*\(0x[0-9a-f]+\)/i, '').replace(/ Direct3D.*$/, '').replace(/,\s*$/, '').replace(/^[^,]+,\s*/, '');
  } catch { return 'desconocida'; }
})();
const INTEGRADA = /intel|uhd|iris|radeon\(tm\) graphics|vega|swiftshader|basic render|llvmpipe/i.test(TARJETA);
function pintarMedidor() {
  const m = $('#medidor'); if (!m || $('#menu').classList.contains('oculto')) return;
  const c = renderer.domElement;
  m.innerHTML = `<b>${fpsActual} FPS</b> · ${c.width}×${c.height} px<br>Tarjeta: <span class="${INTEGRADA ? 'mal' : ''}">${TARJETA}</span>` +
    (INTEGRADA ? '<br><span class="mal">El navegador está usando la tarjeta integrada (la lenta). En Windows: Configuración → Pantalla → Gráficos → tu navegador → Alto rendimiento.</span>' : '');
}
function ajustarPantalla(fps) {
  if (document.hidden) return;
  if (fps < 48) {
    rapidoPC = 0;
    if (++lentoPC >= 2) {
      lentoPC = 0;
      if (escalaDin > 0.4) { escalaDin = Math.max(0.4, escalaDin * 0.82); aplicarResolucion(); }
    }
  } else if (fps >= 58) {
    lentoPC = 0;
    if (++rapidoPC >= 8 && escalaDin < 1) { rapidoPC = 0; escalaDin = Math.min(1, escalaDin * 1.1); aplicarResolucion(); }
  } else { lentoPC = 0; rapidoPC = 0; }
}

// Pide a los lentes 72 Hz, su tasa nativa. A 90 Hz a veces no alcanzaba a dibujar a tiempo y los
// lentes repetían el cuadro anterior: eso se veía como la imagen "doble" o un tirón.
async function ajustarFPS(sesion) {
  tasasDisponibles = [...(sesion.supportedFrameRates || [])].sort((a, b) => b - a);
  if (!tasasDisponibles.length || !sesion.updateTargetFrameRate) return;
  await cambiarTasa(tasasDisponibles.find(r => r <= 72) ?? tasasDisponibles[tasasDisponibles.length - 1]);
}
async function cambiarTasa(r) {
  const s = renderer.xr.getSession();
  if (!s?.updateTargetFrameRate) return;
  try { await s.updateTargetFrameRate(r); fpsObjetivo = r; malos = buenos = 0; panel.ponerFPS(fpsActual, fpsObjetivo); } catch { }
}
// Si los lentes no alcanzan la tasa pedida, primero baja la calidad gráfica y, si aun así no
// alcanza, baja la tasa un escalón. Nunca vuelve a subir sola (subir y bajar es lo que da tirones).
function medirFPS(ahora) {
  cuadros++;
  if (!tMedicion) tMedicion = ahora;
  const pasado = ahora - tMedicion;
  if (pasado < 1000) return;
  fpsActual = Math.round(cuadros * 1000 / pasado);
  cuadros = 0; tMedicion = ahora;
  if (renderer.xr.isPresenting && fpsObjetivo) {
    if (fpsActual < fpsObjetivo * 0.88) {
      if (++malos >= 4) {
        malos = 0;
        const orden = Object.keys(CALIDADES), i = orden.indexOf(calidad);
        if (i < orden.length - 1) ponerCalidad(orden[i + 1]);
        else { const menor = tasasDisponibles.find(r => r < fpsObjetivo); if (menor) cambiarTasa(menor); }
      }
    } else malos = 0;
  } else if (!renderer.xr.isPresenting) { ajustarPantalla(fpsActual); pintarMedidor(); }
  panel.ponerFPS(renderer.xr.isPresenting ? fpsActual : 0, fpsObjetivo);
}

async function entrar(modo) {
  try {
    const pSesion = navigator.xr.requestSession(modo, { optionalFeatures: ['local-floor', 'hand-tracking'] });
    audio.iniciar();
    const sesion = await pSesion;
    modoAR = modo === 'immersive-ar';
    aplicarModo();
    const cal = CALIDADES[calidad];
    renderer.xr.setFramebufferScaleFactor(cal.escala);   // resolución interna (menos = más FPS)
    await renderer.xr.setSession(sesion);
    try { renderer.xr.setFoveation(cal.fov); } catch { }   // menos detalle en las orillas de la vista
    ajustarFPS(sesion);
    panel.grupo.visible = true;
    panel.mostrar();
    panel.pendienteColocar = true;
    interaccion.sentarPendiente = true;
    $('#menu').classList.add('oculto');
    sesion.addEventListener('end', () => {
      modoAR = false; aplicarModo(); aplicarResolucion();
      fpsObjetivo = 0; tasasDisponibles = [];
      panel.grupo.visible = false;
      interaccion.soltarTodo(); interaccion.sentarPendiente = true;
      $('#menu').classList.remove('oculto');
    });
  } catch (e) {
    aviso('No se pudo entrar: ' + e.message);
  }
}

// ---------- vista previa en pantalla (arrastrar para mirar) ----------
let yaw = 0, pitch = 0, arrastrando = false, px = 0, py = 0;
renderer.domElement.addEventListener('pointerdown', e => { arrastrando = true; px = x0 = e.clientX; py = y0 = e.clientY; });
let x0 = 0, y0 = 0;
addEventListener('pointerup', e => {
  if (arrastrando && Math.hypot(e.clientX - x0, e.clientY - y0) < 7) interaccion.clic(e.clientX, e.clientY);   // clic sin arrastrar: tocar cosas
  arrastrando = false;
});
addEventListener('pointermove', e => {
  if (!arrastrando && e.pointerType === 'mouse') renderer.domElement.style.cursor = e.target === renderer.domElement && interaccion.encima(e.clientX, e.clientY) ? 'pointer' : '';
  if (!arrastrando) return;
  yaw += (e.clientX - px) * 0.004; pitch += (e.clientY - py) * 0.004;
  pitch = Math.max(-1.3, Math.min(1.3, pitch));
  px = e.clientX; py = e.clientY;
});
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  aplicarResolucion();
});

// ---------- bucle principal ----------
const reloj = new THREE.Clock();
const camPos = new THREE.Vector3();
renderer.setAnimationLoop(ahora => {
  medirFPS(ahora);
  const dt = Math.min(reloj.getDelta(), 0.1), t = reloj.elapsedTime;
  const vr = renderer.xr.isPresenting;
  if (!vr) camera.rotation.set(-pitch, -yaw, 0, 'YXZ');
  const cam = vr ? renderer.xr.getCamera() : camera;
  if (!vr) camera.updateMatrixWorld();
  // en estos mundos te sentamos o caminas: hace falta tu posición dentro del mundo, no la de tu cuarto
  const cabeza = vr && actual?.obj.primeraPersona ? camera : cam;
  cabeza.getWorldPosition(camPos);

  G.uTime.value = t;
  G.uCam.value.copy(camPos);
  G.uScaleH.value = vr ? (renderer.xr.getCamera().cameras[0]?.viewport?.w || 1600) : renderer.domElement.height;
  cielo.mesh.position.copy(camPos);
  cielo.uniforms.uRot.value = t * cielo.uniforms.uCloudSpeed.value * 0.4;   // las nubes avanzan despacio

  if (actual) {
    const ctx = { camPos, cielo, hemi, hemiBase, audio, dolly, balanceo };
    actual.obj.update(t, dt, ctx);
    if (clima?.truenos && !actual.def.sinClima) rayos(t, dt, actual.def.interior ? { ...ctx, hemi: {} } : ctx);
  }
  audio.actualizarOyente(cam.matrixWorld);

  if (vr) {
    if (panel.pendienteColocar && camPos.y > 0.2 && !(actual.obj.primeraPersona && interaccion.sentarPendiente)) { panel.colocar(cabeza, actual.obj.primeraPersona && !modoAR ? 0.95 : 0); panel.mostrar(); panel.pendienteColocar = false; }
    panel.update(controladores, t);
    if (modoAR && modoPintar) for (const c of controladores) if (c.userData.pinta && !panel.hover.get(c)) pintarVentana(c, ahora);
    // mientras sostienes el panel: stick arriba/abajo lo aleja o acerca, izquierda/derecha lo gira
    if (panel.agarradoPor) { const gp = panel.agarradoPor.userData.fuente?.gamepad; const ax = gp?.axes?.[2] ?? 0, ay = gp?.axes?.[3] ?? 0;
      if (Math.abs(ay) > 0.2) panel.grupo.position.z = Math.max(-2.5, Math.min(0.1, panel.grupo.position.z + ay * dt * 0.9));
      if (Math.abs(ax) > 0.2) panel.grupo.rotateY(-ax * dt * 1.8); }
    if (modoAR) for (const c of controladores) {
      const gp = c.userData.fuente?.gamepad; if (!gp || panel.agarradoPor) continue;
      const y = gp.axes?.[3] ?? 0;
      if (Math.abs(y) > 0.25) ponerCortina(cortina - y * dt * 0.6);
    }
  }
  interaccion.update(dt, t, vr, modoAR, cabeza);
  renderer.render(scene, camera);
});

// ---------- menú de la página ----------
function aviso(msg) { $('#xrAviso').textContent = msg; }
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- clima en el menú ----------
const COLORES_HORA = { amanecer: ['#3a5f9e', '#f2b38a'], dia: ['#2f6fc4', '#c3dbef'], atardecer: ['#24518f', '#e9b88c'], noche: ['#040815', '#22345a'] };
const pct = v => Math.round(v * 100) + '%';
function pintarClimaMenu() {
  if (!clima) return;
  const cont = $('#climaHoras');
  if (!cont.children.length) {
    for (const [id, nombre] of Object.entries(HORAS)) {
      const b = document.createElement('button');
      b.dataset.hora = id;
      b.innerHTML = `<span class="gota"></span>${nombre}`;
      b.onclick = () => cambiarClima({ hora: id });
      cont.appendChild(b);
    }
  }
  const hx = n => '#' + n.toString(16).padStart(6, '0');
  for (const b of cont.children) {
    b.classList.toggle('activo', b.dataset.hora === clima.hora);
    const c = COLORES_HORA[b.dataset.hora] || [hx(actual.def.cielo.arriba), hx(actual.def.cielo.horizonte)];
    b.style.setProperty('--a', c[0]); b.style.setProperty('--b', c[1]);
  }
  $('#climaNubes').value = clima.nubes; $('#valNubes').textContent = pct(clima.nubes);
  $('#climaLluvia').value = clima.lluvia; $('#valLluvia').textContent = pct(clima.lluvia);
  $('#nomLluvia').textContent = actual.def.precipitacion || 'Lluvia';
  $('#climaTruenos').checked = clima.truenos;
  $('#climaEstrellas').checked = clima.estrellas;
  $('#climaAurora').checked = clima.aurora;
  $('#filaAurora').hidden = !(clima.hora === 'noche' || (clima.hora === 'original' && actual.def.cielo.estrellas > 0));
  rellenarTodos();
}
// mientras arrastras solo cambia el número; al soltar se aplica (repintar el cielo cuesta un instante)
$('#climaNubes').addEventListener('input', ev => { $('#valNubes').textContent = pct(+ev.target.value); });
$('#climaLluvia').addEventListener('input', ev => { $('#valLluvia').textContent = pct(+ev.target.value); });
$('#climaNubes').addEventListener('change', ev => cambiarClima({ nubes: +ev.target.value }));
$('#climaLluvia').addEventListener('change', ev => cambiarClima({ lluvia: +ev.target.value }));
$('#climaTruenos').addEventListener('change', ev => cambiarClima({ truenos: ev.target.checked }));
$('#climaEstrellas').addEventListener('change', ev => cambiarClima({ estrellas: ev.target.checked }));
$('#climaAurora').addEventListener('change', ev => cambiarClima({ aurora: ev.target.checked }));
$('#climaReset').onclick = () => { localStorage.setItem('refugio_clima', JSON.stringify({ ...JSON.parse(localStorage.getItem('refugio_clima') || '{}'), [actual.def.id]: undefined })); clima = cargarClima(actual.def); aplicarClima(); };

// la parte llena de cada deslizador
function rellenar(r) { r.style.setProperty('--p', ((r.value - r.min) / (r.max - r.min) * 100) + '%'); }
document.addEventListener('input', ev => { if (ev.target.type === 'range') rellenar(ev.target); });
const rellenarTodos = () => document.querySelectorAll('input[type=range]').forEach(rellenar);
function marcarSegmento(sel, valor) { for (const b of $(sel).children) b.classList.toggle('activo', b.dataset.valor === valor); }

function pintarEscenasMenu() {
  const cont = $('#escenas');
  if (!cont.children.length) {
    for (const e of ESCENAS) {
      const b = document.createElement('button');
      b.dataset.id = e.id;
      const k = e.cielo, hx = n => '#' + n.toString(16).padStart(6, '0');
      b.style.cssText = `--a:${hx(k.arriba)};--b:${hx(k.horizonte)};--c:${hx(e.luz.suelo)};--s:${hx(k.colorSol)};--sx:${50 + k.sol[0] * 40}%;--sy:${62 - k.sol[1] * 70}%;--so:${Math.min(1, k.intSol)}`;
      b.innerHTML = `<span class="cielito"></span><span class="nombre">${e.nombre}</span>`;
      if (e.fondo) { b.firstChild.classList.add('dibujo'); b.firstChild.style.background = e.fondo; }
      b.onclick = () => { audio.iniciar(); ponerEscena(e.id); };
      cont.appendChild(b);
    }
  }
  for (const b of cont.children) b.classList.toggle('activo', b.dataset.id === app.escenaId);
}

// ---------- ventana de música (Spotify) ----------
function botonPlaylist(p, borrable) {
  const activo = p.uri === musica.estado.uri ? ' activo' : '';
  return `<button class="${activo}" data-uri="${esc(p.uri)}" data-nombre="${esc(p.nombre)}"><span class="portada" style="${p.color ? `background:${p.color}` : ''}"></span>
    <span class="texto"><span>${esc(p.nombre)}</span><small>${esc(p.desc)}</small></span>${borrable ? `<span class="quitar" data-quitar="${esc(p.uri)}" title="Quitar">✕</span>` : ''}</button>`;
}
function pintarMusica() {
  const e = musica.estado;
  $('#musLista').innerHTML = PLAYLISTS.map(p => botonPlaylist(p, false)).join('');
  $('#musMias').innerHTML = musica.mias.map(p => botonPlaylist(p, true)).join('');
  $('#musError').textContent = e.error;
  $('#musAhora').textContent = (e.reproduciendo ? '▶ Sonando: ' : 'Elegida: ') + (e.cancion && e.cancion.titulo !== e.nombre ? e.cancion.titulo + ' · ' : '') + e.nombre;
}
function abrirMusica() {
  musica.montar($('#musReproductor'));
  $('#musica').classList.remove('cerrada');
}
$('#btnMusica').onclick = abrirMusica;
$('#musCerrar').onclick = () => $('#musica').classList.add('cerrada');
$('#musica').addEventListener('click', ev => {
  if (ev.target.id === 'musica') { $('#musica').classList.add('cerrada'); return; }
  const q = ev.target.closest('[data-quitar]');
  if (q) { ev.stopPropagation(); musica.quitar(q.dataset.quitar); return; }
  const b = ev.target.closest('[data-uri]');
  if (b) musica.elegir(b.dataset.uri, b.dataset.nombre);
});
const ponerLink = async () => { if (await musica.agregar($('#musLink').value)) $('#musLink').value = ''; };
$('#musPoner').onclick = ponerLink;
$('#musSesion').onclick = () => musica.iniciarSesion();
$('#musAbrirSpotify').onclick = () => window.open('https://open.spotify.com/collection/playlists', '_blank');
$('#musLink').addEventListener('keydown', ev => { if (ev.key === 'Enter') ponerLink(); });

musica.alCambiar(() => { pintarMusica(); panel.dibujar(); });

$('#volAmb').value = audio.volumen; rellenar($('#volAmb'));
$('#volAmb').addEventListener('input', ev => { audio.iniciar(); audio.setVolumen(parseFloat(ev.target.value)); });
// ---------- pantalla de inicio: un toque y entra en pantalla completa / VR ----------
let xrVR = false;
async function pantallaCompleta() {
  const el = document.documentElement;
  if (document.fullscreenElement) return;
  try { await (el.requestFullscreen?.({ navigationUI: 'hide' }) ?? el.webkitRequestFullscreen?.()); } catch { }
}
$('#inicio').addEventListener('click', () => {
  $('#inicio').style.opacity = '0'; setTimeout(() => $('#inicio')?.remove(), 600);
  audio.iniciar().then(() => $('#sonidoAviso')?.remove()).catch(() => { });
  if (xrVR) entrar('immersive-vr');   // en los Quest: directo a la realidad virtual
  else pantallaCompleta();            // en compu/celular: pantalla completa
});
$('#btnCompleta').onclick = () => pantallaCompleta();

// ---------- descargar / instalar como app (Quest, Android, iPhone, PC) ----------
let pedirInstalar = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); pedirInstalar = e; });
const yaInstalada = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone;
if (yaInstalada) $('#btnInstalar').hidden = true;
addEventListener('appinstalled', () => { $('#btnInstalar').hidden = true; $('#instalarAyuda').hidden = false; $('#instalarAyuda').textContent = 'Listo: Refugio ya está instalado. Búscalo en tus apps (en los Quest, en tu Biblioteca).'; });
$('#btnInstalar').onclick = async () => {
  if (pedirInstalar) { pedirInstalar.prompt(); try { await pedirInstalar.userChoice; } catch (e) { } pedirInstalar = null; return; }
  const ua = navigator.userAgent, ayuda = $('#instalarAyuda');
  const pasos = /OculusBrowser|Quest|Pacific/i.test(ua)
    ? ['Estás en el navegador de los Quest: toca el ícono de <b>instalar</b> en la barra de dirección, o el menú <b>⋯</b> → <b>Instalar app</b>.', 'Refugio aparece en tu <b>Biblioteca</b> (filtra por "Apps desconocidas" o "Todas").', 'Ábrelo desde ahí y toca <b>Entrar en VR</b>.']
    : /iPhone|iPad|iPod/.test(ua) ? ['Abre esta página en <b>Safari</b>.', 'Toca <b>Compartir</b> ⬆.', 'Elige <b>Agregar a pantalla de inicio</b>.']
    : /Android/.test(ua) ? ['Toca el menú <b>⋮</b> de Chrome.', 'Elige <b>Instalar app</b> (o "Agregar a pantalla principal").']
    : ['En Chrome o Edge, toca el ícono de <b>instalar</b> ⊕ al final de la barra de dirección.', 'O en el menú <b>⋮</b> → <b>Instalar Refugio</b>.', 'Para los Quest, abre esta misma página en el navegador de los lentes y repite ahí.'];
  ayuda.innerHTML = 'Para descargarla:<ol>' + pasos.map(p => '<li>' + p + '</li>').join('') + '</ol>';
  ayuda.hidden = !ayuda.hidden;
};
$('#segCalidad').addEventListener('click', ev => { const b = ev.target.closest('[data-valor]'); if (b) ponerCalidad(b.dataset.valor); });
ponerCalidad(calidad);

marcarSegmento('#segBalanceo', balanceo);
$('#segBalanceo').addEventListener('click', ev => { const b = ev.target.closest('[data-valor]'); if (b) ponerBalanceo(b.dataset.valor); });
$('#btnVR').onclick = () => entrar('immersive-vr');
$('#btnAR').onclick = () => entrar('immersive-ar');
$('#btnMenu').onclick = () => {
  const m = $('#menu'); m.classList.toggle('oculto');
  const t = m.classList.contains('oculto') ? 'Mostrar menú' : 'Ocultar menú';
  $('#btnMenu span').textContent = t; $('#btnMenu').setAttribute('aria-label', t);
};
document.addEventListener('pointerdown', () => {
  audio.iniciar().then(() => $('#sonidoAviso')?.remove()).catch(() => { });
});

async function revisarXR() {
  if (!window.isSecureContext) { aviso('La realidad virtual solo funciona si la página se abre con https://'); }
  if (!navigator.xr) {
    $('#btnVR').disabled = $('#btnAR').disabled = true;
    aviso('Este navegador no tiene realidad virtual. Abre esta página en el navegador de tus Meta Quest. Aquí solo ves una vista previa.');
    return;
  }
  const [vrOk, arOk] = await Promise.all([
    navigator.xr.isSessionSupported('immersive-vr').catch(() => false),
    navigator.xr.isSessionSupported('immersive-ar').catch(() => false),
  ]);
  $('#btnVR').disabled = !vrOk;
  $('#btnAR').disabled = !arOk;
  xrVR = vrOk;
  if (vrOk) $('#inicioTexto').textContent = 'Toca para entrar a la realidad virtual';
  if (!vrOk && !arOk) aviso('No se detectaron lentes de realidad virtual. Abre esta página desde el navegador de tus Meta Quest.');
}

ponerEscena(localStorage.getItem('refugio_escena') || 'mar');
pintarMusica();
musica.montar($('#musReproductor'));   // el reproductor queda listo desde el inicio
revisarXR();
