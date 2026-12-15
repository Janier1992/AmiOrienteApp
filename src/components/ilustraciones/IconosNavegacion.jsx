import React from 'react';

/**
 * Íconos propios de la barra de navegación inferior: trazo redondeado y relleno suave que se acentúa
 * en la sección activa (en vez de los íconos de línea genéricos de la librería).
 */
const Icono = ({ activo, className, children }) => (
  <svg
    viewBox="0 0 28 28"
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
    style={{ '--relleno': activo ? 0.28 : 0.1 }}
  >
    {children}
  </svg>
);
const Relleno = (props) => <path {...props} fill="currentColor" fillOpacity="var(--relleno)" stroke="none" />;

export const IconoInicio = (p) => (
  <Icono {...p}>
    <Relleno d="M5 13.5 14 5l9 8.5V23a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z" />
    <path d="M3.5 14 14 4.5 24.5 14" />
    <path d="M6 12.5V23a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V12.5" />
    <path d="M11.5 24v-6a2.5 2.5 0 0 1 5 0v6" />
    <path d="M19.5 7V4.5h2.5v4" />
  </Icono>
);

export const IconoProductos = (p) => (
  <Icono {...p}>
    <Relleno d="M5 10h18l-1.2 12.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8z" />
    <path d="M5 10h18l-1.2 12.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8z" />
    <path d="M10 13.5V9a4 4 0 0 1 8 0v4.5" />
    <path d="M12 17.5c.6 1 1.3 1.5 2 1.5s1.4-.5 2-1.5" />
  </Icono>
);

export const IconoServicios = (p) => (
  <Icono {...p}>
    <Relleno d="M5 13h18v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z" />
    <path d="M5 13v9a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-9" />
    <path d="M3.5 6.5h21l1.5 5a3 3 0 0 1-6 0 3 3 0 0 1-5 0 3 3 0 0 1-5 0 3 3 0 0 1-6 0z" />
    <path d="M11 23v-5.5h6V23" />
  </Icono>
);

export const IconoTurismo = (p) => (
  <Icono {...p}>
    <Relleno d="M3 23 11 10l4.5 7 3-4.5L25 23z" />
    <path d="M3 23 11 10l4.5 7 3-4.5L25 23z" />
    <path d="M18.5 8.2c0 2-2.2 4-2.2 4s-2.2-2-2.2-4a2.2 2.2 0 0 1 4.4 0z" />
    <circle cx="16.3" cy="8.2" r=".6" fill="currentColor" />
  </Icono>
);
