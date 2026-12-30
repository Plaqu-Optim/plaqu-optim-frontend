import type { ScenarioDemand, ScenarioLot, ScenarioRequest } from '../../types/optimization';

export interface StopOperationsGroup {
  stop: string;
  visitId?: string;
  operations: Array<{
    lotId?: string;
    action: string;
    category: string;
    quantity: number | undefined;
    loadBefore: number | undefined;
    loadAfter: number | undefined;
    vehicleLoad: number | undefined;
    rawIndex: number;
  }>;
  /** Trace de charge calculée STRICTEMENT depuis les valeurs retournées par l'API (ex. "4 → 0 → 3"). */
  loadTrace: string;
}

function asFiniteNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

/**
 * Regroupe par visite identifiée, sinon par arrêt consécutif.
 * N'invente aucune charge véhicule si elle n'est pas fournie dans la réponse.
 */
export function groupTransfersByStop(transfers: unknown): StopOperationsGroup[] {
  if (!Array.isArray(transfers) || transfers.length === 0) return [];

  const groups: StopOperationsGroup[] = [];
  const visits = new Map<string, StopOperationsGroup>();

  transfers.forEach((rawStep, rawIndex) => {
    if (!rawStep || typeof rawStep !== 'object') return;
    const step = rawStep as Record<string, unknown>;
    const visitId = typeof step.visitId === 'string' ? step.visitId.trim() || undefined : undefined;
    const lotId = typeof step.lotId === 'string' ? step.lotId.trim() || undefined : undefined;
    const stop = (typeof step.hospitalId === 'string' && step.hospitalId.trim()) || (
      typeof step.hospital === 'string' && step.hospital.trim()
        ? step.hospital.trim()
        : typeof step.from === 'string' && typeof step.to === 'string'
          ? `${step.from} → ${step.to}`
          : typeof step.from === 'string'
            ? step.from
            : typeof step.to === 'string'
              ? step.to
              : '—');

    const action =
      typeof step.action === 'string' && step.action.trim()
        ? step.action.trim()
        : typeof step.operation === 'string' && step.operation.trim()
          ? step.operation.trim()
          : '—';

    const category = typeof step.category === 'string' && step.category.trim() ? step.category.trim() : '—';
    const quantity = asFiniteNumber(step.quantity) ?? asFiniteNumber(step.units);
    const loadBefore = asFiniteNumber(step.loadBefore);
    const loadAfter = asFiniteNumber(step.loadAfter);
    const vehicleLoad = asFiniteNumber(step.vehicleLoad);

    const lastGroup = groups[groups.length - 1];
    const op = { lotId, action, category, quantity, loadBefore, loadAfter, vehicleLoad, rawIndex };

    const existing = visitId ? visits.get(visitId)
      : lastGroup && !lastGroup.visitId && lastGroup.stop === stop ? lastGroup : undefined;
    if (existing) {
      if (existing.stop === '—') existing.stop = stop;
      existing.operations.push(op);
    } else {
      const group = { stop, visitId, operations: [op], loadTrace: '—' };
      groups.push(group);
      if (visitId) visits.set(visitId, group);
    }
  });

  for (const group of groups) {
    const sequence: number[] = [];
    for (const op of group.operations) {
      if (op.loadBefore !== undefined && op.loadAfter !== undefined) {
        if (sequence.length === 0 || sequence[sequence.length - 1] !== op.loadBefore) {
          sequence.push(op.loadBefore);
        }
        sequence.push(op.loadAfter);
      } else if (op.loadAfter !== undefined) {
        sequence.push(op.loadAfter);
      } else if (op.vehicleLoad !== undefined) {
        sequence.push(op.vehicleLoad);
      }
    }
    group.loadTrace = sequence.length > 0 ? sequence.join(' → ') : '—';
  }

  return groups;
}

/**
 * Calcule l'économie uniquement si les deux coûts (avec et sans partage) sont fournis par l'API.
 */
export function computeSharingSavings(costBreakdown: unknown): number | undefined {
  if (!costBreakdown || typeof costBreakdown !== 'object') return undefined;
  const record = costBreakdown as Record<string, unknown>;
  const withoutSharing = asFiniteNumber(record.withoutSharingCost);
  const total = asFiniteNumber(record.totalCost);
  if (withoutSharing === undefined || total === undefined) return undefined;
  return withoutSharing - total;
}

/**
 * Tente de parser le JSON d'entrée pour le formulaire structuré.
 * Retourne `null` si le JSON n'est pas un objet exploitable.
 */
export function parseScenarioForForm(rawText: string): ScenarioRequest | null {
  if (!rawText.trim()) return null;
  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as ScenarioRequest;
  } catch {
    return null;
  }
}

export function normalizeLots(lots: unknown): ScenarioLot[] {
  return Array.isArray(lots) ? (lots as ScenarioLot[]) : [];
}

export function normalizeDemands(demands: unknown): ScenarioDemand[] {
  return Array.isArray(demands) ? (demands as ScenarioDemand[]) : [];
}
