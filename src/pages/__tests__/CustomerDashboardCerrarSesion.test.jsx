/* eslint-disable import/first -- los mocks de vitest van antes de importar el panel */
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const auth = { user: { id: 'u1', user_metadata: { role: 'cliente' } }, signOut: vi.fn(), loading: false };
vi.mock('@/contexts/SupabaseAuthContext', () => ({ useAuth: () => auth }));
vi.mock('@/lib/customSupabaseClient', () => {
  const consulta = {
    select: () => consulta, eq: () => consulta, order: () => Promise.resolve({ data: [], error: null }),
    single: () => Promise.resolve({ data: { id: 'u1', full_name: 'Ana' }, error: null }),
    in: () => consulta, limit: () => consulta, maybeSingle: () => Promise.resolve({ data: null, error: null }),
    then: (ok) => Promise.resolve({ data: [], error: null }).then(ok),
  };
  return { supabase: { from: () => consulta, channel: () => ({ on() { return this; }, subscribe: () => ({}) }), removeChannel: vi.fn() } };
});
vi.mock('@/components/ui/use-toast', () => ({ toast: vi.fn(), useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/components/customer-dashboard/TeamMembershipBanner', () => ({ default: ({ userId }) => <p>banner {userId}</p> }));

import CustomerDashboard from '../CustomerDashboard';

describe('CustomerDashboard al cerrar sesión', () => {
  it('cuando `user` pasa a null con el panel ya cargado no falla (antes: «Cannot read properties of null (reading id)»)', async () => {
    const espiar = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { rerender } = render(<MemoryRouter><CustomerDashboard /></MemoryRouter>);
    await screen.findByText('banner u1');
    auth.user = null;
    expect(() => rerender(<MemoryRouter><CustomerDashboard /></MemoryRouter>)).not.toThrow();
    await waitFor(() => expect(screen.queryByText(/banner/)).toBeNull());
    espiar.mockRestore();
  });
});
