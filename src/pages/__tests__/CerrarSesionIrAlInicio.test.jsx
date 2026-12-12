/* eslint-disable import/first -- los mocks de vitest van antes de importar los paneles */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const navegar = vi.fn();
vi.mock('react-router-dom', async (orig) => ({ ...(await orig()), useNavigate: () => navegar }));
const auth = { user: null, signOut: vi.fn(), loading: false };
vi.mock('@/contexts/SupabaseAuthContext', () => ({ useAuth: () => auth }));
vi.mock('@/lib/customSupabaseClient', () => {
  const consulta = {
    select: () => consulta, eq: () => consulta, order: () => Promise.resolve({ data: [], error: null }),
    single: () => Promise.resolve({ data: null, error: null }), in: () => consulta, limit: () => consulta,
    maybeSingle: () => Promise.resolve({ data: null, error: null }),
    then: (ok) => Promise.resolve({ data: [], error: null }).then(ok),
  };
  return { supabase: { from: () => consulta, rpc: () => Promise.resolve({ data: [], error: null }), channel: () => ({ on() { return this; }, subscribe: () => ({}) }), removeChannel: vi.fn() } };
});
vi.mock('@/components/ui/use-toast', () => ({ toast: vi.fn(), useToast: () => ({ toast: vi.fn() }) }));

import CustomerDashboard from '../CustomerDashboard';
import DeliveryDashboard from '../DeliveryDashboard';
import { marcarCierreDeSesion, reiniciarCierreDeSesion } from '@/lib/cierreDeSesion';

const paneles = [
  ['cliente', CustomerDashboard, '/cliente/login'],
  ['domiciliario', DeliveryDashboard, '/domiciliario/login'],
];

beforeEach(() => { navegar.mockClear(); reiniciarCierreDeSesion(); });

describe.each(paneles)('Panel de %s sin sesión', (_n, Panel, login) => {
  it('sin cierre voluntario (enlace directo o sesión vencida) va al login', () => {
    render(<MemoryRouter><Panel /></MemoryRouter>);
    expect(navegar).toHaveBeenCalledWith(login);
  });
  it('justo después de cerrar sesión NO manda al login (el contexto ya lleva a la página principal)', () => {
    marcarCierreDeSesion();
    render(<MemoryRouter><Panel /></MemoryRouter>);
    expect(navegar).not.toHaveBeenCalledWith(login);
  });
});
