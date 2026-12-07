export type SectionId =
  | 'sitios'
  | 'fiestas'
  | 'platos'
  | 'experiencias'
  | 'regiones'
  | 'noticias'
  | 'recomendador'
  | 'miViaje'
  | 'guias';

export type Section = {
  id: SectionId;
  /** Ruta sin idioma; el prefijo `/en` lo agrega la navegación de next-intl. */
  href: `/${string}`;
  status: 'active' | 'soon';
  /** Otras rutas que pertenecen a la sección (el calendario es parte de Fiestas, spec 005; el mapa, de Sitios, spec 008). */
  aliases?: readonly `/${string}`[];
};

/** Secciones de la navegación principal. La portada se abre con el logo; Guías es la zona del equipo de guías (spec 015). */
export const SECTIONS: readonly Section[] = [
  { id: 'sitios', href: '/sitios', status: 'active', aliases: ['/mapa'] },
  { id: 'fiestas', href: '/fiestas', status: 'active', aliases: ['/calendario'] },
  { id: 'platos', href: '/platos', status: 'active' },
  { id: 'experiencias', href: '/experiencias', status: 'active' },
  { id: 'regiones', href: '/regiones', status: 'active' },
  { id: 'noticias', href: '/noticias', status: 'active' },
  { id: 'recomendador', href: '/recomendador', status: 'active' },
  { id: 'miViaje', href: '/mi-viaje', status: 'active' },
  { id: 'guias', href: '/guias', status: 'active' },
];

/** Sección activa derivada de la ruta (estado derivado: nadie lo cambia directamente). */
export function findActiveSection(pathname: string): SectionId | null {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  for (const section of SECTIONS) {
    if (section.status !== 'active') continue;
    for (const href of [section.href, ...(section.aliases ?? [])]) {
      if (path === href || path.startsWith(`${href}/`)) return section.id;
    }
  }
  return null;
}
