import type { TransferStep } from '../../types/optimization';

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function measured(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined;
}

/** B2 place les opérations dans les visites. Les transferts globaux ne sont pas des opérations. */
export function visitOperations(route: readonly unknown[], fallback?: TransferStep[]) {
  if (!route.some(v => record(v) && Array.isArray(v.operations))) return fallback;
  const steps: TransferStep[] = [];
  for (const visit of route) {
    if (!record(visit) || !Array.isArray(visit.operations)) continue;
    let before = measured(visit.loadOnArrival);
    for (const op of visit.operations) {
      if (!record(op)) {
        before = undefined;
        continue;
      }
      const after = measured(op.loadAfter);
      steps.push({
        visitId: typeof visit.visitId === 'string' ? visit.visitId : undefined,
        hospitalId: typeof visit.hospitalId === 'string' ? visit.hospitalId : undefined,
        action: op.type === 'delivery' ? 'Livraison' : op.type === 'pickup' ? 'Collecte' : '—',
        lotId: typeof op.lotId === 'string' ? op.lotId : undefined,
        category: typeof op.category === 'string' ? op.category : undefined,
        quantity: measured(op.quantity),
        loadBefore: before,
        loadAfter: after,
      });
      before = after;
    }
  }
  return steps;
}

export function visitMeasurements(stop: unknown) {
  if (!record(stop)) return [];
  return [stop.loadOnArrival, stop.loadAfterDelivery, stop.loadAfterCollection].map(measured);
}
