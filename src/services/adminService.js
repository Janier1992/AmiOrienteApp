
import { supabase } from '@/lib/customSupabaseClient';
import { crearManejadorDeErrores } from '@/lib/serviceError';

const manejarError = crearManejadorDeErrores('adminService');

/** Prefijo con el que el servidor avisa que la cuenta tiene pedidos sin terminar. */
export const PEDIDOS_ACTIVOS = 'PEDIDOS_ACTIVOS:';

/**
 * Operaciones exclusivas del panel de super-administrador de la
 * plataforma. Todo aquí depende de que profiles.role = 'admin' para el
 * usuario autenticado (ver database_updates/20261003_platform_admin.sql).
 */
export const adminService = {
    async esAdmin(userId) {
        if (!userId) return false;
        const { data, error } = await supabase
            .from('profiles')
            .select('role')
            .eq('id', userId);

        if (error) {
            console.error('[adminService] Error verificando rol de admin:', error);
            return false;
        }
        return data?.[0]?.role === 'admin';
    },

    async obtenerTodasLasTiendas() {
        const { data, error } = await supabase
            .from('stores')
            .select(`
                id,
                name,
                category,
                status,
                created_at,
                owner_id,
                disabled_modules,
                enabled_modules,
                subscriptions ( plan_id, status ),
                service_categories ( name ),
                profiles:owner_id ( full_name, email, phone )
            `)
            .order('created_at', { ascending: false });

        if (error) {
            console.error('[adminService] Error obteniendo tiendas:', error);
            return [];
        }
        return data || [];
    },

    async actualizarEstadoTienda(storeId, status) {
        // .select() (sin .single()) en vez de .select().single(): si RLS
        // bloquea el UPDATE, PostgREST devuelve 200 con data=[] en vez de
        // forzar un 406 "se esperaba exactamente 1 fila" que oculta la causa.
        const { data, error } = await supabase
            .from('stores')
            .update({ status })
            .eq('id', storeId)
            .select();

        if (error) throw error;
        if (!data || data.length === 0) {
            throw new Error('La actualización no tuvo efecto (sesión de administrador inválida o expirada). Cierra sesión y vuelve a entrar.');
        }
        return data[0];
    },

    /**
     * Oculta/muestra módulos del dashboard de una tienda (ver Panel de
     * Administración > Módulos). disabledModules es la lista completa de
     * claves ocultas (reemplaza la anterior, no la mezcla).
     */
    async actualizarModulosTienda(storeId, disabledModules) {
        // La función de la base (migración 20261028_admin_set_store_modules.sql) valida que quien
        // llama sea administrador y que las claves existan, y devuelve lo que realmente guardó.
        const { data, error } = await supabase.rpc('admin_set_store_modules', {
            p_store_id: storeId,
            p_disabled: disabledModules,
        });
        if (error) manejarError(error, 'No se pudieron guardar los módulos');
        const guardados = Array.isArray(data) ? data : [];
        const esperados = [...new Set(disabledModules)].sort();
        if (guardados.length !== esperados.length || guardados.some((m, i) => m !== esperados[i])) {
            throw new Error('Los módulos no quedaron guardados como se pidió. Intenta de nuevo.');
        }
        return guardados;
    },

    /**
     * Define los módulos que VE el negocio (lista habilitada): solo esos aparecen en su menú.
     * Migración 20261029_store_enabled_modules.sql; devuelve la lista realmente guardada.
     */
    async actualizarModulosHabilitados(storeId, enabledModules) {
        const { data, error } = await supabase.rpc('admin_set_store_enabled_modules', {
            p_store_id: storeId,
            p_enabled: enabledModules,
        });
        if (error) manejarError(error, 'No se pudieron guardar los módulos');
        const guardados = Array.isArray(data) ? data : [];
        const esperados = [...new Set(enabledModules)].sort();
        if (guardados.length !== esperados.length || guardados.some((m, i) => m !== esperados[i])) {
            throw new Error('Los módulos no quedaron guardados como se pidió. Intenta de nuevo.');
        }
        return guardados;
    },

    /**
     * Todas las cuentas de acceso (también las que quedaron sin perfil), con su correo,
     * rol, negocios y pedidos sin terminar. Migración 20261022_admin_delete_account.sql.
     */
    async listarCuentas(busqueda = '') {
        const termino = busqueda.trim();
        const { data, error } = await supabase.rpc('admin_list_accounts', { p_search: termino || null });
        if (error) manejarError(error, 'No se pudieron cargar las cuentas');
        return data || [];
    },

    /**
     * Elimina la cuenta y todo lo ligado a ella (negocios, pedidos, declaraciones…) sin
     * dejar registro. Si tiene pedidos sin terminar el servidor lo rechaza con un mensaje
     * que empieza por PEDIDOS_ACTIVOS; para continuar se vuelve a llamar con forzar = true.
     */
    async eliminarCuenta(idUsuario, { forzar = false } = {}) {
        if (!idUsuario) throw new Error('La cuenta es requerida');
        const { data, error } = await supabase.rpc('admin_delete_account', {
            p_user_id: idUsuario,
            p_force: forzar,
        });
        if (error) manejarError(error, 'No se pudo eliminar la cuenta');
        return data;
    },
};

export default adminService;
