/** Tipos de `zones.mjs` para las pruebas de paridad en TypeScript (spec 014). */
export interface ZoneSpec {
  owner: string;
  assetPrefix: string | null;
  pages: string[];
  api: string[];
  devPort: number;
}
export interface ZoneMap {
  version: number;
  basePath: string;
  defaultZone: string;
  zones: Record<string, ZoneSpec>;
}
export const ROOT: string;
export function loadZoneMap(file?: string): ZoneMap;
export function zoneNames(map: ZoneMap): string[];
export function zoneForPath(map: ZoneMap, pathname: string): string | null;
export function invalidationPaths(map: ZoneMap, zone: string): string[];
export function healthPath(map: ZoneMap, zone: string): string;
export function rumPath(map: ZoneMap, zone: string): string;
export function routesPath(map: ZoneMap, zone: string): string;
export function staticKeyPrefix(map: ZoneMap, zone: string): string;
export function zonesForFiles(map: ZoneMap, files: readonly string[]): string[];
export function localPort(value: unknown): number;
