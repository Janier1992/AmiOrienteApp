import React from 'react';
import { visualDeCategoria } from '@/config/categoriasVisuales';
import ImagenDeCategoria from './ImagenDeCategoria';
import { cn } from '@/lib/utils';

/**
 * Portada de respaldo para un negocio, producto o lugar SIN foto (siempre la ilustración: las fotos de categoría
 * solo se usan en las baldosas de categorías, para no hacerlas pasar por la foto real de un negocio): degradado propio de su categoría con su
 * ilustración. Reemplaza al cuadro gris con un ícono de imagen. Mantiene un nombre accesible porque ocupa el
 * lugar de una imagen.
 */
const PortadaIlustrada = ({ categoria, etiqueta, className, tamano = 'h-20 w-20' }) => {
  const { portada, nombre } = visualDeCategoria(categoria);
  return (
    <div
      role="img"
      aria-label={etiqueta || `Sin foto · ${nombre}`}
      className={cn('relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br', portada, className)}
    >
      <ImagenDeCategoria categoria={categoria} sinFoto ilustracionClassName={cn('drop-shadow-md', tamano)} />
    </div>
  );
};

export default PortadaIlustrada;
