
import { lazy } from 'react';
import { importarConReintento } from '@/lib/recargaPorVersion';

// Registry to keep track of loaded and preloaded components
const componentCache = new Map();

/**
 * Creates a lazy-loaded component with prefetching capabilities.
 * @param {string} chunkName - Unique identifier for the chunk
 * @param {Function} importFunc - The dynamic import function () => import(...)
 */
export function lazyWithPrefetch(chunkName, importFunc) {
  // Si la app quedó en una versión vieja (archivos que ya no existen), se reintenta y se recarga una vez.
  const Component = lazy(() => importarConReintento(importFunc));
  
  // Store the import function for manual prefetching
  componentCache.set(chunkName, importFunc);
  
  return Component;
}

/**
 * Prefetches routes based on priority using requestIdleCallback
 * @param {string[]} chunkNames - List of chunk names to prefetch
 * @param {'high'|'low'} priority - Priority of prefetching
 */
export function prefetchRoutes(chunkNames, priority = 'low') {
  if (typeof window === 'undefined') return;

  const prefetch = () => {
    chunkNames.forEach(name => {
      const importFunc = componentCache.get(name);
      if (importFunc) {
        // Execute the import to load the chunk into browser cache
        // El precargado es una optimización: si falla, la ruta se carga cuando se visite.
        importFunc().catch(() => {});
      }
    });
  };

  if (priority === 'high') {
    // Execute immediately but in next tick to avoid blocking main thread
    setTimeout(prefetch, 0);
  } else {
    // Execute when browser is idle
    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(prefetch, { timeout: 2000 });
    } else {
      setTimeout(prefetch, 2000);
    }
  }
}
