'use client';

import { useWebVitalsReporter } from '../viewmodel/useWebVitalsReporter';

/** Va en el layout: mide cada página para el panel y el RUM (spec 011, FR-006). No dibuja nada. */
export function WebVitalsReporter() {
  useWebVitalsReporter();
  return null;
}
