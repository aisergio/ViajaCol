import { speculationRules } from '@viajacol/contracts/zones';
import { currentZone } from './zone';

/**
 * Reglas de precarga entre zonas (spec 014, research D-06, FR-009). Pasar de una zona a otra carga el
 * documento completo; con intención moderada (el puntero detenido unos 200 ms, el foco o el inicio del
 * toque), Chrome prepara esa página antes del clic y la muestra al instante. Las rutas privadas y las de
 * la propia zona nunca se preparan. Los navegadores sin soporte ignoran el bloque (mejora progresiva).
 */
export function SpeculationRules() {
  // `<` escapado: el JSON va dentro de un <script> y nunca debe poder cerrarlo.
  const rules = JSON.stringify(speculationRules(currentZone())).replace(/</g, '\\u003c');
  return <script type="speculationrules" dangerouslySetInnerHTML={{ __html: rules }} />;
}
