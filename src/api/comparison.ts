import type { ComparisonResponse } from '../types/comparison';

const object = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const positive = (value: unknown) => finite(value) && value >= 0;
const units = (value: unknown) => positive(value) && Number.isInteger(value);

function plan(value: unknown): boolean {
  if (!object(value) || !Array.isArray(value.route) || !object(value.indicators)) return false;
  if (!value.route.every(v => object(v) && typeof v.id === 'string' && v.id.length > 0 && typeof v.hospitalId === 'string' && v.hospitalId.length > 0)) return false;
  if (new Set(value.route.map(v => v.id)).size !== value.route.length) return false;
  const i = value.indicators;
  if (!positive(i.distanceKm) || !positive(i.runtimeMs) || !units(i.expiredUnits) || !object(i.costBreakdown)) return false;
  if (!['transport', 'shortage', 'expiration', 'total'].every(k => positive((i.costBreakdown as Record<string, unknown>)[k]))) return false;
  if (!Array.isArray(i.remainingShortages) || !i.remainingShortages.every(s => object(s) && typeof s.hospitalId === 'string' && typeof s.category === 'string' && units(s.quantity))) return false;
  if (i.initialGreedy !== undefined && (!object(i.initialGreedy) || !positive(i.initialGreedy.totalCost))) return false;
  return true;
}

export function isComparisonResponse(value: unknown): value is ComparisonResponse {
  if (!object(value) || value.convention !== 'separated-minus-combined' || !plan(value.combined) || !plan(value.separated) || !object(value.differences)) return false;
  return ['distanceKm', 'visits', 'totalCost', 'shortageUnits'].every(k => finite((value.differences as Record<string, unknown>)[k]));
}

export async function compareScenario(scenario: unknown, signal?: AbortSignal): Promise<ComparisonResponse> {
  const url = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? '' : 'http://localhost:8000')).replace(/\/$/, '');
  let response: Response;
  try {
    response = await fetch(`${url}/compare`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(scenario), signal,
    });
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
