import { describe, it, expect, vi, beforeEach } from 'vitest';
import { deliveryService } from '../deliveryService';

let rpcError = null;
let releaseResult = { data: { reason: 'Se dañó la moto', picked_up: false }, error: null };
const mockRpc = vi.fn();

vi.mock('@/lib/customSupabaseClient', () => ({
    supabase: {
        rpc: (...a) => mockRpc(...a),
        from: (table) => {
            if (table === 'delivery_releases') {
                return { select: () => ({ eq: () => ({ order: () => ({ limit: () => ({ maybeSingle: () => Promise.resolve(releaseResult) }) }) }) }) };
            }
            if (table !== 'deliveries') throw new Error(`Tabla inesperada: ${table}`);
            return { select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: { id: 'd1' } }) }) }) };
        },
    },
}));

beforeEach(() => {
    rpcError = null;
    vi.clearAllMocks();
    mockRpc.mockImplementation((fn) =>
        Promise.resolve(rpcError ? { data: null, error: rpcError } : { data: fn === 'update_delivery_status' ? { id: 'd1', status: 'Entregado' } : fn === 'release_order' ? 'Listo para recogida' : null, error: null })
    );
});

describe('deliveryService.aceptarEntrega', () => {
    it('acepta mediante la función accept_order del servidor', async () => {
        const result = await deliveryService.aceptarEntrega('order-1', 'driver-1');
        expect(mockRpc).toHaveBeenCalledWith('accept_order', {
            order_id_to_accept: 'order-1',
            delivery_person_id_to_assign: 'driver-1',
        });
        expect(result).toEqual({ id: 'd1' });
    });

    it('si otro domiciliario lo tomó (23505) muestra el mensaje claro', async () => {
        rpcError = { code: '23505', message: 'duplicate' };
        await expect(deliveryService.aceptarEntrega('order-1', 'driver-2')).rejects.toThrow('ya fue tomado');
    });

    it('propaga el error del servidor (pedido no disponible)', async () => {
        rpcError = { code: 'P0001', message: 'Este pedido ya no está disponible.' };
        await expect(deliveryService.aceptarEntrega('order-1', 'driver-1')).rejects.toThrow();
    });

    it('valida ids obligatorios', async () => {
        await expect(deliveryService.aceptarEntrega('', 'driver-1')).rejects.toThrow();
        await expect(deliveryService.aceptarEntrega('order-1', '')).rejects.toThrow();
        expect(mockRpc).not.toHaveBeenCalled();
    });
});

describe('deliveryService.actualizarEstadoEntrega', () => {
    it('cambia el estado mediante update_delivery_status', async () => {
        const result = await deliveryService.actualizarEstadoEntrega('order-1', 'Entregado');
        expect(mockRpc).toHaveBeenCalledWith('update_delivery_status', { p_order_id: 'order-1', p_status: 'Entregado' });
        expect(result.status).toBe('Entregado');
    });

    it('rechaza estados inválidos sin llamar al servidor', async () => {
        await expect(deliveryService.actualizarEstadoEntrega('order-1', 'Volando')).rejects.toThrow('Estado inválido');
        expect(mockRpc).not.toHaveBeenCalled();
    });

    it('propaga el error si la entrega no es del domiciliario', async () => {
        rpcError = { code: '42501', message: 'Esta entrega no es tuya.' };
        await expect(deliveryService.actualizarEstadoEntrega('order-1', 'Recogido')).rejects.toThrow();
    });
});

describe('deliveryService.obtenerContactoDelCliente', () => {
    it('pide el contacto a la función del servidor y devuelve la primera fila', async () => {
        mockRpc.mockResolvedValue({ data: [{ first_name: 'Ana', phone: '3001234567' }], error: null });
        expect(await deliveryService.obtenerContactoDelCliente('order-1')).toEqual({ first_name: 'Ana', phone: '3001234567' });
        expect(mockRpc).toHaveBeenCalledWith('get_order_customer_contact', { p_order_id: 'order-1' });
    });

    it('devuelve null si el servidor no lo entrega (no es su pedido o ya no va en curso)', async () => {
        mockRpc.mockResolvedValue({ data: [], error: null });
        expect(await deliveryService.obtenerContactoDelCliente('order-1')).toBeNull();
    });

    it('exige el pedido y propaga los errores', async () => {
        await expect(deliveryService.obtenerContactoDelCliente('')).rejects.toThrow(/requerido/);
        mockRpc.mockResolvedValue({ data: null, error: { message: 'Debes iniciar sesión.' } });
        await expect(deliveryService.obtenerContactoDelCliente('order-1')).rejects.toThrow('Debes iniciar sesión.');
    });
});

describe('deliveryService.soltarEntrega', () => {
    it('devuelve el pedido mediante release_order con el motivo', async () => {
        const nuevo = await deliveryService.soltarEntrega('order-1', '  Se dañó la moto  ', true);
        expect(mockRpc).toHaveBeenCalledWith('release_order', { p_order_id: 'order-1', p_reason: 'Se dañó la moto', p_picked_up: true });
        expect(nuevo).toBe('Listo para recogida');
    });

    it('exige un motivo y no llama al servidor sin él', async () => {
        await expect(deliveryService.soltarEntrega('order-1', '  ')).rejects.toThrow('por qué');
        await expect(deliveryService.soltarEntrega('', 'motivo válido')).rejects.toThrow();
        expect(mockRpc).not.toHaveBeenCalled();
    });

    it('rechaza motivos de más de 300 caracteres', async () => {
        await expect(deliveryService.soltarEntrega('order-1', 'x'.repeat(301))).rejects.toThrow('demasiado largo');
    });

    it('propaga el error del servidor (la entrega no es suya)', async () => {
        rpcError = { code: '42501', message: 'Esta entrega no es tuya.' };
        await expect(deliveryService.soltarEntrega('order-1', 'motivo válido')).rejects.toThrow();
    });
});

describe('deliveryService.obtenerUltimaDevolucion', () => {
    it('devuelve el último motivo', async () => {
        expect((await deliveryService.obtenerUltimaDevolucion('order-1')).reason).toBe('Se dañó la moto');
    });
    it('devuelve null si no hay o si falla (sin romper el aviso)', async () => {
        releaseResult = { data: null, error: { message: 'x' } };
        expect(await deliveryService.obtenerUltimaDevolucion('order-1')).toBeNull();
        releaseResult = { data: { reason: 'Se dañó la moto', picked_up: false }, error: null };
    });
});


describe('deliveryService · lo que ve el domiciliario (privacidad)', () => {
    it('pedidos disponibles: usa get_available_orders y entrega solo tienda, zona, domicilio y ganancia', async () => {
        mockRpc.mockResolvedValueOnce({
            data: [{
                order_id: 'o1', ordered_at: '2026-12-01T10:00:00Z', store_id: 's1', store_name: 'Restaurante Prueba',
                store_address: 'Calle 2 # 3-4', zone_name: 'Centro', delivery_fee: 5000, driver_earning: 3500, pay_cash: true,
            }],
            error: null,
        });
        const lista = await deliveryService.obtenerPedidosDisponibles();
        expect(mockRpc).toHaveBeenCalledWith('get_available_orders');
        expect(lista).toEqual([{
            id: 'o1', created_at: '2026-12-01T10:00:00Z',
            stores: { id: 's1', name: 'Restaurante Prueba', address: 'Calle 2 # 3-4' },
            zone_name: 'Centro', delivery_fee: 5000, driver_earning: 3500, pay_cash: true,
        }]);
        expect(lista[0]).not.toHaveProperty('delivery_address');
        expect(lista[0]).not.toHaveProperty('profiles');
        expect(lista[0]).not.toHaveProperty('total');
    });

    it('pedidos disponibles: sin pedidos devuelve lista vacía; un error del servidor se informa', async () => {
        mockRpc.mockResolvedValueOnce({ data: null, error: null });
        expect(await deliveryService.obtenerPedidosDisponibles()).toEqual([]);
        mockRpc.mockResolvedValueOnce({ data: null, error: { message: 'Solo los domiciliarios pueden ver los pedidos disponibles.' } });
        await expect(deliveryService.obtenerPedidosDisponibles()).rejects.toThrow('Solo los domiciliarios');
    });

    it('entrega en curso: la entrega la sirve get_my_active_delivery (no lee la tabla de pedidos)', async () => {
        const entrega = { id: 'd1', status: 'Asignado', orders: { id: 'o1', delivery_address: 'Calle 9 # 8-7' } };
        mockRpc.mockResolvedValueOnce({ data: entrega, error: null });
        expect(await deliveryService.obtenerEntregaActual('driver-1')).toEqual(entrega);
        expect(mockRpc).toHaveBeenCalledWith('get_my_active_delivery');
        mockRpc.mockResolvedValueOnce({ data: null, error: null });
        expect(await deliveryService.obtenerEntregaActual('driver-1')).toBeNull();
    });

    it('historial: lo sirve get_my_delivery_history con el límite pedido', async () => {
        mockRpc.mockResolvedValueOnce({ data: [{ id: 'd1' }], error: null });
        expect(await deliveryService.obtenerHistorialEntregas('driver-1', 5)).toEqual([{ id: 'd1' }]);
        expect(mockRpc).toHaveBeenCalledWith('get_my_delivery_history', { p_limit: 5 });
        mockRpc.mockResolvedValueOnce({ data: null, error: { message: 'x' } });
        vi.spyOn(console, 'error').mockImplementation(() => {});
        expect(await deliveryService.obtenerHistorialEntregas('driver-1')).toEqual([]);
    });
});
