/**
 * ¿La petición sale de una página del mismo sitio? (spec 014, contracts/api-mi-viaje.md). Defensa contra
 * CSRF para las rutas que otras zonas llaman con la cookie de sesión. Los navegadores marcan
 * `Sec-Fetch-Site`; si no lo envían, se compara `Origin` con el origen del sitio. Sin ninguna de las dos
 * marcas no se puede saber de dónde viene: se rechaza.
 */
export function isSameSiteRequest(request: Request, siteOrigin: string): boolean {
  const site = request.headers.get('sec-fetch-site');
  if (site) return site === 'same-origin';
  return request.headers.get('origin') === siteOrigin;
}

/** Para lecturas: solo se rechaza lo que el navegador marcó como de otro sitio. */
export function isMarkedCrossSite(request: Request): boolean {
  const site = request.headers.get('sec-fetch-site');
  return site !== null && site !== 'same-origin';
}
