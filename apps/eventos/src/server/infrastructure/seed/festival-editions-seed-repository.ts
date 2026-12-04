import 'server-only';
import seed from '../../../../../../infra/live/seeds/festival-editions.json';
import type { FestivalEditionsRepository } from '@/server/application/festivals/ports';

/**
 * La semilla de Terraform como repositorio de ediciones (research D-11). Es la fuente de las fechas:
 * se cambian editando el JSON y aplicando (quickstart §3), y Terraform la carga tal cual en la tabla.
 * Viaja en el paquete del sitio, así que sirve en el build (que no tiene la tabla) y cuando la tabla
 * no responde: el calendario muestra las fechas con las que se publicó.
 */
export const seedFestivalEditionsRepository: FestivalEditionsRepository = {
  scanAll: async () => seed,
};
