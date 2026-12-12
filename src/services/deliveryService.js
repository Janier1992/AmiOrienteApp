/**
 * =============================================================================
 * SERVICIO DE DOMICILIARIO (deliveryService.js)
 * =============================================================================
 * 
 * Descripción:
 *   Este módulo centraliza todas las operaciones de base de datos relacionadas
 *   con los domiciliarios/repartidores de la plataforma MiOriente.
 * 
 * Responsabilidades:
 *   - Obtener pedidos disponibles para entrega
 *   - Gestionar entregas activas
 *   - Actualizar ubicación del domiciliario
 *   - Registrar ganancias y estadísticas
 * 
 * Flujo de una entrega:
 *   1. Domiciliario ve pedido "Listo para recoger"
 *   2. Acepta la entrega → Estado: "Asignado"
 *   3. Recoge el pedido → Estado: "Recogido"
 *   4. Entrega al cliente → Estado: "Entregado"
 * 
 * Uso:
 *   import { deliveryService } from '@/services/deliveryService';
 *   const disponibles = await deliveryService.obtenerPedidosDisponibles();
 * 
 * Dependencias:
 *   - Supabase Client (@/lib/customSupabaseClient)
 * 
 * Autor: Equipo MiOriente
 * Última actualización: 2025-12-11
 * =============================================================================
 */

import { supabase } from '@/lib/customSupabaseClient';
import { crearManejadorDeErrores } from '@/lib/serviceError';
import { rutaDePruebaDeEntrega, subirPruebaDeEntrega } from '@/lib/imageUpload';

// =============================================================================
// CONSTANTES DEL MÓDULO
// =============================================================================

/** Estados de entrega */
const ESTADOS_ENTREGA = {
  BUSCANDO: 'Buscando',
  ASIGNADO: 'Asignado',
  RECOGIDO: 'Recogido',
  EN_CAMINO: 'En camino',
  ENTREGADO: 'Entregado'
};

/** Mensajes de error */
const ERRORES = {
  PEDIDOS_NO_CARGADOS: 'No se pudieron cargar los pedidos disponibles',
  ENTREGA_NO_ENCONTRADA: 'No se encontró la entrega especificada',
  ERROR_ACTUALIZACION: 'No se pudo actualizar el estado de la entrega'
};

// =============================================================================
// FUNCIONES AUXILIARES PRIVADAS
// =============================================================================

/**
 * Valida que un ID sea válido.
 * 
 * @param {string} id - ID a validar
 * @param {string} nombreCampo - Nombre del campo para el mensaje
 * @throws {Error} Si el ID es inválido
 */
function validarId(id, nombreCampo = 'ID') {
  if (!id || typeof id !== 'string' || id.trim() === '') {
    throw new Error(`${nombreCampo} es requerido y debe ser válido`);
  }
}

/** Registra el error y lanza un mensaje legible (ver `src/lib/serviceError.js`). */
const manejarError = crearManejadorDeErrores('deliveryService');

// =============================================================================
// SERVICIO PRINCIPAL DE DOMICILIARIO
// =============================================================================

export const deliveryService = {

  // ---------------------------------------------------------------------------
  // PEDIDOS DISPONIBLES
  // ---------------------------------------------------------------------------

  /**
   * Obtiene todos los pedidos disponibles para ser asignados a un domiciliario.
   * Filtra pedidos que aún no tienen domiciliario asignado.
   * 
   * @returns {Promise<Array>} Lista de pedidos disponibles para entrega
   * 
   * @example
   * const disponibles = await deliveryService.obtenerPedidosDisponibles();
   * console.log(`Hay ${disponibles.length} pedidos esperando`);
   */
  async obtenerPedidosDisponibles() {
    try {
      // La función del servidor (get_available_orders) devuelve solo lo que un domiciliario puede ver
      // ANTES de aceptar: tienda, zona, valor del domicilio y lo que ganaría. La dirección y los
      // datos del cliente llegan al aceptar (ver obtenerEntregaActual).
      const { data, error } = await supabase.rpc('get_available_orders');
      if (error) {
        manejarError(error, ERRORES.PEDIDOS_NO_CARGADOS);
      }
      return (data || []).map((fila) => ({
        id: fila.order_id,
        created_at: fila.ordered_at,
        stores: { id: fila.store_id, name: fila.store_name, address: fila.store_address },
        zone_name: fila.zone_name,
        delivery_fee: Number(fila.delivery_fee) || 0,
        driver_earning: Number(fila.driver_earning) || 0,
        pay_cash: Boolean(fila.pay_cash),
      }));
    } catch (error) {
      manejarError(error, ERRORES.PEDIDOS_NO_CARGADOS);
    }
  },

  // ---------------------------------------------------------------------------
  // ENTREGA ACTUAL
  // ---------------------------------------------------------------------------

  /**
   * Obtiene la entrega activa del domiciliario (si tiene una).
   * Un domiciliario solo puede tener una entrega activa a la vez.
   * 
   * @param {string} idDomiciliario - UUID del domiciliario
   * @returns {Promise<Object|null>} Datos de la entrega activa o null
   * 
   * @example
   * const entregaActiva = await deliveryService.obtenerEntregaActual('uuid-domiciliario');
   * if (entregaActiva) {
   *   console.log('Tienes una entrega en curso');
   * }
   */
  async obtenerEntregaActual(idDomiciliario) {
    validarId(idDomiciliario, 'ID del domiciliario');

    try {
      // get_my_active_delivery (servidor) entrega la entrega propia con los datos de su pedido:
      // el domiciliario no puede leer la tabla de pedidos directamente.
      const { data, error } = await supabase.rpc('get_my_active_delivery');
      if (error) {
        console.error('[deliveryService] Error obteniendo entrega actual:', error);
        return null;
      }
      return data || null;
    } catch (error) {
      console.error('[deliveryService] Error inesperado:', error);
      return null;
    }
  },

  /**
   * Acepta un pedido para entrega. Crea un registro en la tabla 'deliveries'.
   * 
   * @param {string} idPedido - UUID del pedido a aceptar
   * @param {string} idDomiciliario - UUID del domiciliario
   * @returns {Promise<Object>} Registro de entrega creado
   * 
   * @example
   * await deliveryService.aceptarEntrega('uuid-pedido', 'uuid-domiciliario');
   * // El pedido ahora está asignado a este domiciliario
   */
  async aceptarEntrega(idPedido, idDomiciliario) {
    validarId(idPedido, 'ID del pedido');
    validarId(idDomiciliario, 'ID del domiciliario');

    try {
      // La función accept_order (SECURITY DEFINER) valida en el servidor que quien
      // llama sea el domiciliario, que el pedido esté disponible y que nadie más
      // lo haya tomado; crea la entrega y pone el pedido "En curso" en una sola
      // transacción (el domiciliario no tiene permiso de escribir en orders).
      const { error } = await supabase.rpc('accept_order', {
        order_id_to_accept: idPedido,
        delivery_person_id_to_assign: idDomiciliario
      });

      if (error) {
        if (error.code === '23505') {
          throw new Error('Este pedido ya fue tomado por otro domiciliario');
        }
        manejarError(error, 'Error al aceptar la entrega');
      }

      const { data: entrega } = await supabase
        .from('deliveries')
        .select('*')
        .eq('order_id', idPedido)
        .maybeSingle();
      return entrega;
    } catch (error) {
      manejarError(error, 'Error al aceptar la entrega');
    }
  },

  /**
   * Devuelve al negocio un pedido «En curso» que el domiciliario no puede entregar.
   *
   * La función release_order (SECURITY DEFINER) valida que la entrega sea de quien llama, guarda el
   * motivo y devuelve el pedido: a «Listo para recogida» si aún no lo había recogido, o a
   * «En preparación» si ya lo tenía (el negocio lo marca «Listo» al recibirlo de vuelta).
   *
   * @param {string} idPedido - UUID del pedido
   * @param {string} motivo - Por qué no puede entregarlo (3 a 300 caracteres)
   * @param {boolean} yaRecogido - Si ya tenía el pedido en su poder
   * @returns {Promise<string>} Nuevo estado del pedido
   */
  async soltarEntrega(idPedido, motivo, yaRecogido = false) {
    validarId(idPedido, 'ID del pedido');
    const texto = String(motivo || '').trim();
    if (texto.length < 3) throw new Error('Cuéntanos por qué no puedes entregar el pedido.');
    if (texto.length > 300) throw new Error('El motivo es demasiado largo (máximo 300 caracteres).');
    const { data, error } = await supabase.rpc('release_order', {
      p_order_id: idPedido,
      p_reason: texto,
      p_picked_up: Boolean(yaRecogido),
    });
    if (error) manejarError(error, 'No se pudo devolver el pedido');
    return data;
  },

  /** Último motivo con que un domiciliario devolvió este pedido (lo ve el negocio). null si no hay. */
  async obtenerUltimaDevolucion(idPedido) {
    validarId(idPedido, 'ID del pedido');
    const { data, error } = await supabase
      .from('delivery_releases')
      .select('reason, picked_up, created_at')
      .eq('order_id', idPedido)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) return null;
    return data || null;
  },

  /**
   * Quién entrega este pedido: nombre, foto, placa y documento enmascarado.
   * Lo ve el cliente del pedido (y la tienda y administración). Devuelve null si
   * aún no hay domiciliario asignado.
   */
  async obtenerDomiciliarioDelPedido(idPedido) {
    validarId(idPedido, 'ID del pedido');
    const { data, error } = await supabase.rpc('get_order_driver', { p_order_id: idPedido });
    if (error) manejarError(error, 'No se pudo cargar al domiciliario');
    return Array.isArray(data) ? data[0] || null : data || null;
  },

  /**
   * Nombre de pila y teléfono del cliente para el domiciliario asignado.
   *
   * Lo entrega el servidor solo mientras el pedido está «En curso» y solo a quien lo lleva;
   * en cualquier otro caso devuelve null (no se abre la tabla de perfiles a los domiciliarios).
   */
  async obtenerContactoDelCliente(idPedido) {
    validarId(idPedido, 'ID del pedido');
    const { data, error } = await supabase.rpc('get_order_customer_contact', { p_order_id: idPedido });
    if (error) manejarError(error, 'No se pudo cargar el contacto del cliente');
    return Array.isArray(data) ? data[0] || null : data || null;
  },

  /**
   * Guarda la foto de entrega (bucket privado), la deja registrada en la entrega y la publica en el
   * chat del pedido para que el cliente y el domiciliario la vean. Debe llamarse con el pedido «En curso».
   * Si la foto se guardó pero no pudo publicarse en el chat, devuelve `publicada: false` (la entrega sigue válida).
   * @param {string} idDomiciliario
   * @param {string} idPedido
   * @param {File} archivo
   * @returns {Promise<{ruta: string, publicada: boolean}>}
   */
  async guardarPruebaDeEntrega(idDomiciliario, idPedido, archivo) {
    const ruta = rutaDePruebaDeEntrega(idDomiciliario, idPedido, archivo?.name);
    const rutaGuardada = await subirPruebaDeEntrega(supabase, archivo, ruta);
    const { error } = await supabase.rpc('save_delivery_proof', { p_order_id: idPedido, p_path: rutaGuardada });
    if (error) manejarError(error, 'No se pudo registrar la foto de la entrega');
    const { error: errorChat } = await supabase.rpc('post_delivery_photo_message', { p_order_id: idPedido });
    if (errorChat) console.error('No se publicó la foto en el chat:', errorChat);
    return { ruta: rutaGuardada, publicada: !errorChat };
  },

  /**
   * Detalle completo de una entrega ya completada (historial del domiciliario): negocio, dirección,
   * productos, pago, tiempos, ganancia y foto. No incluye el teléfono del cliente.
   * @param {string} idPedido
   */
  async obtenerDetalleDeEntrega(idPedido) {
    validarId(idPedido, 'ID del pedido');
    const { data, error } = await supabase.rpc('get_my_delivery_detail', { p_order_id: idPedido });
    if (error) manejarError(error, 'No se pudo cargar el detalle de la entrega');
    return data;
  },

  /**
   * Actualiza el estado de una entrega.
   * 
   * Estados válidos: 'Asignado', 'Recogido', 'En camino', 'Entregado'
   * 
   * @param {string} idPedido - UUID del pedido
   * @param {string} nuevoEstado - Nuevo estado de la entrega
   * @returns {Promise<Object>} Entrega actualizada
   * 
   * @example
   * // El domiciliario recogió el pedido de la tienda
   * await deliveryService.actualizarEstadoEntrega('uuid-pedido', 'Recogido');
   * 
   * // El domiciliario entregó al cliente
   * await deliveryService.actualizarEstadoEntrega('uuid-pedido', 'Entregado');
   */
  async actualizarEstadoEntrega(idPedido, nuevoEstado) {
    validarId(idPedido, 'ID del pedido');

    const estadosValidos = Object.values(ESTADOS_ENTREGA);
    if (!estadosValidos.includes(nuevoEstado)) {
      throw new Error(`Estado inválido. Debe ser uno de: ${estadosValidos.join(', ')}`);
    }

    try {
      // update_delivery_status valida que la entrega sea del domiciliario, que el
      // estado solo avance, registra las horas y, al entregar, cierra también el
      // pedido (el domiciliario no puede escribir en orders directamente).
      const { data: entregaActualizada, error } = await supabase.rpc('update_delivery_status', {
        p_order_id: idPedido,
        p_status: nuevoEstado
      });

      if (error) {
        manejarError(error, ERRORES.ERROR_ACTUALIZACION);
      }

      return entregaActualizada;
    } catch (error) {
      manejarError(error, ERRORES.ERROR_ACTUALIZACION);
    }
  },

  // ---------------------------------------------------------------------------
  // UBICACIÓN EN TIEMPO REAL
  // ---------------------------------------------------------------------------

  /**
   * Actualiza la ubicación del domiciliario en tiempo real.
   * Utiliza upsert para crear o actualizar según corresponda.
   * 
   * @param {string} idDomiciliario - UUID del domiciliario
   * @param {number} latitud - Coordenada de latitud
   * @param {number} longitud - Coordenada de longitud
   * @returns {Promise<void>}
   * 
   * @example
   * // Actualizar posición cada 30 segundos
   * navigator.geolocation.watchPosition((pos) => {
   *   deliveryService.actualizarUbicacion(userId, pos.coords.latitude, pos.coords.longitude);
   * });
   */
  async actualizarUbicacion(idDomiciliario, latitud, longitud) {
    validarId(idDomiciliario, 'ID del domiciliario');

    if (typeof latitud !== 'number' || typeof longitud !== 'number') {
      throw new Error('Latitud y longitud deben ser números válidos');
    }

    // Validar rango de coordenadas
    if (latitud < -90 || latitud > 90 || longitud < -180 || longitud > 180) {
      throw new Error('Coordenadas fuera de rango válido');
    }

    try {
      const { error } = await supabase
        .from('delivery_locations')
        .upsert({
          delivery_person_id: idDomiciliario,
          lat: latitud,
          lng: longitud,
          updated_at: new Date().toISOString()
        }, {
          onConflict: 'delivery_person_id'
        });

      if (error) {
        console.error('[deliveryService] Error actualizando ubicación:', error);
        // No lanzamos error para no interrumpir la experiencia del usuario
      }
    } catch (error) {
      console.error('[deliveryService] Error inesperado en ubicación:', error);
    }
  },

  // ---------------------------------------------------------------------------
  // ESTADÍSTICAS Y GANANCIAS
  // ---------------------------------------------------------------------------

  /**
   * Obtiene las estadísticas de un domiciliario.
   * 
   * @param {string} idDomiciliario - UUID del domiciliario
   * @returns {Promise<Object>} Estadísticas del domiciliario
   */
  async obtenerEstadisticas(idDomiciliario) {
    validarId(idDomiciliario, 'ID del domiciliario');

    try {
      // Obtener entregas completadas junto con su liquidación real
      // (70% del delivery_fee de la orden, calculado por el trigger
      // handle_delivery_completed al marcar la entrega como 'Entregado').
      const { data: entregas, error } = await supabase
        .from('deliveries')
        .select('id, created_at, delivered_at, delivery_payouts(amount, status)')
        .eq('delivery_person_id', idDomiciliario)
        .eq('status', ESTADOS_ENTREGA.ENTREGADO);

      if (error) {
        console.error('[deliveryService] Error obteniendo estadísticas:', error);
        return { totalEntregas: 0, gananciaTotal: 0, gananciaPendiente: 0, gananciaPagada: 0 };
      }

      const totalEntregas = entregas?.length || 0;

      let gananciaTotal = 0;
      let gananciaPendiente = 0;
      let gananciaPagada = 0;

      for (const entrega of entregas || []) {
        const payout = Array.isArray(entrega.delivery_payouts)
          ? entrega.delivery_payouts[0]
          : entrega.delivery_payouts;
        const amount = Number(payout?.amount) || 0;
        gananciaTotal += amount;
        if (payout?.status === 'paid') {
          gananciaPagada += amount;
        } else {
          gananciaPendiente += amount;
        }
      }

      return {
        totalEntregas,
        gananciaTotal: Math.round(gananciaTotal),
        gananciaPendiente: Math.round(gananciaPendiente),
        gananciaPagada: Math.round(gananciaPagada)
      };
    } catch (error) {
      console.error('[deliveryService] Error:', error);
      return { totalEntregas: 0, gananciaTotal: 0, gananciaPendiente: 0, gananciaPagada: 0 };
    }
  },

  /**
   * Obtiene el historial de entregas del domiciliario.
   * 
   * @param {string} idDomiciliario - UUID del domiciliario
   * @param {number} [limite=20] - Número máximo de entregas
   * @returns {Promise<Array>} Historial de entregas
   */
  async obtenerHistorialEntregas(idDomiciliario, limite = 20) {
    validarId(idDomiciliario, 'ID del domiciliario');

    try {
      const { data, error } = await supabase.rpc('get_my_delivery_history', { p_limit: limite });
      if (error) {
        console.error('[deliveryService] Error:', error);
        return [];
      }
      return data || [];
    } catch (error) {
      console.error('[deliveryService] Error:', error);
      return [];
    }
  },

  /**
   * Obtiene las liquidaciones de domicilio (pagadas y pendientes) de los
   * pedidos de una tienda, para que el dueño pueda ver cuánto le debe
   * a cada domiciliario y marcar lo que ya pagó.
   *
   * @param {string} storeId - UUID de la tienda
   * @returns {Promise<Array>} Liquidaciones con datos del domiciliario y el pedido
   */
  async obtenerLiquidacionesPorTienda(storeId) {
    validarId(storeId, 'ID de la tienda');

    try {
      const { data, error } = await supabase
        .from('delivery_payouts')
        .select(`
          id,
          amount,
          status,
          paid_at,
          created_at,
          deliveries (
            delivery_person_id,
            delivered_at,
            profiles:delivery_person_id (full_name, phone),
            orders (id, store_id, delivery_fee)
          )
        `)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('[deliveryService] Error obteniendo liquidaciones:', error);
        return [];
      }

      // Filtrar en cliente por tienda (el join anidado no permite filtrar
      // directamente por orders.store_id en este nivel de la consulta)
      return (data || []).filter(p => p.deliveries?.orders?.store_id === storeId);
    } catch (error) {
      console.error('[deliveryService] Error:', error);
      return [];
    }
  },

  /**
   * Marca una liquidación de domicilio como pagada.
   *
   * @param {string} payoutId - UUID del registro en delivery_payouts
   * @returns {Promise<Object>} Registro actualizado
   */
  async marcarLiquidacionPagada(payoutId) {
    validarId(payoutId, 'ID de la liquidación');

    try {
      const { data, error } = await supabase
        .from('delivery_payouts')
        .update({ status: 'paid', paid_at: new Date().toISOString() })
        .eq('id', payoutId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('[deliveryService] Error marcando liquidación como pagada:', error);
      throw error;
    }
  }
};

// =============================================================================
// EXPORTACIÓN POR DEFECTO
// =============================================================================

export default deliveryService;
