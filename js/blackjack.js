// Reglas del blackjack, sin nada de 3D. Fichas de juego: no hay dinero real.
// Cada jugada devuelve una lista de "eventos" que el casino va animando uno por uno.

export const FICHAS_INICIALES = 1000;
export const VALORES = [10, 50, 100, 500];

export function total(mano) {
  let s = 0, ases = 0;
  for (const c of mano) { s += Math.min(10, c.n); if (c.n === 1) ases++; }
  const suave = ases > 0 && s + 10 <= 21;
  return { puntos: suave ? s + 10 : s, suave };
}
export const esBlackjack = mano => mano.length === 2 && total(mano).puntos === 21;

export class Blackjack {
  constructor(saldo = FICHAS_INICIALES, azar = Math.random) {
    this.saldo = saldo; this.azar = azar;
    this.apuesta = 0; this.fase = 'apuesta';   // 'apuesta' → 'jugador' → 'fin'
    this.jugador = []; this.croupier = []; this.mazo = [];
  }

  _barajar() {   // cuatro barajas, como en una mesa de verdad
    this.mazo = [];
    for (let b = 0; b < 4; b++) for (let p = 0; p < 4; p++) for (let n = 1; n <= 13; n++) this.mazo.push({ n, p });
    for (let i = this.mazo.length - 1; i > 0; i--) { const j = Math.floor(this.azar() * (i + 1)); [this.mazo[i], this.mazo[j]] = [this.mazo[j], this.mazo[i]]; }
  }
  _dar(para, oculta = false) {
    const carta = this.mazo.pop();
    this[para].push(carta);
    return { tipo: 'carta', para, carta, oculta };
  }

  get sinFichas() { return this.fase !== 'jugador' && this.saldo + this.apuesta < VALORES[0]; }
  get puedeDoblar() { return this.fase === 'jugador' && this.jugador.length === 2 && this.saldo >= this.apuesta; }

  apostar(v) {
    if (this.fase === 'jugador') return false;
    if (this.fase === 'fin') this.limpiar();
    if (v > this.saldo) return false;
    this.saldo -= v; this.apuesta += v;
    return true;
  }
  quitarApuesta() {
    if (this.fase === 'jugador') return;
    this.saldo += this.apuesta; this.apuesta = 0;
  }
  limpiar() { this.jugador = []; this.croupier = []; this.fase = 'apuesta'; }
  reiniciar() { this.limpiar(); this.saldo = FICHAS_INICIALES; this.apuesta = 0; }

  repartir() {
    if (this.fase === 'jugador' || !this.apuesta) return [];
    this.limpiar();
    if (this.mazo.length < 52) this._barajar();
    this.fase = 'jugador';
    const ev = [this._dar('jugador'), this._dar('croupier'), this._dar('jugador'), this._dar('croupier', true)];
    if (esBlackjack(this.jugador) || esBlackjack(this.croupier)) ev.push({ tipo: 'voltear' }, this._cerrar());
    return ev;
  }
  pedir() {
    if (this.fase !== 'jugador') return [];
    const ev = [this._dar('jugador')], p = total(this.jugador).puntos;
    if (p > 21) ev.push({ tipo: 'voltear' }, this._cerrar());
    else if (p === 21) ev.push(...this.plantarse());
    return ev;
  }
  doblar() {
    if (!this.puedeDoblar) return [];
    this.saldo -= this.apuesta; this.apuesta *= 2;
    const ev = [{ tipo: 'doblar' }, this._dar('jugador')];
    if (total(this.jugador).puntos > 21) ev.push({ tipo: 'voltear' }, this._cerrar());
    else ev.push(...this.plantarse());
    return ev;
  }
  plantarse() {
    if (this.fase !== 'jugador') return [];
    const ev = [{ tipo: 'voltear' }];
    while (total(this.croupier).puntos < 17) ev.push(this._dar('croupier'));
    ev.push(this._cerrar());
    return ev;
  }

  _cerrar() {
    const j = total(this.jugador).puntos, c = total(this.croupier).puntos, bj = esBlackjack(this.jugador), bc = esBlackjack(this.croupier);
    let resultado, pago;
    if (j > 21) { resultado = 'pasado'; pago = 0; }
    else if (bj && !bc) { resultado = 'blackjack'; pago = this.apuesta + Math.ceil(this.apuesta * 1.5 / 10) * 10; }   // paga 3 a 2
    else if (bc && !bj) { resultado = 'pierde'; pago = 0; }
    else if (c > 21 || j > c) { resultado = 'gana'; pago = this.apuesta * 2; }
    else if (j === c) { resultado = 'empate'; pago = this.apuesta; }
    else { resultado = 'pierde'; pago = 0; }
    const apostado = this.apuesta;
    this.saldo += pago; this.apuesta = 0; this.fase = 'fin';
    return { tipo: 'fin', resultado, pago, apostado };
  }
}
