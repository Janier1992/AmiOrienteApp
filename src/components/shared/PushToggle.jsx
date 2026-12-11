import React, { useCallback, useEffect, useState } from 'react';
import { BellRing, BellOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/use-toast';
import { activarAvisos, desactivarAvisos, estadoDeAvisos } from '@/lib/pushNotifications';

const ayuda = {
  bloqueados: 'Los avisos están bloqueados. Actívalos en los ajustes del navegador (candado junto a la dirección).',
  'no-soportado': 'Tu navegador no admite avisos. En iPhone, agrega AmiOriente a la pantalla de inicio y ábrela desde allí.',
};

/**
 * Botón para recibir avisos con la pantalla apagada (mensajes del chat y, para domiciliarios,
 * pedidos nuevos). No se muestra si el servicio no está configurado.
 */
const PushToggle = ({ className = '' }) => {
  const [estado, setEstado] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(() => estadoDeAvisos().then(setEstado), []);
  useEffect(() => { cargar(); }, [cargar]);

  if (!estado || estado === 'sin-configurar') return null;
  if (ayuda[estado]) return <p className={`text-xs text-muted-foreground px-2 ${className}`}>{ayuda[estado]}</p>;

  const activos = estado === 'activos';
  const cambiar = async () => {
    setOcupado(true);
    try {
      if (activos) {
        await desactivarAvisos();
        toast({ title: 'Avisos desactivados', description: 'Ya no recibirás avisos con la pantalla apagada.' });
      } else {
        await activarAvisos();
        toast({ title: 'Avisos activados', description: 'Te avisaremos aunque tengas la pantalla apagada.' });
      }
    } catch (e) {
      toast({ title: 'No se pudo cambiar los avisos', description: e.message, variant: 'destructive' });
    } finally {
      await cargar();
      setOcupado(false);
    }
  };

  return (
    <Button variant="outline" size="sm" className={`w-full justify-start ${className}`} onClick={cambiar} disabled={ocupado}>
      {activos ? <BellOff className="mr-2 h-4 w-4" /> : <BellRing className="mr-2 h-4 w-4" />}
      {activos ? 'Desactivar avisos con pantalla apagada' : 'Activar avisos con pantalla apagada'}
    </Button>
  );
};

export default PushToggle;
