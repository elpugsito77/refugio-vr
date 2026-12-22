// Motor de sonido ambiente 3D.
// Cada escenario tiene sonidos generados en tiempo real (olas, viento, lluvia, pájaros, grillos...)
// colocados alrededor de ti con sonido espacial (HRTF): si giras la cabeza, el sonido se queda en su sitio.
// Si pones un archivo real en la carpeta "sonidos" (por ejemplo sonidos/mar.mp3), se usa ese en su lugar.

export class Ambiente {
  constructor() {
    this.ctx = null;
    this.volumen = parseFloat(localStorage.getItem('refugio_vol') ?? '0.8');
    this.capa = null;
    this.pendiente = null;
    this.archivos = {};
  }

  get listo() { return !!this.ctx && this.ctx.state === 'running'; }

  async iniciar() {
    if (!this.ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      this.ctx = new C();
      this.salida = this.ctx.createGain();
      this.salida.gain.value = this.volumen;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 3; comp.knee.value = 12;
      this.salida.connect(comp).connect(this.ctx.destination);
      this.buf = { blanco: this._ruido('blanco'), rosa: this._ruido('rosa'), cafe: this._ruido('cafe') };
      if (this.pendiente) this.escena(this.pendiente);
      if (this.lluviaPendiente != null) this.setLluvia(this.lluviaPendiente);
    }
    if (this.ctx.state !== 'running') await this.ctx.resume();
  }

  setVolumen(v) {
    this.volumen = Math.max(0, Math.min(1, v));
    localStorage.setItem('refugio_vol', String(this.volumen));
    if (this.salida) this.salida.gain.setTargetAtTime(this.volumen, this.ctx.currentTime, 0.1);
  }

  // ---------- ruido base (blanco, rosa, café) con bucle sin cortes ----------
  _ruido(tipo) {
    const sr = this.ctx.sampleRate, N = sr * 8, F = Math.floor(sr * 0.5);
    const tmp = new Float32Array(N + F);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
    for (let i = 0; i < N + F; i++) {
      const w = Math.random() * 2 - 1;
      if (tipo === 'blanco') tmp[i] = w * 0.5;
      else if (tipo === 'rosa') {
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        tmp[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
      } else { last = (last + 0.02 * w) / 1.02; tmp[i] = last * 2.2; }
    }
    const buffer = this.ctx.createBuffer(1, N, sr);
    const d = buffer.getChannelData(0);
    d.set(tmp.subarray(0, N));
    for (let i = 0; i < F; i++) { const a = i / F; d[i] = tmp[i] * a + tmp[N + i] * (1 - a); }
    return buffer;
  }

  // ---------- gotas pregrabadas ----------
  // Antes cada gota de lluvia creaba 4 nodos de audio nuevos (hasta ~45 por segundo en Altamar):
  // eso cargaba mucho el procesador de los lentes. Ahora se "graban" una sola vez 6 s de gotas
  // en estéreo y se reproducen en bucle: suena igual y casi no cuesta nada.
  _gotas(clave, { porSeg, fMin, fMax, Q, vMin, vMax, dMin, dMax, pan }) {
    if (this.buf[clave]) return this.buf[clave];
    const sr = this.ctx.sampleRate, N = sr * 6;
    const buffer = this.ctx.createBuffer(2, N, sr);
    const L = buffer.getChannelData(0), R = buffer.getChannelData(1);
    const total = Math.round(porSeg * 6);
    for (let k = 0; k < total; k++) {
      const ini = Math.floor(Math.random() * N);
      const v = vMin + Math.random() * (vMax - vMin), d = dMin + Math.random() * (dMax - dMin);
      const p = (Math.random() * 2 - 1) * pan, gl = Math.cos((p + 1) * Math.PI / 4), gr = Math.sin((p + 1) * Math.PI / 4);
      // filtro pasa-banda (el mismo que usa el navegador) calculado aquí
      const f = fMin + Math.random() * (fMax - fMin), w = 2 * Math.PI * f / sr, al = Math.sin(w) / (2 * Q), a0 = 1 + al;
      const b0 = al / a0, b2 = -al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0;
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      const ataque = Math.max(1, Math.floor(sr * 0.002)), largo = Math.floor(sr * (d + 0.03)), caida = Math.log(0.0005 / v) / (sr * d);
      for (let i = 0; i < largo; i++) {
        const g = i < ataque ? v * i / ataque : v * Math.exp(caida * (i - ataque));
        const x = (Math.random() * 2 - 1) * 0.5;
        const y = b0 * x + b2 * x2 - a1 * y1 - a2 * y2;
        x2 = x1; x1 = x; y2 = y1; y1 = y;
        const j = (ini + i) % N;
        L[j] += y * g * gl; R[j] += y * g * gr;
      }
    }
    this.buf[clave] = buffer;
    return buffer;
  }
  _bucleGotas(c, clave, opciones) {
    const s = this.ctx.createBufferSource();
    s.buffer = this._gotas(clave, opciones); s.loop = true;
    s.start(0, Math.random() * 5);
    c.nodos.push(s);
    s.connect(c.proc);
  }

  _fuente(tipo, c) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.buf[tipo]; s.loop = true;
    s.start(0, Math.random() * 7);
    c.nodos.push(s);
    return s;
  }
  _filtro(tipo, f, Q = 0.7) { const b = this.ctx.createBiquadFilter(); b.type = tipo; b.frequency.value = f; b.Q.value = Q; return b; }
  _ganancia(v) { const g = this.ctx.createGain(); g.gain.value = v; return g; }
  // modelo 'HRTF' = 3D realista pero pesado; 'equalpower' = ligero (para sonidos chiquitos y repetidos)
  _panner(x, y, z, ref = 4, modelo = 'HRTF') {
    return new PannerNode(this.ctx, {
      panningModel: modelo, distanceModel: 'inverse', refDistance: ref, maxDistance: 300, rolloffFactor: 0.8,
      positionX: x, positionY: y, positionZ: z,
    });
  }
  _cada(c, min, max, fn) {
    const ciclo = () => {
      const id = setTimeout(() => { if (!c.vivo) return; try { fn(); } catch (e) { console.warn(e); } ciclo(); }, min + Math.random() * (max - min));
      c.timers.push(id);
      if (c.timers.length > 300) c.timers.splice(0, 150);
    };
    ciclo();
  }
  get ahora() { return this.ctx.currentTime; }

  // ---------- cambio de escenario con fundido ----------
  escena(id) {
    this.pendiente = id;
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    if (this.capa) {
      const v = this.capa;
      v.vivo = false; v.timers.forEach(clearTimeout);
      v.out.gain.cancelScheduledValues(t);
      v.out.gain.setValueAtTime(v.out.gain.value, t);
      v.out.gain.linearRampToValueAtTime(0, t + 1.5);
      setTimeout(() => { v.nodos.forEach(n => { try { n.stop(); } catch { } }); v.out.disconnect(); }, 1800);
    }
    const c = { id, vivo: true, timers: [], nodos: [], out: ctx.createGain(), proc: ctx.createGain() };
    c.out.gain.setValueAtTime(0, t);
    c.out.gain.linearRampToValueAtTime(1, t + 2.5);
    c.proc.connect(c.out);
    c.out.connect(this.salida);
    this.capa = c;
    const fn = this['_' + id];
    if (fn) fn.call(this, c);
    this._archivo(c);
  }

  async _archivo(c) {
    let buf = this.archivos[c.id];
    if (buf === undefined) {
      buf = null;
      for (const ext of ['mp3']) {
        try {
          const r = await fetch(`sonidos/${c.id}.${ext}`);
          if (r.ok && !(r.headers.get('content-type') || '').includes('text/html')) {
            buf = await this.ctx.decodeAudioData(await r.arrayBuffer());
            break;
          }
        } catch { /* no existe, seguimos */ }
      }
      this.archivos[c.id] = buf;
    }
    if (!buf || !c.vivo) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true;
    const g = this._ganancia(0);
    s.connect(g).connect(c.out); s.start(); c.nodos.push(s);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 2);
    c.proc.gain.setValueAtTime(1, t); c.proc.gain.linearRampToValueAtTime(0, t + 2);
    c.usaArchivo = true;
    setTimeout(() => c.timers.forEach(clearTimeout), 2100);
  }

  // ---------- lluvia del clima (sirve en todos los escenarios) ----------
  setLluvia(v) {
    this.lluviaPendiente = v;
    if (!this.ctx) return;
    if (!this.capaLluvia) {
      const g = this.ctx.createGain(); g.gain.value = 0; g.connect(this.salida);
      const c = { nodos: [], timers: [], vivo: true, proc: g, out: g };
      this._lluvia(c, 1.1);
      this.capaLluvia = g;
    }
    this.capaLluvia.gain.setTargetAtTime(Math.max(0, Math.min(1, v)), this.ctx.currentTime, 0.8);
  }

  // ---------- oyente: sigue tu cabeza ----------
  actualizarOyente(m) { // m: matrixWorld de la cámara
    if (!this.ctx) return;
    const L = this.ctx.listener, e = m.elements;
    const px = e[12], py = e[13], pz = e[14];
    const fx = -e[8], fy = -e[9], fz = -e[10];
    const ux = e[4], uy = e[5], uz = e[6];
    if (L.positionX) {
      L.positionX.value = px; L.positionY.value = py; L.positionZ.value = pz;
      L.forwardX.value = fx; L.forwardY.value = fy; L.forwardZ.value = fz;
      L.upX.value = ux; L.upY.value = uy; L.upZ.value = uz;
    } else {
      L.setPosition(px, py, pz); L.setOrientation(fx, fy, fz, ux, uy, uz);
    }
  }

  // ---------- capas de sonido ----------
  _ola(c, x, z, { fuerza = 1, min = 6000, max = 10000, corte = 900 } = {}) {
    const p = this._panner(x, 0.3, z, 8); p.connect(c.proc);
    const lp = this._filtro('lowpass', 300), g1 = this._ganancia(0.1 * fuerza);
    this._fuente('cafe', c).connect(lp).connect(g1).connect(p);
    const g2 = this._ganancia(0);
    this._fuente('rosa', c).connect(this._filtro('highpass', 900)).connect(this._filtro('lowpass', 6000)).connect(g2).connect(p);
    const ola = () => {
      const t = this.ahora, k = (0.6 + Math.random() * 0.4) * fuerza;
      g1.gain.cancelScheduledValues(t); g1.gain.setTargetAtTime(0.9 * k, t, 0.9); g1.gain.setTargetAtTime(0.15 * k, t + 2.4, 1.6);
      lp.frequency.cancelScheduledValues(t); lp.frequency.setTargetAtTime(corte, t, 1.0); lp.frequency.setTargetAtTime(280, t + 2.4, 1.8);
      g2.gain.cancelScheduledValues(t); g2.gain.setTargetAtTime(0.5 * k, t + 1.9, 0.12); g2.gain.setTargetAtTime(0.12 * k, t + 2.5, 0.6); g2.gain.setTargetAtTime(0, t + 4, 1.4);
    };
    ola();
    this._cada(c, min, max, ola);
  }

  _viento(c, fuerza, { hojas = false, aullido = false } = {}) {
    const bp = this._filtro('bandpass', 500, 0.6), g = this._ganancia(fuerza * 0.5);
    this._fuente('rosa', c).connect(bp).connect(g).connect(c.proc);
    let gh, ga, bpa;
    if (hojas) { gh = this._ganancia(0.02); this._fuente('blanco', c).connect(this._filtro('highpass', 2500)).connect(this._filtro('lowpass', 8000)).connect(gh).connect(c.proc); }
    if (aullido) { bpa = this._filtro('bandpass', 500, 9); ga = this._ganancia(fuerza * 0.8); this._fuente('rosa', c).connect(bpa).connect(ga).connect(c.proc); }
    const rafaga = () => {
      const t = this.ahora, k = 0.35 + Math.random() * 0.9;
      g.gain.setTargetAtTime(fuerza * 0.6 * k, t, 1.6);
      bp.frequency.setTargetAtTime(300 + 600 * k, t, 1.8);
      if (gh) gh.gain.setTargetAtTime(fuerza * 0.18 * k * k, t, 1.2);
      if (ga) { ga.gain.setTargetAtTime(fuerza * 1.4 * k * k, t, 2); bpa.frequency.setTargetAtTime(280 + Math.random() * 520, t, 2.5); }
    };
    rafaga();
    this._cada(c, 2500, 6500, rafaga);
  }

  _arroyo(c, x, z, vol = 0.5) {
    const p = this._panner(x, 0.2, z, 3); p.connect(c.proc);
    const suma = this._ganancia(vol * 2.5); suma.connect(p);
    const s = this._fuente('rosa', c);
    for (const f of [900, 1500, 2300, 3300, 4600]) {
      const bp = this._filtro('bandpass', f, 6);
      const lfo = this.ctx.createOscillator(); lfo.frequency.value = 2 + Math.random() * 7;
      const prof = this._ganancia(f * 0.35);
      lfo.connect(prof).connect(bp.frequency); lfo.start(); c.nodos.push(lfo);
      s.connect(bp).connect(suma);
    }
    this._fuente('blanco', c).connect(this._filtro('highpass', 3000)).connect(this._ganancia(0.04)).connect(suma);
  }

  _lluvia(c, f = 1) {
    this._fuente('blanco', c).connect(this._filtro('highpass', 700)).connect(this._filtro('lowpass', 9000)).connect(this._ganancia(0.35 * f)).connect(c.proc);
    this._fuente('rosa', c).connect(this._filtro('lowpass', 1400)).connect(this._ganancia(0.4 * f)).connect(c.proc);
    this._fuente('cafe', c).connect(this._filtro('lowpass', 250)).connect(this._ganancia(0.25 * f)).connect(c.proc);
    this._bucleGotas(c, 'gotasLluvia', { porSeg: 25, fMin: 1500, fMax: 6000, Q: 1.5, vMin: 0.08, vMax: 0.3, dMin: 0.03, dMax: 0.09, pan: 1 });
  }

  _pajaro(c) {
    const ctx = this.ctx, t = this.ahora + 0.05;
    const ang = Math.random() * Math.PI * 2, r = 8 + Math.random() * 20;
    const p = this._panner(Math.cos(ang) * r, 3 + Math.random() * 8, Math.sin(ang) * r, 5); p.connect(c.proc);
    const base = 2200 + Math.random() * 2000;
    const nota = (t0, dur, f0, f1, vol) => {
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
      const g = this._ganancia(0);
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.015, dur / 3));
      g.gain.setTargetAtTime(0, t0 + dur * 0.6, dur * 0.15);
      o.connect(g).connect(p); o.start(t0); o.stop(t0 + dur + 0.15);
    };
    const tipo = Math.floor(Math.random() * 4);
    if (tipo === 0) { const n = 3 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) nota(t + i * 0.2, 0.12, base, base * 1.35, 0.12); }
    else if (tipo === 1) { const n = 8 + Math.floor(Math.random() * 8); for (let i = 0; i < n; i++) nota(t + i * 0.055, 0.04, base * 1.5, base * 1.3, 0.07); }
    else if (tipo === 2) { nota(t, 0.28, base * 1.2, base * 1.25, 0.12); nota(t + 0.32, 0.4, base * 1.1, base * 0.75, 0.1); }
    else { let tt = t; const n = 6 + Math.floor(Math.random() * 6); for (let i = 0; i < n; i++) { const d = 0.05 + Math.random() * 0.12; const f = base * (0.8 + Math.random() * 0.9); nota(tt, d, f, f * (0.7 + Math.random() * 0.7), 0.08); tt += d + 0.02 + Math.random() * 0.05; } }
  }

  _gaviota(c) {
    const ctx = this.ctx, t = this.ahora + 0.05;
    const p = this._panner((Math.random() - 0.5) * 60, 10 + Math.random() * 10, -15 - Math.random() * 30, 10);
    const lp = this._filtro('lowpass', 3500); lp.connect(p).connect(c.proc);
    const n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const t0 = t + i * 0.45;
      const o = ctx.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(700, t0); o.frequency.linearRampToValueAtTime(1250, t0 + 0.08); o.frequency.exponentialRampToValueAtTime(650, t0 + 0.38);
      const g = this._ganancia(0);
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.06, t0 + 0.03); g.gain.setTargetAtTime(0, t0 + 0.25, 0.05);
      o.connect(this._filtro('bandpass', 1500, 2)).connect(g).connect(lp);
      o.start(t0); o.stop(t0 + 0.6);
    }
  }

  _grillo(c, x, z) {
    const p = this._panner(x, 0.1, z, 2, 'equalpower'); p.connect(c.proc);
    const o = this.ctx.createOscillator(); o.frequency.value = 4300 + Math.random() * 900;
    const g = this._ganancia(0); o.connect(g).connect(p); o.start(); c.nodos.push(o);
    const pulsos = 2 + Math.floor(Math.random() * 3);
    this._cada(c, 550, 1100, () => {
      const t = this.ahora + 0.02;
      for (let i = 0; i < pulsos; i++) {
        const a = t + i * 0.045;
        g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(0.09, a + 0.006); g.gain.linearRampToValueAtTime(0, a + 0.03);
      }
    });
  }

  _buho(c) {
    const ctx = this.ctx, t = this.ahora + 0.05, ang = Math.random() * Math.PI * 2;
    const p = this._panner(Math.cos(ang) * 25, 6, Math.sin(ang) * 25, 6); p.connect(c.proc);
    const hu = (t0, d) => {
      const o = ctx.createOscillator(); o.frequency.setValueAtTime(380, t0); o.frequency.linearRampToValueAtTime(340, t0 + d);
      const g = this._ganancia(0);
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.18, t0 + 0.06); g.gain.setTargetAtTime(0, t0 + d * 0.7, 0.08);
      o.connect(this._filtro('lowpass', 900)).connect(g).connect(p); o.start(t0); o.stop(t0 + d + 0.5);
    };
    hu(t, 0.35); hu(t + 0.55, 0.18); hu(t + 0.8, 0.6);
  }

  trueno(dist) {
    const c = this.capa; if (!c || !this.ctx) return;
    const ctx = this.ctx, t = this.ahora + dist / 343;
    const vol = Math.min(1, 600 / dist) * 0.9;
    const pan = new StereoPannerNode(ctx, { pan: Math.random() * 1.2 - 0.6 }); pan.connect(c.out);
    if (dist < 800) {
      const s = ctx.createBufferSource(); s.buffer = this.buf.blanco;
      const g = this._ganancia(0);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * 0.6, t + 0.01); g.gain.setTargetAtTime(0, t + 0.05, 0.12);
      s.connect(this._filtro('highpass', 1500)).connect(g).connect(pan); s.start(t, Math.random() * 6, 1);
    }
    const s = ctx.createBufferSource(); s.buffer = this.buf.cafe;
    const lp = this._filtro('lowpass', 600);
    lp.frequency.setValueAtTime(600, t); lp.frequency.setTargetAtTime(130, t + 0.5, 1.5);
    const g = this._ganancia(0);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.15);
    for (let k = 0; k < 9; k++) g.gain.setTargetAtTime(vol * (0.3 + Math.random() * 0.7) * (1 - k / 9), t + 0.3 + k * 0.5, 0.2);
    g.gain.setTargetAtTime(0, t + 5, 1);
    s.connect(lp).connect(g).connect(pan); s.start(t, Math.random() * 6); s.stop(t + 10);
  }

  // ---------- mundos en primera persona ----------
  // Sonidos cortos: cartas, fichas, tazas... p es el lugar de donde salen.
  efecto(tipo, p, dir = 1) {
    if (!this.listo) return;
    const ctx = this.ctx, t = this.ahora + 0.01, s = this._panner(p.x, p.y, p.z, tipo === 'carro' ? 3 : 1.2, 'equalpower'); s.connect(this.salida);
    const nota = (f, t0, d, v, tipoOnda = 'sine', f2 = f) => { const o = ctx.createOscillator(), g = this._ganancia(0); o.type = tipoOnda; o.frequency.setValueAtTime(f, t0); o.frequency.exponentialRampToValueAtTime(f2, t0 + d); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v, t0 + 0.006); g.gain.exponentialRampToValueAtTime(0.0004, t0 + d); o.connect(g).connect(s); o.start(t0); o.stop(t0 + d + 0.02); };
    const soplo = (t0, d, v, tipoF, f, f2 = f, Q = 1) => { const b = ctx.createBufferSource(), fl = this._filtro(tipoF, f, Q), g = this._ganancia(0); b.buffer = this.buf.blanco; fl.frequency.setValueAtTime(f, t0); fl.frequency.exponentialRampToValueAtTime(f2, t0 + d); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v, t0 + d * 0.25); g.gain.linearRampToValueAtTime(0, t0 + d); b.connect(fl).connect(g).connect(s); b.start(t0, Math.random() * 6, d + 0.05); };
    if (tipo === 'carta') { soplo(t, 0.13, 0.5, 'bandpass', 2200, 5200, 0.8); soplo(t + 0.16, 0.04, 0.3, 'lowpass', 900); }
    if (tipo === 'ficha') for (let i = 0; i < 3; i++) { const k = t + i * 0.055 + Math.random() * 0.02; nota(3100 + Math.random() * 900, k, 0.06, 0.12, 'triangle'); nota(5200 + Math.random() * 900, k, 0.04, 0.06); }
    if (tipo === 'gana') [523, 659, 784, 1047].forEach((f, i) => nota(f, t + i * 0.1, 0.5, 0.13, 'triangle'));
    if (tipo === 'pierde') [330, 262].forEach((f, i) => nota(f, t + i * 0.2, 0.45, 0.1, 'triangle'));
    if (tipo === 'taza') { nota(2350, t, 0.16, 0.08); nota(3720, t, 0.1, 0.05); }
    if (tipo === 'sorbo') { soplo(t, 0.55, 0.13, 'bandpass', 900, 2600, 3); nota(210, t + 0.62, 0.12, 0.12, 'sine', 120); }
    if (tipo === 'servir') for (let i = 0; i < 9; i++) nota(420 + i * 55 + Math.random() * 90, t + i * 0.09, 0.1, 0.05, 'sine', 620 + i * 70);
    if (tipo === 'clic') { nota(1700, t, 0.025, 0.14, 'square'); }
    if (tipo === 'hola') [392, 494].forEach((f, i) => nota(f, t + i * 0.12, 0.2, 0.05));
    if (tipo === 'carro') { soplo(t, 3.4, 0.5, 'lowpass', 420, 260); soplo(t + 0.2, 3, 0.07, 'highpass', 2600); s.positionX.linearRampToValueAtTime(p.x + dir * 24, t + 3.4); }
    setTimeout(() => s.disconnect(), tipo === 'carro' ? 4000 : 1600);
  }
  // gente platicando al fondo: ruido con el ritmo de las sílabas
  _murmullo(c, lugares, vol) {
    c.gente = this._ganancia(this.nivelGente ?? 1); c.gente.connect(c.proc);
    for (const [x, z, f] of lugares) {
      const p = this._panner(x, 1.2, z, 2.5, 'equalpower'), g = this._ganancia(0), a = this._filtro('bandpass', f, 3), b = this._filtro('bandpass', f * 2.6, 4), m = this._ganancia(0.5), src = this._fuente('rosa', c);
      src.connect(a).connect(g); src.connect(b).connect(m).connect(g); g.connect(p).connect(c.gente);
      let quedan = 0; this._cada(c, 110, 260, () => { if (--quedan < -4) quedan = 5 + Math.random() * 16; const t = this.ahora; g.gain.setTargetAtTime(quedan > 0 ? vol * (0.3 + Math.random()) : 0, t, 0.045); a.frequency.setTargetAtTime(f * (0.75 + Math.random() * 0.6), t, 0.05); });
    }
  }
  ajustarGente(v) { this.nivelGente = v; if (this.capa?.gente) this.capa.gente.gain.setTargetAtTime(v, this.ahora, 0.4); }
  _al(x, y, z) { return { x, y, z }; }
  _casino(c) {
    this._murmullo(c, [[-4, -2.4, 330], [4, -2.4, 420], [-4, 2.8, 380], [4, 2.8, 300], [0, -5.2, 360]], 1.1);
    this._fuente('cafe', c).connect(this._filtro('lowpass', 200)).connect(this._ganancia(0.12)).connect(c.proc);
    this._cada(c, 2600, 7000, () => { const l = Math.random() < 0.5 ? -1 : 1, z = -5 + Math.random() * 6, p = this._panner(l * 7.3, 1.3, z, 2, 'equalpower'), base = [523, 587, 659][Math.floor(Math.random() * 3)]; p.connect(c.gente); for (let i = 0; i < 5; i++) { const o = this.ctx.createOscillator(), g = this._ganancia(0), t = this.ahora + i * 0.11; o.type = 'triangle'; o.frequency.value = base * [1, 1.25, 1.5, 2, 1.5][i]; g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.2); o.connect(g).connect(p); o.start(t); o.stop(t + 0.22); } });
    this._cada(c, 3000, 9000, () => { if (this.nivelGente !== 0.12) this.efecto('ficha', this._al(Math.random() < 0.5 ? -4 : 4, 0.8, Math.random() < 0.5 ? -2.4 : 2.8)); });
  }
  _cafe(c) {
    this._murmullo(c, [[-2.6, -0.5, 340], [-3.6, 2.1, 300], [-0.9, 2.3, 430], [2.4, 1.9, 370]], 0.75);
    this._fuente('cafe', c).connect(this._filtro('lowpass', 180)).connect(this._ganancia(0.14)).connect(c.proc);
    this._cada(c, 3500, 9000, () => { if (this.nivelGente) this.efecto('taza', this._al(-4 + Math.random() * 7, 0.8, 1 + Math.random() * 3)); });
    this._cada(c, 16000, 34000, () => {   // vapor de la cafetera
      if (!this.nivelGente) return; const p = this._panner(2.9, 1.3, 4.5, 2, 'equalpower'), g = this._ganancia(0), t = this.ahora, s = this.ctx.createBufferSource(); s.buffer = this.buf.blanco; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.3); g.gain.setTargetAtTime(0, t + 2.2, 0.3); s.connect(this._filtro('highpass', 3200)).connect(g).connect(p).connect(c.proc); s.start(t, 0, 4);
    });
  }
  _hotel(c) {
    this._ola(c, -8, -22, { fuerza: 0.55, min: 7000, max: 12000, corte: 600 }); this._ola(c, 9, -24, { fuerza: 0.5, min: 8000, max: 13000, corte: 550 });
    this._viento(c, 0.06);
    this._cada(c, 15000, 40000, () => this._gaviota(c));
    const p = this._panner(20, -10, -8, 10, 'equalpower'); p.connect(c.proc); this._fuente('cafe', c).connect(this._filtro('lowpass', 260)).connect(this._ganancia(0.3)).connect(p);   // ciudad a lo lejos
  }

  // ---------- mezcla de cada escenario ----------
  _mar(c) {
    this._fuente('cafe', c).connect(this._filtro('lowpass', 220)).connect(this._ganancia(0.25)).connect(c.proc);
    this._ola(c, -9, -13);
    this._ola(c, 8, -12, { min: 7000, max: 11000 });
    this._ola(c, 0, -22, { fuerza: 0.7 });
    this._viento(c, 0.12);
    this._cada(c, 7000, 18000, () => this._gaviota(c));
  }
  _bosque(c) {
    this._viento(c, 0.15, { hojas: true });
    this._arroyo(c, 7, -6, 0.5);
    this._cada(c, 700, 2600, () => this._pajaro(c));
  }
  _tormenta(c) {
    this._viento(c, 0.3, { hojas: true });
  }
  _noche(c) {
    for (let i = 0; i < 5; i++) { const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * 11; this._grillo(c, Math.cos(a) * r, Math.sin(a) * r); }
    this._ola(c, -4, -11, { fuerza: 0.18, min: 3000, max: 5500, corte: 500 });
    this._ola(c, 5, -11, { fuerza: 0.15, min: 3500, max: 6000, corte: 500 });
    this._viento(c, 0.05);
    this._cada(c, 20000, 45000, () => this._buho(c));
  }
  // gotas golpeando la madera de la barca
  _gotasMadera(c) {
    this._bucleGotas(c, 'gotasMadera', { porSeg: 14, fMin: 700, fMax: 2200, Q: 4, vMin: 0.12, vMax: 0.37, dMin: 0.05, dMax: 0.1, pan: 0.8 });
  }

  // agua chocando contra el casco
  _chapoteo(c) {
    const ctx = this.ctx, t = this.ahora + 0.02, lado = Math.random() < 0.5 ? -1 : 1;
    const p = this._panner(lado * 0.8, 0.2, (Math.random() - 0.5) * 3, 1.5); p.connect(c.proc);
    const s = ctx.createBufferSource(); s.buffer = this.buf.rosa;
    const lp = this._filtro('lowpass', 500 + Math.random() * 700, 1.2);
    lp.frequency.setTargetAtTime(250, t + 0.1, 0.25);
    const g = this._ganancia(0);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5 + Math.random() * 0.4, t + 0.03);
    g.gain.setTargetAtTime(0, t + 0.12, 0.18);
    s.connect(lp).connect(g).connect(p); s.start(t, Math.random() * 7, 1.2);
  }

  // crujido de la madera
  _crujido(c) {
    const ctx = this.ctx, t = this.ahora + 0.02, dur = 0.4 + Math.random() * 0.8;
    const p = this._panner((Math.random() - 0.5) * 1.2, 0.3, (Math.random() - 0.5) * 3, 1.5); p.connect(c.proc);
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    const f0 = 60 + Math.random() * 80;
    o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * (0.7 + Math.random() * 0.6), t + dur);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 18 + Math.random() * 25;
    const lfoG = this._ganancia(f0 * 0.3); lfo.connect(lfoG).connect(o.frequency);
    const bp = this._filtro('bandpass', 500 + Math.random() * 600, 9);
    bp.frequency.linearRampToValueAtTime(400 + Math.random() * 900, t + dur);
    const g = this._ganancia(0);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.22, t + dur * 0.3);
    g.gain.linearRampToValueAtTime(0.15, t + dur * 0.7); g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(bp).connect(g).connect(p);
    o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
  }

  _altamar(c) {
    this._gotasMadera(c);
    this._viento(c, 0.35, { aullido: true });
    this._fuente('cafe', c).connect(this._filtro('lowpass', 160)).connect(this._ganancia(0.45)).connect(c.proc);
    this._ola(c, -18, -10, { fuerza: 1.2, min: 5000, max: 9000, corte: 700 });
    this._ola(c, 15, 12, { fuerza: 1.1, min: 6000, max: 10000, corte: 650 });
    this._ola(c, 4, -25, { fuerza: 1.0, min: 7000, max: 12000, corte: 600 });
    this._cada(c, 1200, 3800, () => this._chapoteo(c));
    this._cada(c, 3500, 9000, () => this._crujido(c));
  }

  _nieve(c) {
    this._viento(c, 0.22, { aullido: true });
    this._fuente('cafe', c).connect(this._filtro('lowpass', 150)).connect(this._ganancia(0.12)).connect(c.proc);
  }
}
