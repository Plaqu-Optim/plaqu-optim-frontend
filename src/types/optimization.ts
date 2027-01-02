/**
 * Types provisoires alignés sur docs/architecture.md.
 * À ajuster dès publication du contrat JSON officiel (B2 / F1).
 */

export interface ScenarioLot {
  id?: string;
  hospital?: string;
  category?: string;
  quantity?: number;
  expiresInDays?: number;
  [key: string]: unknown;
}

export interface ScenarioDemand {
  hospital?: string;
  category?: string;
  quantity?: number;
  [key: string]: unknown;
}

export interface ScenarioRequest {
  date?: string;
  hospitals?: unknown[];
  lots?: ScenarioLot[];
  demands?: ScenarioDemand[];
  depot?: string;
  distances?: unknown;
  vehicleCapacity?: number;
  costParameters?: Record<string, unknown>;
  searchParameters?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface TransferStep {
  visitId?: string;
  hospitalId?: string;
  lotId?: string;
  hospital?: string;
  from?: string;
  to?: string;
  category?: string;
  action?: string;
  operation?: string;
  quantity?: number;
  units?: number;
  loadBefore?: number;
  loadAfter?: number;
  vehicleLoad?: number;
  [key: string]: unknown;
}

export interface CostBreakdown {
  transport?: number;
  shortage?: number;
  expiration?: number;
  total?: number;
  travelCost?: number;
  distanceCost?: number;
  shortagePenalty?: number;
  expirationPenalty?: number;
  totalCost?: number;
  totalDistanceKm?: number;
  distanceKm?: number;
  withoutSharingCost?: number;
  [key: string]: unknown;
}

export interface ShortageDiagnosticEntry {
  code?: string;
  message?: string;
  reason?: string;
  scope?: string;
  hospital?: string;
  category?: string;
  rejectedCandidate?: boolean;
  [key: string]: unknown;
}

export interface ShortageEntry {
  hospital: string;
  category: string;
  remaining: number;
  delivered?: number;
  initialShortage?: number;
  initialDemand?: number;
  reason?: string | null;
  diagnostics?: Array<string | ShortageDiagnosticEntry>;
  status?: 'covered' | 'partial' | 'uncovered';
}

/** B2 : déficit après réservation locale, puis livraisons interhospitalières. */
export interface ShortageDetail {
  hospitalId: string;
  category: string;
  initialShortage: number;
  delivered: number;
  remaining: number;
  status: 'covered' | 'partial' | 'uncovered';
}

export interface OptimizationResponse {
  distanceKm?: number;
  route?: unknown[];
  transfers?: TransferStep[];
  remainingShortages?: (ShortageEntry | { hospitalId: string; category: string; quantity: number })[];
  shortageDetails?: ShortageDetail[] | null;
  expiredUnits?: unknown;
  costBreakdown?: CostBreakdown;
  runtimeMs?: number;
  diagnostics?: Array<string | ShortageDiagnosticEntry>;
  source?: string;
  isExample?: boolean;
  [key: string]: unknown;
}
