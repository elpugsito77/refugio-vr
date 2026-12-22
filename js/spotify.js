// Música con Spotify, versión sencilla: una ventana con el reproductor oficial de Spotify.
// No hace falta Client ID ni cuenta de desarrollador. Con la sesión de Spotify iniciada en el
// navegador suenan las canciones completas; sin sesión, Spotify solo deja escuchar 30 segundos.

export const PLAYLISTS = [
  { uri: 'spotify:playlist:37i9dQZF1DWZeKCadgRdKQ', nombre: 'Deep Focus', desc: 'Ambiente suave para concentrarte', emoji: '🧠' },
  { uri: 'spotify:playlist:37i9dQZF1DX4sWSpwq3LiO', nombre: 'Peaceful Piano', desc: 'Piano tranquilo para pensar', emoji: '🎹' },
  { uri: 'spotify:playlist:37i9dQZF1DWWQRwui0ExPn', nombre: 'lofi beats', desc: 'Lofi relajado de fondo', emoji: '🎧' },
  { uri: 'spotify:playlist:37i9dQZF1DX9sIqqvKsjG8', nombre: 'Instrumental Study', desc: 'Instrumental para estudiar', emoji: '📚' },
  { uri: 'spotify:playlist:37i9dQZF1DWXLeA8Omikj7', nombre: 'Brain Food', desc: 'Electrónica tranquila', emoji: '✨' },
  { uri: 'spotify:playlist:37i9dQZF1DX3Ogo9pFvBkY', nombre: 'Ambient Relaxation', desc: 'Ambiente profundo y relajante', emoji: '🌫️' },
  { uri: 'spotify:playlist:37i9dQZF1DWYcDQ1hSjOpY', nombre: 'Deep Sleep', desc: 'Muy suave, para descansar', emoji: '🌙' },
];

// Acepta links como https://open.spotify.com/intl-es/playlist/ID?si=... o spotify:track:ID
export function aUri(texto) {
  const t = String(texto || '').trim();
  let m = t.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:embed\/)?(track|playlist|album|artist|episode|show)\/([A-Za-z0-9]+)/);
  if (m) return `spotify:${m[1]}:${m[2]}`;
  m = t.match(/^spotify:(track|playlist|album|artist|episode|show):([A-Za-z0-9]+)$/);
  return m ? t : null;
}
const aUrl = uri => { const [, tipo, id] = uri.split(':'); return `https://open.spotify.com/${tipo}/${id}`; };
const aEmbed = uri => { const [, tipo, id] = uri.split(':'); return `https://open.spotify.com/embed/${tipo}/${id}?utm_source=generator&theme=0`; };

export class Musica {
  constructor() {
    this.oyentes = [];
    this.mias = JSON.parse(localStorage.getItem('refugio_mis_musicas') || '[]');
    const guardada = JSON.parse(localStorage.getItem('refugio_musica') || 'null');
    this.estado = {
      uri: guardada?.uri || PLAYLISTS[0].uri,
      nombre: guardada?.nombre || PLAYLISTS[0].nombre,
      reproduciendo: false, listo: false, error: '',
      cancion: null,        // { uri, titulo, artista } de la canción que suena, si se sabe
      conCanciones: false,  // ya se cargó canciones.json
    };
    this.ctrl = null;
    this._cargado = this.estado.uri;   // lo que tiene puesto el reproductor: una playlist o una canción
    this._listas = {};
  }

  alCambiar(fn) { this.oyentes.push(fn); }
  _avisar() {
    const firma = JSON.stringify(this.estado) + this.mias.length;
    if (firma === this._firma) return;
    this._firma = firma;
    this.oyentes.forEach(f => f());
  }

  get todas() { return [...PLAYLISTS, ...this.mias]; }

  // Para el panel de la VR: las playlists, y tus canciones sueltas juntas en "Mis canciones"
  get grupos() {
    const sueltas = this.mias.filter(m => m.uri.startsWith('spotify:track:'));
    return [...(sueltas.length ? [{ uri: 'mias', nombre: 'Mis canciones' }] : []), ...this.mias.filter(m => !sueltas.includes(m)), ...PLAYLISTS];
  }
  get grupoActual() { return this.estado.uri.startsWith('spotify:track:') ? 'mias' : this.estado.uri; }

  // Canciones de una playlist (vacío si Spotify no nos da la lista, como en las que agregas por link)
  canciones(grupo = this.grupoActual) {
    if (grupo === 'mias') return this.mias.filter(m => m.uri.startsWith('spotify:track:')).map(m => ({ uri: m.uri, titulo: m.nombre, artista: '' }));
    return this._listas[grupo] || [];
  }

  async _cargarListas() {
    try {
      const r = await fetch('canciones.json');
      if (!r.ok) return;
      for (const [uri, l] of Object.entries(await r.json())) this._listas[uri] = l.map(([uri, titulo, artista]) => ({ uri, titulo, artista }));
      this.estado.conCanciones = true; this._avisar();
    } catch { }
  }

  // Pone una canción en concreto; al terminar sigue la siguiente de la misma lista.
  elegirCancion(grupo, uri) {
    const c = this.canciones(grupo).find(c => c.uri === uri);
    if (!c) return;
    if (!this.ctrl) { this.estado.error = 'El reproductor de Spotify no respondió. Recarga la página.'; this._avisar(); return; }
    const g = grupo === 'mias' ? { uri, nombre: c.titulo } : this.todas.find(p => p.uri === grupo);
    this.estado.uri = g.uri; this.estado.nombre = g.nombre; this.estado.error = ''; this.estado.cancion = c;
    localStorage.setItem('refugio_musica', JSON.stringify({ uri: g.uri, nombre: g.nombre }));
    this._cargar(uri);
    this._avisar();
  }

  // Canción siguiente / anterior. Si no se conoce la lista, cambia de playlist como antes.
  saltar(paso) {
    const lista = this.canciones();
    if (lista.length < 2 || !this.ctrl) return this.mover(paso);
    const actual = this.estado.cancion?.uri || this.estado.uri;
    const i = lista.findIndex(c => c.uri === actual);
    const n = i < 0 ? (paso > 0 ? 0 : lista.length - 1) : (i + paso + lista.length) % lista.length;
    this.elegirCancion(this.grupoActual, lista[n].uri);
  }

  _cargar(uri) {
    this._alFinal = false; this._desde = Date.now();
    if (uri === this._cargado) { this.ctrl.playFromStart(); return; }
    this._cargado = uri;
    this.ctrl.loadUri(uri); this.ctrl.play();
  }

  _alActualizar(d) {
    const rep = !d.isPaused && !d.isBuffering;
    this.estado.reproduciendo = rep;
    if (!this._cargado.startsWith('spotify:track:')) {
      // suena la playlist completa: Spotify nos dice en qué canción va
      const c = d.playingURI && this.canciones().find(c => c.uri === d.playingURI);
      if (c) this.estado.cancion = c;
    } else if (Date.now() - this._desde > 2000) {   // (los primeros avisos aún son de la canción anterior)
      // al terminar, Spotify a veces avisa "pausa" y a veces se queda en el último instante
      const termino = d.duration > 0 && d.position >= d.duration - 50;
      if (rep && !termino) this._alFinal = d.duration > 0 && d.position > d.duration - 1500;
      else if (termino || (d.isPaused && this._alFinal)) {
        this._alFinal = false;
        if (this.canciones().length > 1) { this.saltar(1); return; }
      }
    }
    this._avisar();
  }

  // Crea el reproductor de Spotify dentro de `el` (una sola vez).
  montar(el) {
    if (this._montado) return;
    this._montado = true;
    this._cargarListas();
    const plano = () => {   // por si la API de Spotify no carga: reproductor normal sin control desde la VR
      if (this.ctrl) return;
      el.innerHTML = `<iframe src="${aEmbed(this.estado.uri)}" width="100%" height="152" frameborder="0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>`;
      this._plano = el.firstChild;
      this.estado.listo = true; this._avisar();
    };
    const espera = setTimeout(plano, 8000);
    window.onSpotifyIframeApiReady = api => {
      if (this._plano) return;
      const hueco = document.createElement('div'); el.innerHTML = ''; el.appendChild(hueco);
      api.createController(hueco, { uri: this.estado.uri, width: '100%', height: 152 }, ctrl => {
        clearTimeout(espera);
        this.ctrl = ctrl;
        ctrl.addListener('ready', () => { this.estado.listo = true; this._avisar(); });
        ctrl.addListener('playback_update', e => this._alActualizar(e.data));
      });
    };
    const s = document.createElement('script');
    s.src = 'https://open.spotify.com/embed/iframe-api/v1';
    s.async = true;
    s.onerror = () => { clearTimeout(espera); plano(); };
    document.head.appendChild(s);
  }

  elegir(uri, nombre) {
    this.estado.uri = uri; this.estado.nombre = nombre; this.estado.error = ''; this.estado.cancion = null;
    localStorage.setItem('refugio_musica', JSON.stringify({ uri, nombre }));
    if (this.ctrl) this._cargar(uri);
    else if (this._plano) this._plano.src = aEmbed(uri);
    this._avisar();
  }

  alternar() {
    if (!this.ctrl) { this.estado.error = 'Toca ▶ en la ventana de música (menú de la página).'; this._avisar(); return; }
    this.ctrl.togglePlay();
  }

  // Cambia a la playlist siguiente / anterior de la lista
  mover(paso) {
    const lista = this.todas;
    const i = lista.findIndex(p => p.uri === this.estado.uri);
    const p = lista[(i + paso + lista.length) % lista.length];
    this.elegir(p.uri, p.nombre);
  }

  // Agrega un link pegado por ti (canción, playlist, álbum...) y lo pone a sonar
  async agregar(texto) {
    const uri = aUri(texto);
    if (!uri) { this.estado.error = 'Ese no parece un link de Spotify. En Spotify toca Compartir → Copiar enlace.'; this._avisar(); return false; }
    let nombre = 'Mi música';
    try {
      const r = await fetch('https://open.spotify.com/oembed?url=' + encodeURIComponent(aUrl(uri)));
      if (r.ok) nombre = (await r.json()).title || nombre;
    } catch { }
    if (!this.mias.some(m => m.uri === uri)) {
      this.mias.unshift({ uri, nombre, desc: 'Agregada por ti', emoji: '💚' });
      this.mias = this.mias.slice(0, 12);
      localStorage.setItem('refugio_mis_musicas', JSON.stringify(this.mias));
    }
    this.elegir(uri, nombre);
    return true;
  }

  // Abre el inicio de sesión de Spotify en una ventana; al cerrarla, recarga el reproductor para que tome la sesión.
  iniciarSesion() {
    const v = window.open('https://accounts.spotify.com/login?continue=' + encodeURIComponent('https://open.spotify.com/'), 'spotify-login', 'width=480,height=720');
    if (!v) { location.href = 'https://accounts.spotify.com/login'; return; }
    const t = setInterval(() => {
      if (!v.closed) return;
      clearInterval(t);
      if (this.ctrl) this.ctrl.loadUri(this._cargado);
      else if (this._plano) this._plano.src = aEmbed(this.estado.uri);
    }, 800);
  }

  quitar(uri) {
    this.mias = this.mias.filter(m => m.uri !== uri);
    localStorage.setItem('refugio_mis_musicas', JSON.stringify(this.mias));
    this._avisar();
  }
}
