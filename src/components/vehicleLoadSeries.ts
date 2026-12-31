/** F8 : normaliser les charges fournies par l'optimizer, sans recalcul métier. */
export interface VisitLoad {
  position: number;
  hospital: string;
  visitId?: string;
  arrival: number | null;
  afterDelivery: number | null;
  departure: number | null;
}

type RecordValue = Record<string, unknown>;
type Operation = { action: 'delivery' | 'pickup' | 'unknown'; before: number | null; after: number | null };
type VisitGroup = { hospital?: string; visitId?: string; operations: Operation[]; inconsistent?: boolean };

function record(value: unknown): RecordValue | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as RecordValue : undefined;
}

function stringValue(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function load(value: unknown): number | null {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

export function readCapacity(value: unknown): number | null {
  const capacity = load(value);
  return capacity !== null && capacity > 0 ? capacity : null;
}

function firstLoad(...values: unknown[]): number | null {
  for (const value of values) {
    const measured = load(value);
    if (measured !== null) return measured;
  }
  return null;
}

function groupOperations(transfers: unknown): VisitGroup[] {
  if (!Array.isArray(transfers)) return [];
  const groups: VisitGroup[] = [];
  const byId = new Map<string, VisitGroup>();
  for (const entry of transfers) {
    const step = record(entry);
    if (!step) continue;
    const visitId = stringValue(step.visitId);
    const hospital = stringValue(step.hospitalId) ?? stringValue(step.hospital);
    if (!visitId && !hospital) continue;
    const actionName = (stringValue(step.action) ?? stringValue(step.operation) ?? '').toLowerCase();
    const action = /^(livraison|dépôt|depot|delivery|dropoff)$/.test(actionName) ? 'delivery'
      : /^(collecte|pickup)$/.test(actionName) ? 'pickup' : 'unknown';
    const op: Operation = { action, before: load(step.loadBefore), after: firstLoad(step.loadAfter, step.vehicleLoad) };
    const previous = groups.at(-1);
    const group = visitId ? byId.get(visitId)
      : previous && !previous.visitId && previous.hospital === hospital ? previous : undefined;
    if (group) {
      // Des opérations portant le même identifiant ne doivent pas désigner des sites différents.
      if (group.hospital && hospital && group.hospital !== hospital) {
        group.inconsistent = true;
      } else if (!group.hospital) group.hospital = hospital;
      group.operations.push(op);
    } else {
      const next: VisitGroup = { hospital, visitId, operations: [op] };
      groups.push(next);
      if (visitId) byId.set(visitId, next);
    }
  }
  return groups;
}

function measuredLoads(operations: Operation[] | undefined) {
  const ops = operations ?? [];
  const arrival = ops[0]?.before ?? null;
  const departure = ops.at(-1)?.after ?? null;
  const firstPickup = ops.findIndex(op => op.action === 'pickup');
  const deliveries = firstPickup < 0 ? ops : ops.slice(0, firstPickup);
  const pickups = firstPickup < 0 ? [] : ops.slice(firstPickup);
  // O2 impose dépôt puis collecte. Ne déduire aucune charge d'une quantité.
  const ordered = deliveries.every(op => op.action === 'delivery') && pickups.every(op => op.action === 'pickup');
  const afterDelivery = ordered
    ? deliveries.at(-1)?.after ?? pickups[0]?.before ?? null
    : null;
  return { arrival, afterDelivery, departure };
}

/**
 * Trois mesures en ordre de tournée. Correspondance par visitId (F4), sinon
 * uniquement par un hôpital non ambigu. Un dépôt connu n'est pas une visite.
 * Les points manquants restent null, y compris pour une réponse partielle.
 */
export function buildVisitLoads(route: unknown, transfers: unknown, depot?: string): VisitLoad[] {
  if (!Array.isArray(route) || route.length === 0) return [];
  const groups = groupOperations(transfers);
  const stops = route.flatMap((raw, index) => {
    const stop = record(raw);
    const hospital = stringValue(raw) ?? stringValue(stop?.hospitalId) ?? stringValue(stop?.hospital)
      ?? stringValue(stop?.node) ?? stringValue(stop?.id);
    if (!hospital || hospital === depot || /^(depot|dépôt)$/i.test(stringValue(stop?.type) ?? '')) return [];
    const visitId = stringValue(stop?.visitId) ?? (stop?.hospitalId || stop?.hospital ? stringValue(stop.id) : undefined);
    return [{ hospital, visitId, position: index + 1, stop }];
  });
  return stops.map(({ hospital, visitId, position, stop }) => {
    const idMatches = visitId && stops.filter(s => s.visitId === visitId).length === 1
      ? groups.filter(g => g.visitId === visitId && (!g.hospital || g.hospital === hospital)) : [];
    const nameMatches = stops.filter(s => s.hospital === hospital).length === 1
      ? groups.filter(g => g.hospital === hospital && (!visitId || !g.visitId || g.visitId === visitId)) : [];
    const candidate = idMatches.length === 1 ? idMatches[0] : nameMatches.length === 1 ? nameMatches[0] : undefined;
    const group = candidate?.inconsistent ? undefined : candidate;
    const measured = measuredLoads(group?.operations);
    // Les valeurs directes de visite sont prioritaires si elles existent.
    return {
      hospital, visitId: visitId ?? group?.visitId, position,
      arrival: firstLoad(stop?.loadArrival, stop?.arrivalLoad, stop?.arrival, measured.arrival),
      afterDelivery: firstLoad(stop?.loadAfterDelivery, stop?.afterDeliveryLoad, stop?.afterDelivery, stop?.after_delivery, measured.afterDelivery),
      departure: firstLoad(stop?.loadDeparture, stop?.departureLoad, stop?.departure, measured.departure),
    };
  });
}

/** Plan imposé du cahier des charges, à afficher exclusivement en mode exemple. */
export const REFERENCE_LOAD_ROUTE = [
  { visitId: 'vA', hospitalId: 'A', loadArrival: 0, loadAfterDelivery: 0, loadDeparture: 4 },
  { visitId: 'vB', hospitalId: 'B', loadArrival: 4, loadAfterDelivery: 0, loadDeparture: 3 },
  { visitId: 'vC', hospitalId: 'C', loadArrival: 3, loadAfterDelivery: 0, loadDeparture: 0 },
] as const;
