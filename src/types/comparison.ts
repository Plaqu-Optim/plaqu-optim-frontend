import type { ResultIndicators } from './results';

/** Proposition de vue B7/F7 : écarts = séparé moins combiné. */
interface ComparisonOperation {
  transferId: string;
  type: 'pickup' | 'delivery';
  lotId: string;
  category: 'X' | 'Y';
  quantity: number;
  loadAfter: number;
}

interface VisitSummary { id: string; hospitalId: string }
export type ComparisonVisit = VisitSummary | (VisitSummary & {
  loadOnArrival: number;
  loadAfterDelivery: number;
  loadAfterCollection: number;
  operations: ComparisonOperation[];
});
export interface ComparisonPlan {
  route: ComparisonVisit[];
  indicators: ResultIndicators;
  missingTransfers?: { lotId: string; destination: string; quantity: number }[];
}
export interface ComparisonResponse {
  method?: 'greedy';
  convention: 'separated-minus-combined';
  combined: ComparisonPlan;
  separated: ComparisonPlan;
  differences: { distanceKm: number; visits: number; totalCost: number; shortageUnits: number };
}
