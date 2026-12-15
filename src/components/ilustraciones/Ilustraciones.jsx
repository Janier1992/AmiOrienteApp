import React from 'react';

/**
 * Ilustraciones propias de AmiOriente (SVG en línea, sin descargas de red).
 *
 * Estilo «3D suave»: la luz viene de arriba a la izquierda; cada objeto lleva degradado de volumen, brillo
 * especular, sombra de contacto y detalles de material (migas, tejido, cristal, metal). Así se leen como objetos
 * reales y no como íconos de línea. Son decorativas: el texto de la pantalla ya nombra la categoría, por eso van
 * con aria-hidden. Las definiciones (degradados) llevan ids propios de cada ilustración.
 */
const base = { viewBox: '0 0 96 96', xmlns: 'http://www.w3.org/2000/svg', 'aria-hidden': true, focusable: 'false' };

/** Degradado lineal: c = lista de colores (o [color, desplazamiento]); v = vertical, h = horizontal, si no, diagonal. */
const G = ({ id, c, v, h }) => (
  <linearGradient id={id} x1="0" y1="0" x2={v ? 0 : 1} y2={h ? 0 : 1}>
    {c.map((col, i) => <stop key={i} offset={c.length === 1 ? 0 : i / (c.length - 1)} stopColor={col} />)}
  </linearGradient>
);
const Suelo = ({ cx = 48, cy = 85, rx = 30, o = 0.22 }) => (
  <>
    <ellipse cx={cx} cy={cy} rx={rx} ry="4.2" fill="#0f172a" opacity={o * 0.5} />
    <ellipse cx={cx} cy={cy - 0.5} rx={rx * 0.7} ry="2.6" fill="#0f172a" opacity={o} />
  </>
);
const Brillo = (props) => <ellipse fill="#fff" opacity=".55" {...props} />;

/* ============================== RESTAURANTE ============================== */
export const IlustracionRestaurante = (p) => (
  <svg {...base} {...p}>
    <defs>
      <G id="rs-plato" c={['#ffffff', '#e8ecf1']} />
      <G id="rs-borde" c={['#f8fafc', '#cbd5e1']} v />
      <G id="rs-metal" c={['#e2e8f0', '#94a3b8', '#cbd5e1']} h />
      <radialGradient id="rs-yema" cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#fde047" /><stop offset="1" stopColor="#f59e0b" /></radialGradient>
      <G id="rs-arroz" c={['#fffbeb', '#fde68a']} />
      <G id="rs-aguacate" c={['#86efac', '#16a34a']} />
    </defs>
    <Suelo cy={84} rx={32} />
    {/* cubiertos */}
    <g>
      <rect x="6" y="34" width="5" height="40" rx="2.5" fill="url(#rs-metal)" />
      <path d="M4 22h9v11a4.5 4.5 0 0 1-9 0z" fill="url(#rs-metal)" />
      <path d="M6 24v8M8.5 24v8M11 24v8" stroke="#64748b" strokeWidth=".8" opacity=".5" />
      <path d="M86 20c6 5 7 18 1 30h-3c-3-11-3-23 2-30z" fill="url(#rs-metal)" />
      <rect x="83.5" y="48" width="5" height="26" rx="2.5" fill="url(#rs-metal)" />
    </g>
    {/* plato en perspectiva */}
    <ellipse cx="48" cy="58" rx="33" ry="22" fill="#0f172a" opacity=".12" />
    <ellipse cx="48" cy="54" rx="33" ry="22" fill="url(#rs-borde)" />
    <ellipse cx="48" cy="54" rx="26" ry="17" fill="url(#rs-plato)" stroke="#d6dde6" strokeWidth="1" />
    {/* arroz */}
    <path d="M30 56c0-8 9-12 18-12s16 4 16 11c0 6-8 9-17 9s-17-2-17-8z" fill="url(#rs-arroz)" />
    <g fill="#fff" opacity=".9"><ellipse cx="38" cy="52" rx="2" ry=".9" transform="rotate(-20 38 52)" /><ellipse cx="46" cy="49" rx="2" ry=".9" /><ellipse cx="55" cy="52" rx="2" ry=".9" transform="rotate(25 55 52)" /><ellipse cx="42" cy="57" rx="2" ry=".9" transform="rotate(10 42 57)" /></g>
    {/* aguacate */}
    <path d="M55 42c8 0 11 6 8 13-6 2-13-2-12-8 0-3 1-5 4-5z" fill="url(#rs-aguacate)" />
    <ellipse cx="58" cy="49" rx="3" ry="3.6" fill="#a16207" />
    <Brillo cx="55" cy="45" rx="2" ry="1" />
    {/* huevo frito */}
    <path d="M30 46c2-6 11-7 14-2 4-1 7 3 5 7-2 4-9 5-13 3-5 1-9-3-6-8z" fill="#ffffff" stroke="#e5e7eb" strokeWidth=".8" />
    <circle cx="38" cy="48" r="4.6" fill="url(#rs-yema)" />
    <Brillo cx="36.5" cy="46.5" rx="1.6" ry="1" />
    {/* plátano maduro */}
    <ellipse cx="46" cy="62" rx="6.5" ry="3" fill="#f59e0b" transform="rotate(-8 46 62)" />
    <path d="M41 62c3 2 8 2 11-1" stroke="#b45309" strokeWidth="1" fill="none" opacity=".7" />
    {/* vapor */}
    <path d="M38 24c-3 3 3 5 0 9M48 20c-3 3 3 5 0 9M58 24c-3 3 3 5 0 9" fill="none" stroke="#cbd5e1" strokeWidth="2.2" strokeLinecap="round" opacity=".85" />
  </svg>
);

/* ================================ HOTEL ================================ */
export const IlustracionHotel = (p) => (
  <svg {...base} {...p}>
    <defs>
      <G id="ht-frente" c={['#fde68a', '#f59e0b']} v />
      <G id="ht-lado" c={['#f59e0b', '#b45309']} v />
      <G id="ht-vidrio" c={['#bfdbfe', '#60a5fa']} />
      <G id="ht-luz" c={['#fef9c3', '#fbbf24']} v />
      <G id="ht-techo" c={['#22c55e', '#0f8f45']} v />
    </defs>
    <Suelo cx={50} cy={86} rx={32} />
    {/* cara lateral */}
    <path d="M66 20l14 6v56l-14 4z" fill="url(#ht-lado)" />
    {/* frente */}
    <rect x="16" y="18" width="50" height="68" rx="3" fill="url(#ht-frente)" />
    <path d="M16 18h50l14 8H30z" fill="#fff" opacity=".35" />
    <rect x="16" y="18" width="50" height="6" rx="3" fill="#fff" opacity=".4" />
    {/* ventanas */}
    {[0, 1, 2, 3].map((r) => [0, 1, 2].map((c) => {
      const encendida = (r * 3 + c) % 4 === 1;
      return (
        <g key={`${r}-${c}`}>
          <rect x={21 + c * 15} y={28 + r * 12.5} width="10" height="8.5" rx="1.5" fill={encendida ? 'url(#ht-luz)' : 'url(#ht-vidrio)'} stroke="#92400e" strokeOpacity=".35" strokeWidth=".8" />
          <path d={`M${22 + c * 15} ${29 + r * 12.5}l5 0-5 4z`} fill="#fff" opacity=".5" />
        </g>
      );
    }))}
    {[0, 1, 2, 3].map((r) => <rect key={r} x="68" y={32 + r * 12.5} width="9" height="2.4" rx="1" fill="#78350f" opacity=".35" transform={`skewY(${(77 - 68) / 14 * 0})`} />)}
    {/* entrada con toldo */}
    <path d="M24 86V70a10 10 0 0 1 20 0v16z" fill="#14532d" />
    <path d="M26 86V71a8 8 0 0 1 16 0v15z" fill="#bfdbfe" opacity=".9" />
    <path d="M34 63v23" stroke="#14532d" strokeWidth="1.2" />
    <path d="M18 62h32l-3 8H21z" fill="url(#ht-techo)" />
    <path d="M18 62h32l-1 2.6H19z" fill="#fff" opacity=".35" />
    {/* letrero */}
    <rect x="26" y="9" width="24" height="9" rx="3" fill="#16a34a" />
    <rect x="26" y="9" width="24" height="3.6" rx="1.8" fill="#fff" opacity=".3" />
    {[31, 38, 45].map((x) => <path key={x} d={`M${x} 11.2l1.1 2.3 2.5.3-1.8 1.7.5 2.5-2.3-1.2-2.3 1.2.5-2.5-1.8-1.7 2.5-.3z`} fill="#fef08a" />)}
  </svg>
);

/* ================================= ROPA ================================= */
export const IlustracionRopa = (p) => (
  <svg {...base} {...p}>
    <defs>
      <G id="rp-tela" c={['#4ade80', '#16a34a', '#0f8f45']} />
      <G id="rp-manga" c={['#22c55e', '#0f8f45']} />
      <G id="rp-percha" c={['#fde68a', '#b45309']} />
    </defs>
    <Suelo rx={28} cy={86} />
    {/* percha */}
    <path d="M48 6c-3 0-5 2-5 4.5 0 1.5 1 2.5 3 3.5" fill="none" stroke="url(#rp-percha)" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M46 14L18 28h60L50 14z" fill="none" stroke="url(#rp-percha)" strokeWidth="2" strokeLinejoin="round" opacity=".0" />
    {/* camisa */}
    <path d="M33 20l-22 12 8 15 9-5v40h40V42l9 5 8-15-22-12c-3 6-9 9-16 9s-13-3-16-9z" fill="url(#rp-tela)" />
    {/* mangas */}
    <path d="M33 20l-22 12 8 15 9-5z" fill="url(#rp-manga)" />
    <path d="M63 20l22 12-8 15-9-5z" fill="#0f8f45" />
    {/* pliegues de luz y sombra */}
    <path d="M30 48l2 36" stroke="#fff" strokeOpacity=".22" strokeWidth="3" strokeLinecap="round" />
    <path d="M64 46l-2 38" stroke="#14532d" strokeOpacity=".28" strokeWidth="3" strokeLinecap="round" />
    <path d="M19 47l9-5v8" fill="none" stroke="#14532d" strokeOpacity=".25" strokeWidth="1.6" />
    {/* cuello y botonadura */}
    <path d="M33 20c3 6 9 9 15 9s12-3 15-9l-4-2c-2 4-6 6-11 6s-9-2-11-6z" fill="#fff" />
    <path d="M33 20c3 6 9 9 15 9l-1-6c-5 0-9-2-11-6z" fill="#e2e8f0" />
    <path d="M48 29v55" stroke="#bbf7d0" strokeOpacity=".7" strokeWidth="1.4" strokeDasharray="2 2.4" />
    {[38, 50, 62, 74].map((y) => (
      <g key={y}><circle cx="48" cy={y} r="2.5" fill="#f0fdf4" stroke="#bbf7d0" strokeWidth=".8" /><circle cx="47.4" cy={y - 0.5} r=".6" fill="#16a34a" /><circle cx="48.6" cy={y - 0.5} r=".6" fill="#16a34a" /></g>
    ))}
    {/* bolsillo */}
    <path d="M55 46h9v10l-4.5 3L55 56z" fill="#0f8f45" />
    <path d="M55 46h9" stroke="#bbf7d0" strokeWidth="1.2" />
    <Brillo cx="26" cy="30" rx="4" ry="1.4" transform="rotate(-28 26 30)" opacity=".4" />
  </svg>
);

/* ============================== FARMACIA ============================== */
export const IlustracionFarmacia = (p) => (
  <svg {...base} {...p}>
    <defs>
      <G id="fm-vidrio" c={['#fbbf24', '#d97706', '#b45309']} h />
      <G id="fm-tapa" c={['#ffffff', '#cbd5e1']} h />
      <G id="fm-caja" c={['#ffffff', '#e2e8f0']} />
      <G id="fm-cruz" c={['#4ade80', '#16a34a']} v />
      <G id="fm-capsula" c={['#fb7185', '#e11d48']} v />
    </defs>
    <Suelo cx={50} cy={86} rx={34} />
    {/* caja con cruz */}
    <path d="M12 30l30-6 4 56-30 6z" fill="#0f172a" opacity=".1" transform="translate(2 2)" />
    <path d="M10 28l32-6v58l-32 6z" fill="url(#fm-caja)" stroke="#d1d9e2" strokeWidth="1" />
    <path d="M42 22l8 3v58l-8-3z" fill="#cbd5e1" />
    <path d="M10 28l32-6 8 3-32 6z" fill="#fff" />
    <path d="M26 40v22M17 51h18" stroke="url(#fm-cruz)" strokeWidth="8" strokeLinecap="round" transform="rotate(-6 26 51)" />
    <Brillo cx="16" cy="36" rx="3" ry="1" />
    {/* frasco */}
    <rect x="52" y="34" width="28" height="48" rx="8" fill="url(#fm-vidrio)" />
    <rect x="52" y="34" width="28" height="48" rx="8" fill="none" stroke="#7c2d12" strokeOpacity=".3" />
    <rect x="52" y="52" width="28" height="22" fill="#fff" />
    <path d="M60 58h12M60 63h12M60 68h8" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" />
    <path d="M66 54v0" stroke="#16a34a" strokeWidth="1" />
    <rect x="51" y="22" width="30" height="14" rx="4" fill="url(#fm-tapa)" stroke="#cbd5e1" strokeWidth="1" />
    <path d="M55 24v10M60 24v10M65 24v10M70 24v10M75 24v10" stroke="#94a3b8" strokeWidth=".8" opacity=".6" />
    <path d="M57 36c-2 8-2 22 0 32" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" opacity=".5" />
    {/* cápsulas */}
    <g transform="rotate(-24 78 28)">
      <rect x="64" y="22" width="30" height="12" rx="6" fill="url(#fm-capsula)" />
      <path d="M79 22h9a6 6 0 0 1 0 12h-9z" fill="#fff" />
      <path d="M68 25c4-1 8-1 10 0" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".6" />
    </g>
    <circle cx="86" cy="62" r="3.2" fill="#fff" stroke="#cbd5e1" /><circle cx="86" cy="62" r="1" fill="#e2e8f0" />
  </svg>
);

/* ============================== PAPELERÍA ============================== */
export const IlustracionPapeleria = (p) => (
  <svg {...base} {...p}>
    <defs>
      <G id="pp-cuaderno" c={['#60a5fa', '#2563eb', '#1d4ed8']} />
      <G id="pp-hoja" c={['#ffffff', '#e2e8f0']} v />
      <G id="pp-lapiz" c={['#fbbf24', '#d97706']} h />
      <G id="pp-regla" c={['#fde68a', '#f59e0b']} h />
    </defs>
    <Suelo cx={46} cy={86} rx={32} />
    {/* hojas */}
    <path d="M20 14h44a4 4 0 0 1 4 4v62a4 4 0 0 1-4 4H20z" fill="#fff" stroke="#cbd5e1" />
    <path d="M24 12h44a4 4 0 0 1 4 4v62a4 4 0 0 1-4 4H24z" fill="url(#pp-cuaderno)" />
    <path d="M24 12h44a4 4 0 0 1 4 4v8H24z" fill="#fff" opacity=".25" />
    <rect x="34" y="22" width="28" height="16" rx="3" fill="#eff6ff" />
    <path d="M38 28h20M38 33h13" stroke="#3b82f6" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M32 50h32M32 58h32M32 66h22" stroke="#bfdbfe" strokeOpacity=".7" strokeWidth="2" strokeLinecap="round" />
    {/* espiral */}
    {[0, 1, 2, 3, 4, 5].map((i) => (
      <g key={i}>
        <ellipse cx="24" cy={20 + i * 11} rx="5" ry="2.6" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.2" />
        <ellipse cx="22.6" cy={19.6 + i * 11} rx="2" ry="1" fill="#fff" opacity=".8" />
      </g>
    ))}
    {/* lápiz */}
    <g transform="rotate(24 76 52)">
      <rect x="70" y="18" width="12" height="46" fill="url(#pp-lapiz)" />
      <path d="M76 18v46" stroke="#fff" strokeOpacity=".35" strokeWidth="1.6" />
      <path d="M70 64h12l-6 14z" fill="#fde7c1" />
      <path d="M73.2 72h5.6L76 78z" fill="#1e293b" />
      <rect x="70" y="14" width="12" height="6" rx="2" fill="#94a3b8" />
      <rect x="70" y="8" width="12" height="7" rx="3" fill="#fb7185" />
    </g>
    {/* regla */}
    <g transform="rotate(-8 50 84)"><rect x="30" y="80" width="40" height="7" rx="1.6" fill="url(#pp-regla)" /><path d="M35 80v3M40 80v4.5M45 80v3M50 80v4.5M55 80v3M60 80v4.5M65 80v3" stroke="#92400e" strokeWidth=".8" /></g>
  </svg>
);

/* ============================== PANADERÍA ============================== */
export const IlustracionPanaderia = (p) => (
  <svg {...base} {...p}>
    <defs>
      <G id="pn-corteza" c={['#fbbf24', '#d97706', '#92400e']} />
      <G id="pn-miga" c={['#fef3c7', '#fde68a']} />
      <G id="pn-tabla" c={['#d6a35c', '#a16207']} v />
    </defs>
    <Suelo cy={86} rx={34} />
    <rect x="8" y="66" width="80" height="14" rx="5" fill="url(#pn-tabla)" />
    <path d="M10 70h76" stroke="#fff" strokeOpacity=".25" strokeWidth="1.5" />
    <path d="M20 72h20M52 75h24" stroke="#7c2d12" strokeOpacity=".3" strokeWidth="1" strokeLinecap="round" />
    {/* pan */}
    <path d="M10 56c0-17 17-29 38-29s38 12 38 29c0 6-4 11-11 11H21c-7 0-11-5-11-11z" fill="url(#pn-corteza)" />
    <path d="M14 52c4-13 18-21 34-21s30 8 34 21c-8-8-20-12-34-12S22 44 14 52z" fill="#fde68a" opacity=".55" />
    {/* cortes de la masa */}
    {[[28, 40, 36, 56], [44, 36, 52, 56], [60, 40, 68, 56]].map(([x1, y1, x2, y2], i) => (
      <g key={i}><path d={`M${x1} ${y1}Q${(x1 + x2) / 2 + 4} ${(y1 + y2) / 2 - 3} ${x2} ${y2}`} stroke="#fef3c7" strokeWidth="5.5" strokeLinecap="round" fill="none" /><path d={`M${x1 + 1} ${y1 + 1}Q${(x1 + x2) / 2 + 5} ${(y1 + y2) / 2 - 2} ${x2 + 1} ${y2 + 1}`} stroke="#b45309" strokeWidth="1.2" strokeLinecap="round" fill="none" opacity=".6" /></g>
    ))}
    {/* harina y brillo */}
    <g fill="#fff" opacity=".85">{[[24, 46], [34, 36], [50, 32], [64, 36], [74, 46], [58, 44], [40, 50]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 2 ? 0.8 : 1.2} />)}</g>
    <Brillo cx="30" cy="34" rx="9" ry="2" transform="rotate(-22 30 34)" opacity=".4" />
    {/* espiga */}
    <path d="M82 12c0 9-3 17-9 22" stroke="#65a30d" strokeWidth="2" strokeLinecap="round" fill="none" />
    {[0, 1, 2].map((i) => <ellipse key={`l${i}`} cx={77 - i * 1.6} cy={16 + i * 7} rx="2.6" ry="4.6" transform={`rotate(-28 ${77 - i * 1.6} ${16 + i * 7})`} fill="#fbbf24" stroke="#d97706" strokeWidth=".6" />)}
    {[0, 1].map((i) => <ellipse key={`r${i}`} cx={85 - i * 1.6} cy={21 + i * 7} rx="2.6" ry="4.6" transform={`rotate(28 ${85 - i * 1.6} ${21 + i * 7})`} fill="#f59e0b" stroke="#d97706" strokeWidth=".6" />)}
  </svg>
);

/* ============================ SUPERMERCADO ============================ */
export const IlustracionSupermercado = (p) => (
  <svg {...base} {...p}>
    <defs>
      <G id="sm-mimbre" c={['#e3a867', '#b9722f', '#8a4f1e']} v />
      <G id="sm-leche" c={['#ffffff', '#dbeafe']} h />
      <radialGradient id="sm-manzana" cx=".35" cy=".3" r=".85"><stop offset="0" stopColor="#fca5a5" /><stop offset="1" stopColor="#dc2626" /></radialGradient>
      <G id="sm-lechuga" c={['#bef264', '#4d7c0f']} />
      <G id="sm-pan" c={['#fcd34d', '#c2410c']} />
    </defs>
    <Suelo cy={87} rx={34} />
    {/* contenido */}
    <rect x="24" y="10" width="16" height="34" rx="2.6" fill="url(#sm-leche)" stroke="#bfdbfe" strokeWidth="1" />
    <path d="M24 10l8-5 8 5z" fill="#e0f2fe" stroke="#bfdbfe" strokeWidth="1" />
    <rect x="25" y="20" width="14" height="12" rx="1" fill="#3b82f6" opacity=".85" /><path d="M28 26h8" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
    <path d="M44 44c-7-2-10-10-6-16 5-2 11 3 11 9 0 3-2 6-5 7z" fill="url(#sm-lechuga)" />
    <path d="M44 44c-3-6-3-12 0-17" stroke="#365314" strokeOpacity=".4" strokeWidth="1" fill="none" />
    <ellipse cx="62" cy="34" rx="14" ry="6" fill="url(#sm-pan)" transform="rotate(-18 62 34)" />
    <path d="M54 33l3-4M62 31l3-4M70 29l3-4" stroke="#fef3c7" strokeWidth="2.2" strokeLinecap="round" />
    <circle cx="52" cy="44" r="11" fill="url(#sm-manzana)" />
    <path d="M52 34c0-4 2-6 5-7" stroke="#14532d" strokeWidth="1.8" strokeLinecap="round" fill="none" /><path d="M54 33c3-4 6-3 8-1-3 3-6 3-8 1z" fill="#22c55e" />
    <Brillo cx="47" cy="40" rx="3" ry="1.6" transform="rotate(-30 47 40)" />
    {/* canasta */}
    <path d="M8 46h80l-8 36a7 7 0 0 1-7 6H23a7 7 0 0 1-7-6z" fill="url(#sm-mimbre)" />
    <path d="M8 46h80l-2 8H10z" fill="#f3c08a" />
    <path d="M8 46h80" stroke="#7c4a1c" strokeWidth="1.6" />
    {/* tejido */}
    <g stroke="#6b3a14" strokeOpacity=".55" strokeWidth="1.8" strokeLinecap="round">
      <path d="M22 58l3 26M34 58v28M46 58v28M58 58v28M70 58l-3 26M82 58l-3 26" />
    </g>
    <g stroke="#f3c08a" strokeOpacity=".7" strokeWidth="1.4" strokeLinecap="round" fill="none">
      <path d="M14 64h68M17 74h62M20 83h56" />
    </g>
    {/* asas */}
    <path d="M18 46c0-16 8-24 30-24" fill="none" stroke="#8a4f1e" strokeWidth="3" strokeLinecap="round" opacity="0" />
  </svg>
);

/* ============================== CULTIVADOR ============================== */
export const IlustracionCultivador = (p) => (
  <svg {...base} {...p}>
    <defs>
      <G id="cv-hoja1" c={['#86efac', '#16a34a']} />
      <G id="cv-hoja2" c={['#4ade80', '#15803d']} />
      <G id="cv-barro" c={['#f97316', '#c2410c', '#9a3412']} h />
      <G id="cv-tierra" c={['#78350f', '#451a03']} v />
      <radialGradient id="cv-sol" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#fde047" /><stop offset="1" stopColor="#fde047" stopOpacity="0" /></radialGradient>
    </defs>
    <circle cx="78" cy="22" r="18" fill="url(#cv-sol)" opacity=".85" />
    <circle cx="78" cy="22" r="8" fill="#fbbf24" />
    <Suelo cy={86} rx={24} />
    {/* planta */}
    <path d="M48 60C48 42 36 32 18 34c0 18 11 28 30 26z" fill="url(#cv-hoja1)" />
    <path d="M48 60c0-22 14-32 34-30 0 21-13 32-34 30z" fill="url(#cv-hoja2)" />
    <path d="M48 58C44 44 46 28 52 12c8 14 7 32-4 46z" fill="#4ade80" />
    <path d="M48 58C46 44 48 28 52 12" stroke="#14532d" strokeOpacity=".4" strokeWidth="1.2" fill="none" />
    <path d="M47 59c-2-10-8-18-24-22M49 58c3-9 10-15 24-19" stroke="#14532d" strokeOpacity=".35" strokeWidth="1.2" fill="none" />
    <Brillo cx="30" cy="42" rx="4" ry="1.4" transform="rotate(-35 30 42)" opacity=".45" />
    <Brillo cx="66" cy="40" rx="4" ry="1.4" transform="rotate(35 66 40)" opacity=".4" />
    {/* maceta */}
    <path d="M26 62h44l-6 22a7 7 0 0 1-7 5H39a7 7 0 0 1-7-5z" fill="url(#cv-barro)" />
    <rect x="22" y="56" width="52" height="11" rx="5" fill="#fb923c" />
    <rect x="22" y="56" width="52" height="4" rx="2" fill="#fff" opacity=".3" />
    <ellipse cx="48" cy="58" rx="22" ry="3" fill="url(#cv-tierra)" />
    <path d="M32 68c1 6 3 14 6 18" stroke="#fff" strokeOpacity=".3" strokeWidth="2.4" strokeLinecap="round" />
    {/* brote pequeño */}
    <path d="M82 80c-1-6-6-9-12-8 0 6 5 10 12 8zM82 80c0-6 4-9 10-9 0 6-4 9-10 9z" fill="#22c55e" />
  </svg>
);

/* ============================== VETERINARIA ============================== */
export const IlustracionVeterinaria = (p) => (
  <svg {...base} {...p}>
    <defs>
      <G id="vt-pelo" c={['#d6a35c', '#a16207', '#78350f']} />
      <G id="vt-oreja" c={['#92400e', '#451a03']} />
      <radialGradient id="vt-nariz" cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#64748b" /><stop offset="1" stopColor="#0f172a" /></radialGradient>
      <G id="vt-hueso" c={['#ffffff', '#e2e8f0']} />
    </defs>
    <Suelo cy={87} rx={32} />
    {/* perro */}
    <path d="M18 34c-8 4-11 18-6 30 6-2 10-12 11-22z" fill="url(#vt-oreja)" />
    <path d="M78 34c8 4 11 18 6 30-6-2-10-12-11-22z" fill="url(#vt-oreja)" />
    <path d="M22 44c0-18 12-28 26-28s26 10 26 28c0 18-10 32-26 32S22 62 22 44z" fill="url(#vt-pelo)" />
    <path d="M48 17c8 0 10 14 6 26h-12c-4-12-2-26 6-26z" fill="#fef3c7" opacity=".85" />
    <path d="M36 62c3 8 9 12 12 12s9-4 12-12c-4-4-8-6-12-6s-8 2-12 6z" fill="#fde68a" />
    {/* cara */}
    <ellipse cx="38" cy="44" rx="4.4" ry="5" fill="#fff" /><ellipse cx="58" cy="44" rx="4.4" ry="5" fill="#fff" />
    <circle cx="38.6" cy="44.6" r="3" fill="#1e293b" /><circle cx="57.4" cy="44.6" r="3" fill="#1e293b" />
    <circle cx="39.6" cy="43.4" r="1" fill="#fff" /><circle cx="58.4" cy="43.4" r="1" fill="#fff" />
    <path d="M38 36c2-2 5-2 7 0M51 36c2-2 5-2 7 0" stroke="#78350f" strokeWidth="2" strokeLinecap="round" fill="none" />
    <path d="M42 56h12c0 5-3 8-6 8s-6-3-6-8z" fill="url(#vt-nariz)" />
    <Brillo cx="45.5" cy="57.4" rx="2.2" ry="1" />
    <path d="M48 63v5M42 68c3 3 9 3 12 0" stroke="#78350f" strokeWidth="1.8" strokeLinecap="round" fill="none" />
    <path d="M50 68c1 5 5 6 7 3" fill="#fb7185" />
    <Brillo cx="34" cy="28" rx="5" ry="2" transform="rotate(-28 34 28)" opacity=".35" />
    {/* hueso */}
    <g transform="rotate(-12 48 84)">
      <rect x="28" y="80" width="40" height="7" rx="3.5" fill="url(#vt-hueso)" stroke="#cbd5e1" strokeWidth=".8" />
      {[[27, 80], [27, 87], [69, 80], [69, 87]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4" fill="url(#vt-hueso)" stroke="#cbd5e1" strokeWidth=".8" />)}
    </g>
  </svg>
);

/* ================================ GENERAL ================================ */
export const IlustracionGeneral = (p) => (
  <svg {...base} {...p}>
    <defs>
      <G id="gn-pared" c={['#fff7e6', '#fcd9a0']} v />
      <G id="gn-verde" c={['#22c55e', '#0f8f45']} v />
      <G id="gn-vidrio" c={['#e0f2fe', '#7dd3fc']} />
      <G id="gn-puerta" c={['#15803d', '#14532d']} h />
    </defs>
    <Suelo cy={86} rx={34} />
    <rect x="12" y="36" width="72" height="48" rx="3" fill="url(#gn-pared)" />
    <path d="M84 36l5 3v43l-5 4z" fill="#d6a35c" />
    {/* toldo */}
    <path d="M8 24h80l5 16a8.6 8.6 0 0 1-17.2 0 8.6 8.6 0 0 1-17.2 0 8.6 8.6 0 0 1-17.2 0 8.6 8.6 0 0 1-17.2 0 8.6 8.6 0 0 1-17.2 0z" fill="#fff" />
    {[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M${8 + i * 17.2} 24h8.6l-.2 16a8.6 8.6 0 0 1-8.2 0z`} fill="url(#gn-verde)" />)}
    <path d="M8 24h80l1.6 5H6.4z" fill="#fff" opacity=".3" />
    {/* vitrina */}
    <rect x="18" y="50" width="30" height="22" rx="2.5" fill="url(#gn-vidrio)" stroke="#fff" strokeWidth="2" />
    <path d="M20 52l12 0-12 10z" fill="#fff" opacity=".55" />
    <g><rect x="22" y="64" width="6" height="8" rx="1" fill="#f59e0b" /><rect x="30" y="60" width="6" height="12" rx="1" fill="#16a34a" /><rect x="38" y="66" width="7" height="6" rx="1" fill="#ef4444" /></g>
    {/* puerta */}
    <rect x="56" y="50" width="20" height="34" rx="2.5" fill="url(#gn-puerta)" />
    <rect x="59" y="54" width="14" height="14" rx="1.6" fill="url(#gn-vidrio)" opacity=".9" />
    <circle cx="72" cy="74" r="1.8" fill="#fde68a" />
    <rect x="58" y="76" width="16" height="1.6" fill="#fff" opacity=".25" />
    {/* letrero */}
    <rect x="28" y="8" width="40" height="11" rx="4" fill="#f59e0b" />
    <rect x="28" y="8" width="40" height="4.4" rx="2.2" fill="#fff" opacity=".35" />
    <path d="M36 14.5h24" stroke="#7c2d12" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

/* ================================ TURISMO ================================ */
export const IlustracionSitio = (p) => (
  <svg {...base} {...p}>
    <defs>
      <G id="st-muro" c={['#fff1d6', '#f1c487']} />
      <G id="st-lado" c={['#f1c487', '#b9803a']} v />
      <G id="st-teja" c={['#ea580c', '#9a3412']} v />
      <G id="st-puerta" c={['#92400e', '#451a03']} h />
    </defs>
    <Suelo cy={86} rx={36} />
    <rect x="8" y="46" width="80" height="38" rx="2.5" fill="url(#st-muro)" />
    <path d="M8 46l40-18 40 18z" fill="url(#st-teja)" />
    <path d="M8 46l40-18 12 5.4-38 17z" fill="#fff" opacity=".18" />
    {/* campanario */}
    <rect x="36" y="14" width="24" height="70" rx="2" fill="url(#st-lado)" />
    <rect x="36" y="14" width="12" height="70" rx="2" fill="#fff" opacity=".2" />
    <path d="M33 16l15-12 15 12z" fill="url(#st-teja)" />
    <path d="M48 0v6M45 2.6h6" stroke="#78350f" strokeWidth="2" strokeLinecap="round" transform="translate(0 1)" />
    <path d="M42 28v-7a6 6 0 0 1 12 0v7z" fill="#451a03" /><path d="M45 28v-6a3 3 0 0 1 6 0v6z" fill="#fbbf24" opacity=".8" />
    <circle cx="48" cy="40" r="6" fill="#fff" stroke="#b45309" strokeWidth="1.6" /><path d="M48 36v4l3 2" stroke="#78350f" strokeWidth="1.4" strokeLinecap="round" fill="none" />
    {/* puertas y ventanas */}
    <path d="M40 84V68a8 8 0 0 1 16 0v16z" fill="url(#st-puerta)" />
    <path d="M48 62v22" stroke="#1c0a03" strokeOpacity=".5" />
    {[16, 70].map((x) => <g key={x}><path d={`M${x} 84V60a5 5 0 0 1 10 0v24z`} fill="#fff7e6" /><path d={`M${x + 1.5} 84V61a3.5 3.5 0 0 1 7 0v23z`} fill="#bfdbfe" /><path d={`M${x + 5} 58v26`} stroke="#fff" strokeWidth="1" /></g>)}
    <path d="M8 84h80" stroke="#a16207" strokeOpacity=".35" strokeWidth="2" />
  </svg>
);

export const IlustracionNaturaleza = (p) => (
  <svg {...base} {...p}>
    <defs>
      <G id="nt-cielo" c={['#bae6fd', '#fef3c7']} v />
      <G id="nt-lejos" c={['#7dd3a8', '#3f9d6a']} v />
      <G id="nt-medio" c={['#22c55e', '#15803d']} v />
      <G id="nt-cerca" c={['#16a34a', '#14532d']} v />
      <radialGradient id="nt-sol" cx=".4" cy=".35" r=".8"><stop offset="0" stopColor="#fef08a" /><stop offset="1" stopColor="#f59e0b" /></radialGradient>
    </defs>
    <Suelo cy={87} rx={30} o={0.16} />
    <clipPath id="nt-medallon"><circle cx="48" cy="46" r="38" /></clipPath>
    <circle cx="48" cy="46" r="40" fill="#fff" />
    <g clipPath="url(#nt-medallon)">
    <rect x="8" y="8" width="80" height="80" fill="url(#nt-cielo)" />
    <circle cx="68" cy="26" r="10" fill="url(#nt-sol)" />
    <path d="M6 70l24-34 14 18 10-12 36 30v12H6z" fill="url(#nt-lejos)" />
    <path d="M30 36l7 10-5 3-4-5-6 8z" fill="#fff" opacity=".85" />
    <path d="M6 76l22-22 16 16 16-20 30 28v10H6z" fill="url(#nt-medio)" />
    <path d="M44 70l8-10 6 8z" fill="#fff" opacity=".18" />
    <path d="M6 84V74c14-6 28-4 42 2s30 4 42-2v10z" fill="url(#nt-cerca)" />
    {/* árboles */}
    {[[20, 76], [28, 79], [72, 77], [80, 79]].map(([x, y], i) => <g key={i}><path d={`M${x} ${y - 14}l-5 12h10z`} fill="#14532d" /><path d={`M${x} ${y - 9}l-6 11h12z`} fill="#166534" /><rect x={x - 0.8} y={y} width="1.6" height="3" fill="#78350f" /></g>)}
    {/* río */}
    <path d="M44 84c2-6 6-8 8-10 4 4 7 6 10 10z" fill="#7dd3fc" opacity=".85" />
    </g>
    <circle cx="48" cy="46" r="38" fill="none" stroke="#fff" strokeWidth="3" opacity=".9" />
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
