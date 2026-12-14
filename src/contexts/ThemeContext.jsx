import React, { createContext, useContext, useEffect, useState } from 'react';
import { almacenLocal } from '@/lib/almacenamiento';

const ThemeContext = createContext();

// Color de la barra de estado del celular: igual al fondo de la cabecera, para que no se vea una franja de otro color.
export const COLOR_BARRA_ESTADO = { light: '#ffffff', dark: '#09090b' };

export function aplicarColorBarraEstado(theme, doc = window.document) {
  const meta = doc.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', COLOR_BARRA_ESTADO[theme] || COLOR_BARRA_ESTADO.light);
}

export const useTheme = () => useContext(ThemeContext);

export const ThemeProvider = ({ children }) => {
  const [theme, setTheme] = useState(() => {
    const savedTheme = almacenLocal.getItem('theme');
    return savedTheme || 'light';
  });

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(theme);
    aplicarColorBarraEstado(theme);
    almacenLocal.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prevTheme) => (prevTheme === 'light' ? 'dark' : 'light'));
  };

  const value = {
    theme,
    toggleTheme,
  };

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};