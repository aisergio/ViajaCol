/**
 * 404 para rutas que no pasan por el proxy de idioma (raro: archivos o rutas internas). La portada es de la
 * zona web, así que el enlace es un <a> que carga el documento (spec 014, FR-008).
 */
export default function GlobalNotFound() {
  return (
    <html lang="es-CO">
      <body
        style={{
          fontFamily: 'system-ui, sans-serif',
          margin: '4rem auto',
          maxWidth: '40rem',
          padding: '0 1rem',
        }}
      >
        <main>
          <h1>Página no encontrada · Page not found</h1>
          <p>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- la portada es de la zona web: entre zonas se navega con <a> (spec 014) */}
            <a href="/ViajaCol">Volver a Viaja Colombia · Back to Viaja Colombia</a>
          </p>
        </main>
      </body>
    </html>
  );
}
