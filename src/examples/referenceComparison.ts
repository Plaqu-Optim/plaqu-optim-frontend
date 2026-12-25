import type { ComparisonResponse } from '../types/comparison';
import { referenceIndicators } from './referenceIndicators';

/** Maquette d'affichage : ne démontre pas l'optimalité ou la faisabilité du mode séparé. */
export const referenceComparison: ComparisonResponse = {
  convention: 'separated-minus-combined',
  combined: {
    route: [{ id: 'a1', hospitalId: 'A' }, { id: 'b1', hospitalId: 'B' }, { id: 'c1', hospitalId: 'C' }],
    indicators: referenceIndicators,
  },
  separated: {
    route: [{ id: 'a1', hospitalId: 'A' }, { id: 'b1', hospitalId: 'B' }, { id: 'a2', hospitalId: 'A' }, { id: 'b2', hospitalId: 'B' }, { id: 'c1', hospitalId: 'C' }],
    indicators: { ...referenceIndicators, distanceKm: 26, costBreakdown: { transport: 26, shortage: 10, expiration: 2, total: 38 }, remainingShortages: [{ hospitalId: 'C', category: 'Y', quantity: 1 }] },
  },
  differences: { distanceKm: 6, visits: 2, totalCost: 16, shortageUnits: 1 },
};
