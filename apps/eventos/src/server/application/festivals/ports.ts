/**
 * Puerto de la tabla de ediciones (spec 005). Devuelve las filas tal como vienen: el caso de uso las
 * valida, para que una fila mala se omita sin tumbar la respuesta (contrato `api.md`).
 */
export interface FestivalEditionsRepository {
  scanAll(): Promise<readonly unknown[]>;
}
