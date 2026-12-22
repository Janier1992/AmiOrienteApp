import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/customSupabaseClient';
import { parCoordenadas } from '@/lib/maps/coordenadas';

export const SONDEO_RESPALDO_MS = 15000;

/**
 * Posición en vivo del domiciliario de un pedido (para el cliente).
 * Lee la última posición, escucha los cambios en tiempo real y, si la conexión en tiempo real se cae,
 * consulta cada 15 s hasta que vuelva (y al regresar a la pestaña). Devuelve también el estado de la conexión.
 * @param {string|undefined} idDomiciliario
 * @returns {{ubicacion:{lat:number,lng:number,at:string|null}|null, conexion:'vivo'|'reconectando'}}
 */
export const useUbicacionEnVivo = (idDomiciliario) => {
  const [ubicacion, setUbicacion] = useState(null);
  const [conexion, setConexion] = useState('reconectando');
  const conectado = useRef(false);

  useEffect(() => {
    if (!idDomiciliario) return undefined;
    let vivo = true;
    conectado.current = false;
    setConexion('reconectando');

    const aplicar = (fila, porDefectoAhora) => {
      const posicion = fila && parCoordenadas(fila.lat, fila.lng);
      if (vivo && posicion) setUbicacion({ lat: posicion[0], lng: posicion[1], at: fila.updated_at || (porDefectoAhora ? new Date().toISOString() : null) });
    };

    const leer = async () => {
      try {
        const { data } = await supabase.from('delivery_locations').select('*').eq('delivery_person_id', idDomiciliario).single();
        aplicar(data, false);
      } catch { /* sin red: se reintenta con el sondeo */ }
    };
    leer();

    const canal = supabase
      .channel(`delivery-location-${idDomiciliario}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'delivery_locations', filter: `delivery_person_id=eq.${idDomiciliario}` },
        // Un evento sin coordenadas (fila borrada o incompleta) no debe romper el mapa.
        (payload) => aplicar(payload.new, true),
      )
      .subscribe((estado) => {
        const ok = estado === 'SUBSCRIBED';
        conectado.current = ok;
        if (vivo) setConexion(ok ? 'vivo' : 'reconectando');
      });

    // Respaldo: mientras el tiempo real no esté conectado, se consulta cada 15 s.
    const sondeo = setInterval(() => { if (!conectado.current) leer(); }, SONDEO_RESPALDO_MS);
    const alVolver = () => { if (document.visibilityState === 'visible') leer(); };
    document.addEventListener('visibilitychange', alVolver);

    return () => {
      vivo = false;
      clearInterval(sondeo);
      document.removeEventListener('visibilitychange', alVolver);
      supabase.removeChannel(canal);
    };
  }, [idDomiciliario]);

  return { ubicacion, conexion };
};
