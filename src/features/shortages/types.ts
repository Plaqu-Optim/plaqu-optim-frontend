/**
 * Format provisoire F9 aligné sur le contrat prévu (docs/architecture.md).
 * À synchroniser avec le schéma JSON officiel publié dans B2 / O2 / B5.
 */
import type { ShortageDiagnosticEntry, ShortageEntry } from '../../types/optimization';

export type ShortageDiagnostic = string | ShortageDiagnosticEntry;

export type Shortage = ShortageEntry;

export type CoverageStatus = 'covered' | 'partial' | 'uncovered' | 'unknown' | 'invalid';

export type ShortageFilterStatus = 'all' | 'unmet' | 'covered' | 'partial' | 'uncovered' | 'unknown' | 'no_diagnostic';

export interface NormalizedShortageRow {
  hospital: string;
  category: string;
  initialShortage: number | undefined;
  delivered: number | undefined;
  remaining: number | undefined;
  status: CoverageStatus;
  explanations: string[];
  hasCandidateRejection: boolean;
  rawIndex: number;
}

export interface HospitalShortageGroup {
  hospital: string;
  rows: NormalizedShortageRow[];
  initialTotal: number | undefined;
  deliveredTotal: number | undefined;
  remainingTotal: number | undefined;
  hasAnyExplanation: boolean;
}

export interface ShortageSummary {
  totalRows: number;
  concernedCount: number;
  coveredCount: number;
  partialCount: number;
  uncoveredCount: number;
  unknownCount: number;
  invalidCount: number;
  withDiagnosticCount: number;
  totalInitial: number | undefined;
  totalDelivered: number | undefined;
  totalRemaining: number | undefined;
}

export interface ParsedDiagnostic {
  text: string;
  candidateRejected: boolean;
  hospital?: string;
  category?: string;
}
