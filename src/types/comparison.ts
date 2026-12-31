import type { ResultIndicators } from './results';

/** Proposition de vue B7/F7 : écarts = séparé moins combiné. */
export interface ComparisonVisit { id: string; hospitalId: string }
export interface ComparisonPlan { route: ComparisonVisit[]; indicators: ResultIndicators }
export interface ComparisonResponse {
  method?: 'greedy';
  convention: 'separated-minus-combined';
  combined: ComparisonPlan;
  separated: ComparisonPlan;
  differences: { distanceKm: number; visits: number; totalCost: number; shortageUnits: number };
}
