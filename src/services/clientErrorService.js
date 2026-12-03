import { supabase } from '@/lib/customSupabaseClient';
import { crearManejadorDeErrores } from '@/lib/serviceError';

const manejarError = crearManejadorDeErrores('clientErrorService');

/**
 * Errores de la app registrados durante el uso real, para el administrador.
 *
 * Todo pasa por funciones del servidor que comprueban que quien llama es administrador
 * (migración 20261018_client_error_log.sql). El envío de cada error lo hace
 * `src/lib/errorReporter.js`, no este servicio.
 */
export const clientErrorService = {
  /** Errores agrupados por mensaje y pantalla; por defecto solo los abiertos. */
  async listar({ soloAbiertos = true } = {}) {
    const { data, error } = await supabase.rpc('admin_list_client_errors', { p_only_open: soloAbiertos });
    if (error) manejarError(error, 'No se pudieron cargar los errores');
    return data || [];
  },

  /** Marca como resueltas todas las apariciones abiertas de un error. Devuelve cuántas. */
  async resolver(huella) {
    if (!huella) throw new Error('El error es requerido');
    const { data, error } = await supabase.rpc('resolve_client_errors', { p_fingerprint: huella });
    if (error) manejarError(error, 'No se pudo marcar como resuelto');
    return data;
  },
};
