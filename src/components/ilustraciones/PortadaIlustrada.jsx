import React from 'react';
import { visualDeCategoria } from '@/config/categoriasVisuales';
import ImagenDeCategoria from './ImagenDeCategoria';
import { cn } from '@/lib/utils';

/**
 * Portada de respaldo para un negocio, producto o lugar SIN foto: degradado propio de su categoría con su
 * ilustración. Reemplaza al cuadro gris con un ícono de imagen. Mantiene un nombre accesible porque ocupa el
 * lugar de una imagen.
 */
const PortadaIlustrada = ({ categoria, etiqueta, className, tamano = 'h-20 w-20', marcaReferencia = false }) => {
  const { portada, nombre, foto } = visualDeCategoria(categoria);
  return (
    <div
      role="img"
      aria-label={etiqueta || `Sin foto · ${nombre}`}
      className={cn('relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br', portada, className)}
    >
      <ImagenDeCategoria categoria={categoria} className={foto ? 'absolute inset-0' : ''} ilustracionClassName={cn('drop-shadow-md', tamano)} />
      {foto && marcaReferencia && (
        <span className="absolute bottom-2 right-2 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-medium text-white">Imagen de referencia</span>
      )}
      {foto && <div className="absolute inset-0 bg-gradient-to-t from-black/25 to-transparent" aria-hidden="true" />}
    </div>
  );
};

export default PortadaIlustrada;
