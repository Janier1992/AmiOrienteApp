
import '@/lib/authLinks'; // guarda lo que trae el enlace del correo antes de que Supabase lo borre
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { supabase } from '@/lib/customSupabaseClient';
import { iniciarRegistroDeErrores } from '@/lib/errorReporter';
import { limpiarCachesDeDatos } from '@/lib/limpiarCaches';
import { recargarUnaVez } from '@/lib/recargaPorVersion';
import './index.css';

// Service worker registration is handled automatically by vite-plugin-pwa
// (injectRegister: 'auto' in vite.config.js) — no manual registration needed.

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

ReactDOM.createRoot(document.getElementById('root')).render(
  <>
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </>
);
