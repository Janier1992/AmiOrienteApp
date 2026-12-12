import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Settings } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import { supabase } from '@/lib/customSupabaseClient';
import { subirImagenPublica, rutaDeImagen } from '@/lib/imageUpload';
import SelectorDeUbicacion from '@/components/maps/SelectorDeUbicacion';

const StoreConfigTab = ({ store: initialStore, setStore, user, onStoreCreated }) => {
  const [storeConfig, setStoreConfig] = useState({
    name: '',
    description: '',
    logo_url: '',
    address: '',
    latitude: null,
    longitude: null,
    hours: '',
    contact_email: '',
    contact_phone: '',
    whatsapp: '',
    facebook_url: '',
    instagram_url: '',
  });
  const [loading, setLoading] = useState(false);
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState(null);

  const handleLogoFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setLogoFile(e.target.files[0]);
    }
  };

  useEffect(() => {
    if (!logoFile) {
      setLogoPreviewUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(logoFile);
    setLogoPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [logoFile]);

  useEffect(() => {
    if (initialStore) {
      setStoreConfig({
        name: initialStore.name || '',
        description: initialStore.description || '',
        logo_url: initialStore.logo_url || '',
        address: initialStore.address || '',
        latitude: initialStore.latitude ?? null,
        longitude: initialStore.longitude ?? null,
        hours: initialStore.hours || '',
        contact_email: initialStore.contact_email || '',
        contact_phone: initialStore.contact_phone || '',
        whatsapp: initialStore.whatsapp || '',
        facebook_url: initialStore.facebook_url || '',
        instagram_url: initialStore.instagram_url || '',
      });
    }
  }, [initialStore]);

  const handleConfigChange = (e) => {
    setStoreConfig({ ...storeConfig, [e.target.name]: e.target.value });
  };

  const handleSaveConfig = async () => {
    if (!user) {
        toast({ title: "Error", description: "Debes iniciar sesión para guardar.", variant: "destructive" });
        return;
    }

    setLoading(true);
    let updatedStore;

    if (initialStore) {
        // Sin punto marcado no se envían las columnas de ubicación (así guardar el resto nunca depende de ellas).
        const { latitude, longitude, ...sinUbicacion } = storeConfig;
        let payload = latitude === null ? sinUbicacion : storeConfig;
        if (logoFile) {
            try {
                // El logo va dentro de la carpeta del negocio (la base solo deja escribir ahí).
                const logoUrl = await subirImagenPublica(supabase, logoFile, rutaDeImagen(initialStore.id, logoFile.name, 'logos'));
                payload = { ...payload, logo_url: logoUrl };
            } catch (uploadError) {
                toast({ title: "Error al subir el logo", description: uploadError.message, variant: "destructive" });
                setLoading(false);
                return;
            }
        }

        const { data, error } = await supabase
            .from('stores')
            .update(payload)
            .eq('id', initialStore.id)
            .select('*, service_categories(name)')
            .single();
        if (error) {
            toast({ title: "Error al actualizar", description: error.message, variant: "destructive" });
        } else {
            toast({ title: "Configuración guardada", description: "Los cambios se han guardado exitosamente" });
            updatedStore = data;
        }
    } else {
        toast({ title: "Error", description: "No se encontró una tienda para actualizar.", variant: "destructive" });
    }
    
    if (updatedStore) {
      setStore(updatedStore);
      setLogoFile(null);
      if(onStoreCreated) onStoreCreated();
    }
    setLoading(false);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Configuración del Negocio</CardTitle>
        <p className="text-sm text-gray-600">Actualiza los detalles públicos de tu negocio.</p>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div>
            <label htmlFor="config-name" className="block text-sm font-medium text-gray-700 mb-2">Nombre del Negocio</label>
            <Input id="config-name" type="text" name="name" value={storeConfig.name} onChange={handleConfigChange} />
          </div>
          <div>
            <label htmlFor="config-description" className="block text-sm font-medium text-gray-700 mb-2">Descripción</label>
            <Textarea id="config-description" name="description" value={storeConfig.description} onChange={handleConfigChange} rows={3} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Logotipo</label>
            <div className="flex items-center gap-4">
              {(logoPreviewUrl || storeConfig.logo_url) && (
                <img
                  src={logoPreviewUrl || storeConfig.logo_url}
                  alt="Logo actual"
                  className="h-16 w-16 rounded-lg object-cover border"
                />
              )}
              <Input id="config-logo-file" type="file" accept="image/*" onChange={handleLogoFileChange} className="max-w-xs" />
            </div>
            <Input
              id="config-logo_url"
              type="url"
              name="logo_url"
              value={storeConfig.logo_url}
              onChange={handleConfigChange}
              placeholder="O pega una URL de imagen directamente"
              className="mt-2"
            />
          </div>
          <div>
            <label htmlFor="config-address" className="block text-sm font-medium text-gray-700 mb-2">Dirección</label>
            <Input id="config-address" type="text" name="address" value={storeConfig.address} onChange={handleConfigChange} />
          </div>
          <div>
            <p className="block text-sm font-medium text-gray-700 mb-2">Ubicación exacta del negocio</p>
            {storeConfig.latitude === null && (
              <p className="mb-2 rounded-md border border-amber-300 bg-amber-50 p-2 text-sm text-amber-900" role="status">
                Aún no marcaste dónde queda tu negocio. Sin el punto, el domiciliario no verá el lugar de recogida en el mapa.
              </p>
            )}
            <SelectorDeUbicacion
              value={storeConfig.latitude !== null ? { lat: Number(storeConfig.latitude), lng: Number(storeConfig.longitude) } : null}
              textoDeBusqueda={storeConfig.address}
              onChange={({ lat, lng, direccion }) => setStoreConfig((c) => ({
                ...c, latitude: lat, longitude: lng, address: c.address.trim() ? c.address : (direccion || c.address),
              }))}
            />
            <p className="mt-1 text-xs text-gray-500">Marca el punto estando en el negocio (botón «Usar mi ubicación actual») o arrastra el marcador hasta la puerta.</p>
          </div>
          <div>
            <label htmlFor="config-hours" className="block text-sm font-medium text-gray-700 mb-2">Horario de Atención</label>
            <Input id="config-hours" type="text" name="hours" value={storeConfig.hours} onChange={handleConfigChange} placeholder="Ej: Lun-Sáb 8:00 AM - 8:00 PM" />
          </div>

          <div className="pt-2">
            <h3 className="font-semibold text-gray-900 border-b pb-1 mb-4">Contacto</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="config-contact_email">Correo de Contacto</Label>
                <Input id="config-contact_email" type="email" name="contact_email" value={storeConfig.contact_email} onChange={handleConfigChange} placeholder="correo@ejemplo.com" className="mt-2" />
              </div>
              <div>
                <Label htmlFor="config-contact_phone">Teléfono / Celular</Label>
                <Input id="config-contact_phone" name="contact_phone" value={storeConfig.contact_phone} onChange={handleConfigChange} placeholder="+57 300..." className="mt-2" />
              </div>
              <div>
                <Label htmlFor="config-whatsapp">WhatsApp</Label>
                <Input id="config-whatsapp" name="whatsapp" value={storeConfig.whatsapp} onChange={handleConfigChange} placeholder="573001234567" className="mt-2" />
                <p className="text-xs text-muted-foreground mt-1">Usado para "Pedir/Reservar por WhatsApp" en turismo. Solo números, con indicativo del país.</p>
              </div>
            </div>
          </div>

          <div className="pt-2">
            <h3 className="font-semibold text-gray-900 border-b pb-1 mb-4">Redes Sociales</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="config-facebook_url">Facebook</Label>
                <Input id="config-facebook_url" name="facebook_url" value={storeConfig.facebook_url} onChange={handleConfigChange} placeholder="https://facebook.com/..." className="mt-2" />
              </div>
              <div>
                <Label htmlFor="config-instagram_url">Instagram</Label>
                <Input id="config-instagram_url" name="instagram_url" value={storeConfig.instagram_url} onChange={handleConfigChange} placeholder="https://instagram.com/..." className="mt-2" />
              </div>
            </div>
          </div>

          <Button onClick={handleSaveConfig} className="bg-primary text-primary-foreground hover:bg-primary/90" disabled={loading}>
            <Settings className="mr-2 h-4 w-4" />
            {loading ? 'Guardando...' : 'Guardar Cambios'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

export default StoreConfigTab;