// Clima de cada escenario: hora del día, nubes, lluvia (o nevada), truenos, estrellas y aurora.
// Lo que eliges se guarda por escenario en este navegador.
import * as THREE from 'three';

export const HORAS = {
  original: 'Original',
  amanecer: 'Amanecer',
  dia: 'Día',
  atardecer: 'Atardecer',
  noche: 'Noche',
};

// Cómo se ve cada hora (cielo, luces y niebla)
const PRESETS = {
  amanecer: {
    exposicion: 0.95,
    cielo: { arriba: 0x3a5f9e, horizonte: 0xf2b38a, abajo: 0x6a7080, sol: [0.75, 0.07, -0.65], colorSol: 0xffb27a, intSol: 1.3, colorNubes: 0xffd8c8 },
    luz: { cielo: 0xc8d4ff, suelo: 0x7a6a5a, hemi: 1.15, sol: 0xffc49a, solInt: 2.2 },
    niebla: 0xd8b8a8, estrellas: 0.15,
  },
  dia: {
    exposicion: 0.9,
    cielo: { arriba: 0x2f6fc4, horizonte: 0xc3dbef, abajo: 0x7a8a9a, sol: [-0.35, 0.8, -0.45], colorSol: 0xfff6e0, intSol: 1.0, colorNubes: 0xffffff },
    luz: { cielo: 0xdbeaff, suelo: 0x6a6a55, hemi: 1.6, sol: 0xfff4e0, solInt: 3.0 },
    niebla: 0xc5d8e6, estrellas: 0,
  },
  atardecer: {
    exposicion: 0.85,
    cielo: { arriba: 0x24518f, horizonte: 0xe9b88c, abajo: 0x6a7f95, sol: [0.18, 0.1, -1], colorSol: 0xffc483, intSol: 1.5, colorNubes: 0xffe6cf },
    luz: { cielo: 0xd6e2ff, suelo: 0x8a7060, hemi: 1.4, sol: 0xffd0a0, solInt: 3.0 },
    niebla: 0xe6c3a0, estrellas: 0.2,
  },
  noche: {
    exposicion: 1.5,
    cielo: { arriba: 0x040815, horizonte: 0x121e36, abajo: 0x05070c, sol: [0.4, 0.3, -0.85], colorSol: 0xc8d8ff, intSol: 0.8, colorNubes: 0x1a2233 },
    luz: { cielo: 0x334466, suelo: 0x0a0c10, hemi: 0.55, sol: 0x9fb4ff, solInt: 0.7 },
    niebla: 0x0d172d, estrellas: 1,
  },
};

const clamp01 = v => Math.max(0, Math.min(1, v));
// qué tan "de tormenta" está el cielo (0 despejado, 1 tormenta)
export const tormenta = c => clamp01(c.lluvia * 0.9 + Math.max(0, c.nubes - 0.65) * 1.6);

export function climaInicial(def) { return { hora: 'original', ...def.clima }; }

export function cargarClima(def) {
  const todos = JSON.parse(localStorage.getItem('refugio_clima') || '{}');
  return { ...climaInicial(def), ...(todos[def.id] || {}) };
}
export function guardarClima(def, c) {
  const todos = JSON.parse(localStorage.getItem('refugio_clima') || '{}');
  todos[def.id] = c;
  localStorage.setItem('refugio_clima', JSON.stringify(todos));
}

// Junta el escenario + el clima elegido y devuelve los valores finales para el cielo, las luces y la niebla.
export function resolverClima(def, c) {
  const k = tormenta(c);
  const orig = c.hora === 'original';
  const p = orig ? null : PRESETS[c.hora];
  // en "Original" el escenario ya trae su propia tormenta: solo oscurecemos lo que agregues encima
  const kExtra = orig ? Math.max(0, k - tormenta(climaInicial(def))) : k;

  const base = orig ? def.cielo : { ...def.cielo, ...p.cielo };
  const luz = orig ? { ...def.luz } : { ...p.luz };
  const gris = new THREE.Color(0x4a525c);
  const col = (hex, f) => { const c0 = new THREE.Color(hex); const g = gris.clone().multiplyScalar(0.25 + 0.75 * c0.getHSL({}).l * 1.4); return c0.lerp(g, f); };

  const cielo = {
    arriba: col(base.arriba, kExtra * 0.75), horizonte: col(base.horizonte, kExtra * 0.75), abajo: col(base.abajo, kExtra * 0.6),
    sol: base.sol, colorSol: new THREE.Color(base.colorSol), intSol: base.intSol * (1 - kExtra),
    nubes: Math.max(c.nubes, c.lluvia * 0.95), colorNubes: col(base.colorNubes, kExtra * 0.85).multiplyScalar(1 - kExtra * 0.35),
    estrellas: c.estrellas ? (orig ? (def.cielo.estrellas > 0 ? 1 : 0) : p.estrellas) * (1 - k) : 0,
    aurora: c.aurora && (orig ? def.cielo.estrellas > 0 : c.hora === 'noche') ? 1 - k * 0.8 : 0,
    velNubes: orig ? (def.cielo.velNubes ?? 0.012) + kExtra * 0.02 : 0.01 + k * 0.025,
    nubesBajas: orig ? (def.cielo.nubesBajas ?? 0.12) - kExtra * 0.05 : 0.12 - k * 0.06,
  };
  luz.solInt *= 1 - 0.85 * kExtra;
  luz.hemi *= 1 - 0.35 * kExtra;

  let niebla;
  if (orig) {
    const [color, cerca, lejos] = def.niebla;
    niebla = [col(color, kExtra * 0.7), cerca * (1 - 0.7 * kExtra), lejos * (1 - 0.55 * kExtra)];
  } else {
    niebla = [col(p.niebla, k * 0.7), 30 - 26 * k, 380 - 290 * k];
  }
  const exposicion = (orig ? def.exposicion ?? 1 : p.exposicion) * (1 + 0.3 * kExtra);
  return { k, cielo, luz, niebla, exposicion, lluvia: c.lluvia, truenos: c.truenos };
}
