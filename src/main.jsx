
import '@/lib/authLinks'; // guarda lo que trae el enlace del correo antes de que Supabase lo borre
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { ThemeProvider } from '@/contexts/ThemeContext';
import ErrorBoundary from '@/components/shared/ErrorBoundary';
import { supabase } from '@/lib/customSupabaseClient';
import { iniciarRegistroDeErrores } from '@/lib/errorReporter';
import { limpiarCachesDeDatos } from '@/lib/limpiarCaches';
import { leerRetornoDePago } from '@/lib/pagosEnLinea';
import { recargarUnaVez } from '@/lib/recargaPorVersion';
import { iniciarActualizacionDeVersion } from '@/lib/actualizacionDeVersion';
import { toast } from '@/components/ui/use-toast';
import { ToastAction } from '@/components/ui/toast';
import './index.css';

// El registro del service worker lo inyecta vite-plugin-pwa (injectRegister: 'auto'); aquí solo se busca y se
// aplica la versión nueva cuando la persona vuelve a la app (ver src/lib/actualizacionDeVersion.js).
if (import.meta.env.PROD) {
  iniciarActualizacionDeVersion({
    notificar: ({ alActualizar }) => toast({
      title: 'Hay una versión nueva de AmiOriente',
      description: 'Actualiza cuando termines lo que estás haciendo.',
      duration: 600000,
      action: <ToastAction altText="Actualizar la app ahora" onClick={alActualizar}>Actualizar</ToastAction>,
    }),
  });
}

// Retorno de Wompi: si la aplicación se abrió en /pago-resultado.html (en vez de la página estática),
// se entra a la pantalla de resultado conservando el pedido y la transacción.
if (/pago-resultado\.html$/.test(window.location.pathname)) {
  const retorno = leerRetornoDePago(window.location.search);
  const ruta = `#/pago-resultado?order_id=${retorno.pedido ?? ''}${retorno.transaccion ? `&id=${retorno.transaccion}` : ''}`;
  window.location.replace(window.location.pathname.replace(/pago-resultado\.html$/, '') + ruta);
}

// Teléfonos que usaron versiones anteriores todavía guardan datos de la API en la caché del navegador.
limpiarCachesDeDatos();

// Vite avisa cuando no puede precargar un archivo (versión vieja en el teléfono): se recarga una vez.
window.addEventListener('vite:preloadError', (evento) => {
  if (recargarUnaVez()) evento.preventDefault();
});

// Errores que ven los usuarios → Panel de Administración (solo en la app publicada;
// en desarrollo ya se ven en la consola). Ver src/lib/errorReporter.js.
if (import.meta.env.PROD) {
  iniciarRegistroDeErrores({
    enviar: (datos) => supabase.rpc('log_client_error', datos),
    version: import.meta.env.VITE_APP_VERSION,
  });
}

// El último recurso: si algo falla al arrancar (antes de que exista cualquier pantalla), se muestra un mensaje
// con «Reintentar» en vez de dejar la pantalla en blanco.
ReactDOM.createRoot(document.getElementById('root')).render(
  <ErrorBoundary>
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </ErrorBoundary>
);
