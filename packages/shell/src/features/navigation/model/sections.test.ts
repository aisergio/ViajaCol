import { describe, expect, it } from 'vitest';
import { findActiveSection, SECTIONS } from './sections';

describe('findActiveSection', () => {
  it.each([
    ['/sitios', 'sitios'],
    ['/sitios/', 'sitios'],
    ['/sitios/parque-tayrona', 'sitios'],
    ['/fiestas', 'fiestas'],
    ['/calendario', 'fiestas'],
    ['/platos', 'platos'],
    ['/experiencias/salsa-en-cali', 'experiencias'],
    ['/regiones/caribe', 'regiones'],
    ['/noticias', 'noticias'],
    ['/recomendador', 'recomendador'],
    // Guías es la zona del equipo de guías (spec 015): el índice y cada guía la marcan.
    ['/guias', 'guias'],
    ['/guias/pacifica', 'guias'],
  ])('la ruta %s activa %s', (pathname, expected) => {
    expect(findActiveSection(pathname)).toBe(expected);
  });

  it('la portada y las rutas desconocidas no activan nada', () => {
    expect(findActiveSection('/')).toBeNull();
    expect(findActiveSection('/guiasx')).toBeNull();
    expect(findActiveSection('/sitiosx')).toBeNull();
    expect(findActiveSection('/creditos')).toBeNull();
  });

  it('Guías está activa y ya no queda ninguna sección próximamente (spec 015, FR-010)', () => {
    expect(SECTIONS.find((section) => section.id === 'guias')?.status).toBe('active');
    expect(SECTIONS.filter((section) => section.status === 'soon')).toEqual([]);
  });
});
