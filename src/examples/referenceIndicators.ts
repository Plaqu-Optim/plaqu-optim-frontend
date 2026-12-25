import type { ResultIndicators } from '../types/results';

/** Plan fixe pédagogique, jamais présenté comme une réponse calculée par l'API. */
export const referenceIndicators: ResultIndicators = {
  distanceKm: 20,
  runtimeMs: 0,
  costBreakdown: { transport: 20, shortage: 0, expiration: 2, total: 22 },
  remainingShortages: [{ hospitalId: 'B', category: 'X', quantity: 0 }, { hospitalId: 'C', category: 'Y', quantity: 0 }],
  expiredUnits: 1,
};
