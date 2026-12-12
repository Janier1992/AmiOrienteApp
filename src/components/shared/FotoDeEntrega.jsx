import React, { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { chatService } from '@/services/chatService';

/**
 * Foto de la entrega guardada en el bucket privado. Pide un enlace temporal para mostrarla;
 * al tocarla se abre en grande (nueva pestaña).
 */
const FotoDeEntrega = ({ ruta, alt = 'Foto de la entrega', className = 'max-h-48 w-full rounded-md object-cover' }) => {
  const [url, setUrl] = useState(null);
  const [fallo, setFallo] = useState(false);

  useEffect(() => {
    let activo = true;
    setUrl(null);
    setFallo(false);
    chatService.urlDeFoto(ruta)
      .then((u) => { if (activo) setUrl(u); })
      .catch(() => { if (activo) setFallo(true); });
    return () => { activo = false; };
  }, [ruta]);

  if (fallo) {
    return (
      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <ImageOff className="h-4 w-4" aria-hidden="true" /> No se pudo cargar la foto.
      </p>
    );
  }
  if (!url) return <div className="h-24 w-full animate-pulse rounded-md bg-muted" aria-label="Cargando foto" />;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" aria-label="Abrir la foto en grande">
      <img src={url} alt={alt} className={className} loading="lazy" />
    </a>
  );
};

export default FotoDeEntrega;
