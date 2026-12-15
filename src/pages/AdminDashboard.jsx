
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Helmet } from 'react-helmet';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from '@/components/ui/dialog';
import { Store, Building2, Ban, CheckCircle2, LogOut, SlidersHorizontal, Loader2 } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import { adminService } from '@/services/adminService';
import { useAuth } from '@/contexts/SupabaseAuthContext';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import { SupportTicketsPanel } from '@/components/admin/SupportTicketsPanel';
import DriverDeclarationsPanel from '@/components/admin/DriverDeclarationsPanel';
import ChatReportsPanel from '@/components/admin/ChatReportsPanel';
import ClientErrorsPanel from '@/components/admin/ClientErrorsPanel';
import AccountsPanel from '@/components/admin/AccountsPanel';
import { COMMON_MODULE_LABELS, SECCIONES_FIJAS, etiquetaDeModulo, modulosDisponibles, modulosHabilitados, nichoDeTienda } from '@/config/dashboardModules';

const STATUS_LABEL = {
    active: { label: 'Activa', variant: 'default' },
    suspended: { label: 'Suspendida', variant: 'destructive' },
    pending: { label: 'Pendiente', variant: 'secondary' },
};

const AdminDashboard = () => {
    const { signOut } = useAuth();
    const [stores, setStores] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [updatingId, setUpdatingId] = useState(null);
    const [moduleEditingStore, setModuleEditingStore] = useState(null);
    const [pendingEnabled, setPendingEnabled] = useState([]);
    const [savingModules, setSavingModules] = useState(false);

    const fetchStores = useCallback(async () => {
        setIsLoading(true);
        const data = await adminService.obtenerTodasLasTiendas();
        setStores(data);
        setIsLoading(false);
    }, []);

    useEffect(() => {
        fetchStores();
    }, [fetchStores]);

    const handleToggleStatus = async (store) => {
        const newStatus = store.status === 'suspended' ? 'active' : 'suspended';
        setUpdatingId(store.id);
        try {
            await adminService.actualizarEstadoTienda(store.id, newStatus);
            toast({
                title: newStatus === 'suspended' ? 'Negocio suspendido' : 'Negocio reactivado',
                description: store.name,
            });
            fetchStores();
        } catch (error) {
            toast({ title: 'Error', description: 'No se pudo actualizar el estado.', variant: 'destructive' });
        } finally {
            setUpdatingId(null);
        }
    };

    // Se muestra y se guarda la lista de módulos HABILITADOS: solo esos ve el negocio en su menú.
    const handleOpenModules = (store) => {
        setModuleEditingStore(store);
        setPendingEnabled(modulosHabilitados(store));
    };

    const handleToggleModule = (moduleKey) => {
        setPendingEnabled(prev =>
            prev.includes(moduleKey) ? prev.filter(m => m !== moduleKey) : [...prev, moduleKey]
        );
    };

    // Atajos del cuadro de módulos: habilitar o quitar todos los de este tipo de negocio.
    const handleSetAllModules = (keys, enabled) => setPendingEnabled(enabled ? [...keys] : []);

    const handleSaveModules = async () => {
        if (!moduleEditingStore) return;
        setSavingModules(true);
        try {
            await adminService.actualizarModulosHabilitados(moduleEditingStore.id, pendingEnabled);
            toast({ title: 'Módulos actualizados', description: `${moduleEditingStore.name}: el negocio los verá al recargar o volver a la aplicación.` });
            setModuleEditingStore(null);
            fetchStores();
        } catch (error) {
            toast({ title: 'No se pudieron guardar los módulos', description: error.message || 'Intenta de nuevo.', variant: 'destructive' });
        } finally {
            setSavingModules(false);
        }
    };

    const filteredStores = useMemo(() => {
        const term = search.trim().toLowerCase();
        if (!term) return stores;
        return stores.filter(s =>
            s.name?.toLowerCase().includes(term) ||
            s.category?.toLowerCase().includes(term) ||
            s.profiles?.full_name?.toLowerCase().includes(term) ||
            s.profiles?.email?.toLowerCase().includes(term)
        );
    }, [stores, search]);

    const stats = useMemo(() => ({
        total: stores.length,
        active: stores.filter(s => s.status === 'active').length,
        suspended: stores.filter(s => s.status === 'suspended').length,
    }), [stores]);

    // Botones de cada negocio: los usan la tabla (computador) y las tarjetas (celular).
    const accionesDeNegocio = (store) => (
        <>
            <Button size="sm" variant="outline" className="min-h-[44px] md:min-h-0" onClick={() => handleOpenModules(store)}>
                <SlidersHorizontal className="h-4 w-4 mr-1" /> Módulos
            </Button>
            <Button
                size="sm"
                variant={store.status === 'suspended' ? 'outline' : 'destructive'}
                className="min-h-[44px] md:min-h-0"
                onClick={() => handleToggleStatus(store)}
                disabled={updatingId === store.id}
            >
                {store.status === 'suspended' ? (
                    <><CheckCircle2 className="h-4 w-4 mr-1" /> Reactivar</>
                ) : (
                    <><Ban className="h-4 w-4 mr-1" /> Suspender</>
                )}
            </Button>
        </>
    );

    if (isLoading) return <LoadingSpinner />;

    return (
        <>
            <Helmet>
                <title>Panel de Administración - AmiOriente</title>
            </Helmet>
            <div className="container mx-auto px-4 py-8 space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                        <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2">
                            <Building2 className="h-7 w-7" /> Panel de Administración
                        </h1>
                        <p className="text-muted-foreground">Gestiona todos los negocios registrados en la plataforma.</p>
                    </div>
                    <Button variant="outline" onClick={signOut} className="min-h-[44px] shrink-0">
                        <LogOut className="h-4 w-4 mr-2" /> Cerrar Sesión
                    </Button>
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium">Negocios Totales</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stats.total}</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium">Activos</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-green-700">{stats.active}</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium">Suspendidos</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-red-600">{stats.suspended}</div>
                        </CardContent>
                    </Card>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle>Negocios Registrados</CardTitle>
                        <CardDescription>Busca por nombre, categoría o dueño.</CardDescription>
                        <Input
                            placeholder="Buscar..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="max-w-sm mt-2"
                        />
                    </CardHeader>
                    <CardContent>
                        {filteredStores.length === 0 ? (
                            <div className="text-center py-10 text-muted-foreground">
                                <Store className="h-10 w-10 mx-auto mb-3 text-slate-300" />
                                No se encontraron negocios.
                            </div>
                        ) : (
                            <>
                            {/* Celular: una tarjeta por negocio con todo visible (la tabla no cabe en 390 px). */}
                            <ul className="space-y-3 md:hidden" aria-label="Negocios registrados">
                                {filteredStores.map(store => {
                                    const statusInfo = STATUS_LABEL[store.status] || STATUS_LABEL.active;
                                    return (
                                        <li key={store.id} className="rounded-lg border p-3 space-y-2">
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0">
                                                    <p className="font-semibold break-words">{store.name}</p>
                                                    <p className="text-sm text-muted-foreground">{store.category || '—'}</p>
                                                </div>
                                                <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
                                            </div>
                                            <div className="text-sm">
                                                <div>{store.profiles?.full_name || '—'}</div>
                                                <div className="text-xs text-muted-foreground break-all">{store.profiles?.email}</div>
                                                <div className="text-xs text-muted-foreground">Registrado: {new Date(store.created_at).toLocaleDateString('es-CO')}</div>
                                            </div>
                                            <div className="flex flex-wrap gap-2">{accionesDeNegocio(store)}</div>
                                        </li>
                                    );
                                })}
                            </ul>
                            <div className="hidden md:block">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Nombre</TableHead>
                                        <TableHead>Categoría</TableHead>
                                        <TableHead>Dueño</TableHead>
                                        <TableHead>Registrado</TableHead>
                                        <TableHead>Estado</TableHead>
                                        <TableHead className="text-right">Acción</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredStores.map(store => {
                                        const statusInfo = STATUS_LABEL[store.status] || STATUS_LABEL.active;
                                        return (
                                            <TableRow key={store.id}>
                                                <TableCell className="font-medium">
                                                    <button
                                                        onClick={() => handleOpenModules(store)}
                                                        className="hover:underline hover:text-primary text-left"
                                                        title="Ver y editar módulos de este negocio"
                                                    >
                                                        {store.name}
                                                    </button>
                                                </TableCell>
                                                <TableCell>{store.category || '—'}</TableCell>
                                                <TableCell>
                                                    <div>{store.profiles?.full_name || '—'}</div>
                                                    <div className="text-xs text-muted-foreground">{store.profiles?.email}</div>
                                                </TableCell>
                                                <TableCell>{new Date(store.created_at).toLocaleDateString('es-CO')}</TableCell>
                                                <TableCell>
                                                    <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
                                                </TableCell>
                                                <TableCell className="text-right space-x-2">
                                                    {accionesDeNegocio(store)}
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })}
                                </TableBody>
                            </Table>
                            </div>
                            </>
                        )}
                    </CardContent>
                </Card>

                <AccountsPanel />

                <SupportTicketsPanel />

                <ChatReportsPanel />

                <ClientErrorsPanel />

                <DriverDeclarationsPanel />
            </div>

            <Dialog open={!!moduleEditingStore} onOpenChange={(open) => !open && setModuleEditingStore(null)}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Módulos del negocio — {moduleEditingStore?.name}</DialogTitle>
                        <DialogDescription>
                            Marca los módulos que este negocio necesita. Solo los marcados aparecerán en su menú.
                        </DialogDescription>
                    </DialogHeader>
                    {moduleEditingStore && (() => {
                        const nicho = nichoDeTienda(moduleEditingStore);
                        const todas = modulosDisponibles(nicho);
                        const propias = todas.filter(k => !COMMON_MODULE_LABELS[k]);
                        const comunes = todas.filter(k => COMMON_MODULE_LABELS[k]);

                        const renderCheckbox = (key) => (
                            <label key={key} className="flex items-center gap-2 py-1.5 text-sm cursor-pointer">
                                <Checkbox
                                    checked={pendingEnabled.includes(key)}
                                    onCheckedChange={() => handleToggleModule(key)}
                                />
                                {etiquetaDeModulo(key, nicho.terminology)}
                            </label>
                        );

                        return (
                            <div className="space-y-4 max-h-[50vh] overflow-y-auto pr-1">
                                <div className="flex gap-2">
                                    <Button type="button" variant="outline" size="sm" onClick={() => handleSetAllModules(todas, true)}>Marcar todos</Button>
                                    <Button type="button" variant="outline" size="sm" onClick={() => handleSetAllModules(todas, false)}>Desmarcar todos</Button>
                                </div>
                                {propias.length > 0 && (
                                    <div>
                                        <p className="text-xs font-semibold text-muted-foreground uppercase mb-1">
                                            Específicos de {nicho.label}
                                        </p>
                                        {propias.map(renderCheckbox)}
                                    </div>
                                )}
                                <div>
                                    <p className="text-xs font-semibold text-muted-foreground uppercase mb-1">
                                        Comunes a todo negocio
                                    </p>
                                    {comunes.map(renderCheckbox)}
                                </div>
                                <div>
                                    <p className="text-xs font-semibold text-muted-foreground uppercase mb-1">Siempre visibles</p>
                                    {SECCIONES_FIJAS.map(({ key, label }) => (
                                        <label key={key} className="flex items-center gap-2 py-1.5 text-sm text-muted-foreground">
                                            <Checkbox checked disabled />
                                            {label}
                                        </label>
                                    ))}
                                </div>
                            </div>
                        );
                    })()}
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setModuleEditingStore(null)}>Cancelar</Button>
                        <Button onClick={handleSaveModules} disabled={savingModules}>
                            {savingModules && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                            Guardar
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
};

export default AdminDashboard;
