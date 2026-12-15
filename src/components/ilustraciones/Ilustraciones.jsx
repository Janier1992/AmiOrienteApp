import React from 'react';

/**
 * Ilustraciones propias de AmiOriente (SVG en línea, sin descargas de red).
 * Lenguaje común: formas rellenas con esquinas redondeadas, sombra plana suave, el verde de la marca
 * (#16a34a / #0f8f45) y un acento cálido por categoría. Son decorativas: el texto de la pantalla ya nombra la
 * categoría, por eso van con aria-hidden.
 */
const base = { viewBox: '0 0 96 96', xmlns: 'http://www.w3.org/2000/svg', 'aria-hidden': true, focusable: 'false' };
const Sombra = ({ cy = 84, rx = 26 }) => <ellipse cx="48" cy={cy} rx={rx} ry="4" fill="#000" opacity=".1" />;

export const IlustracionRestaurante = (p) => (
  <svg {...base} {...p}>
    <Sombra rx={32} />
    <circle cx="48" cy="48" r="32" fill="#ffffff" stroke="#e5d7bd" strokeWidth="3" />
    <circle cx="48" cy="48" r="23" fill="#fef3c7" />
    {/* comida: arroz, aguacate, huevo y hojas */}
    <circle cx="48" cy="50" r="15" fill="#fde68a" />
    <ellipse cx="40" cy="46" rx="8" ry="6" fill="#fff" />
    <circle cx="40" cy="46" r="3.2" fill="#f59e0b" />
    <path d="M52 40c8 0 11 6 9 12-6 1-12-3-9-12z" fill="#16a34a" />
    <path d="M44 60c4-5 12-5 15 0-5 4-11 4-15 0z" fill="#ea580c" />
    {/* cubiertos */}
    <rect x="4" y="30" width="4" height="38" rx="2" fill="#94a3b8" />
    <path d="M2 24h8v8a4 4 0 0 1-8 0z" fill="#94a3b8" />
    <path d="M88 24c5 4 6 14 0 24l-3 0c-2-10-2-20 3-24z" fill="#94a3b8" />
    <rect x="85" y="46" width="4" height="22" rx="2" fill="#94a3b8" />
    {/* vapor */}
    <path d="M42 10c-3 3 3 5 0 9M50 8c-3 3 3 5 0 9M58 10c-3 3 3 5 0 9" fill="none" stroke="#cbd5e1" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);

export const IlustracionHotel = (p) => (
  <svg {...base} {...p}>
    <Sombra rx={30} />
    <rect x="22" y="14" width="52" height="68" rx="6" fill="#fcd34d" />
    <rect x="22" y="14" width="52" height="12" rx="6" fill="#f59e0b" />
    {[0, 1, 2, 3].map((r) => [0, 1, 2].map((c) => (
      <rect key={`${r}-${c}`} x={28 + c * 15} y={31 + r * 13} width="10" height="8" rx="2" fill={(r + c) % 3 === 0 ? '#fef9c3' : '#bfdbfe'} />
    )))}
    <path d="M34 82V70a14 14 0 0 1 28 0v12z" fill="#0f8f45" />
    <path d="M30 66h36l-4 8H34z" fill="#16a34a" />
    <circle cx="57" cy="76" r="1.6" fill="#fde68a" />
    <rect x="42" y="6" width="12" height="9" rx="2" fill="#16a34a" />
    <path d="M48 8v5M45.5 10.5h5" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const IlustracionRopa = (p) => (
  <svg {...base} {...p}>
    <Sombra rx={30} />
    <path d="M32 14l-22 14 9 14 9-5v43h40V37l9 5 9-14-22-14c-3 7-9 11-16 11s-13-4-16-11z" fill="#16a34a" />
    <path d="M32 14c3 7 9 11 16 11s13-4 16-11l4 2c-3 9-11 15-20 15s-17-6-20-15z" fill="#0f8f45" />
    <path d="M48 31v52" stroke="#ffffff" strokeOpacity=".55" strokeWidth="2" strokeDasharray="3 4" strokeLinecap="round" />
    <circle cx="48" cy="44" r="2.4" fill="#fff" />
    <circle cx="48" cy="58" r="2.4" fill="#fff" />
    <rect x="58" y="52" width="12" height="12" rx="2" fill="#34d37a" />
    <path d="M19 42l-9-14" stroke="#fff" strokeOpacity=".35" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const IlustracionFarmacia = (p) => (
  <svg {...base} {...p}>
    <Sombra rx={30} />
    <rect x="14" y="22" width="48" height="58" rx="10" fill="#ffffff" stroke="#cfe8d8" strokeWidth="3" />
    <rect x="14" y="22" width="48" height="14" rx="8" fill="#16a34a" />
    <path d="M38 44v22M27 55h22" stroke="#16a34a" strokeWidth="9" strokeLinecap="round" />
    <g transform="rotate(32 70 60)">
      <rect x="55" y="48" width="32" height="16" rx="8" fill="#f59e0b" />
      <path d="M71 48h8a8 8 0 0 1 0 16h-8z" fill="#ffffff" />
      <rect x="58" y="51" width="12" height="3" rx="1.5" fill="#fde68a" />
    </g>
    <circle cx="76" cy="30" r="5" fill="#34d37a" />
    <circle cx="68" cy="24" r="3" fill="#bbf7d0" />
  </svg>
);

export const IlustracionPapeleria = (p) => (
  <svg {...base} {...p}>
    <Sombra rx={30} />
    <rect x="18" y="12" width="46" height="68" rx="6" fill="#2563eb" />
    <rect x="22" y="12" width="42" height="68" rx="5" fill="#3b82f6" />
    <rect x="30" y="24" width="26" height="14" rx="3" fill="#dbeafe" />
    <path d="M32 46h22M32 54h22M32 62h14" stroke="#bfdbfe" strokeWidth="3" strokeLinecap="round" />
    {[0, 1, 2, 3, 4].map((i) => <circle key={i} cx="22" cy={22 + i * 14} r="3" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1.5" />)}
    <g transform="rotate(28 76 52)">
      <rect x="70" y="20" width="12" height="46" rx="2" fill="#f59e0b" />
      <rect x="70" y="20" width="12" height="9" rx="2" fill="#fb7185" />
      <rect x="70" y="29" width="12" height="3" fill="#94a3b8" />
      <path d="M70 66h12l-6 14z" fill="#fde68a" />
      <path d="M73 74h6l-3 6z" fill="#334155" />
    </g>
  </svg>
);

export const IlustracionPanaderia = (p) => (
  <svg {...base} {...p}>
    <Sombra rx={32} />
    <path d="M10 56c0-18 17-30 38-30s38 12 38 30c0 9-6 15-14 15H24c-8 0-14-6-14-15z" fill="#d97706" />
    <path d="M12 54c3-14 18-24 36-24s33 10 36 24c-6-8-20-12-36-12S18 46 12 54z" fill="#f59e0b" />
    <g stroke="#fde68a" strokeWidth="4" strokeLinecap="round" fill="none">
      <path d="M30 40l8 14M46 36l8 16M62 40l8 14" />
    </g>
    <path d="M18 66c10 4 50 4 60 0" stroke="#b45309" strokeWidth="3" strokeLinecap="round" fill="none" />
    {/* espiga de trigo */}
    <path d="M80 18c0 10-4 18-10 24" stroke="#16a34a" strokeWidth="2.4" strokeLinecap="round" fill="none" />
    {[0, 1, 2].map((i) => <ellipse key={i} cx={76 - i * 1.5} cy={20 + i * 7} rx="3" ry="5" transform={`rotate(-25 ${76 - i * 1.5} ${20 + i * 7})`} fill="#fbbf24" />)}
    {[0, 1].map((i) => <ellipse key={i} cx={84 - i * 1.5} cy={26 + i * 7} rx="3" ry="5" transform={`rotate(25 ${84 - i * 1.5} ${26 + i * 7})`} fill="#f59e0b" />)}
  </svg>
);

export const IlustracionSupermercado = (p) => (
  <svg {...base} {...p}>
    <Sombra rx={32} />
    {/* productos */}
    <rect x="24" y="14" width="14" height="30" rx="4" fill="#16a34a" />
    <rect x="27" y="8" width="8" height="8" rx="2" fill="#0f8f45" />
    <circle cx="52" cy="32" r="12" fill="#ef4444" />
    <path d="M52 20c0-5 4-7 7-7-1 4-3 7-7 7z" fill="#16a34a" />
    <path d="M62 24l14 10-8 12-14-8z" fill="#f59e0b" />
    <rect x="42" y="38" width="26" height="22" rx="4" fill="#fde68a" stroke="#f59e0b" strokeWidth="2" />
    {/* canasta */}
    <path d="M10 44h76l-8 36a6 6 0 0 1-6 5H24a6 6 0 0 1-6-5z" fill="#b45309" />
    <path d="M10 44h76l-2 8H12z" fill="#d97706" />
    <g stroke="#92400e" strokeWidth="2.4" strokeLinecap="round"><path d="M24 58l2 22M38 58v22M52 58v22M66 58l-2 22M80 58l-2 22" /><path d="M16 66h64M20 76h56" /></g>
    <path d="M24 44c0-10 8-16 24-16s24 6 24 16" fill="none" stroke="#92400e" strokeWidth="4" strokeLinecap="round" opacity=".0" />
  </svg>
);

export const IlustracionCultivador = (p) => (
  <svg {...base} {...p}>
    <Sombra rx={26} />
    <path d="M44 50C44 34 34 26 20 28c0 14 9 22 24 22z" fill="#16a34a" />
    <path d="M44 50C44 30 58 20 76 22c0 18-12 28-32 28z" fill="#34d37a" />
    <path d="M44 50C42 38 44 24 48 12c6 12 6 26-4 38z" fill="#22c55e" />
    <path d="M45 50c0-12-4-20-12-24" stroke="#0f8f45" strokeWidth="2" strokeLinecap="round" fill="none" />
    <path d="M44 50c2-10 8-18 20-22" stroke="#16a34a" strokeWidth="2" strokeLinecap="round" fill="none" />
    <path d="M26 54h38l-5 26a6 6 0 0 1-6 5H37a6 6 0 0 1-6-5z" fill="#c2410c" />
    <rect x="22" y="48" width="46" height="10" rx="5" fill="#ea580c" />
    <path d="M26 53h38" stroke="#7c2d12" strokeOpacity=".5" strokeWidth="3" strokeLinecap="round" />
    <circle cx="80" cy="30" r="9" fill="#fbbf24" />
    <path d="M80 15v4M80 41v4M65 30h4M91 30h4M69 19l3 3M88 38l3 3M91 19l-3 3M72 38l-3 3" stroke="#fbbf24" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);

export const IlustracionVeterinaria = (p) => (
  <svg {...base} {...p}>
    <Sombra rx={30} />
    <ellipse cx="48" cy="60" rx="20" ry="17" fill="#92400e" />
    <ellipse cx="48" cy="60" rx="14" ry="11" fill="#b45309" />
    <ellipse cx="22" cy="40" rx="8" ry="11" transform="rotate(-20 22 40)" fill="#92400e" />
    <ellipse cx="38" cy="26" rx="8" ry="11" transform="rotate(-6 38 26)" fill="#92400e" />
    <ellipse cx="58" cy="26" rx="8" ry="11" transform="rotate(6 58 26)" fill="#92400e" />
    <ellipse cx="74" cy="40" rx="8" ry="11" transform="rotate(20 74 40)" fill="#92400e" />
    <path d="M48 66c-5-6-10-3-10 1 0 5 6 8 10 11 4-3 10-6 10-11 0-4-5-7-10-1z" fill="#fbbf24" />
    <path d="M70 14l12 12" stroke="#16a34a" strokeWidth="6" strokeLinecap="round" />
    <circle cx="68" cy="12" r="4" fill="#16a34a" /><circle cx="74" cy="18" r="4" fill="#16a34a" />
    <circle cx="80" cy="24" r="4" fill="#16a34a" /><circle cx="84" cy="28" r="4" fill="#16a34a" />
  </svg>
);

export const IlustracionGeneral = (p) => (
  <svg {...base} {...p}>
    <Sombra rx={32} />
    <rect x="14" y="34" width="68" height="46" rx="4" fill="#fef3c7" />
    {/* toldo a rayas */}
    <path d="M10 22h76l6 18a9 9 0 0 1-18 0 9 9 0 0 1-18 0 9 9 0 0 1-18 0 9 9 0 0 1-18 0 9 9 0 0 1-18 0z" fill="#16a34a" />
    {[0, 1, 2, 3].map((i) => <path key={i} d={`M${22 + i * 19} 22h9l-1 18a9 9 0 0 1-9 0z`} fill="#ffffff" opacity=".9" />)}
    <rect x="22" y="48" width="26" height="20" rx="3" fill="#bfdbfe" />
    <path d="M22 58h26M35 48v20" stroke="#fff" strokeWidth="2" />
    <rect x="56" y="48" width="18" height="32" rx="3" fill="#0f8f45" />
    <circle cx="70" cy="64" r="1.8" fill="#fde68a" />
    <rect x="30" y="12" width="36" height="9" rx="4" fill="#f59e0b" />
    <path d="M38 16.5h20" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

/* ---- Turismo ---- */
export const IlustracionSitio = (p) => (
  <svg {...base} {...p}>
    <Sombra rx={32} />
    <rect x="12" y="40" width="72" height="40" rx="4" fill="#fde7c7" />
    <rect x="34" y="22" width="28" height="58" rx="3" fill="#fbd9a3" />
    <path d="M34 22l14-14 14 14z" fill="#b45309" />
    <path d="M48 0v8M44.5 3.5h7" stroke="#92400e" strokeWidth="2.4" strokeLinecap="round" transform="translate(0 2)" />
    <circle cx="48" cy="36" r="6" fill="#fff" stroke="#d97706" strokeWidth="2" />
    <path d="M48 32v4l3 2" stroke="#92400e" strokeWidth="1.6" strokeLinecap="round" fill="none" />
    <path d="M40 80V62a8 8 0 0 1 16 0v18z" fill="#92400e" />
    {[22, 70].map((x) => <path key={x} d={`M${x} 80V58a5 5 0 0 1 10 0v22z`} fill="#fef3c7" />)}
    <path d="M12 40l8-8h56l8 8z" fill="#c2410c" opacity=".85" />
  </svg>
);

export const IlustracionNaturaleza = (p) => (
  <svg {...base} {...p}>
    <Sombra rx={34} />
    <circle cx="70" cy="26" r="12" fill="#fbbf24" />
    <path d="M4 82L34 30l16 26 12-18 30 44z" fill="#16a34a" />
    <path d="M34 30l10 17-8 5-6-7-8 12z" fill="#ffffff" opacity=".85" />
    <path d="M62 38l10 17H52z" fill="#ffffff" opacity=".6" />
    <path d="M4 82l28-30 14 16 16-18 32 32z" fill="#0f8f45" />
    <g fill="#14532d"><path d="M20 78l5-14 5 14z" /><path d="M72 78l5-14 5 14z" /></g>
  </svg>
);

export const ILUSTRACIONES = {
  restaurante: IlustracionRestaurante,
  hotel: IlustracionHotel,
  ropa: IlustracionRopa,
  farmacia: IlustracionFarmacia,
  papeleria: IlustracionPapeleria,
  panaderia: IlustracionPanaderia,
  supermercado: IlustracionSupermercado,
  cultivador: IlustracionCultivador,
  veterinaria: IlustracionVeterinaria,
  general: IlustracionGeneral,
  sitio: IlustracionSitio,
  naturaleza: IlustracionNaturaleza,
};
