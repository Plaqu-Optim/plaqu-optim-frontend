import type { ResultIndicators } from './results';
import type { Category } from './scenario';

/** Proposition de vue B7/F7 : écarts = séparé moins combiné. */
interface ComparisonOperation {
  transferId: string;
  type: 'pickup' | 'delivery';
  lotId: string;
  category: Category;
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
export interface SearchStats {
  greedyAttempts: number;
  iterations: number;
  improvements: number;
  stopReason: 'max_iterations' | 'max_without_improvement' | 'no_admissible_neighbor';
}
export interface ComparisonPlan {
  search?: SearchStats;
  route: ComparisonVisit[];
  indicators: ResultIndicators;
  missingTransfers?: { lotId: string; destination: string; quantity: number }[];
}
export interface ComparisonResponse {
  method?: 'greedy' | 'tabu';
  convention: 'separated-minus-combined';
  combined: ComparisonPlan;
  separated: ComparisonPlan;
  differences: { distanceKm: number; visits: number; totalCost: number; shortageUnits: number };
}
