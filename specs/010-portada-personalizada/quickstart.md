# Quickstart: Portada personalizada

## 1. En local

```powershell
npm run test --workspace apps/web -- personal-home trip proximo
npm run e2e --workspace apps/web -- portada.spec.ts
```

## 2. La portada sigue en la caché

```powershell
curl.exe -sSI https://aisergio.dev/ViajaCol
curl.exe -sSI https://aisergio.dev/ViajaCol/en
```

- `Cache-Control: s-maxage=31536000`, sin `private` ni `no-store` (SC-001).
- Repetir la petición: `x-cache: Hit from cloudfront`.
- El HTML no trae datos personales, solo las invitaciones de la franja «Para ti».

## 3. La API privada

```powershell
curl.exe -sSi https://aisergio.dev/ViajaCol/api/mi-viaje/proximo
```

- Sin sesión: `401`, `Cache-Control: private, no-store` y la cookie indicadora borrada.

## 4. La franja «Para ti»

1. En una ventana privada, abrir la portada: invitaciones al recomendador y al calendario. En la
   pestaña Network de DevTools no aparecen `mi-viaje/proximo` ni `fiestas` (SC-003).
2. Agregar un sitio a «Mi viaje» sin cuenta y volver a la portada: «1 elemento guardado en este
   navegador» y «Entra para ponerle fechas».
3. Con sesión y un viaje futuro: su resumen, la cuenta regresiva y las fiestas que caen en sus fechas.
   Con «Agregar a Mi viaje», el diálogo propone el día de la edición.
4. En DevTools → Application → Local Storage, cambiar `viajacol:novedades-vistas` a `2026-11-24` y
   recargar: dos noticias con «Nuevo» y el aviso «2 novedades desde tu última visita». Al recargar
   otra vez, las marcas ya no están.
5. Lighthouse móvil de `/` y `/en` (SC-002).
