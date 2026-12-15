import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Enlace «Volver al inicio» de las pantallas de ingreso y registro. Se dibuja sobre la foto de
 * fondo, así que lleva su propio fondo claro (contraste suficiente) y un alto táctil de 44 px.
 */
const VolverAlInicio = ({ className }) => (
  <Link
    to="/"
    className={cn(
      'inline-flex min-h-[44px] items-center rounded-full bg-background/90 px-4 text-sm font-semibold text-primary shadow-sm transition-colors hover:bg-background',
      className
    )}
  >
    <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
    Volver al inicio
  </Link>
);

export default VolverAlInicio;
