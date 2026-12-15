import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LEGAL_VERSION } from '@/config/legal';

globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };

vi.mock('react-helmet', () => ({ Helmet: () => null }));
vi.mock('framer-motion', () => {
  const Div = ({ children, initial, animate, transition, ...p }) => <div {...p}>{children}</div>;
  return { motion: { div: Div }, AnimatePresence: ({ children }) => <>{children}</> };
});

const mockRpc = vi.fn();
const mockSignOut = vi.fn().mockResolvedValue({ error: null });
vi.mock('@/lib/customSupabaseClient', () => ({ supabase: { rpc: (...a) => mockRpc(...a), auth: { signOut: (...a) => mockSignOut(...a) } } }));
vi.mock('@/lib/pushNotifications', () => ({ olvidarDispositivo: vi.fn().mockResolvedValue(undefined) }));
const auth = { signUp: null, user: null, session: null };
const mockSignUp = vi.fn();
vi.mock('@/contexts/SupabaseAuthContext', () => ({ useAuth: () => ({ ...auth, signUp: mockSignUp }) }));
const toast = vi.fn();
vi.mock('@/components/ui/use-toast', () => ({ toast: (...a) => toast(...a) }));

// El lienzo de firma no funciona en jsdom: un botón entrega una firma de prueba.
// La cámara no funciona en jsdom: un botón entrega una foto de prueba.
vi.mock('@/components/delivery/PhotoCapture', () => ({
  default: ({ onChange }) => (
    <button type="button" onClick={() => onChange(`data:image/jpeg;base64,${'B'.repeat(2500)}`)}>Tomar foto (prueba)</button>
  ),
}));

vi.mock('@/components/auth/SignaturePad', () => ({
  default: ({ onChange }) => (
    <button type="button" onClick={() => onChange(`data:image/png;base64,${'A'.repeat(400)}`)}>Firmar (prueba)</button>
  ),
}));

const nextYear = `${new Date().getFullYear() + 1}-06-30`;

const fillEverything = () => {
  const typeIn = (placeholderOrLabel, value, by = 'placeholder') => {
    const el = by === 'label' ? screen.getByLabelText(placeholderOrLabel) : screen.getByPlaceholderText(placeholderOrLabel);
    fireEvent.change(el, { target: { value } });
  };
  typeIn('Nombre Completo', 'Dora Domi');
  typeIn('Correo Electrónico', 'dora@correo.com');
  typeIn('Teléfono', '3001112233');
  typeIn(/Dirección/, 'Calle 1');
  typeIn(/Contraseña/, 'Abcdef1!');
  typeIn('Número de documento', '1037000111', 'label');
  typeIn('Placa del vehículo', 'ABC12D', 'label');
  typeIn('Licencia de conducción No.', 'LIC123', 'label');
  typeIn('Vencimiento de la licencia', nextYear, 'label');
  typeIn('Aseguradora del SOAT', 'Bolívar', 'label');
  typeIn('Vencimiento del SOAT', nextYear, 'label');
  typeIn('Vencimiento de la revisión técnico-mecánica', nextYear, 'label');
  typeIn('Salud (EPS)', 'Sura', 'label');
  typeIn('Fondo de pensión', 'Porvenir', 'label');
  typeIn('Riesgos laborales (ARL)', 'Positiva', 'label');
};

// El registro es de 4 pasos: se avanza con «Siguiente» (3 veces si todo está completo) y se envía en el último.
const crearCuenta = () => {
  for (let i = 0; i < 3; i++) fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
  fireEvent.click(screen.getByRole('button', { name: 'Crear Cuenta' }));
};

beforeEach(() => {
  vi.clearAllMocks();
  auth.session = null; auth.user = null;
  mockRpc.mockResolvedValue({ data: 'decl-uuid-123', error: null });
  mockSignUp.mockResolvedValue({ user: { identities: [{ id: '1' }] }, session: null, error: null });
});

describe('registro de domiciliario con declaración firmada', () => {
  it('no se puede crear la cuenta sin firma ni aceptación', async () => {
    const { default: DeliveryRegister } = await import('../DeliveryRegister');
    render(<MemoryRouter><DeliveryRegister /></MemoryRouter>);
    expect(screen.getByRole('button', { name: 'Crear Cuenta' }).disabled).toBe(true);
  });

  it('con documentos vencidos se rechaza antes de guardar nada', async () => {
    const { default: DeliveryRegister } = await import('../DeliveryRegister');
    render(<MemoryRouter><DeliveryRegister /></MemoryRouter>);
    fillEverything();
    fireEvent.change(screen.getByLabelText('Vencimiento del SOAT'), { target: { value: '2020-01-01' } });
    screen.getAllByRole('checkbox').forEach((c) => fireEvent.click(c));
    fireEvent.click(screen.getByText('Tomar foto (prueba)'));
    fireEvent.click(screen.getByText('Firmar (prueba)'));
    crearCuenta();
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ description: expect.stringMatching(/SOAT está vencido/) })));
    expect(mockRpc).not.toHaveBeenCalled();
    expect(mockSignUp).not.toHaveBeenCalled();
  });

  it('firma la declaración primero y luego crea la cuenta vinculándola', async () => {
    const { default: DeliveryRegister } = await import('../DeliveryRegister');
    render(<MemoryRouter><DeliveryRegister /></MemoryRouter>);
    fillEverything();
    screen.getAllByRole('checkbox').forEach((c) => fireEvent.click(c));
    fireEvent.click(screen.getByText('Tomar foto (prueba)'));
    fireEvent.click(screen.getByText('Firmar (prueba)'));
    crearCuenta();

    await waitFor(() => expect(mockSignUp).toHaveBeenCalled());
    expect(mockRpc).toHaveBeenCalledWith('submit_driver_declaration_v2', expect.objectContaining({
      p_email: 'dora@correo.com',
      p_full_name: 'Dora Domi',
      p_document_number: '1037000111',
      p_legal_version: LEGAL_VERSION,
      p_photo_jpeg: expect.stringMatching(/^data:image\/jpeg;base64,/),
    }));
    const rpcArgs = mockRpc.mock.calls[0][1];
    expect(rpcArgs.p_document_text).toContain('declaro bajo la gravedad del juramento');
    expect(rpcArgs.p_signature_png).toMatch(/^data:image\/png;base64,/);
    expect(mockRpc.mock.invocationCallOrder[0]).toBeLessThan(mockSignUp.mock.invocationCallOrder[0]);
    expect(mockSignUp.mock.calls[0][2].data).toMatchObject({
      role: 'domiciliario',
      declaration_id: 'decl-uuid-123',
      accepted_terms: true,
      driver_independent_declared: true,
    });
  });

  it('sin fotografía no se crea nada', async () => {
    const { default: DeliveryRegister } = await import('../DeliveryRegister');
    render(<MemoryRouter><DeliveryRegister /></MemoryRouter>);
    fillEverything();
    screen.getAllByRole('checkbox').forEach((c) => fireEvent.click(c));
    fireEvent.click(screen.getByText('Firmar (prueba)'));
    crearCuenta();
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ description: expect.stringMatching(/fotograf/i) })));
    expect(mockRpc).not.toHaveBeenCalled();
    expect(mockSignUp).not.toHaveBeenCalled();
  });

  it('si el servidor rechaza la declaración no se crea la cuenta', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: 'Firma inválida: dibuja tu firma en el recuadro.' } });
    const { default: DeliveryRegister } = await import('../DeliveryRegister');
    render(<MemoryRouter><DeliveryRegister /></MemoryRouter>);
    fillEverything();
    screen.getAllByRole('checkbox').forEach((c) => fireEvent.click(c));
    fireEvent.click(screen.getByText('Tomar foto (prueba)'));
    fireEvent.click(screen.getByText('Firmar (prueba)'));
    crearCuenta();
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'No se pudo guardar tu declaración' })));
    expect(mockSignUp).not.toHaveBeenCalled();
  });
});

describe('registro de domiciliario con una sesión abierta en el navegador', () => {
  const llenarYEnviar = async () => {
    const { default: DeliveryRegister } = await import('../DeliveryRegister');
    render(<MemoryRouter><DeliveryRegister /></MemoryRouter>);
    fillEverything();
    screen.getAllByRole('checkbox').forEach((c) => fireEvent.click(c));
    fireEvent.click(screen.getByText('Tomar foto (prueba)'));
    fireEvent.click(screen.getByText('Firmar (prueba)'));
    crearCuenta();
  };

  it('cierra la sesión ajena ANTES de firmar la declaración (si no, el servidor la rechazaba con 403)', async () => {
    auth.session = { user: { id: 'un-cliente' } };
    const orden = [];
    mockSignOut.mockImplementation(async () => { orden.push('cerrar'); return { error: null }; });
    mockRpc.mockImplementation(async () => { orden.push('firmar'); return { data: 'decl-uuid-123', error: null }; });
    await llenarYEnviar();
    await waitFor(() => expect(mockSignUp).toHaveBeenCalled());
    expect(mockSignOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(orden).toEqual(['cerrar', 'firmar']);
  });

  it('sin sesión abierta no cierra nada', async () => {
    await llenarYEnviar();
    await waitFor(() => expect(mockSignUp).toHaveBeenCalled());
    expect(mockSignOut).not.toHaveBeenCalled();
  });
});

describe('registro de domiciliario por pasos', () => {
  const abrir = async () => {
    const { default: DeliveryRegister } = await import('../DeliveryRegister');
    render(<MemoryRouter><DeliveryRegister /></MemoryRouter>);
  };
  const barra = () => screen.getByRole('progressbar', { name: 'Avance del registro' });

  it('empieza en el paso 1 de 4 y no deja avanzar con datos incompletos', async () => {
    await abrir();
    expect(barra().getAttribute('aria-valuenow')).toBe('1');
    expect(screen.getByText('Paso 1 de 4')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ description: 'Por favor completa todos los campos.' }));
    expect(barra().getAttribute('aria-valuenow')).toBe('1');
  });

  it('una contraseña insegura se avisa en el paso 1', async () => {
    await abrir();
    fillEverything();
    fireEvent.change(screen.getByPlaceholderText(/Contraseña/), { target: { value: 'abc' } });
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Contraseña insegura' }));
    expect(barra().getAttribute('aria-valuenow')).toBe('1');
  });

  it('avanza paso a paso, se puede volver atrás y solo el último paso crea la cuenta', async () => {
    await abrir();
    fillEverything();
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(barra().getAttribute('aria-valuenow')).toBe('2');
    // Paso 2 sin foto: no avanza.
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Revisa tus documentos' }));
    expect(barra().getAttribute('aria-valuenow')).toBe('2');
    fireEvent.click(screen.getByText('Tomar foto (prueba)'));
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(barra().getAttribute('aria-valuenow')).toBe('3');
    // Atrás conserva lo escrito.
    fireEvent.click(screen.getByRole('button', { name: 'Atrás' }));
    expect(barra().getAttribute('aria-valuenow')).toBe('2');
    expect(screen.getByLabelText('Número de documento').value).toBe('1037000111');
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    // Paso 3 sin firmar: no avanza.
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Revisa tu declaración' }));
    expect(barra().getAttribute('aria-valuenow')).toBe('3');
    expect(mockRpc).not.toHaveBeenCalled();
    expect(mockSignUp).not.toHaveBeenCalled();
  });

  it('«Enter» en un campo avanza de paso en vez de crear la cuenta', async () => {
    await abrir();
    fillEverything();
    fireEvent.submit(screen.getByPlaceholderText('Nombre Completo').closest('form'));
    expect(barra().getAttribute('aria-valuenow')).toBe('2');
    expect(mockSignUp).not.toHaveBeenCalled();
  });
});
