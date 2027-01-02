import type {
  CoverageStatus,
  HospitalShortageGroup,
  NormalizedShortageRow,
  ParsedDiagnostic,
  Shortage,
  ShortageDiagnostic,
  ShortageFilterStatus,
  ShortageSummary,
} from './types';

function isValidNonNegativeNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function normalizeNonEmptyText(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function normalizeTextWithFallback(value: unknown, fallback: string): string {
  return normalizeNonEmptyText(value) ?? fallback;
}

/**
 * Détermine la demande / déficit initial uniquement si les données reçues le permettent :
 * - valeur explicite `initialShortage` si valide (>= 0)
 * - sinon `delivered + remaining` si les deux sont valides (>= 0)
 * `initialDemand` reste distinct tant que son équivalence n’est pas confirmée.
 * Ne suppose jamais qu'une valeur `delivered` absente vaut 0.
 */
export function resolveInitialShortage(shortage: {
  initialShortage?: number;
  initialDemand?: number;
  delivered?: number;
  remaining?: number;
}): number | undefined {
  if (isValidNonNegativeNumber(shortage.initialShortage)) {
    return shortage.initialShortage;
  }
  if (isValidNonNegativeNumber(shortage.delivered) && isValidNonNegativeNumber(shortage.remaining)) {
    return shortage.delivered + shortage.remaining;
  }
  return undefined;
}

export function getCoverageStatus(
  remaining: number | undefined,
  delivered: number | undefined,
): CoverageStatus {
  if (!isValidNonNegativeNumber(remaining)) return 'invalid';
  if (delivered !== undefined && !isValidNonNegativeNumber(delivered)) return 'invalid';
  if (remaining === 0) return 'covered';
  if (delivered === undefined) return 'unknown';
  if (delivered > 0) return 'partial';
  return 'uncovered';
}

export function coverageStatusLabel(status: CoverageStatus): string {
  switch (status) {
    case 'covered':
      return 'Couvert';
    case 'partial':
      return 'Partiellement couvert';
    case 'uncovered':
      return 'Non couvert';
    case 'unknown':
      return 'Couverture indéterminée';
    case 'invalid':
      return 'Donnée invalide';
  }
}

function extractDiagnosticEntry(entry: ShortageDiagnostic): {
  text?: string;
  candidateRejected: boolean;
  hospital?: string;
  category?: string;
} {
  if (typeof entry === 'string') {
    const text = normalizeNonEmptyText(entry);
    return { text, candidateRejected: false };
  }
  if (!entry || typeof entry !== 'object') {
    return { candidateRejected: false };
  }
  const message = normalizeNonEmptyText(entry.message) ?? normalizeNonEmptyText(entry.reason);
  const code = normalizeNonEmptyText(entry.code);
  const text = message ? (code ? `[${code}] ${message}` : message) : undefined;
  const scope = typeof entry.scope === 'string' ? entry.scope.toLowerCase() : '';
  const candidateRejected =
    entry.rejectedCandidate === true ||
    scope === 'candidate_rejected' ||
    scope === 'transfer_rejected';
  return {
    text,
    candidateRejected,
    hospital: normalizeNonEmptyText(entry.hospital),
    category: normalizeNonEmptyText(entry.category),
  };
}

/**
 * Extrait uniquement les explications réellement fournies par l'API/moteur.
 * Aucun motif n'est jamais inventé ou déduit côté frontend.
 */
export function extractExplanations(shortage: Pick<Shortage, 'reason' | 'diagnostics'>): {
  explanations: string[];
  hasCandidateRejection: boolean;
} {
  const seen = new Set<string>();
  const explanations: string[] = [];
  let hasCandidateRejection = false;

  const directReason = normalizeNonEmptyText(shortage.reason);
  if (directReason && !seen.has(directReason)) {
    seen.add(directReason);
    explanations.push(directReason);
  }

  if (Array.isArray(shortage.diagnostics)) {
    for (const entry of shortage.diagnostics) {
      const parsed = extractDiagnosticEntry(entry);
      if (parsed.candidateRejected) hasCandidateRejection = true;
      if (parsed.text && !seen.has(parsed.text)) {
        seen.add(parsed.text);
        explanations.push(parsed.text);
      }
    }
  }

  return { explanations, hasCandidateRejection };
}

/**
 * Extrait les diagnostics éventuellement présents à la racine de la réponse API
 * sans les attribuer arbitrairement à un hôpital particulier s'ils ne sont pas ciblés.
 */
export function extractGlobalDiagnostics(payload: unknown): ParsedDiagnostic[] {
  if (!payload || typeof payload !== 'object') return [];
  const raw = (payload as Record<string, unknown>).diagnostics;
  if (!Array.isArray(raw)) return [];

  const seen = new Set<string>();
  const result: ParsedDiagnostic[] = [];

  for (const entry of raw) {
    const parsed = extractDiagnosticEntry(entry as ShortageDiagnostic);
    if (!parsed.text) continue;
    const dedupeKey = `${parsed.hospital ?? ''}\0${parsed.category ?? ''}\0${parsed.text}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    result.push({
      text: parsed.text,
      candidateRejected: parsed.candidateRejected,
      hospital: parsed.hospital,
      category: parsed.category,
    });
  }

  return result;
}

export function normalizeShortageRow(shortage: Shortage, rawIndex: number): NormalizedShortageRow {
  const hospital = normalizeTextWithFallback(shortage.hospital, '(Hôpital non précisé)');
  const category = normalizeTextWithFallback(shortage.category, '(Catégorie non précisée)');
  const remaining = isValidNonNegativeNumber(shortage.remaining) ? shortage.remaining : undefined;
  const explicitDelivered = isValidNonNegativeNumber(shortage.delivered) ? shortage.delivered : undefined;
  const delivered = explicitDelivered ?? (
    shortage.delivered == null && isValidNonNegativeNumber(shortage.initialShortage) &&
    remaining !== undefined && shortage.initialShortage >= remaining
      ? shortage.initialShortage - remaining : undefined
  );
  const invalidQuantity = (shortage.delivered != null && !isValidNonNegativeNumber(shortage.delivered)) ||
    (shortage.initialShortage != null && !isValidNonNegativeNumber(shortage.initialShortage));
  const inconsistent = isValidNonNegativeNumber(shortage.initialShortage) && remaining !== undefined &&
    (shortage.initialShortage < remaining ||
      (delivered !== undefined && shortage.initialShortage !== delivered + remaining));
  const initialShortage = invalidQuantity || inconsistent ? undefined : resolveInitialShortage({
    initialShortage: shortage.initialShortage,
    initialDemand: shortage.initialDemand,
    delivered,
    remaining,
  });
  const computedStatus = getCoverageStatus(remaining, delivered);
  const invalidStatus = shortage.status != null && shortage.status !== computedStatus;
  const status = invalidQuantity || inconsistent || invalidStatus ? 'invalid' : computedStatus;
  const { explanations, hasCandidateRejection } = extractExplanations(shortage);

  return {
    hospital,
    category,
    initialShortage,
    delivered,
    remaining,
    status,
    explanations,
    hasCandidateRejection,
    rawIndex,
  };
}

function sumKnown(values: Array<number | undefined>): number | undefined {
  if (values.length === 0) return 0;
  let total = 0;
  for (const v of values) {
    if (v === undefined) return undefined;
    total += v;
  }
  return total;
}

export function summarizeShortages(shortages: Shortage[]): ShortageSummary {
  const rows = shortages.map((item, idx) => normalizeShortageRow(item, idx));
  return {
    totalRows: rows.length,
    concernedCount: rows.filter((r) => (r.initialShortage ?? r.remaining ?? 0) > 0).length,
    coveredCount: rows.filter((r) => r.status === 'covered').length,
    partialCount: rows.filter((r) => r.status === 'partial').length,
    uncoveredCount: rows.filter((r) => r.status === 'uncovered').length,
    unknownCount: rows.filter((r) => r.status === 'unknown').length,
    invalidCount: rows.filter((r) => r.status === 'invalid').length,
    withDiagnosticCount: rows.filter((r) => r.explanations.length > 0).length,
    totalInitial: sumKnown(rows.map((r) => r.initialShortage)),
    totalDelivered: sumKnown(rows.map((r) => r.delivered)),
    totalRemaining: sumKnown(rows.map((r) => r.remaining)),
  };
}

export function filterShortageRows(
  rows: NormalizedShortageRow[],
  statusFilter: ShortageFilterStatus,
  hospitalFilter: string,
): NormalizedShortageRow[] {
  return rows.filter((row) => {
    if (hospitalFilter !== 'all' && row.hospital !== hospitalFilter) return false;
    if (statusFilter === 'unmet') {
      return row.status === 'partial' || row.status === 'uncovered' || row.status === 'unknown';
    }
    if (statusFilter === 'covered') return row.status === 'covered';
    if (statusFilter === 'partial' || statusFilter === 'uncovered' || statusFilter === 'unknown') {
      return row.status === statusFilter;
    }
    if (statusFilter === 'no_diagnostic') return row.explanations.length === 0;
    return true;
  });
}

export function groupShortagesByHospital(
  shortages: Shortage[],
  options?: { statusFilter?: ShortageFilterStatus; hospitalFilter?: string },
): HospitalShortageGroup[] {
  const normalizedRows = shortages.map((item, index) => normalizeShortageRow(item, index));
  const filteredRows = options
    ? filterShortageRows(
        normalizedRows,
        options.statusFilter ?? 'all',
        options.hospitalFilter ?? 'all',
      )
    : normalizedRows;

  const map = new Map<string, NormalizedShortageRow[]>();

  for (const row of filteredRows) {
    const list = map.get(row.hospital);
    if (list) list.push(row);
    else map.set(row.hospital, [row]);
  }

  const sortedHospitals = Array.from(map.keys()).sort((a, b) => a.localeCompare(b, 'fr'));

  return sortedHospitals.map((hospital) => {
    const rows = (map.get(hospital) ?? []).sort((a, b) => {
      const catDiff = a.category.localeCompare(b.category, 'fr');
      return catDiff !== 0 ? catDiff : a.rawIndex - b.rawIndex;
    });

    return {
      hospital,
      rows,
      initialTotal: sumKnown(rows.map((r) => r.initialShortage)),
      deliveredTotal: sumKnown(rows.map((r) => r.delivered)),
      remainingTotal: sumKnown(rows.map((r) => r.remaining)),
      hasAnyExplanation: rows.some((r) => r.explanations.length > 0),
    };
  });
}

/**
 * Extrait de manière défensive la liste des déficits depuis une réponse API.
 * Retourne `isPresent: false` si le champ est absent ou non conforme, plutôt que de planter.
 */
export function normalizeShortagesFromResponse(payload: unknown): {
  shortages: Shortage[];
  isPresent: boolean;
  ignoredCount: number;
} {
  if (!payload || typeof payload !== 'object') {
    return { shortages: [], isPresent: false, ignoredCount: 0 };
  }

  const record = payload as Record<string, unknown>;
  // Le nouveau contrat décrit toutes les demandes, y compris celles couvertes
  // localement. Les anciennes exécutions ne contiennent que les restes.
  const raw = Array.isArray(record.shortageDetails) ? record.shortageDetails : record.remainingShortages;

  if (raw === undefined || raw === null) {
    return { shortages: [], isPresent: false, ignoredCount: 0 };
  }

  if (!Array.isArray(raw)) {
    return { shortages: [], isPresent: false, ignoredCount: 1 };
  }

  const shortages: Shortage[] = [];
  let ignoredCount = 0;

  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') {
      ignoredCount += 1;
      continue;
    }
    const item = entry as Record<string, unknown>;
    shortages.push({
      hospital: typeof item.hospital === 'string' ? item.hospital :
        typeof item.hospitalId === 'string' ? item.hospitalId : '',
      category: typeof item.category === 'string' ? item.category : '',
      remaining: (item.remaining ?? item.quantity) as number,
      delivered: item.delivered as number | undefined,
      initialShortage: item.initialShortage as number | undefined,
      initialDemand: item.initialDemand as number | undefined,
      status: item.status as Shortage['status'],
      reason: typeof item.reason === 'string' ? item.reason : item.reason === null ? null : undefined,
      diagnostics: Array.isArray(item.diagnostics) ? item.diagnostics : undefined,
    });
  }

  return { shortages, isPresent: true, ignoredCount };
}

export function formatQuantity(value: number | undefined): string {
  return value === undefined ? '—' : String(value);
}
