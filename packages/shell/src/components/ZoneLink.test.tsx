import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IntentLink } from './IntentLink';
import { routeOf, ZoneLink } from './ZoneLink';

let locale = 'es';
vi.mock('next-intl', () => ({ useLocale: () => locale }));
// El Link de next-intl necesita el router de Next.js: aquí basta marcar que se usó.
vi.mock('../i18n/intl-navigation', () => ({
  IntlLink: ({
    href,
    children,
    prefetch,
    ...props
  }: {
    href: unknown;
    children: ReactNode;
    prefetch?: unknown;
  }) => (
    <a data-next-link data-prefetch={String(prefetch)} href={String(href)} {...props}>
      {children}
    </a>
  ),
}));

afterEach(() => {
  vi.unstubAllEnvs();
  locale = 'es';
});

describe('ZoneLink', () => {
  it('dentro de la misma zona usa el Link de next-intl', () => {
    vi.stubEnv('ZONE', 'web');
    render(<ZoneLink href="/sitios">Sitios</ZoneLink>);
    const link = screen.getByRole('link', { name: 'Sitios' });
    expect(link).toHaveAttribute('data-next-link');
    expect(link).toHaveAttribute('href', '/sitios');
  });

  it('hacia otra zona usa un <a> con basePath e idioma, sin props de Next.js', () => {
    vi.stubEnv('ZONE', 'web');
    locale = 'en';
    render(
      <ZoneLink href="/fiestas" prefetch={false} replace className="x">
        Festivals
      </ZoneLink>,
    );
    const link = screen.getByRole('link', { name: 'Festivals' });
    expect(link).not.toHaveAttribute('data-next-link');
    expect(link).toHaveAttribute('href', '/ViajaCol/en/fiestas');
    expect(link).toHaveClass('x');
    expect(link).not.toHaveAttribute('replace');
  });

  it('no pasa transitionTypes al <a> (las tarjetas de guías enlazan a fichas de otras zonas)', () => {
    vi.stubEnv('ZONE', 'guias');
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <ZoneLink href="/sitios/nuqui" transitionTypes={['nav-forward']}>
        Nuquí
      </ZoneLink>,
    );
    const link = screen.getByRole('link', { name: 'Nuquí' });
    expect(link).toHaveAttribute('href', '/ViajaCol/sitios/nuqui');
    expect(link).not.toHaveAttribute('transitiontypes');
    expect(link).not.toHaveAttribute('transitionTypes');
    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('respeta el idioma pedido y las rutas con consulta', () => {
    vi.stubEnv('ZONE', 'eventos');
    render(
      <ZoneLink href={{ pathname: '/sitios', query: { region: 'caribe' } }} locale="en">
        Sites
      </ZoneLink>,
    );
    expect(screen.getByRole('link', { name: 'Sites' })).toHaveAttribute(
      'href',
      '/ViajaCol/en/sitios?region=caribe',
    );
  });
});

describe('IntentLink entre zonas', () => {
  it('hacia otra zona es un <a> sin la precarga de Next.js', () => {
    vi.stubEnv('ZONE', 'web');
    render(<IntentLink href="/calendario">Calendario</IntentLink>);
    const link = screen.getByRole('link', { name: 'Calendario' });
    expect(link).not.toHaveAttribute('data-next-link');
    expect(link).toHaveAttribute('href', '/ViajaCol/calendario');
  });

  it('dentro de la zona conserva la precarga por intención', () => {
    vi.stubEnv('ZONE', 'web');
    render(<IntentLink href="/platos">Platos</IntentLink>);
    const link = screen.getByRole('link', { name: 'Platos' });
    expect(link).toHaveAttribute('data-next-link');
    expect(link).toHaveAttribute('data-prefetch', 'false');
  });
});

describe('routeOf', () => {
  it('convierte el href de objeto en ruta con consulta', () => {
    expect(routeOf('/a')).toBe('/a');
    expect(routeOf({ pathname: '/sitios', query: { q: 'playa', tag: ['a', 'b'] } })).toBe(
      '/sitios?q=playa&tag=a&tag=b',
    );
    expect(routeOf({ pathname: '/sitios' })).toBe('/sitios');
  });
});
