import React from 'react';
import { visualDeCategoria } from '@/config/categoriasVisuales';
import { cn } from '@/lib/utils';

/**
 * Imagen de una categoría: foto real si existe en `src/assets/categorias/` (ver LEEME.md allí) y, si no hay
 * foto o falla al cargar, su ilustración. Con `sinFoto` siempre usa la ilustración. Es decorativa (el texto ya nombra la categoría).
 */
const ImagenDeCategoria = ({ categoria, className, ilustracionClassName = 'h-11 w-11', sinFoto = false }) => {
  const { foto, Ilustracion } = visualDeCategoria(categoria);
  const [fallo, setFallo] = React.useState(false);
  if (foto && !fallo && !sinFoto) {
    return (
      <img
        src={foto}
        alt=""
        loading="lazy"
        decoding="async"
        onError={() => setFallo(true)}
        className={cn('h-full w-full object-cover', className)}
      />
    );
  }
  return <Ilustracion className={ilustracionClassName} />;
};

export default ImagenDeCategoria;
