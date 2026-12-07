/**
 * `images.loaderFile` de Next.js debe ser un archivo de la app: el cargador real es el del shell
 * compartido (spec 004, D-02; spec 014), que elige la variante pregenerada de cada ancho en S3.
 */
export { default } from '@viajacol/shell/lib/image-loader';
