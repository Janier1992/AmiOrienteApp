import React from 'react';
import { Check } from 'lucide-react';

const PASOS = ['Pedido listo', 'Domiciliario asignado', 'Recogido en el negocio', 'En camino', 'Entregado'];

/** Paso actual (0 a 4) según el estado de la entrega; el pedido «En curso» ya salió del negocio como «Listo». */
export const pasoDeLaEntrega = (estadoEntrega) => {
  switch (estadoEntrega) {
    case 'Recogido': return 2;
    case 'En camino': return 3;
    case 'Entregado': return 4;
    case 'Asignado': return 1;
    default: return 1;
  }
};

/** Línea de estado del pedido, estilo apps de domicilios: lo hecho, lo actual y lo que falta. */
const LineaDeEstado = ({ estadoEntrega }) => {
  const actual = pasoDeLaEntrega(estadoEntrega);
  return (
    <ol className="flex items-start justify-between gap-1" aria-label="Estado del pedido">
      {PASOS.map((nombre, i) => {
        const hecho = i < actual;
        const esActual = i === actual;
        return (
          <li key={nombre} className="flex min-w-0 flex-1 flex-col items-center text-center" aria-current={esActual ? 'step' : undefined}>
            <span className={`flex h-6 w-6 items-center justify-center rounded-full border text-[11px] font-semibold ${hecho ? 'border-green-600 bg-green-600 text-white' : esActual ? 'border-primary bg-primary text-white ring-2 ring-primary/30' : 'border-slate-300 bg-white text-slate-400'}`}>
              {hecho ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : i + 1}
            </span>
            <span className={`mt-1 text-[10px] leading-tight ${esActual ? 'font-semibold text-foreground' : 'text-muted-foreground'}`}>{nombre}</span>
          </li>
        );
      })}
    </ol>
  );
};

export default LineaDeEstado;
