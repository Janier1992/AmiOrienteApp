import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import InProgressOrdersTab from '../InProgressOrdersTab';
import { deliveryService } from '@/services/deliveryService';

vi.mock('../DeliveryMap', () => ({ default: () => null }));
vi.mock('@/components/shared/OrderChat', () => ({ default: () => <button type="button">Mensajes</button> }));
vi.mock('@/services/deliveryService', () => ({ deliveryService: { obtenerContactoDelCliente: vi.fn() } }));

const pedido = {
  id: 'aaaaaaaa-0000-0000-0000-000000000000', total: 20000, status: 'En curso',
  deliveries: { pickup_address: 'Tienda', delivery_address: 'Calle 1' },
};

const botonLlamar = () => screen.getByRole('button', { name: /llamar/i });

beforeEach(() => vi.clearAllMocks());

describe('InProgressOrdersTab · botón Llamar', () => {
  it('se habilita con el teléfono que entrega el servidor', async () => {
    deliveryService.obtenerContactoDelCliente.mockResolvedValue({ first_name: 'Ana', phone: '3001234567' });
    render(<InProgressOrdersTab orders={[pedido]} onCompleteOrder={() => {}} />);
    await waitFor(() => expect(botonLlamar().disabled).toBe(false));
    expect(botonLlamar().closest('a').getAttribute('href')).toBe('tel:3001234567');
    expect(deliveryService.obtenerContactoDelCliente).toHaveBeenCalledWith(pedido.id);
  });

  it('queda deshabilitado si el servidor no entrega el teléfono', async () => {
    deliveryService.obtenerContactoDelCliente.mockResolvedValue(null);
    render(<InProgressOrdersTab orders={[pedido]} onCompleteOrder={() => {}} />);
    await waitFor(() => expect(deliveryService.obtenerContactoDelCliente).toHaveBeenCalled());
    expect(botonLlamar().disabled).toBe(true);
    expect(botonLlamar().closest('a').getAttribute('href')).toBeNull();
  });

  it('queda deshabilitado si la consulta falla (sin romper la pantalla)', async () => {
    deliveryService.obtenerContactoDelCliente.mockRejectedValue(new Error('sin conexión'));
    render(<InProgressOrdersTab orders={[pedido]} onCompleteOrder={() => {}} />);
    await waitFor(() => expect(deliveryService.obtenerContactoDelCliente).toHaveBeenCalled());
    expect(botonLlamar().disabled).toBe(true);
  });
});

describe('InProgressOrdersTab · No puedo entregar', () => {
  beforeEach(() => deliveryService.obtenerContactoDelCliente.mockResolvedValue(null));

  it('no muestra el botón si el panel no maneja devoluciones', () => {
    render(<InProgressOrdersTab orders={[pedido]} onCompleteOrder={() => {}} />);
    expect(screen.queryByRole('button', { name: /no puedo entregar/i })).toBeNull();
  });

  it('exige un motivo y devuelve el pedido con el motivo y si ya lo recogió', async () => {
    const onRelease = vi.fn().mockResolvedValue('Listo para recogida');
    render(<InProgressOrdersTab orders={[pedido]} onCompleteOrder={() => {}} onReleaseOrder={onRelease} />);
    fireEvent.click(screen.getByRole('button', { name: /no puedo entregar/i }));
    const confirmar = screen.getByRole('button', { name: /devolver pedido/i });
    expect(confirmar.disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /se me dañó la moto/i }));
    fireEvent.click(screen.getByLabelText(/ya recogí el pedido/i));
    expect(confirmar.disabled).toBe(false);
    fireEvent.click(confirmar);
    await waitFor(() => expect(onRelease).toHaveBeenCalledWith(pedido.id, 'Se me dañó la moto o el vehículo', true));
  });

  it('si falla la devolución deja el diálogo abierto para reintentar', async () => {
    const onRelease = vi.fn().mockRejectedValue(new Error('sin conexión'));
    render(<InProgressOrdersTab orders={[pedido]} onCompleteOrder={() => {}} onReleaseOrder={onRelease} />);
    fireEvent.click(screen.getByRole('button', { name: /no puedo entregar/i }));
    fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: 'Emergencia' } });
    fireEvent.click(screen.getByRole('button', { name: /devolver pedido/i }));
    await waitFor(() => expect(onRelease).toHaveBeenCalled());
    expect(screen.getByRole('button', { name: /devolver pedido/i })).toBeTruthy();
  });
});

describe('InProgressOrdersTab · «Ya recogí el pedido»', () => {
  const asignado = { ...pedido, deliveries: { ...pedido.deliveries, status: 'Asignado' } };

  it('aparece mientras la entrega está «Asignado» y registra la recogida', async () => {
    deliveryService.obtenerContactoDelCliente.mockResolvedValue(null);
    const onPickedUp = vi.fn();
    render(<InProgressOrdersTab orders={[asignado]} onCompleteOrder={() => {}} onPickedUp={onPickedUp} />);
    fireEvent.click(screen.getByRole('button', { name: /ya recogí el pedido/i }));
    expect(onPickedUp).toHaveBeenCalledWith(pedido.id);
    await waitFor(() => expect(deliveryService.obtenerContactoDelCliente).toHaveBeenCalled());
  });

  it('desaparece cuando ya recogió (no se puede recoger dos veces)', async () => {
    deliveryService.obtenerContactoDelCliente.mockResolvedValue(null);
    const recogido = { ...pedido, deliveries: { ...pedido.deliveries, status: 'Recogido' } };
    render(<InProgressOrdersTab orders={[recogido]} onCompleteOrder={() => {}} onPickedUp={() => {}} />);
    expect(screen.queryByRole('button', { name: /ya recogí el pedido/i })).toBeNull();
    await waitFor(() => expect(deliveryService.obtenerContactoDelCliente).toHaveBeenCalled());
  });
});

describe('InProgressOrdersTab · Mensajes', () => {
  it('muestra el botón «Mensajes» del chat con el cliente', () => {
    render(<InProgressOrdersTab orders={[{ id: 'abcdef123456', total: 1000, status: 'En curso', deliveries: {} }]} onCompleteOrder={() => {}} />);
    expect(screen.getByRole('button', { name: /mensajes/i })).toBeTruthy();
  });
});

describe('InProgressOrdersTab · Completar con foto opcional', () => {
  const abrir = () => {
    deliveryService.obtenerContactoDelCliente.mockResolvedValue(null);
    const onComplete = vi.fn().mockResolvedValue();
    render(<InProgressOrdersTab orders={[pedido]} onCompleteOrder={onComplete} />);
    fireEvent.click(screen.getByRole('button', { name: /^completar$/i }));
    return onComplete;
  };

  it('permite completar sin foto', async () => {
    const onComplete = abrir();
    fireEvent.click(await screen.findByRole('button', { name: /completar sin foto/i }));
    await waitFor(() => expect(onComplete).toHaveBeenCalledWith(pedido.id, null));
  });

  it('entrega la foto tomada al completar', async () => {
    const onComplete = abrir();
    await screen.findByText(/evidencia/i);
    const archivo = new File(['x'], 'entrega.jpg', { type: 'image/jpeg' });
    global.URL.createObjectURL = vi.fn(() => 'blob:vista');
    global.URL.revokeObjectURL = vi.fn();
    fireEvent.change(screen.getByLabelText(/foto de la entrega/i), { target: { files: [archivo] } });
    fireEvent.click(await screen.findByRole('button', { name: /completar con foto/i }));
    await waitFor(() => expect(onComplete).toHaveBeenCalledWith(pedido.id, archivo));
  });
});
