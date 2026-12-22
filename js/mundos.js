// Mundos en primera persona. Van después de los paisajes de siempre, que siguen igual (escenas.js).
import { construirCasino } from './casino.js';
import { construirCafe } from './cafe.js';
import { construirHotel } from './hotel.js';

const svg = s => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 60" preserveAspectRatio="xMidYMid slice">${s}</svg>`)}") center/cover`;

export const MUNDOS = [
  {
    id: 'casino', nombre: 'Casino', icono: '🎰', exposicion: 1.05, interior: true, sinClima: true, sinLluvia: true,
    fondo: svg('<rect width="120" height="60" fill="#4a1420"/><path d="M0 60V44Q60 18 120 44V60z" fill="#17684a"/><g transform="rotate(-9 50 34)"><rect x="40" y="18" width="19" height="27" rx="2" fill="#fbfaf5"/><text x="49.5" y="37" font-size="15" text-anchor="middle" fill="#c4161f">♥</text></g><g transform="rotate(9 68 34)"><rect x="59" y="18" width="19" height="27" rx="2" fill="#fbfaf5"/><text x="68.5" y="37" font-size="15" text-anchor="middle" fill="#16181d">♠</text></g><circle cx="94" cy="44" r="6" fill="#c23b3b" stroke="#fff" stroke-width="1.6" stroke-dasharray="3 2.3"/>'),
    clima: { nubes: 0, lluvia: 0, truenos: false, estrellas: false, aurora: false },
    cielo: { arriba: 0x05060a, horizonte: 0x0a0c14, abajo: 0x05060a, sol: [0, 1, 0], colorSol: 0xffffff, intSol: 0, nubes: 0, colorNubes: 0x111111, estrellas: 0, aurora: 0 },
    luz: { cielo: 0xffdcc0, suelo: 0xa0645a, hemi: 1.15, sol: 0xffe0b8, solInt: 0.5 }, dirSol: [0.4, 1, 0.9],
    niebla: [0x0a0c14, 40, 200], construir: construirCasino,
  },
  {
    id: 'cafe', nombre: 'Café', icono: '☕', exposicion: 1.0, interior: true,
    fondo: svg('<rect width="120" height="60" fill="#3d4a66"/><g fill="#ffd48a"><rect x="16" y="8" width="8" height="10"/><rect x="34" y="14" width="8" height="10"/><rect x="82" y="6" width="8" height="10"/><rect x="98" y="16" width="8" height="10"/></g><path d="M10 2l-4 13M30 24l-4 13M52 4l-4 13M74 20l-4 13M96 3l-4 13M112 26l-4 13" stroke="#c5d3ea" stroke-width="1.3" opacity=".7"/><path d="M0 48h120v12H0z" fill="#7a4f30"/><path d="M48 30h22v10a9 9 0 0 1-9 9h-4a9 9 0 0 1-9-9z" fill="#f3eee4"/><path d="M70 33h3a4.500 4.500 0 0 1 0 9h-3" stroke="#f3eee4" stroke-width="2.600" fill="none"/><path d="M55 26q-3-4 0-8M63 26q-3-4 0-8" stroke="#fff" stroke-width="1.500" fill="none" opacity=".8"/>'),
    clima: { nubes: 0.9, lluvia: 0.75, truenos: false, estrellas: false, aurora: false },
    cielo: { arriba: 0x39455c, horizonte: 0x76819a, abajo: 0x3a4150, sol: [0.4, 0.3, -0.8], colorSol: 0xc8d0e0, intSol: 0, nubes: 0.9, colorNubes: 0x5a6478, estrellas: 0, aurora: 0, velNubes: 0.02 },
    luz: { cielo: 0xfff0dc, suelo: 0x7a5a42, hemi: 0.9, sol: 0xd8e2ff, solInt: 0.55 }, dirSol: [-0.5, 0.7, -1],
    niebla: [0x5d6880, 14, 75], construir: construirCafe,
  },
  {
    id: 'hotel', nombre: 'Hotel', icono: '🏨', exposicion: 0.95, interior: true,
    fondo: svg('<defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a4d86"/><stop offset=".65" stop-color="#f0a27c"/></linearGradient></defs><rect width="120" height="60" fill="url(#a)"/><circle cx="66" cy="33" r="7" fill="#ffe2b0"/><rect y="35" width="120" height="25" fill="#2c6378"/><path d="M22 60V20h12v40M88 60V14h11v46M102 60V25h10v35" fill="#5b5166"/><g fill="#ffd48a"><path d="M25 25h2v3h-2zM29 32h2v3h-2zM91 20h2v3h-2zM95 28h2v3h-2zM105 31h2v3h-2z"/></g><path d="M0 46h120M8 46v14M30 46v14M52 46v14M74 46v14M96 46v14M116 46v14" stroke="#23262c" stroke-width="2.200"/><path d="M0 0h13q-3 30 0 60H0zM120 0h-13q3 30 0 60h13z" fill="#cfd8df"/>'),
    clima: { nubes: 0.35, lluvia: 0, truenos: false, estrellas: true, aurora: false },
    cielo: { arriba: 0x2c4180, horizonte: 0xf0a27c, abajo: 0x5a5a70, sol: [0.12, 0.07, -1], colorSol: 0xffb980, intSol: 1.4, nubes: 0.35, colorNubes: 0xf2b8a0, estrellas: 0, aurora: 0, velNubes: 0.008 },
    luz: { cielo: 0xffeadb, suelo: 0x8a6a55, hemi: 0.95, sol: 0xffc79c, solInt: 0.9 }, dirSol: [0.25, 0.6, -1],
    niebla: [0xe0a489, 140, 780], construir: construirHotel,
  },
];
