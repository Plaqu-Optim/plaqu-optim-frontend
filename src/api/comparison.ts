import { API_URL, getAuthHeaders, notifyUnauthorized } from './client';
import type { ComparisonResponse } from '../types/comparison';
import { isCategory } from '../types/scenario';

const object = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const positive = (value: unknown) => finite(value) && value >= 0;
const units = (value: unknown): value is number => positive(value) && Number.isInteger(value);

const identifier = (v: unknown) => typeof v === 'string' && v.trim().length > 0;

function visit(v: unknown): boolean {
  if (!object(v) || !identifier(v.id) || !identifier(v.hospitalId)) return false;
  if (!['loadOnArrival', 'loadAfterDelivery', 'loadAfterCollection', 'operations'].some(k => k in v)) return true;
  if (!units(v.loadOnArrival) || !units(v.loadAfterDelivery) || !units(v.loadAfterCollection)) return false;
  if (!Array.isArray(v.operations) || !v.operations.length) return false;

  let load = v.loadOnArrival;
  let afterDelivery = load;
  let collecting = false;
  for (const op of v.operations) {
    if (!object(op) || !identifier(op.transferId) || !identifier(op.lotId)) return false;
    if (!isCategory(op.category)) return false;
    if (!finite(op.quantity) || !Number.isInteger(op.quantity) || op.quantity <= 0) return false;
    if (op.type === 'pickup') {
      collecting = true;
      load += op.quantity;
    } else if (op.type === 'delivery' && !collecting) {
      load -= op.quantity;
      afterDelivery = load;
    } else return false;
    if (load < 0 || load !== op.loadAfter) return false;
  }
  return afterDelivery === v.loadAfterDelivery && load === v.loadAfterCollection;
}

function plan(value: unknown, method: unknown): boolean {
  if (!object(value) || !Array.isArray(value.route) || !object(value.indicators)) return false;
  if (!value.route.every(visit)) return false;
  if (new Set(value.route.map(v => v.id)).size !== value.route.length) return false;
  const missing = value.missingTransfers;
  if (missing !== undefined && (!Array.isArray(missing) || !missing.every(item =>
    object(item) && identifier(item.lotId) && identifier(item.destination)
    && units(item.quantity) && item.quantity > 0))) return false;
  const stats = value.search;
  if (method === 'tabu' && (!stats || !value.indicators.initialGreedy)) return false;
  if (stats !== undefined && (!object(stats) || !units(stats.greedyAttempts)
    || !units(stats.iterations) || !units(stats.improvements) || stats.improvements > stats.iterations
    || !['max_iterations', 'max_without_improvement', 'no_admissible_neighbor'].some(k => k === stats.stopReason))) return false;
  const i = value.indicators;
  if (!positive(i.distanceKm) || !positive(i.runtimeMs) || !units(i.expiredUnits) || !object(i.costBreakdown)) return false;
  if (!['transport', 'shortage', 'expiration', 'total'].every(k => positive((i.costBreakdown as Record<string, unknown>)[k]))) return false;
  if (!Array.isArray(i.remainingShortages) || !i.remainingShortages.every(s => object(s) && typeof s.hospitalId === 'string' && typeof s.category === 'string' && units(s.quantity))) return false;
  if (i.initialGreedy !== undefined && (!object(i.initialGreedy) || !positive(i.initialGreedy.totalCost))) return false;
  return true;
}

export function isComparisonResponse(value: unknown): value is ComparisonResponse {
  if (!object(value) || value.convention !== 'separated-minus-combined' || !plan(value.combined, value.method) || !plan(value.separated, value.method) || !object(value.differences)) return false;
  if (value.method !== undefined && value.method !== 'tabu' && value.method !== 'greedy') return false;
  return ['distanceKm', 'visits', 'totalCost', 'shortageUnits'].every(k => finite((value.differences as Record<string, unknown>)[k]));
}

export async function compareScenario(scenario: unknown, signal?: AbortSignal): Promise<ComparisonResponse> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/compare`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...getAuthHeaders() }, body: JSON.stringify(scenario), signal,
    });
    if (response.status === 401) notifyUnauthorized();
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error('API de comparaison inaccessible. Vérifiez la connexion au backend.');
  }
  if (response.status === 503) throw new Error('Moteur de comparaison indisponible (HTTP 503). Réessayez plus tard.');
  if (response.status === 422) throw new Error('Scénario refusé (HTTP 422). Vérifiez les champs dans l’onglet Scénario.');
  if (response.status === 502) throw new Error('Le moteur n’a pas fourni deux plans valides (HTTP 502).');
  if (!response.ok) throw new Error(`La comparaison a échoué (HTTP ${response.status}).`);
  const data: unknown = await response.json().catch(() => undefined);
  if (!isComparisonResponse(data)) throw new Error('Réponse de comparaison incompatible avec le format attendu.');
  return data;
}
