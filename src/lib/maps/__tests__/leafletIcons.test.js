import { describe, it, expect } from 'vitest';
import L from 'leaflet';
import { storeIcon, customerIcon, deliveryPersonIcon } from '../leafletIcons';

describe('íconos de los mapas', () => {
  it('el ícono por defecto sale de archivos propios (no de otros sitios)', () => {
    const { iconUrl, iconRetinaUrl, shadowUrl } = L.Icon.Default.prototype.options;
    for (const url of [iconUrl, iconRetinaUrl, shadowUrl]) {
      expect(url).toBeTruthy();
      expect(url).not.toMatch(/^https?:\/\//);
    }
  });

  it('los marcadores de negocio, cliente y domiciliario son propios y distintos', () => {
    const urls = [storeIcon, customerIcon, deliveryPersonIcon].map((i) => i.options.iconUrl);
    urls.forEach((u) => expect(u).not.toMatch(/^https?:\/\//));
    expect(new Set(urls).size).toBe(3);
  });
});
