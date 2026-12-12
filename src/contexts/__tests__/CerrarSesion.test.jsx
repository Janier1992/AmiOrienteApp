/* eslint-disable import/first -- los mocks de vitest van antes de importar el contexto */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, act, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const navegar = vi.fn();
vi.mock('react-router-dom', async (orig) => ({ ...(await orig()), useNavigate: () => navegar }));
vi.mock('@/lib/customSupabaseClient', () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: { user: { id: 'u1' } } }, error: null }),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
      signOut: vi.fn().mockResolvedValue({ error: null }),
    },
  },
}));
vi.mock('@/components/ui/use-toast', () => ({ toast: vi.fn(), useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/lib/pushNotifications', () => ({ olvidarDispositivo: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/lib/limpiarCaches', () => ({ limpiarCachesDeDatos: vi.fn() }));
vi.mock('@/stores/useStoreDashboard', () => ({ useStoreDashboard: { getState: () => ({ reset: vi.fn() }) } }));

import { AuthProvider, useAuth } from '../SupabaseAuthContext';
import { cierreDeSesionReciente, reiniciarCierreDeSesion } from '@/lib/cierreDeSesion';

let cerrar;
const Sonda = () => { cerrar = useAuth().signOut; return null; };

beforeEach(() => { navegar.mockClear(); reiniciarCierreDeSesion(); });

describe('Cerrar sesión', () => {
  it('lleva a la vista principal (sin dejar el panel en el historial) y marca el cierre voluntario', async () => {
    render(<MemoryRouter><AuthProvider><Sonda /></AuthProvider></MemoryRouter>);
    await waitFor(() => expect(cerrar).toBeTypeOf('function'));
    await act(async () => { await cerrar(); });
    expect(navegar).toHaveBeenCalledWith('/', { replace: true });
    expect(cierreDeSesionReciente()).toBe(true);
  });
});
