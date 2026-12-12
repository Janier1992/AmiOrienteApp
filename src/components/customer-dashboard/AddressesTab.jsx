import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from '@/components/ui/dialog';
import { supabase } from '@/lib/customSupabaseClient';
import { MapPin, Plus, Trash2, Pencil } from 'lucide-react';
import SelectorDeUbicacion from '@/components/maps/SelectorDeUbicacion';
import { toast } from '@/components/ui/use-toast';

const VACIA = { name: '', address_line: '', city: '', is_default: false, lat: null, lng: null };

const AddressesTab = ({ userId }) => {
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [newAddress, setNewAddress] = useState(VACIA);
  const [editandoId, setEditandoId] = useState(null); // id de la dirección que se está ubicando/editando

  useEffect(() => {
    fetchAddresses();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const fetchAddresses = async () => {
    try {
      const { data, error } = await supabase
        .from('user_addresses')
        .select('*')
        .eq('user_id', userId)
        .order('is_default', { ascending: false });
      if (error) throw error;
      setAddresses(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const abrirNueva = () => { setEditandoId(null); setNewAddress(VACIA); setIsAdding(true); };
  const abrirEdicion = (addr) => {
    setEditandoId(addr.id);
    setNewAddress({ name: addr.name, address_line: addr.address_line, city: addr.city || '', is_default: !!addr.is_default, lat: addr.lat ?? null, lng: addr.lng ?? null });
    setIsAdding(true);
  };

  // El selector devuelve el punto real; se rellenan dirección y municipio SOLO si la persona no los escribió.
  const alElegirPunto = ({ lat, lng, direccion, ciudad }) => {
    setNewAddress((a) => ({
      ...a,
      lat, lng,
      address_line: a.address_line.trim() ? a.address_line : (direccion || a.address_line),
      city: ciudad || a.city,
    }));
  };

  const handleAddAddress = async () => {
    if (!newAddress.address_line.trim() || !newAddress.name.trim()) {
      toast({ variant: "destructive", title: "Error", description: "Completa los campos obligatorios." });
      return;
    }
    if (newAddress.lat === null) {
      toast({ variant: "destructive", title: "Falta marcar el punto", description: "Usa tu ubicación, busca la dirección o toca el mapa para marcar el punto exacto." });
      return;
    }

    const fila = {
      name: newAddress.name.trim(),
      address_line: newAddress.address_line.trim(),
      city: newAddress.city.trim() || null,
      is_default: newAddress.is_default,
      lat: newAddress.lat,
      lng: newAddress.lng,
    };
    try {
      if (newAddress.is_default) {
        // Solo una predeterminada
        await supabase.from('user_addresses').update({ is_default: false }).eq('user_id', userId);
      }
      const { error } = editandoId
        ? await supabase.from('user_addresses').update(fila).eq('id', editandoId)
        : await supabase.from('user_addresses').insert([{ ...fila, user_id: userId }]);
      if (error) throw error;

      setIsAdding(false);
      setEditandoId(null);
      setNewAddress(VACIA);
      toast({ title: editandoId ? "Dirección actualizada" : "Dirección agregada", description: "Guardamos el punto exacto en el mapa." });
      fetchAddresses();
    } catch (err) {
      toast({ variant: "destructive", title: "Error", description: err.message });
    }
  };

  const handleDelete = async (id) => {
    try {
      const { error } = await supabase.from('user_addresses').delete().eq('id', id);
      if (error) throw error;
      setAddresses(addresses.filter(a => a.id !== id));
      toast({ title: "Eliminado", description: "Dirección eliminada correctamente." });
    } catch (err) {
      toast({ variant: "destructive", title: "Error", description: "No se pudo eliminar." });
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>Mis Direcciones</CardTitle>
          <CardDescription>Gestiona tus lugares de entrega frecuentes.</CardDescription>
        </div>
        <Dialog open={isAdding} onOpenChange={setIsAdding}>
          <DialogTrigger asChild>
            <Button size="sm" onClick={abrirNueva}><Plus className="h-4 w-4 mr-2" /> Nueva Dirección</Button>
          </DialogTrigger>
          <DialogContent className="max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editandoId ? 'Ubicar / editar dirección' : 'Agregar Nueva Dirección'}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Nombre (ej. Casa, Trabajo)</label>
                <Input value={newAddress.name} onChange={e => setNewAddress({...newAddress, name: e.target.value})} placeholder="Ej: Apartamento Centro" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Dirección Completa</label>
                <Input value={newAddress.address_line} onChange={e => setNewAddress({...newAddress, address_line: e.target.value})} placeholder="Calle 123 # 45-67" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Municipio</label>
                <Input value={newAddress.city} onChange={e => setNewAddress({...newAddress, city: e.target.value})} placeholder="Se completa al marcar el punto (ej. Marinilla, Antioquia)" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Punto exacto en el mapa</label>
                <SelectorDeUbicacion
                  value={newAddress.lat !== null ? { lat: newAddress.lat, lng: newAddress.lng } : null}
                  onChange={alElegirPunto}
                  textoDeBusqueda={[newAddress.address_line, newAddress.city].filter(Boolean).join(', ')}
                />
              </div>
              <div className="flex items-center gap-2">
                <input 
                  type="checkbox" 
                  id="default-addr"
                  checked={newAddress.is_default} 
                  onChange={e => setNewAddress({...newAddress, is_default: e.target.checked})}
                  className="rounded border-gray-300"
                />
                <label htmlFor="default-addr" className="text-sm">Establecer como predeterminada</label>
              </div>
            </div>
            <DialogFooter>
              <Button onClick={handleAddAddress}>Guardar Dirección</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4">
          {addresses.map((addr) => (
            <div key={addr.id} className="flex items-start justify-between p-4 border rounded-lg bg-card hover:bg-accent/5 transition-colors">
              <div className="flex gap-3">
                <div className={`p-2 rounded-full ${addr.is_default ? 'bg-primary/10 text-primary' : 'bg-secondary'}`}>
                  <MapPin className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-semibold">{addr.name}</h4>
                    {addr.is_default && <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium">Predeterminada</span>}
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">{addr.address_line}</p>
                  <p className="text-xs text-muted-foreground">{addr.city}</p>
                  {addr.lat == null && <p className="text-xs text-amber-700 mt-1">Sin punto en el mapa · el domiciliario no verá el lugar exacto</p>}
                </div>
              </div>
              <div className="flex shrink-0">
                <Button variant="ghost" size="icon" aria-label={addr.lat == null ? 'Ubicar en el mapa' : 'Editar ubicación'} onClick={() => abrirEdicion(addr)}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" aria-label="Eliminar dirección" className="text-destructive hover:bg-destructive/10" onClick={() => handleDelete(addr.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
          {!loading && addresses.length === 0 && (
            <p className="text-center text-muted-foreground py-8">No tienes direcciones guardadas.</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default AddressesTab;