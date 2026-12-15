
import React from 'react';
import { Helmet } from 'react-helmet';
import { useLocation } from 'react-router-dom';

 // Imports shifted to Sheet component mostly





// Redefining Sidebar Internal Content here or importing it?
// To avoid circular deps or complex prop drilling, let's keep the Navigation Logic localized or passed pure.
// Actually, `DashboardSidebar` in previous step handled BOTH desktop and mobile trigger. 
// So DashboardLayout just needs to provide the Main Content area and let Sidebar handle itself.

import { DashboardSidebar } from './DashboardSidebar';
import { useForcedLightTheme } from '@/hooks/use-forced-light-theme';

// Nombre de la sección en la que está la persona (según la ruta), para el encabezado.
const seccionActual = (navItems = [], pathname = '') => {
  const base = '/tienda/dashboard';
  const resto = pathname.startsWith(base) ? pathname.slice(base.length).replace(/^\/+|\/+$/g, '') : '';
  const item = navItems.find((i) => (i.path || '') === resto.split('/')[0]);
  return item?.label || 'Resumen';
};

export const DashboardLayout = ({ title, navItems, children }) => {
  useForcedLightTheme();
  const { pathname } = useLocation();
  const seccion = seccionActual(navItems, pathname);
  return (
    <div className="min-h-screen bg-slate-50 flex">
      <Helmet>
        <title>{title || 'Dashboard'} | AmiOriente</title>
      </Helmet>

      {/* Sidebar (Handles its own Mobile Trigger/Drawer) */}
      <DashboardSidebar title={title} navItems={navItems} />

      {/* Main Content Area */}
      <main data-tour="store-content" className="flex-1 min-w-0 transition-all duration-300 ease-in-out lg:ml-72 w-full">
        <div className="h-full p-4 sm:p-6 lg:p-8 animate-in fade-in duration-500">
          {/* En el celular el botón del menú flota arriba a la izquierda: este encabezado dice en qué negocio y sección estás. */}
          <header className="mb-4 flex min-h-[44px] flex-col justify-center pl-14 lg:mb-0 lg:min-h-0 lg:pl-0">
            <p className="truncate text-xs text-muted-foreground lg:sr-only">{String(title || '').replace(/^Dashboard\s*-\s*/i, '')}</p>
            <h1 className="truncate text-lg font-semibold text-slate-900 lg:sr-only">{seccion}</h1>
          </header>
          {children}
        </div>
      </main>
    </div>
  );
};
