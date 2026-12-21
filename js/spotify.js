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
    };
    this.ctrl = null;
  }

  alCambiar(fn) { this.oyentes.push(fn); }
  _avisar() {
    const firma = JSON.stringify(this.estado) + this.mias.length;
    if (firma === this._firma) return;
    this._firma = firma;
    this.oyentes.forEach(f => f());
  }

  get todas() { return [...PLAYLISTS, ...this.mias]; }

  // Crea el reproductor de Spotify dentro de `el` (una sola vez).
  montar(el) {
    if (this._montado) return;
    this._montado = true;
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
        ctrl.addListener('playback_update', e => {
          const rep = !e.data.isPaused && !e.data.isBuffering;
          if (rep !== this.estado.reproduciendo) { this.estado.reproduciendo = rep; this._avisar(); }
        });
      });
    };
    const s = document.createElement('script');
    s.src = 'https://open.spotify.com/embed/iframe-api/v1';
    s.async = true;
    s.onerror = () => { clearTimeout(espera); plano(); };
    document.head.appendChild(s);
  }

  elegir(uri, nombre) {
    this.estado.uri = uri; this.estado.nombre = nombre; this.estado.error = '';
    localStorage.setItem('refugio_musica', JSON.stringify({ uri, nombre }));
    if (this.ctrl) { this.ctrl.loadUri(uri); this.ctrl.play(); }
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
      if (this.ctrl) this.ctrl.loadUri(this.estado.uri);
      else if (this._plano) this._plano.src = aEmbed(this.estado.uri);
    }, 800);
  }

  quitar(uri) {
    this.mias = this.mias.filter(m => m.uri !== uri);
    localStorage.setItem('refugio_mis_musicas', JSON.stringify(this.mias));
    this._avisar();
  }
}
