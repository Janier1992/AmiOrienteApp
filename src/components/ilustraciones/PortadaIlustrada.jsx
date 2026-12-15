import React from 'react';
import { visualDeCategoria } from '@/config/categoriasVisuales';
import { cn } from '@/lib/utils';

/**
 * Portada de respaldo para un negocio, producto o lugar SIN foto: degradado propio de su categoría con su
 * ilustración. Reemplaza al cuadro gris con un ícono de imagen. Mantiene un nombre accesible porque ocupa el
 * lugar de una imagen.
 */
const PortadaIlustrada = ({ categoria, etiqueta, className, tamano = 'h-20 w-20' }) => {
  const { Ilustracion, portada, nombre } = visualDeCategoria(categoria);
  return (
    <div
      role="img"
      aria-label={etiqueta || `Sin foto · ${nombre}`}
      className={cn('flex h-full w-full items-center justify-center bg-gradient-to-br', portada, className)}
    >
      <Ilustracion className={cn('drop-shadow-sm', tamano)} />
    </div>
  );
};

export default PortadaIlustrada;
